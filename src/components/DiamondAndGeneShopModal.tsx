import React, { useCallback, useEffect, useRef, useState } from 'react';
import { soundFX } from '../game/audio';
import { Lang, translate } from '../game/i18n';
import {
  DiamondGeneBundleConfig,
  DiamondRechargeTierConfig,
  getBankedDiamonds,
  getDiamondGeneBundles,
  getDiamondRechargeTiers,
  isFirstRechargeAvailable,
  purchaseGeneBundleWithDiamonds,
  rechargeDiamonds,
  SharkMetaSaveData,
} from '../game/sharkEvolutionConfig';
import { UiAtlasIcon } from './UiAtlasIcon';

const MODAL_FRAME_URL = '/assets/aistudio/missions_ui_modal_frame.webp';
const BOUNTY_PLATE_URL = '/assets/aistudio/missions_ui_bounty_card_plate.webp';
const CLAIM_BTN_PLATE_URL =
  '/assets/aistudio/missions_ui_claim_button_plate.webp';
const SUPPLY_CHEST_URL = '/assets/aistudio/missions_ui_supply_chest.webp';

export type ShopTab = 'GENE_BUNDLES' | 'DIAMOND_RECHARGE';

export interface DiamondAndGeneShopModalProps {
  lang: Lang;
  metaSave: SharkMetaSaveData;
  initialTab?: ShopTab;
  trialLockedInRun?: boolean;
  onUpdateSave: (
    nextSave: SharkMetaSaveData,
    delta?: { genesAdded?: number; diamondsDelta?: number }
  ) => void;
  onClose: () => void;
}

const GENE_BUNDLE_EMBLEM_LIST = [
  '/assets/aistudio/emblem_upgrade.webp',
  '/assets/aistudio/emblem_devour.webp',
  '/assets/aistudio/emblem_bounty.webp',
  '/assets/aistudio/emblem_crown_honor.webp',
  '/assets/aistudio/emblem_behemoth.webp',
];

const DIAMOND_TIER_EMBLEM_LIST = [
  '/assets/aistudio/emblem_golden.webp',
  '/assets/aistudio/emblem_frenzy.webp',
  '/assets/aistudio/emblem_bounty.webp',
  '/assets/aistudio/emblem_crown_honor.webp',
  '/assets/aistudio/emblem_behemoth.webp',
  SUPPLY_CHEST_URL,
];

const AutoMarqueeSpan: React.FC<{
  children: React.ReactNode;
  className?: string;
  align?: 'start' | 'center';
}> = ({ children, className = '', align = 'start' }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLSpanElement>(null);
  const [overflowPx, setOverflowPx] = useState(0);

  useEffect(() => {
    const measure = () => {
      const container = containerRef.current;
      const content = contentRef.current;
      if (!container || !content) return;
      const diff = Math.ceil(content.scrollWidth - container.clientWidth);
      setOverflowPx(diff > 2 ? diff : 0);
    };
    measure();
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(measure)
        : null;
    if (ro && containerRef.current) ro.observe(containerRef.current);
    if (ro && contentRef.current) ro.observe(contentRef.current);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [children]);

  const durationSec = Math.max(4.5, Math.min(12, overflowPx / 18));

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden whitespace-nowrap ${
        align === 'center' && overflowPx === 0 ? 'flex justify-center' : 'block'
      }`}
    >
      <span
        ref={contentRef}
        className={`inline-block whitespace-nowrap ${
          overflowPx > 0 ? 'missions-auto-marquee' : ''
        } ${className}`}
        style={
          overflowPx > 0
            ? ({
                '--marquee-shift': `-${overflowPx + 6}px`,
                animationDuration: `${durationSec}s`,
              } as React.CSSProperties)
            : undefined
        }
      >
        {children}
      </span>
    </div>
  );
};

const MetallicCloseSvg: React.FC<{ size?: number }> = ({ size = 11 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className="shrink-0 drop-shadow-[0_1px_1px_rgba(255,235,170,0.7)]"
  >
    <path
      d="M5 5L19 19M19 5L5 19"
      stroke="#241201"
      strokeWidth="3.8"
      strokeLinecap="round"
    />
  </svg>
);

export const DiamondAndGeneShopModal: React.FC<
  DiamondAndGeneShopModalProps
> = ({
  lang,
  metaSave,
  initialTab = 'GENE_BUNDLES',
  trialLockedInRun = false,
  onUpdateSave,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ShopTab>(initialTab);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) =>
      translate(key, lang, params),
    [lang]
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  const bankedDiamonds = getBankedDiamonds(metaSave);
  const bankedGenes = metaSave.bankedGenes;
  const geneBundles = getDiamondGeneBundles();
  const rechargeTiers = getDiamondRechargeTiers();

  const handleBuyGeneBundle = (bundle: DiamondGeneBundleConfig) => {
    if (trialLockedInRun) return;
    const res = purchaseGeneBundleWithDiamonds(metaSave, bundle.id);
    if (res.reason === 'INSUFFICIENT_DIAMONDS') {
      soundFX.playWheelDetentTick(0.9);
      setActiveTab('DIAMOND_RECHARGE');
      showToast(t('shop_toast_insufficient_diamonds'));
      return;
    }
    if (!res.purchased) return;
    soundFX.playEvolution();
    onUpdateSave(res.updatedSave, {
      genesAdded: res.genesGranted,
      diamondsDelta: -res.diamondCost,
    });
    showToast(
      t('shop_toast_purchased_genes', {
        cost: res.diamondCost,
        genes: res.genesGranted,
      })
    );
  };

  const handleRechargeDiamondTier = (tier: DiamondRechargeTierConfig) => {
    if (trialLockedInRun) return;
    const res = rechargeDiamonds(metaSave, tier.id);
    if (!res.recharged) return;
    soundFX.playEvolution();
    onUpdateSave(res.updatedSave, {
      diamondsDelta: res.diamondsGranted,
    });
    showToast(
      t('shop_toast_recharged', {
        diamonds: res.diamondsGranted,
      })
    );
  };

  return (
    <div
      data-testid="diamond-gene-shop-modal"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#02070e]/85 backdrop-blur-md p-1.5 sm:p-3 select-none"
      onClick={onClose}
    >
      <style>{`
        @keyframes missionsAutoMarqueeKeyframes {
          0%, 18% { transform: translateX(0); }
          72%, 88% { transform: translateX(var(--marquee-shift, 0px)); }
          100% { transform: translateX(0); }
        }
        .missions-auto-marquee {
          animation-name: missionsAutoMarqueeKeyframes;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
          will-change: transform;
        }
      `}</style>

      {/* Outer Widescreen Deep-Sea Command Console Frame (1:1 Parity with MissionsAndAchievementsModal.tsx) */}
      <div
        className="relative w-[min(98vw,1000px)] h-[min(94dvh,560px)] min-h-[340px] flex flex-col overflow-hidden"
        style={{
          backgroundImage: `url('${MODAL_FRAME_URL}')`,
          backgroundSize: '100% 100%',
          backgroundRepeat: 'no-repeat',
          filter: 'drop-shadow(0 24px 48px rgba(0, 0, 0, 0.94))',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* =========================================================================
         * TOP HEADER ROW: Dedicated Flex Header Zone (Never overlaps interior cards)
         * ========================================================================= */}
        <div className="relative z-30 shrink-0 h-[12.2%] min-h-[36px] max-h-[48px] flex items-center justify-between gap-1.5 px-[4.4%] pt-[1%]">
          {/* Left Balancing Spacer so Center Crest stays dead-center */}
          <div className="w-[70px] sm:w-[88px] shrink-0" aria-hidden="true" />

          {/* Center Slot: Perfectly Centered inside the Top Hexagonal Crest Slot */}
          <div className="pointer-events-none flex-1 min-w-0 flex items-center justify-center px-1 overflow-hidden">
            <div className="w-full max-w-[42%] min-w-[140px] overflow-hidden text-center">
              <AutoMarqueeSpan className="font-display text-[10.5px] sm:text-xs md:text-sm font-bold tracking-[0.14em] uppercase text-[#e6f9ff] drop-shadow-[0_0_8px_rgba(0,240,255,0.55)]">
                {t('shop_modal_title')}
              </AutoMarqueeSpan>
            </div>
          </div>

          {/* Right Slot: Close Button Pinned Inside Top-Right Corner */}
          <button
            type="button"
            data-testid="close-shop-btn"
            aria-label={t('evo_close')}
            onClick={onClose}
            className="shrink-0 flex items-center justify-center gap-1 px-2.5 sm:px-3.5 py-1 text-[10px] sm:text-[11px] font-bold text-[#241201] hover:brightness-110 active:scale-95 transition cursor-pointer whitespace-nowrap"
            style={{
              backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
              backgroundSize: '100% 100%',
              backgroundRepeat: 'no-repeat',
              filter: 'drop-shadow(0 4px 10px rgba(0, 0, 0, 0.85))',
            }}
          >
            <MetallicCloseSvg size={11} />
            <span className="drop-shadow-[0_1px_0_rgba(255,240,185,0.75)]">
              {t('evo_close')}
            </span>
          </button>
        </div>

        {/* =========================================================================
         * MAIN RECESSED VIEWPORT: Single-Row Command Header + Armored Plate Grid
         * ========================================================================= */}
        <div className="relative z-10 flex-1 flex flex-col min-h-0 mx-[4.8%] sm:mx-[5.0%] mt-0.5 overflow-hidden gap-1.5 sm:gap-2">
          {/* 1. Single-Row Integrated Widescreen Command Header (1:1 with Missions modal) */}
          <div className="shrink-0 flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 rounded-md bg-[#061322]/90 border border-[#00f0ff]/25 shadow-[inset_0_1px_0_rgba(0,240,255,0.18)]">
            {/* Left: Depot Crest Badge (Never squeezes neighboring text) */}
            <div className="hidden md:flex items-center gap-2 shrink-0">
              <div
                className="shrink-0 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold text-[#221202] tracking-wide whitespace-nowrap"
                style={{
                  backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                }}
              >
                <span className="drop-shadow-[0_1px_0_rgba(255,240,180,0.65)]">
                  💎 {t('shop_badge_supply_depot')}
                </span>
              </div>
              {toastMsg && (
                <div
                  data-testid="shop-toast-banner"
                  className="max-w-[190px] overflow-hidden text-[10px] sm:text-[11px] text-[#fde047] font-black"
                >
                  <AutoMarqueeSpan>{toastMsg}</AutoMarqueeSpan>
                </div>
              )}
            </div>

            {/* Center: Textured Widescreen Mode Switcher Tabs (CLAIM_BTN_PLATE_URL vs BOUNTY_PLATE_URL) */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                data-testid="shop-tab-gene-bundles"
                onClick={() => {
                  soundFX.playWheelDetentTick(0.5);
                  setActiveTab('GENE_BUNDLES');
                }}
                className={`relative flex items-center justify-center gap-1.5 px-3 sm:px-5 py-1 sm:py-1.5 text-[11px] sm:text-xs tracking-wide transition-transform active:scale-95 cursor-pointer whitespace-nowrap ${
                  activeTab === 'GENE_BUNDLES'
                    ? 'text-[#201202] font-bold scale-[1.01]'
                    : 'text-[#b5d0e0] hover:text-white font-bold opacity-85 hover:opacity-100'
                }`}
                style={{
                  backgroundImage: `url('${
                    activeTab === 'GENE_BUNDLES'
                      ? CLAIM_BTN_PLATE_URL
                      : BOUNTY_PLATE_URL
                  }')`,
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                  filter:
                    activeTab === 'GENE_BUNDLES'
                      ? 'drop-shadow(0 2px 8px rgba(245, 180, 40, 0.38))'
                      : 'none',
                }}
              >
                <img
                  src="/assets/aistudio/emblem_upgrade.webp"
                  alt=""
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain shrink-0"
                  draggable={false}
                />
                <span
                  className={
                    activeTab === 'GENE_BUNDLES'
                      ? 'drop-shadow-[0_1px_0_rgba(255,240,185,0.7)]'
                      : 'drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
                  }
                >
                  {t('shop_tab_gene_bundles')}
                </span>
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-[#092038] text-[#64f5dc] border border-[#2dd4bf]/60 text-[9px] font-mono font-black leading-tight">
                  {geneBundles.length}
                </span>
              </button>

              <button
                type="button"
                data-testid="shop-tab-diamond-recharge"
                onClick={() => {
                  soundFX.playWheelDetentTick(0.5);
                  setActiveTab('DIAMOND_RECHARGE');
                }}
                className={`relative flex items-center justify-center gap-1.5 px-3 sm:px-5 py-1 sm:py-1.5 text-[11px] sm:text-xs tracking-wide transition-transform active:scale-95 cursor-pointer whitespace-nowrap ${
                  activeTab === 'DIAMOND_RECHARGE'
                    ? 'text-[#201202] font-bold scale-[1.01]'
                    : 'text-[#b5d0e0] hover:text-white font-bold opacity-85 hover:opacity-100'
                }`}
                style={{
                  backgroundImage: `url('${
                    activeTab === 'DIAMOND_RECHARGE'
                      ? CLAIM_BTN_PLATE_URL
                      : BOUNTY_PLATE_URL
                  }')`,
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                  filter:
                    activeTab === 'DIAMOND_RECHARGE'
                      ? 'drop-shadow(0 2px 8px rgba(245, 180, 40, 0.38))'
                      : 'none',
                }}
              >
                <img
                  src="/assets/aistudio/emblem_golden.webp"
                  alt=""
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain shrink-0"
                  draggable={false}
                />
                <span
                  className={
                    activeTab === 'DIAMOND_RECHARGE'
                      ? 'drop-shadow-[0_1px_0_rgba(255,240,185,0.7)]'
                      : 'drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
                  }
                >
                  {t('shop_tab_diamond_recharge')}
                </span>
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-[#092038] text-[#67e8f9] border border-[#38bdf8]/60 text-[9px] font-mono font-black leading-tight">
                  {rechargeTiers.length}
                </span>
              </button>
            </div>

            {/* Right: Metallic Currency Readout (Diamonds & Genes) */}
            <div className="shrink-0 flex items-center gap-2 px-2 py-0.5 sm:py-1 rounded bg-[#071524]/90 border border-[#38bdf8]/25">
              <div
                data-testid="shop-balance-diamonds"
                className="flex items-center gap-1 text-[10.5px] sm:text-xs font-mono font-bold text-[#67e8f9]"
              >
                <span className="text-xs leading-none">💎</span>
                <span>{bankedDiamonds.toLocaleString()}</span>
              </div>
              <span className="w-[1px] h-2.5 bg-[#49677d]" />
              <div
                data-testid="shop-balance-genes"
                className="flex items-center gap-1 text-[10.5px] sm:text-xs font-mono font-bold text-[#7ef8df]"
              >
                <UiAtlasIcon iconKey="UI_ICON_GENE" size={13} />
                <span>{bankedGenes.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Mobile Toast Banner (Visible when md header slot is hidden) */}
          {toastMsg && (
            <div
              data-testid="shop-toast-banner-mobile"
              className="md:hidden shrink-0 px-2.5 py-1 rounded bg-[#071524]/95 border border-[#f59e0b]/50 text-[#fde047] text-[10px] font-black text-center truncate"
            >
              {toastMsg}
            </div>
          )}

          {/* 2. Main Tab Deck: Armored Bounty Plates (1:1 with Missions & Achievements cards) */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {activeTab === 'GENE_BUNDLES' ? (
              <div
                data-testid="shop-gene-bundles-grid"
                className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 sm:gap-2 overflow-y-auto pr-0.5 content-start"
              >
                {geneBundles.map((bundle, idx) => {
                  const canAfford = bankedDiamonds >= bundle.diamondCost;
                  const emblemUrl =
                    GENE_BUNDLE_EMBLEM_LIST[
                      idx % GENE_BUNDLE_EMBLEM_LIST.length
                    ];
                  const title = t(bundle.nameKey);
                  const desc = t(bundle.descKey);
                  const valueGaugePct = Math.min(
                    100,
                    Math.round(((idx + 1) / geneBundles.length) * 100)
                  );

                  return (
                    <div
                      key={bundle.id}
                      data-testid={`shop-gene-bundle-${bundle.id}`}
                      onClick={() => handleBuyGeneBundle(bundle)}
                      className="relative min-w-0 flex flex-col justify-between px-[9%] py-[7.5%] min-h-[132px] sm:min-h-[138px] overflow-hidden cursor-pointer group"
                      style={{
                        backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                        backgroundSize: '100% 100%',
                        backgroundRepeat: 'no-repeat',
                      }}
                    >
                      {/* Top Row: 3D Nano Banana Emblem + Full Title + Bonus/Badge Tag */}
                      <div className="relative z-10 w-full min-w-0 flex items-start gap-2">
                        <div className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                          <img
                            src={emblemUrl}
                            alt={title}
                            className="w-full h-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.85)]"
                            draggable={false}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="w-full min-w-0 flex items-center justify-between gap-1.5">
                            <h4 className="min-w-0 flex-1 overflow-hidden text-[10.5px] sm:text-xs font-black text-[#eaf8ff] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] leading-tight">
                              <AutoMarqueeSpan align="start">
                                {title}
                              </AutoMarqueeSpan>
                            </h4>
                            {bundle.badgeKey ? (
                              <span
                                className="shrink-0 px-2 py-0.5 text-[8px] sm:text-[9px] font-black text-[#241201] whitespace-nowrap"
                                style={{
                                  backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                                  backgroundSize: '100% 100%',
                                  backgroundRepeat: 'no-repeat',
                                }}
                              >
                                {t(bundle.badgeKey)}
                              </span>
                            ) : (
                              <span className="shrink-0 px-1.5 py-0.5 rounded-xs bg-[#071524]/90 text-[8.5px] font-mono font-black text-[#67e8f9] whitespace-nowrap">
                                #{idx + 1}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 overflow-hidden text-[9px] sm:text-[10px] font-extrabold text-[#a7d4ed] mt-0.5">
                            <AutoMarqueeSpan align="start">
                              {desc}
                            </AutoMarqueeSpan>
                          </div>
                        </div>
                      </div>

                      {/* Middle Row: Gene Yield & Value Density Gauge Bar (1:1 with Achievement Progress Gauge) */}
                      <div className="relative z-10 w-full min-w-0 my-0.5">
                        <div className="flex items-center justify-between text-[9px] font-mono font-black text-[#7da3bc] mb-0.5 leading-none">
                          <span className="text-[#64f5dc] whitespace-nowrap">
                            +{bundle.genes.toLocaleString()}{' '}
                            {t('shop_balance_genes')}
                          </span>
                          <span
                            className={
                              bundle.bonusPct > 0
                                ? 'text-[#fbd371]'
                                : 'text-[#5eead4]'
                            }
                          >
                            {bundle.bonusPct > 0
                              ? t('shop_bonus_tag_pct', {
                                  pct: bundle.bonusPct,
                                })
                              : '100%'}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-xs bg-[#050d16] overflow-hidden p-[1px]">
                          <div
                            className={`h-full rounded-xs transition-all duration-300 ${
                              canAfford
                                ? 'bg-gradient-to-r from-[#f59e0b] via-[#fde047] to-[#2dd4bf]'
                                : 'bg-gradient-to-r from-[#0284c7] to-[#38bdf8]'
                            }`}
                            style={{ width: `${valueGaugePct}%` }}
                          />
                        </div>
                      </div>

                      {/* Bottom Row: Recessed Gene Grant Readout + Textured Plate CTA Button */}
                      <div
                        className="relative z-10 w-full min-w-0 flex items-center justify-between gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-1 px-2 py-0.5 rounded-xs bg-[#06111d]/90 shrink-0">
                          <UiAtlasIcon iconKey="UI_ICON_GENE" size={11} />
                          <span className="text-[10px] font-mono font-black text-[#64f5dc] whitespace-nowrap">
                            +{bundle.genes.toLocaleString()}
                          </span>
                        </div>

                        <button
                          type="button"
                          data-testid={`buy-gene-bundle-btn-${bundle.id}`}
                          disabled={trialLockedInRun}
                          onClick={() => handleBuyGeneBundle(bundle)}
                          className={`px-2.5 py-1 text-[9.5px] sm:text-[10.5px] font-black tracking-wide active:scale-95 transition-transform cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1 ${
                            canAfford
                              ? 'text-[#241201]'
                              : 'text-[#b5d4e8] hover:text-[#ffd873]'
                          }`}
                          style={{
                            backgroundImage: `url('${
                              canAfford ? CLAIM_BTN_PLATE_URL : BOUNTY_PLATE_URL
                            }')`,
                            backgroundSize: '100% 100%',
                            backgroundRepeat: 'no-repeat',
                            filter: canAfford
                              ? 'drop-shadow(0 0 6px rgba(245, 185, 45, 0.55))'
                              : 'none',
                          }}
                        >
                          <span className="text-[10px] leading-none">💎</span>
                          <span
                            className={
                              canAfford
                                ? 'drop-shadow-[0_1px_0_rgba(255,240,185,0.75)]'
                                : ''
                            }
                          >
                            {t('shop_btn_buy_with_diamonds', {
                              cost: bundle.diamondCost.toLocaleString(),
                            })}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                data-testid="shop-diamond-recharge-grid"
                className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 sm:gap-2 overflow-y-auto pr-0.5 content-start"
              >
                {(() => {
                  const rechargePrefixText = t('shop_btn_recharge_now', {
                    price: '',
                  }).trim();
                  const allPriceLabels = rechargeTiers.map((item) =>
                    t(item.priceKey)
                  );
                  const longestPriceLabel = allPriceLabels.reduce(
                    (longest, cur) =>
                      cur.length > longest.length ? cur : longest,
                    allPriceLabels[0] ?? '¥648'
                  );

                  return rechargeTiers.map((tier, idx) => {
                    const firstDouble = isFirstRechargeAvailable(
                      metaSave,
                      tier.id
                    );
                    const priceLabel = t(tier.priceKey);
                    const title = t(tier.nameKey);
                    const emblemUrl =
                      DIAMOND_TIER_EMBLEM_LIST[
                        idx % DIAMOND_TIER_EMBLEM_LIST.length
                      ];
                    const bonusAmount = firstDouble
                      ? tier.diamonds
                      : tier.bonusDiamonds;
                    const totalGranted = tier.diamonds + bonusAmount;
                    const tierGaugePct = Math.min(
                      100,
                      Math.round(((idx + 1) / rechargeTiers.length) * 100)
                    );

                    return (
                      <div
                        key={tier.id}
                        data-testid={`shop-recharge-tier-${tier.id}`}
                        onClick={() => handleRechargeDiamondTier(tier)}
                        className="relative min-w-0 flex flex-col justify-between px-[9%] py-[7.5%] min-h-[132px] sm:min-h-[138px] overflow-hidden cursor-pointer group"
                        style={{
                          backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                          backgroundSize: '100% 100%',
                          backgroundRepeat: 'no-repeat',
                        }}
                      >
                        {/* Top Row: 3D Nano Banana Emblem + Tier Title + First-Time 2X / Bonus Badge */}
                        <div className="relative z-10 w-full min-w-0 flex items-start gap-2">
                          <div className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                            <img
                              src={emblemUrl}
                              alt={title}
                              className="w-full h-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.85)]"
                              draggable={false}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="w-full min-w-0 flex items-center justify-between gap-1.5">
                              <h4 className="min-w-0 flex-1 overflow-hidden text-[10.5px] sm:text-xs font-black text-[#eaf8ff] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] leading-tight">
                                <AutoMarqueeSpan align="start">
                                  {title}
                                </AutoMarqueeSpan>
                              </h4>
                              {firstDouble ? (
                                <span
                                  className="shrink-0 px-2 py-0.5 text-[8px] sm:text-[9px] font-black text-[#241201] whitespace-nowrap"
                                  style={{
                                    backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                                    backgroundSize: '100% 100%',
                                    backgroundRepeat: 'no-repeat',
                                  }}
                                >
                                  {t('shop_badge_first_2x')}
                                </span>
                              ) : (
                                tier.badgeKey && (
                                  <span className="shrink-0 px-1.5 py-0.5 rounded-xs bg-[#071524]/90 text-[8.5px] font-mono font-black text-[#67e8f9] whitespace-nowrap">
                                    {t(tier.badgeKey)}
                                  </span>
                                )
                              )}
                            </div>
                            <div className="min-w-0 overflow-hidden text-[9px] sm:text-[10px] font-extrabold text-[#a7d4ed] mt-0.5">
                              <AutoMarqueeSpan align="start">
                                {firstDouble
                                  ? t('shop_bonus_diamonds_tag', {
                                      bonus: tier.diamonds.toLocaleString(),
                                    })
                                  : tier.bonusDiamonds > 0
                                  ? t('shop_normal_bonus_diamonds_tag', {
                                      bonus: tier.bonusDiamonds.toLocaleString(),
                                    })
                                  : `${tier.diamonds.toLocaleString()} 💎`}
                              </AutoMarqueeSpan>
                            </div>
                          </div>
                        </div>

                        {/* Middle Row: Base + Bonus Diamond Breakdown & Value Bar */}
                        <div className="relative z-10 w-full min-w-0 my-0.5">
                          <div className="flex items-center justify-between text-[9px] font-mono font-black text-[#7da3bc] mb-0.5 leading-none">
                            <span className="text-[#67e8f9] whitespace-nowrap">
                              💎 {tier.diamonds.toLocaleString()}
                              {bonusAmount > 0
                                ? ` + ${bonusAmount.toLocaleString()}`
                                : ''}
                            </span>
                            <span
                              className={
                                firstDouble ? 'text-[#fbd371]' : 'text-[#5eead4]'
                              }
                            >
                              = {totalGranted.toLocaleString()} 💎
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-xs bg-[#050d16] overflow-hidden p-[1px]">
                            <div
                              className={`h-full rounded-xs transition-all duration-300 ${
                                firstDouble
                                  ? 'bg-gradient-to-r from-[#f59e0b] via-[#fde047] to-[#fef08a]'
                                  : 'bg-gradient-to-r from-[#0284c7] to-[#38bdf8]'
                              }`}
                              style={{ width: `${tierGaugePct}%` }}
                            />
                          </div>
                        </div>

                        {/* Bottom Row: Recessed Total Diamond Readout + Uniform-Width Recharge CTA */}
                        <div
                          className="relative z-10 w-full min-w-0 flex items-center justify-between gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-1 px-2 py-0.5 rounded-xs bg-[#06111d]/90 shrink-0">
                            <span className="text-[10px] leading-none">💎</span>
                            <span className="text-[10px] font-mono font-black text-[#67e8f9] whitespace-nowrap">
                              +{totalGranted.toLocaleString()}
                            </span>
                          </div>

                          <button
                            type="button"
                            data-testid={`recharge-diamond-btn-${tier.id}`}
                            disabled={trialLockedInRun}
                            onClick={() => handleRechargeDiamondTier(tier)}
                            className="inline-grid px-2.5 py-1 text-[9.5px] sm:text-[10.5px] font-black text-[#241201] tracking-wide active:scale-95 transition-transform cursor-pointer whitespace-nowrap shrink-0"
                            style={{
                              backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                              backgroundSize: '100% 100%',
                              backgroundRepeat: 'no-repeat',
                              filter:
                                'drop-shadow(0 0 6px rgba(245, 185, 45, 0.55))',
                            }}
                          >
                            {/* Invisible template sized to the longest tier price across all 6 cards */}
                            <span
                              aria-hidden="true"
                              className="col-start-1 row-start-1 invisible pointer-events-none select-none flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <span className="text-left shrink-0">
                                {rechargePrefixText}
                              </span>
                              <span className="font-mono">
                                {longestPriceLabel}
                              </span>
                            </span>

                            {/* Visible content: prefix text left-aligned, price centered in remaining space */}
                            <span className="col-start-1 row-start-1 w-full flex items-center gap-1.5 whitespace-nowrap drop-shadow-[0_1px_0_rgba(255,240,185,0.75)]">
                              <span className="text-left shrink-0">
                                {rechargePrefixText}
                              </span>
                              <span className="flex-1 text-center font-mono">
                                {priceLabel}
                              </span>
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Bezel Height Spacer (Relative to modal height, never width — 1:1 with Missions modal) */}
        <div
          className="shrink-0 h-[6.2%] min-h-[12px] max-h-[24px]"
          aria-hidden="true"
        />
      </div>
    </div>
  );
};
