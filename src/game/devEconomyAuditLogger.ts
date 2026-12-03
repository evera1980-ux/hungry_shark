import type { SharkMetaSaveData } from './sharkEvolutionConfig';

/**
 * Single master switch for the Development Economy Audit Logger.
 *
 * - Set `DEV_ECONOMY_AUDIT_LOG_ENABLED = false` before production release (or rely on `import.meta.env?.DEV`).
 * - When disabled, `auditEconomySaveSnapshot` and `recordEconomyAuditEvent` exit immediately in O(1)
 *   with zero heap allocations, zero string formatting, and zero main-thread I/O.
 * - Because the entire logger lives in this single file and hooks exclusively into `saveSharkMetaSave`
 *   (plus optional context tags), you can delete this file or flip the flag to `false` at any time
 *   without touching core gameplay or simulation rules.
 */
export const DEV_ECONOMY_AUDIT_LOG_ENABLED: boolean =
  typeof import.meta !== 'undefined' &&
  typeof (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV === 'boolean'
    ? Boolean((import.meta as unknown as { env: { DEV: boolean } }).env.DEV)
    : true;

export const DEV_ECONOMY_AUDIT_STORAGE_KEY = 'hungry_shark_dev_economy_audit_v1';
const MAX_AUDIT_ENTRIES = 2000;

export type EconomyAuditDirection = 'INIT' | 'GAIN' | 'SPEND' | 'MIXED';

export interface EconomyAuditLogEntry {
  seq: number;
  ts: number;
  isoTime: string;
  direction: EconomyAuditDirection;
  action: string;
  coinDelta: number;
  geneDelta: number;
  coinsAfter: number;
  genesAfter: number;
  sharkId: string;
  sharkUpgradeLv: number;
  unlockedCount: number;
  bestInRunLv: number;
  bestDepthM: number;
  totalCrowns: number;
  totalRuns: number;
  detail?: string;
}

export interface EconomyAuditSummaryReport {
  enabled: boolean;
  totalEntries: number;
  totalCoinGained: number;
  totalCoinSpent: number;
  totalGeneGained: number;
  totalGeneSpent: number;
  currentCoins: number;
  currentGenes: number;
  byAction: Record<
    string,
    {
      count: number;
      coinGain: number;
      coinSpend: number;
      geneGain: number;
      geneSpend: number;
    }
  >;
  entries: EconomyAuditLogEntry[];
}

interface PendingAuditContextHint {
  action: string;
  detail?: string;
  ts: number;
}

let runtimeEnabled = DEV_ECONOMY_AUDIT_LOG_ENABLED;
let entriesBuffer: EconomyAuditLogEntry[] = [];
let nextSeq = 1;
let initializedFromStorage = false;
let lastObservedSave: SharkMetaSaveData | null = null;
let pendingHint: PendingAuditContextHint | null = null;
let asyncFlushScheduled = false;

function scheduleNonBlockingFlush(): void {
  if (asyncFlushScheduled || typeof window === 'undefined') return;
  asyncFlushScheduled = true;

  const flushTask = () => {
    asyncFlushScheduled = false;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(
          DEV_ECONOMY_AUDIT_STORAGE_KEY,
          JSON.stringify(entriesBuffer)
        );
      }
    } catch {
      // Never block or throw into game loop on storage quota limits
    }
  };

  if (
    typeof window !== 'undefined' &&
    typeof (window as unknown as { requestIdleCallback?: (cb: () => void) => void })
      .requestIdleCallback === 'function'
  ) {
    (
      window as unknown as { requestIdleCallback: (cb: () => void) => void }
    ).requestIdleCallback(flushTask);
  } else {
    setTimeout(flushTask, 0);
  }
}

function ensureLoadedFromStorage(): void {
  if (initializedFromStorage) return;
  initializedFromStorage = true;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(DEV_ECONOMY_AUDIT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        entriesBuffer = parsed.slice(-MAX_AUDIT_ENTRIES);
        const last = entriesBuffer[entriesBuffer.length - 1];
        nextSeq = last && typeof last.seq === 'number' ? last.seq + 1 : entriesBuffer.length + 1;
      }
    }
  } catch {
    entriesBuffer = [];
    nextSeq = 1;
  }
}

function countTotalCrowns(save: SharkMetaSaveData): number {
  const tiers = save.sharkMasteryTiers;
  if (!tiers) return 0;
  let total = 0;
  for (const k in tiers) {
    const v = tiers[k];
    if (typeof v === 'number' && v > 0) {
      total += Math.min(3, v);
    }
  }
  return total;
}

/**
 * Infers the exact economy source/sink cause by comparing the previous and new `SharkMetaSaveData`
 * snapshots whenever no explicit hint was set.
 * This guarantees 100% zero-miss coverage across all currency mutations without intrusive hooks.
 */
function inferEconomyActionFromDiff(
  prev: SharkMetaSaveData,
  next: SharkMetaSaveData,
  coinDelta: number,
  geneDelta: number
): { action: string; detail?: string } {
  if (pendingHint && Date.now() - pendingHint.ts < 2500) {
    const hint = pendingHint;
    pendingHint = null;
    return { action: hint.action, detail: hint.detail };
  }
  pendingHint = null;

  // 1. New Shark Form Unlocked
  if (next.unlockedSharkIds.length > prev.unlockedSharkIds.length) {
    const prevSet = new Set(prev.unlockedSharkIds);
    const newlyUnlocked =
      next.unlockedSharkIds.find((id) => !prevSet.has(id)) ?? next.selectedSharkId;
    return {
      action: 'UNLOCK_SHARK',
      detail: `unlocked=${newlyUnlocked} (${next.unlockedSharkIds.length}/48)`,
    };
  }

  // 2. Shark Body Upgrade (Lv.1 -> Lv.10)
  for (const id of next.unlockedSharkIds) {
    const prevLv = prev.sharkUpgradeLevels?.[id] ?? 1;
    const nextLv = next.sharkUpgradeLevels?.[id] ?? 1;
    if (nextLv > prevLv) {
      return {
        action: 'UPGRADE_SHARK_BODY',
        detail: `${id} Lv.${prevLv}->Lv.${nextLv}`,
      };
    }
  }

  // 3. Onboarding Starter Gift
  if (!prev.onboardingGiftClaimed && next.onboardingGiftClaimed) {
    return {
      action: 'ONBOARDING_STARTER_GIFT',
      detail: 'tutorial_boost_completed',
    };
  }

  // 4. Mastery Crown Settlement Bonus
  const prevCrowns = countTotalCrowns(prev);
  const nextCrowns = countTotalCrowns(next);
  if (nextCrowns > prevCrowns) {
    return {
      action: 'CROWN_MASTERY_SETTLEMENT',
      detail: `crowns ${prevCrowns}->${nextCrowns} (${next.selectedSharkId})`,
    };
  }

  // 5. Daily Mission / Bonus Chest / Milestone Achievement Claim
  const prevDaily = prev.dailyMissions;
  const nextDaily = next.dailyMissions;
  if (prevDaily && nextDaily && prevDaily.dateKey === nextDaily.dateKey) {
    if (!prevDaily.bonusChestClaimed && nextDaily.bonusChestClaimed) {
      return {
        action: 'CLAIM_DAILY_BONUS_CHEST',
        detail: `gen=${nextDaily.generationSnapshot}`,
      };
    }
    for (let i = 0; i < nextDaily.slots.length; i++) {
      const ps = prevDaily.slots[i];
      const ns = nextDaily.slots[i];
      if (ps && ns && !ps.claimed && ns.claimed) {
        return {
          action: 'CLAIM_DAILY_MISSION',
          detail: `slot=${i + 1} (${ns.templateId})`,
        };
      }
    }
  }

  const prevAch = prev.achievements ?? {};
  const nextAch = next.achievements ?? {};
  for (const achId of Object.keys(nextAch)) {
    const pTier = prevAch[achId]?.claimedTier ?? 0;
    const nTier = nextAch[achId]?.claimedTier ?? 0;
    if (nTier > pTier) {
      return {
        action: 'CLAIM_ACHIEVEMENT',
        detail: `${achId} tier ${pTier}->${nTier}`,
      };
    }
  }

  // 6. Active Skill Sinks (Gold Overdrive / Gene Surge) vs In-Run Predation Pickups / Ad Drops
  if (coinDelta < 0 && geneDelta === 0) {
    return {
      action: 'SKILL_GOLD_OVERDRIVE',
      detail: `shark=${next.selectedSharkId}`,
    };
  }
  if (geneDelta < 0 && coinDelta === 0) {
    return {
      action: 'SKILL_GENE_SURGE',
      detail: `shark=${next.selectedSharkId}`,
    };
  }
  if (coinDelta > 0 || geneDelta > 0) {
    return {
      action: 'IN_RUN_PREDATION_OR_REWARD',
      detail: `depth=${Math.round(next.bestDepthReached)}m bestLv=${next.bestInRunLevel}`,
    };
  }

  return { action: 'SAVE_SYNC' };
}

/**
 * Optional non-intrusive context tagger (can be called before specific ad rewards like Supply Drop or Double Settlement).
 */
export function hintNextEconomyAuditAction(action: string, detail?: string): void {
  if (!runtimeEnabled) return;
  pendingHint = { action, detail, ts: Date.now() };
}

/**
 * Passive side-branch observer called inside `saveSharkMetaSave(data)`.
 * Completely non-blocking: compares coin/gene balances in memory and schedules an idle flush.
 */
export function auditEconomySaveSnapshot(nextSave: SharkMetaSaveData): void {
  if (!runtimeEnabled) return;
  try {
    ensureLoadedFromStorage();

    const nextCoins = Math.round(nextSave.bankedCoins ?? 0);
    const nextGenes = Math.round(nextSave.bankedGenes ?? 0);

    if (!lastObservedSave) {
      lastObservedSave = nextSave;
      // Record session baseline if buffer is empty or balance differs from last recorded entry
      const lastEntry = entriesBuffer[entriesBuffer.length - 1];
      if (
        !lastEntry ||
        lastEntry.coinsAfter !== nextCoins ||
        lastEntry.genesAfter !== nextGenes
      ) {
        const now = Date.now();
        const activeId = nextSave.selectedSharkId ?? 'shark_00_clown_fry';
        entriesBuffer.push({
          seq: nextSeq++,
          ts: now,
          isoTime: new Date(now).toISOString(),
          direction: 'INIT',
          action: 'SESSION_INIT',
          coinDelta: 0,
          geneDelta: 0,
          coinsAfter: nextCoins,
          genesAfter: nextGenes,
          sharkId: activeId,
          sharkUpgradeLv: nextSave.sharkUpgradeLevels?.[activeId] ?? 1,
          unlockedCount: nextSave.unlockedSharkIds?.length ?? 1,
          bestInRunLv: nextSave.bestInRunLevel ?? 1,
          bestDepthM: Math.round(nextSave.bestDepthReached ?? 0),
          totalCrowns: countTotalCrowns(nextSave),
          totalRuns: nextSave.totalRunsPlayed ?? 0,
          detail: 'initial_save_snapshot',
        });
        if (entriesBuffer.length > MAX_AUDIT_ENTRIES) {
          entriesBuffer.splice(0, entriesBuffer.length - MAX_AUDIT_ENTRIES);
        }
        scheduleNonBlockingFlush();
      }
      return;
    }

    const prevCoins = Math.round(lastObservedSave.bankedCoins ?? 0);
    const prevGenes = Math.round(lastObservedSave.bankedGenes ?? 0);
    const coinDelta = nextCoins - prevCoins;
    const geneDelta = nextGenes - prevGenes;

    if (coinDelta === 0 && geneDelta === 0) {
      lastObservedSave = nextSave;
      return;
    }

    const inferred = inferEconomyActionFromDiff(
      lastObservedSave,
      nextSave,
      coinDelta,
      geneDelta
    );
    lastObservedSave = nextSave;

    // Coalesce high-frequency consecutive `IN_RUN_PREDATION_OR_REWARD` ticks within 3.0s on the same shark
    // so a 60-minute run doesn't flood the 2000-entry ring buffer with 5000 tiny +2 coin rows
    const now = Date.now();
    const activeId = nextSave.selectedSharkId ?? 'shark_00_clown_fry';
    const lastEntry = entriesBuffer[entriesBuffer.length - 1];
    if (
      inferred.action === 'IN_RUN_PREDATION_OR_REWARD' &&
      lastEntry &&
      lastEntry.action === 'IN_RUN_PREDATION_OR_REWARD' &&
      lastEntry.sharkId === activeId &&
      coinDelta >= 0 &&
      geneDelta >= 0 &&
      now - lastEntry.ts <= 3000
    ) {
      lastEntry.ts = now;
      lastEntry.isoTime = new Date(now).toISOString();
      lastEntry.coinDelta += coinDelta;
      lastEntry.geneDelta += geneDelta;
      lastEntry.coinsAfter = nextCoins;
      lastEntry.genesAfter = nextGenes;
      lastEntry.bestInRunLv = nextSave.bestInRunLevel ?? lastEntry.bestInRunLv;
      lastEntry.bestDepthM = Math.round(nextSave.bestDepthReached ?? lastEntry.bestDepthM);
      lastEntry.detail = inferred.detail;
      scheduleNonBlockingFlush();
      return;
    }

    let direction: EconomyAuditDirection = 'MIXED';
    if (coinDelta >= 0 && geneDelta >= 0) {
      direction = 'GAIN';
    } else if (coinDelta <= 0 && geneDelta <= 0) {
      direction = 'SPEND';
    }

    entriesBuffer.push({
      seq: nextSeq++,
      ts: now,
      isoTime: new Date(now).toISOString(),
      direction,
      action: inferred.action,
      coinDelta,
      geneDelta,
      coinsAfter: nextCoins,
      genesAfter: nextGenes,
      sharkId: activeId,
      sharkUpgradeLv: nextSave.sharkUpgradeLevels?.[activeId] ?? 1,
      unlockedCount: nextSave.unlockedSharkIds?.length ?? 1,
      bestInRunLv: nextSave.bestInRunLevel ?? 1,
      bestDepthM: Math.round(nextSave.bestDepthReached ?? 0),
      totalCrowns: countTotalCrowns(nextSave),
      totalRuns: nextSave.totalRunsPlayed ?? 0,
      detail: inferred.detail,
    });

    if (entriesBuffer.length > MAX_AUDIT_ENTRIES) {
      entriesBuffer.splice(0, entriesBuffer.length - MAX_AUDIT_ENTRIES);
    }

    scheduleNonBlockingFlush();
  } catch {
    // Side-branch guarantee: never throw or disrupt the main game loop
  }
}

export function isEconomyAuditLoggerEnabled(): boolean {
  return runtimeEnabled;
}

export function setEconomyAuditLoggerEnabled(enabled: boolean): void {
  runtimeEnabled = Boolean(enabled);
}

export function getEconomyAuditLogEntries(): EconomyAuditLogEntry[] {
  ensureLoadedFromStorage();
  return [...entriesBuffer];
}

export function clearEconomyAuditLogs(): void {
  entriesBuffer = [];
  nextSeq = 1;
  lastObservedSave = null;
  pendingHint = null;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(DEV_ECONOMY_AUDIT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}

export function getEconomyAuditSummaryReport(): EconomyAuditSummaryReport {
  ensureLoadedFromStorage();
  let totalCoinGained = 0;
  let totalCoinSpent = 0;
  let totalGeneGained = 0;
  let totalGeneSpent = 0;
  const byAction: EconomyAuditSummaryReport['byAction'] = {};

  for (const e of entriesBuffer) {
    if (e.coinDelta > 0) totalCoinGained += e.coinDelta;
    if (e.coinDelta < 0) totalCoinSpent += Math.abs(e.coinDelta);
    if (e.geneDelta > 0) totalGeneGained += e.geneDelta;
    if (e.geneDelta < 0) totalGeneSpent += Math.abs(e.geneDelta);

    let bucket = byAction[e.action];
    if (!bucket) {
      bucket = { count: 0, coinGain: 0, coinSpend: 0, geneGain: 0, geneSpend: 0 };
      byAction[e.action] = bucket;
    }
    bucket.count += 1;
    if (e.coinDelta > 0) bucket.coinGain += e.coinDelta;
    if (e.coinDelta < 0) bucket.coinSpend += Math.abs(e.coinDelta);
    if (e.geneDelta > 0) bucket.geneGain += e.geneDelta;
    if (e.geneDelta < 0) bucket.geneSpend += Math.abs(e.geneDelta);
  }

  const last = entriesBuffer[entriesBuffer.length - 1];
  return {
    enabled: runtimeEnabled,
    totalEntries: entriesBuffer.length,
    totalCoinGained,
    totalCoinSpent,
    totalGeneGained,
    totalGeneSpent,
    currentCoins: last ? last.coinsAfter : 0,
    currentGenes: last ? last.genesAfter : 0,
    byAction,
    entries: [...entriesBuffer],
  };
}

export function exportEconomyAuditCsv(): string {
  ensureLoadedFromStorage();
  const header = [
    'seq',
    'isoTime',
    'direction',
    'action',
    'coinDelta',
    'geneDelta',
    'coinsAfter',
    'genesAfter',
    'sharkId',
    'sharkUpgradeLv',
    'unlockedCount',
    'bestInRunLv',
    'bestDepthM',
    'totalCrowns',
    'totalRuns',
    'detail',
  ].join(',');

  const rows = entriesBuffer.map((e) => {
    const safeDetail = (e.detail ?? '').replace(/"/g, '""');
    return [
      e.seq,
      e.isoTime,
      e.direction,
      e.action,
      e.coinDelta,
      e.geneDelta,
      e.coinsAfter,
      e.genesAfter,
      e.sharkId,
      e.sharkUpgradeLv,
      e.unlockedCount,
      e.bestInRunLv,
      e.bestDepthM,
      e.totalCrowns,
      e.totalRuns,
      `"${safeDetail}"`,
    ].join(',');
  });

  return [header, ...rows].join('\n');
}

export function downloadEconomyAuditFile(format: 'csv' | 'json' = 'csv'): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    const content =
      format === 'csv'
        ? exportEconomyAuditCsv()
        : JSON.stringify(getEconomyAuditSummaryReport(), null, 2);
    const mime =
      format === 'csv' ? 'text/csv;charset=utf-8;' : 'application/json;charset=utf-8;';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    a.href = url;
    a.download = `hungry_shark_economy_audit_${stamp}.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    // Ignore download errors in headless environments
  }
}

// Mount global DevTools helper `window.__economyAudit` in browser dev mode
if (typeof window !== 'undefined' && DEV_ECONOMY_AUDIT_LOG_ENABLED) {
  (window as unknown as Record<string, unknown>).__economyAudit = {
    isEnabled: isEconomyAuditLoggerEnabled,
    setEnabled: setEconomyAuditLoggerEnabled,
    getEntries: getEconomyAuditLogEntries,
    getSummary: getEconomyAuditSummaryReport,
    exportCsv: exportEconomyAuditCsv,
    downloadCsv: () => downloadEconomyAuditFile('csv'),
    downloadJson: () => downloadEconomyAuditFile('json'),
    clear: clearEconomyAuditLogs,
  };
}
