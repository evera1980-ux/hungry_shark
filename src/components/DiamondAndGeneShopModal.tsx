import React, { useCallback, useState } from 'react';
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

const MODAL_FRAME_URL = '/assets/aistudio/missions_ui_modal_frame@3x.webp';
const BOUNTY_PLATE_URL =
  '/assets/aistudio/missions_ui_bounty_card_plate@3x.webp';
const CLAIM_BTN_PLATE_URL =
  '/assets/aistudio/missions_ui_claim_button_plate@3x.webp';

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
      className="fixed inset-0 z-[55] flex items-center justify-center bg-[#02070e]/88 backdrop-blur-md p-1 sm:p-2.5 overflow-hidden select-none"
      onClick={onClose}
    >
      <div
        className="relative w-[min(99vw,1060px)] h-[min(96dvh,590px)] min-h-[340px] flex flex-col overflow-hidden"
        style={{
          backgroundImage: `url('${MODAL_FRAME_URL}')`,
          backgroundSize: '100% 100%',
          backgroundRepeat: 'no-repeat',
          filter: 'drop-shadow(0 24px 48px rgba(0, 0, 0, 0.94))',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Row */}
        <div className="relative z-30 shrink-0 h-[12.6%] min-h-[38px] max-h-[50px] flex items-center justify-between gap-1.5 px-[4.4%] pt-[1%]">
          {/* Left Slot: Live Diamonds & Genes Balance */}
          <div className="shrink-0 flex items-center gap-1.5 sm:gap-2">
            <div
              data-testid="shop-balance-diamonds"
              className="px-2 sm:px-3 py-1 rounded-md bg-[#05182d]/95 border border-[#38bdf8]/45 flex items-center gap-1 shadow-[inset_0_1px_6px_rgba(56,189,248,0.2)]"
            >
              <span className="text-xs sm:text-sm leading-none">💎</span>
              <span className="text-[9.5px] sm:text-xs font-mono font-black text-[#67e8f9]">
                {bankedDiamonds.toLocaleString()}
              </span>
            </div>

            <div
              data-testid="shop-balance-genes"
              className="px-2 sm:px-3 py-1 rounded-md bg-[#05182d]/95 border border-[#34d399]/45 flex items-center gap-1 shadow-[inset_0_1px_6px_rgba(52,211,153,0.2)]"
            >
              <UiAtlasIcon iconKey="UI_ICON_GENE" size={13} />
              <span className="text-[9.5px] sm:text-xs font-mono font-black text-[#6ee7b7]">
                {bankedGenes.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Center Slot: Title & Subtitle */}
          <div className="pointer-events-none flex-1 min-w-0 flex flex-col items-center justify-center px-1 overflow-hidden">
            <span className="font-display text-[10px] sm:text-xs md:text-sm font-bold tracking-[0.08em] uppercase text-[#e6f9ff] drop-shadow-[0_0_8px_rgba(0,240,255,0.55)] whitespace-nowrap truncate max-w-full leading-tight">
              {t('shop_modal_title')}
            </span>
            <span className="text-[8px] sm:text-[9.5px] font-sans font-semibold text-[#7ee8fa] whitespace-nowrap truncate max-w-full leading-none mt-0.5">
              {t('shop_modal_subtitle')}
            </span>
          </div>

          {/* Right Slot: Close Button */}
          <button
            type="button"
            data-testid="close-shop-btn"
            aria-label={t('evo_close')}
            onClick={onClose}
            className="shrink-0 flex items-center justify-center gap-1 px-2.5 sm:px-4 py-1 sm:py-1.5 text-[9.5px] sm:text-[11px] font-bold text-[#241201] hover:brightness-110 active:scale-95 transition cursor-pointer whitespace-nowrap"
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

        {/* Main Recessed Viewport */}
        <div className="relative z-10 flex-1 flex flex-col min-h-0 mx-[4.6%] sm:mx-[4.8%] mt-0.5 overflow-hidden gap-2">
          {/* Two-Tab Switcher Bar: Gene Supply Depot vs Diamond Recharge */}
          <div className="shrink-0 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                data-testid="shop-tab-gene-bundles"
                onClick={() => {
                  soundFX.playWheelDetentTick(0.5);
                  setActiveTab('GENE_BUNDLES');
                }}
                className={`px-3 sm:px-4 py-1.5 rounded-md font-display font-black text-[10px] sm:text-xs flex items-center gap-1.5 border transition cursor-pointer ${
                  activeTab === 'GENE_BUNDLES'
                    ? 'bg-gradient-to-b from-[#0b4f44] to-[#052923] border-[#34d399] text-[#a7f3d0] shadow-[0_0_12px_rgba(52,211,153,0.4)]'
                    : 'bg-[#061526]/90 border-[#1e3a56] text-[#7ca1be] hover:text-[#d8f3ff]'
                }`}
              >
                <UiAtlasIcon iconKey="UI_ICON_GENE" size={14} />
                <span>{t('shop_tab_gene_bundles')}</span>
              </button>

              <button
                type="button"
                data-testid="shop-tab-diamond-recharge"
                onClick={() => {
                  soundFX.playWheelDetentTick(0.5);
                  setActiveTab('DIAMOND_RECHARGE');
                }}
                className={`px-3 sm:px-4 py-1.5 rounded-md font-display font-black text-[10px] sm:text-xs flex items-center gap-1.5 border transition cursor-pointer ${
                  activeTab === 'DIAMOND_RECHARGE'
                    ? 'bg-gradient-to-b from-[#0c4a6e] to-[#062438] border-[#38bdf8] text-[#bae6fd] shadow-[0_0_12px_rgba(56,189,248,0.4)]'
                    : 'bg-[#061526]/90 border-[#1e3a56] text-[#7ca1be] hover:text-[#d8f3ff]'
                }`}
              >
                <span className="text-xs sm:text-sm leading-none">💎</span>
                <span>{t('shop_tab_diamond_recharge')}</span>
              </button>
            </div>

            {toastMsg && (
              <div
                data-testid="shop-toast-banner"
                className="px-3 py-1 rounded-md bg-[#072238]/95 border border-[#38bdf8]/65 text-[#a5f3fc] text-[9.5px] sm:text-xs font-bold shadow-[0_0_12px_rgba(34,211,238,0.35)] truncate"
              >
                {toastMsg}
              </div>
            )}
          </div>

          {/* Tab Content Grid */}
          {activeTab === 'GENE_BUNDLES' ? (
            <div
              data-testid="shop-gene-bundles-grid"
              className="flex-1 min-h-0 overflow-y-auto pr-0.5 grid grid-cols-1 min-[460px]:grid-cols-2 lg:grid-cols-3 gap-2.5 content-start pb-2"
            >
              {geneBundles.map((bundle) => {
                const canAfford = bankedDiamonds >= bundle.diamondCost;
                return (
                  <div
                    key={bundle.id}
                    data-testid={`shop-gene-bundle-${bundle.id}`}
                    className="relative rounded-lg bg-gradient-to-b from-[#092038]/96 to-[#040f1d]/98 border border-[#34d399]/40 p-2.5 sm:p-3 flex flex-col justify-between gap-2 shadow-[inset_0_1px_12px_rgba(52,211,153,0.12)]"
                  >
                    {/* Top Row: Bundle Title + Optional Value Tag */}
                    <div className="flex items-start justify-between gap-1.5">
                      <div>
                        <h4 className="font-display font-black text-xs sm:text-sm text-[#e6f9ff] leading-tight">
                          {t(bundle.nameKey)}
                        </h4>
                        <p className="text-[9.5px] sm:text-[10.5px] text-[#8ab4cc] mt-0.5 leading-snug">
                          {t(bundle.descKey)}
                        </p>
                      </div>
                      {bundle.badgeKey && (
                        <span className="shrink-0 px-1.5 py-0.5 rounded bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-black text-[8.5px] sm:text-[9.5px] uppercase shadow">
                          {t(bundle.badgeKey)}
                        </span>
                      )}
                    </div>

                    {/* Center Row: Gene Amount Showcase */}
                    <div className="py-2 px-3 rounded-md bg-[#030b16]/90 border border-[#34d399]/25 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <UiAtlasIcon iconKey="UI_ICON_GENE" size={24} />
                        <div>
                          <div className="font-mono font-black text-sm sm:text-base text-[#6ee7b7] leading-none">
                            +{bundle.genes.toLocaleString()}{' '}
                            {t('shop_balance_genes')}
                          </div>
                          {bundle.bonusPct > 0 && (
                            <div className="text-[9px] sm:text-[10px] font-mono font-bold text-[#fcd34d] mt-0.5 leading-none">
                              {t('shop_bonus_tag_pct', { pct: bundle.bonusPct })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Bottom Action Button */}
                    <button
                      type="button"
                      data-testid={`buy-gene-bundle-btn-${bundle.id}`}
                      disabled={trialLockedInRun}
                      onClick={() => handleBuyGeneBundle(bundle)}
                      className={`w-full py-1.5 px-3 rounded-md font-display font-black text-[10.5px] sm:text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        canAfford
                          ? 'bg-gradient-to-b from-[#10b981] to-[#047857] border border-[#6ee7b7] text-[#022c22] shadow-[0_0_12px_rgba(16,185,129,0.4)] hover:brightness-110 active:scale-95'
                          : 'bg-gradient-to-b from-[#1e293b] to-[#0f172a] border border-[#38bdf8]/45 text-[#bae6fd] hover:brightness-110 active:scale-95'
                      }`}
                    >
                      <span>💎</span>
                      <span>
                        {t('shop_btn_buy_with_diamonds', {
                          cost: bundle.diamondCost.toLocaleString(),
                        })}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div
              data-testid="shop-diamond-recharge-grid"
              className="flex-1 min-h-0 overflow-y-auto pr-0.5 grid grid-cols-2 lg:grid-cols-3 gap-2.5 content-start pb-2"
            >
              {rechargeTiers.map((tier) => {
                const firstDouble = isFirstRechargeAvailable(metaSave, tier.id);
                const priceLabel = t(tier.priceKey);
                return (
                  <div
                    key={tier.id}
                    data-testid={`shop-recharge-tier-${tier.id}`}
                    className="relative rounded-lg bg-gradient-to-b from-[#0a233d]/96 to-[#04101f]/98 border border-[#38bdf8]/45 p-2.5 sm:p-3 flex flex-col justify-between gap-2 shadow-[inset_0_1px_12px_rgba(56,189,248,0.15)]"
                  >
                    {/* Top Row: Title + First-Time 2X or Value Tag */}
                    <div className="flex items-start justify-between gap-1">
                      <h4 className="font-display font-black text-xs sm:text-sm text-[#e6f9ff] leading-tight">
                        {t(tier.nameKey)}
                      </h4>
                      {firstDouble ? (
                        <span className="shrink-0 px-1.5 py-0.5 rounded bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-[8.5px] sm:text-[9.5px] shadow">
                          {t('shop_badge_first_2x')}
                        </span>
                      ) : (
                        tier.badgeKey && (
                          <span className="shrink-0 px-1.5 py-0.5 rounded bg-[#0c4a6e] border border-[#38bdf8]/50 text-[#7dd3fc] font-bold text-[8.5px] sm:text-[9.5px]">
                            {t(tier.badgeKey)}
                          </span>
                        )
                      )}
                    </div>

                    {/* Center Row: Diamond Amount */}
                    <div className="py-2 px-2.5 rounded-md bg-[#030b16]/90 border border-[#38bdf8]/25 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xl sm:text-2xl leading-none drop-shadow-[0_0_8px_rgba(56,189,248,0.65)]">
                          💎
                        </span>
                        <div>
                          <div className="font-mono font-black text-sm sm:text-base text-[#67e8f9] leading-none">
                            {tier.diamonds.toLocaleString()} 💎
                          </div>
                          <div className="text-[9px] sm:text-[10px] font-mono font-bold text-[#fde047] mt-0.5 leading-none">
                            {firstDouble
                              ? t('shop_bonus_diamonds_tag', {
                                  bonus: tier.diamonds.toLocaleString(),
                                })
                              : tier.bonusDiamonds > 0
                              ? t('shop_normal_bonus_diamonds_tag', {
                                  bonus: tier.bonusDiamonds.toLocaleString(),
                                })
                              : `${tier.diamonds.toLocaleString()} 💎`}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Recharge Button */}
                    <button
                      type="button"
                      data-testid={`recharge-diamond-btn-${tier.id}`}
                      disabled={trialLockedInRun}
                      onClick={() => handleRechargeDiamondTier(tier)}
                      className="w-full py-1.5 px-3 rounded-md font-display font-black text-[10.5px] sm:text-xs text-[#241201] flex items-center justify-center gap-1 hover:brightness-110 active:scale-95 transition cursor-pointer"
                      style={{
                        backgroundImage: `url('${
                          firstDouble ? CLAIM_BTN_PLATE_URL : BOUNTY_PLATE_URL
                        }')`,
                        backgroundSize: '100% 100%',
                        backgroundRepeat: 'no-repeat',
                        color: firstDouble ? '#241201' : '#e6f9ff',
                      }}
                    >
                      <span>{priceLabel}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Bezel Spacer */}
        <div
          className="shrink-0 h-[6.2%] min-h-[12px] max-h-[24px]"
          aria-hidden="true"
        />
      </div>
    </div>
  );
};
