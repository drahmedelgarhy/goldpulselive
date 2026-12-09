import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Info,
  Loader2,
  Minus,
  PlayCircle,
  RefreshCw,
  Share2,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useAppConfig, useTheme } from '../../providers/AppConfigProvider';
import { admobService } from '../../services/admobService';
import { googlePlayBillingService } from '../../services/googlePlayBillingService';
import { nativeMobileService } from '../../services/nativeMobileService';
import {
  fetchGoldDirectionAnalysisSnapshot,
  type GoldDirectionAnalysisSnapshot,
} from '../../services/goldDirectionAnalysisService';
import { PremiumUpgradeBanner } from '../premium/PremiumUpgradeBanner';

export interface GoldDirectionAnalysisResultCardProps {
  snapshot: GoldDirectionAnalysisSnapshot;
  onRefresh?: () => void;
  refreshing?: boolean;
  compact?: boolean;
  className?: string;
}

/**
 * Institutional Gold Direction Analysis Card — displays an immutable frozen Snapshot
 * computed from the genuine GoldPulse Live multi-timeframe engine + high-res PNG Export & Share.
 */
export const GoldDirectionAnalysisResultCard: React.FC<GoldDirectionAnalysisResultCardProps> = ({
  snapshot,
  onRefresh,
  refreshing = false,
  compact = false,
  className = '',
}) => {
  const { language } = useAppConfig();
  const { resolvedTheme } = useTheme();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';

  const [exportBusy, setExportBusy] = useState<'download' | 'share' | null>(null);
  const [previewPngDataUrl, setPreviewPngDataUrl] = useState<string | null>(null);
  const [exportFeedback, setExportFeedback] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);

  const handleDownload = async () => {
    if (exportBusy) return;
    setExportBusy('download');
    setExportFeedback(null);
    try {
      const { downloadGoldAnalysisImage } = await import('../../utils/goldAnalysisImageExporter');
      const rendered = await downloadGoldAnalysisImage(snapshot, isAr ? 'ar' : 'en');
      if (rendered.deliveryMode === 'webview-preview') {
        setPreviewPngDataUrl(rendered.dataUrl);
        setExportFeedback({
          tone: 'ok',
          text: isAr
            ? 'تم تجهيز صورة التحليل (1080×1350 PNG) — اضغط مطولاً على الصورة بالأسفل أو استخدم زر المشاركة لحفظها.'
            : 'Analysis image (1080×1350 PNG) ready — long-press the preview below or tap Share to save.',
        });
      } else {
        setExportFeedback({
          tone: 'ok',
          text: isAr
            ? `تم تنزيل صورة التحليل (${rendered.width}×${rendered.height} PNG)`
            : `Downloaded analysis image (${rendered.width}×${rendered.height} PNG)`,
        });
      }
    } catch {
      setExportFeedback({
        tone: 'err',
        text: isAr
          ? 'تعذر إنشاء صورة التحليل. يرجى المحاولة مجدداً.'
          : 'Could not generate the analysis image. Please try again.',
      });
    } finally {
      setExportBusy(null);
    }
  };

  const handleShare = async () => {
    if (exportBusy) return;
    setExportBusy('share');
    setExportFeedback(null);
    try {
      const { shareGoldAnalysisImage } = await import('../../utils/goldAnalysisImageExporter');
      const res = await shareGoldAnalysisImage(snapshot, isAr ? 'ar' : 'en');
      if (res.method !== 'cancelled') {
        setExportFeedback({
          tone: res.ok ? 'ok' : 'err',
          text: isAr ? res.messageAr : res.messageEn,
        });
      }
    } catch {
      setExportFeedback({
        tone: 'err',
        text: isAr
          ? 'تعذر مشاركة التحليل حالياً. جرب تنزيل الصورة مباشرة.'
          : 'Could not share right now. Try downloading the image directly.',
      });
    } finally {
      setExportBusy(null);
    }
  };

  const surfaceCls = isLight
    ? 'bg-[#FFFDF8] border-[#E4D9C3] text-[#171614]'
    : 'bg-[#0C0D12] border-white/10 text-[#F5F6F8]';
  const innerTileCls = isLight
    ? 'bg-[#F6F0E4] border-[#E4D9C3]'
    : 'bg-[#111219] border-white/[0.08]';
  const mutedCls = isLight ? 'text-[#5D5A54]' : 'text-[#9EA4B0]';

  const dirAccent =
    snapshot.direction === 'bullish'
      ? {
          text: 'text-emerald-400',
          bar: 'bg-emerald-400',
          badge: 'bg-emerald-500/12 border-emerald-500/35 text-emerald-400',
          Icon: ArrowUpRight,
        }
      : snapshot.direction === 'bearish'
        ? {
            text: 'text-rose-400',
            bar: 'bg-rose-400',
            badge: 'bg-rose-500/12 border-rose-500/35 text-rose-400',
            Icon: ArrowDownRight,
          }
        : snapshot.direction === 'neutral'
          ? {
              text: 'text-[#DFBE6F]',
              bar: 'bg-[#C9A24B]',
              badge: 'bg-[#C9A24B]/12 border-[#C9A24B]/35 text-[#DFBE6F]',
              Icon: Minus,
            }
          : {
              text: mutedCls,
              bar: 'bg-[#6B7280]',
              badge: 'bg-white/5 border-white/15 text-[#9EA4B0]',
              Icon: AlertCircle,
            };

  const DirIcon = dirAccent.Icon;
  const formattedTime = (() => {
    try {
      return new Date(snapshot.computedAt).toLocaleString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return snapshot.computedAt;
    }
  })();

  const reasons = isAr ? snapshot.technicalReasonsAr : snapshot.technicalReasonsEn;

  return (
    <section
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="gold-direction-analysis-result"
      data-snapshot-id={snapshot.snapshotId}
      className={`w-full rounded-[20px] border overflow-hidden ${surfaceCls} ${
        compact ? 'p-4 space-y-3.5' : 'p-5 sm:p-6 space-y-4'
      } ${className}`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-current/10">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#C9A24B]/12 border border-[#C9A24B]/30 flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4 text-[#DFBE6F]" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black leading-tight truncate">
              {isAr ? 'تحليل اتجاه الذهب (XAU/USD)' : 'Gold Direction Analysis (XAU/USD)'}
            </h3>
            <div className={`flex flex-wrap items-center gap-2 text-[11px] mt-0.5 ${mutedCls}`}>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 shrink-0" />
                <span>{formattedTime}</span>
              </span>
              {snapshot.spotPriceUsd !== null && (
                <span className="font-mono font-bold text-[#DFBE6F]" dir="ltr">
                  ${snapshot.spotPriceUsd.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              )}
            </div>
          </div>
        </div>

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-current/15 text-[11px] font-bold hover:border-[#C9A24B]/50 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Refresh'}</span>
          </button>
        )}
      </div>

      {/* Insufficient Data Honest State */}
      {snapshot.insufficientData ? (
        <div
          data-testid="gold-direction-insufficient"
          className={`rounded-2xl border p-4 space-y-2 ${innerTileCls}`}
        >
          <div className="flex items-center gap-2 text-sm font-black text-[#DFBE6F]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'بيانات غير كافية' : 'Insufficient Data'}</span>
          </div>
          <p className={`text-xs leading-relaxed ${mutedCls}`}>
            {isAr
              ? snapshot.insufficientReasonAr ||
                'لا تتوفر بيانات شموع حية كافية حالياً لإصدار قراءة فنية موثوقة.'
              : snapshot.insufficientReasonEn ||
                'Insufficient live market candle data is currently available for a reliable technical readout.'}
          </p>
        </div>
      ) : (
        <>
          {/* Primary Direction + Indicator Alignment Strength Card */}
          <div className={`rounded-2xl border p-4 space-y-3 ${innerTileCls}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <span className={`text-[11px] font-bold block ${mutedCls}`}>
                  {isAr ? 'الاتجاه الفني العام' : 'Primary Technical Direction'}
                </span>
                <div className="flex items-center gap-2">
                  <span
                    data-testid="gold-direction-label"
                    className={`text-2xl sm:text-3xl font-black leading-none ${dirAccent.text}`}
                  >
                    {isAr ? snapshot.directionLabelAr : snapshot.directionLabelEn}
                  </span>
                  <span
                    className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border ${dirAccent.badge}`}
                  >
                    <DirIcon className="w-4 h-4" />
                  </span>
                </div>
              </div>

              <div className={isAr ? 'text-left' : 'text-right'}>
                <span className={`text-[11px] font-bold block ${mutedCls}`}>
                  {isAr ? 'قوة توافق المؤشرات الفنية' : 'Technical Indicator Alignment'}
                </span>
                <span
                  data-testid="gold-direction-alignment"
                  className="text-2xl sm:text-3xl font-black font-mono tabular-nums leading-none"
                  dir="ltr"
                >
                  {snapshot.alignmentPercent !== null ? `${snapshot.alignmentPercent}%` : '—'}
                </span>
              </div>
            </div>

            {/* Alignment Bar */}
            <div className="w-full h-2 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${dirAccent.bar}`}
                style={{ width: `${Math.max(8, Math.min(100, snapshot.alignmentPercent ?? 0))}%` }}
              />
            </div>

            {/* Explicit Honest Definition of Percentage */}
            <div className={`flex items-start gap-1.5 text-[11px] leading-relaxed ${mutedCls}`}>
              <Info className="w-3.5 h-3.5 text-[#C9A24B] shrink-0 mt-0.5" />
              <span>
                {isAr ? snapshot.alignmentDefinitionAr : snapshot.alignmentDefinitionEn}
              </span>
            </div>

            {/* Key Anchor Levels (S1 / Pivot / R1) */}
            {(snapshot.support1 !== null || snapshot.pivot !== null || snapshot.resistance1 !== null) && (
              <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-current/10 text-center">
                <div className="rounded-xl bg-black/20 px-2 py-1.5">
                  <span className={`text-[10px] font-bold block ${mutedCls}`}>
                    {isAr ? 'دعم S1' : 'Support S1'}
                  </span>
                  <span className="text-xs font-mono font-black text-emerald-400" dir="ltr">
                    {snapshot.support1 !== null ? `$${snapshot.support1.toFixed(2)}` : '—'}
                  </span>
                </div>
                <div className="rounded-xl bg-black/20 px-2 py-1.5">
                  <span className={`text-[10px] font-bold block ${mutedCls}`}>
                    {isAr ? 'الارتكاز Pivot' : 'Pivot'}
                  </span>
                  <span className="text-xs font-mono font-black text-[#DFBE6F]" dir="ltr">
                    {snapshot.pivot !== null ? `$${snapshot.pivot.toFixed(2)}` : '—'}
                  </span>
                </div>
                <div className="rounded-xl bg-black/20 px-2 py-1.5">
                  <span className={`text-[10px] font-bold block ${mutedCls}`}>
                    {isAr ? 'مقاومة R1' : 'Resist. R1'}
                  </span>
                  <span className="text-xs font-mono font-black text-rose-400" dir="ltr">
                    {snapshot.resistance1 !== null ? `$${snapshot.resistance1.toFixed(2)}` : '—'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {snapshot.marketClosedWeekend && (
            <div className="rounded-xl border border-[#C9A24B]/30 bg-[#C9A24B]/8 px-3 py-2 text-[11px] text-[#DFBE6F] font-semibold">
              {isAr
                ? 'السوق العالمي مغلق لعطلة نهاية الأسبوع — القراءة تعكس آخر إغلاق رسمي للشموع.'
                : 'Global spot market is closed for the weekend — readings reflect the latest official market close.'}
            </div>
          )}

          {/* Multi-Timeframe Summary Breakdown */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-black text-[#DFBE6F]">
                {isAr ? 'ملخص الأطر الزمنية' : 'Multi-Timeframe Summary'}
              </h4>
              <span className={`text-[10.5px] font-semibold ${mutedCls}`}>
                {isAr ? 'يدعم / يعارض / محايد' : 'Supports / Opposes / Neutral'}
              </span>
            </div>

            <div className="divide-y divide-current/10 rounded-2xl border border-current/10 overflow-hidden">
              {snapshot.timeframes.map((tf) => {
                const relCls =
                  tf.relationToPrimary === 'supports'
                    ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-400'
                    : tf.relationToPrimary === 'opposes'
                      ? 'bg-rose-500/12 border-rose-500/30 text-rose-400'
                      : tf.relationToPrimary === 'neutral'
                        ? 'bg-[#C9A24B]/12 border-[#C9A24B]/30 text-[#DFBE6F]'
                        : 'bg-white/5 border-white/15 text-[#8A8F99]';
                const tfDirCls =
                  tf.direction === 'bullish'
                    ? 'text-emerald-400'
                    : tf.direction === 'bearish'
                      ? 'text-rose-400'
                      : tf.direction === 'neutral'
                        ? 'text-[#DFBE6F]'
                        : mutedCls;

                return (
                  <div
                    key={tf.code}
                    data-testid={`gold-tf-${tf.code}`}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 text-xs ${innerTileCls} border-0`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] font-black px-2 py-0.5 rounded-md bg-white/[0.06] border border-current/10 shrink-0">
                        {tf.code}
                      </span>
                      <span className="font-bold truncate">
                        {isAr ? tf.labelAr.replace(/\s*\([^)]+\)/, '') : tf.labelEn.replace(/\s*\([^)]+\)/, '')}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`font-extrabold text-[11.5px] ${tfDirCls}`}>
                        {isAr ? tf.directionLabelAr : tf.directionLabelEn}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold whitespace-nowrap ${relCls}`}
                      >
                        {isAr ? tf.relationLabelAr : tf.relationLabelEn}
                      </span>
                      <span className={`font-mono text-[11px] font-bold w-9 text-end ${mutedCls}`} dir="ltr">
                        {tf.alignmentPercent !== null ? `${tf.alignmentPercent}%` : '—'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Technical Reasons Summary */}
          {reasons.length > 0 && (
            <div className={`rounded-2xl border p-3.5 space-y-2 ${innerTileCls}`}>
              <h4 className="text-xs font-black text-[#DFBE6F]">
                {isAr ? 'ملخص الأسباب الفنية' : 'Technical Reasons Summary'}
              </h4>
              <ul className="space-y-1.5">
                {reasons.slice(0, 3).map((reason, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-[11.5px] leading-relaxed"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#C9A24B] shrink-0 mt-0.5" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      {/* Mandatory Action Buttons: Download Original High-Res PNG & Share Analysis */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          data-testid="download-gold-analysis-image-btn"
          onClick={() => void handleDownload()}
          disabled={exportBusy !== null}
          className="h-11 px-4 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
        >
          {exportBusy === 'download' ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : (
            <Download className="w-4 h-4 shrink-0" />
          )}
          <span>{isAr ? 'تنزيل صورة التحليل' : 'Download Analysis Image'}</span>
        </button>

        <button
          type="button"
          data-testid="share-gold-analysis-image-btn"
          onClick={() => void handleShare()}
          disabled={exportBusy !== null}
          className="h-11 px-4 rounded-xl bg-[#14161F] hover:bg-[#1B1E2A] border border-[#C9A24B]/40 text-[#F5F6F8] font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
        >
          {exportBusy === 'share' ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : (
            <Share2 className="w-4 h-4 text-[#DFBE6F] shrink-0" />
          )}
          <span>{isAr ? 'مشاركة التحليل' : 'Share Analysis'}</span>
        </button>
      </div>

      {exportFeedback && (
        <div
          role="status"
          data-testid="gold-analysis-export-feedback"
          className={`rounded-xl px-3 py-2 text-[11.5px] font-bold border ${
            exportFeedback.tone === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          {exportFeedback.text}
        </div>
      )}

      {previewPngDataUrl && (
        <div className="rounded-2xl border border-[#C9A24B]/35 bg-[#08090D] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#DFBE6F]">
            <span>{isAr ? 'معاينة صورة التحليل (1080×1350 PNG)' : 'Analysis PNG Preview (1080×1350)'}</span>
            <button
              type="button"
              onClick={() => setPreviewPngDataUrl(null)}
              className="px-2 py-0.5 rounded-lg bg-white/10 text-[#F5F6F8] cursor-pointer"
            >
              {isAr ? 'إغلاق' : 'Close'}
            </button>
          </div>
          <img
            src={previewPngDataUrl}
            alt={isAr ? 'تحليل اتجاه الذهب GoldPulse Live' : 'GoldPulse Live Gold Direction Analysis'}
            className="w-full max-w-[340px] mx-auto rounded-xl border border-white/10 shadow-lg"
          />
        </div>
      )}
    </section>
  );
};

export interface RewardedGoldDirectionCardProps {
  compact?: boolean;
  onOpenTechnicalAnalysis?: () => void;
  className?: string;
}

/**
 * Homepage Single-Video Rewarded Ad Widget for Gold Direction Analysis.
 * - Replaces the old 5-video Token widget on Homepage ONLY (5-video system remains untouched in AI Chart Analyst).
 * - Mandatory CTA text: «شاهد فيديو لمعرفة تحليل اتجاه الذهب».
 * - Unlocks analysis ONLY after genuine SDK completion event (shown && completed + single-use server claim)
 *   OR paid Ad-Free entitlement.
 * - Never fakes a video or countdown on web if no real Rewarded Web SDK is configured.
 */
export const RewardedGoldDirectionCard: React.FC<RewardedGoldDirectionCardProps> = ({
  compact = false,
  onOpenTechnicalAnalysis,
  className = '',
}) => {
  const { language } = useAppConfig();
  const { resolvedTheme } = useTheme();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';

  const isNativeAndroid = (() => {
    try {
      return (Capacitor.isNativePlatform() || nativeMobileService.isNativeCapacitor()) &&
        admobService.isSupportedNative();
    } catch {
      return false;
    }
  })();

  const checkPremiumOrAdFree = () => {
    const ent = googlePlayBillingService.getCachedEntitlements();
    return Boolean(ent.isPremium || ent.hasGoldDirectionAccess || ent.no_ads || admobService.isAdFreeEntitled());
  };

  const [isAdFree, setIsAdFree] = useState<boolean>(() => checkPremiumOrAdFree());
  const [status, setStatus] = useState<'locked' | 'watching' | 'loading-analysis' | 'unlocked'>('locked');
  const [snapshot, setSnapshot] = useState<GoldDirectionAnalysisSnapshot | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'info' | 'err'; text: string } | null>(null);
  const [webFallbackOpen, setWebFallbackOpen] = useState(false);
  const cardSectionRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const syncEnt = () => {
      setIsAdFree(checkPremiumOrAdFree());
    };
    const u1 = googlePlayBillingService.subscribe(syncEnt);
    const u2 = admobService.subscribe(syncEnt);
    return () => {
      u1();
      u2();
    };
  }, []);

  // Strictly On-Demand Rewarded Ad Policy:
  // NEVER preload Rewarded Video on cold start, mount, or passive IntersectionObserver scroll!
  // Native showRewardedVideo loads on-demand when the user explicitly taps the Watch Video CTA button,
  // preventing 99%+ unshown matched-request waste.

  const loadAndShowSnapshot = async (forceRefresh = false) => {
    setStatus('loading-analysis');
    const snap = await fetchGoldDirectionAnalysisSnapshot(forceRefresh);
    setSnapshot(snap);
    setStatus('unlocked');
  };

  const handleWatchSingleVideo = async () => {
    if (status === 'watching' || status === 'loading-analysis') return;
    setFeedback(null);

    // Paid Ad-Free users get instant access without ads
    if (isAdFree) {
      await loadAndShowSnapshot(false);
      return;
    }

    // 1. Native Android: Genuine AdMob Rewarded Video SDK (1 completed video -> single-use claim -> live analysis)
    if (isNativeAndroid) {
      setStatus('watching');
      const res = await admobService.watchSingleRewardedVideoForGoldAnalysis();
      if (!res.ok || !res.shown || !res.completed || !res.unlocked) {
        setStatus('locked');
        setFeedback({
          tone: 'err',
          text:
            res.message ||
            (isAr
              ? 'لم يكتمل الفيديو الإعلاني — لا يمكن عرض التحليل قبل إكمال المشاهدة.'
              : 'Rewarded video was not completed — analysis remains locked.'),
        });
        return;
      }
      await loadAndShowSnapshot(true);
      return;
    }

    // 2. Web Environment: NEVER fake a video or unlock fraudulently on button click.
    // Check if genuine Google Publisher Tag Web Rewarded slot is configured in environment; otherwise show honest disclosure + direct Technical Analysis link.
    const gptRewardedUnit = (import.meta as any)?.env?.VITE_GPT_REWARDED_AD_UNIT;
    const googletag = typeof window !== 'undefined' ? (window as any).googletag : null;
    if (gptRewardedUnit && googletag?.cmd) {
      setStatus('watching');
      try {
        const granted = await new Promise<boolean>((resolve) => {
          let settled = false;
          let slotRef: any = null;
          let onReady: ((evt: any) => void) | null = null;
          let onGranted: (() => void) | null = null;
          let onClosed: (() => void) | null = null;
          const finish = (ok: boolean) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timeoutId);
            try {
              const pubads = googletag.pubads?.();
              if (pubads && typeof pubads.removeEventListener === 'function') {
                if (onReady) pubads.removeEventListener('rewardedSlotReady', onReady);
                if (onGranted) pubads.removeEventListener('rewardedSlotGranted', onGranted);
                if (onClosed) pubads.removeEventListener('rewardedSlotClosed', onClosed);
              }
              if (slotRef && typeof googletag.destroySlots === 'function') {
                googletag.destroySlots([slotRef]);
              }
            } catch {}
            resolve(ok);
          };
          const timeoutId = window.setTimeout(() => finish(false), 15_000);
          googletag.cmd.push(() => {
            try {
              const slot = googletag.defineOutOfPageSlot(
                gptRewardedUnit,
                googletag.enums.OutOfPageFormat.REWARDED
              );
              if (!slot) {
                finish(false);
                return;
              }
              slotRef = slot;
              slot.addService(googletag.pubads());
              onReady = (evt: any) => {
                // Stop load timeout once the rewarded ad actually begins playing!
                window.clearTimeout(timeoutId);
                evt.makeRewardedVisible();
              };
              onGranted = () => finish(true);
              onClosed = () => finish(false);
              googletag.pubads().addEventListener('rewardedSlotReady', onReady);
              googletag.pubads().addEventListener('rewardedSlotGranted', onGranted);
              googletag.pubads().addEventListener('rewardedSlotClosed', onClosed);
              googletag.display(slot);
            } catch {
              finish(false);
            }
          });
        });

        if (!granted) {
          setStatus('locked');
          setFeedback({
            tone: 'err',
            text: isAr
              ? 'لم يكتمل الإعلان أو لم يتوفر فيديو جاهز حالياً.'
              : 'Video ad was not completed or no fill is currently available.',
          });
          return;
        }

        await loadAndShowSnapshot(true);
        return;
      } catch {
        setStatus('locked');
      }
    }

    // Honest Web Notice (NO fake video countdown, NO unlock on click without real ad)
    setWebFallbackOpen(true);
    setFeedback({
      tone: 'info',
      text: isAr
        ? 'إعلانات الفيديو المكافأة (AdMob Rewarded) تعمل عبر تطبيق نبض الذهب مباشر للأندرويد فقط — يمكنك متابعة التحليل الفني المباشر وتنزيل صورة التحليل من صفحة التحليل الفني الكامل.'
        : 'Rewarded Video ads operate via Google AdMob inside the GoldPulse Live Android app — you can view the live multi-timeframe analysis & download the analysis card on the Technical Analysis page.',
    });
  };

  if (status === 'unlocked' && snapshot) {
    return (
      <GoldDirectionAnalysisResultCard
        snapshot={snapshot}
        compact={compact}
        className={className}
      />
    );
  }

  const cardSurface = isLight
    ? 'bg-[#FFFDF8] border-[#DFD2B5] text-[#171614]'
    : 'bg-[#0C0D12] border-[#C9A24B]/30 text-[#F5F6F8]';
  const mutedText = isLight ? 'text-[#5D5A54]' : 'text-[#9EA4B0]';

  return (
    <section
      ref={cardSectionRef}
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="rewarded-gold-direction-card"
      className={`w-full rounded-[18px] border overflow-hidden ${cardSurface} ${
        compact ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5'
      } ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#C9A24B]/12 border border-[#C9A24B]/35 flex items-center justify-center shrink-0">
            <PlayCircle className="w-5 h-5 text-[#DFBE6F]" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#C9A24B]/12 border border-[#C9A24B]/30 text-[10px] font-black text-[#DFBE6F]">
                <ShieldCheck className="w-3 h-3 shrink-0" />
                <span>{isAr ? 'فيديو واحد فقط • تحليل فني حي' : '1 Video Only • Live Technicals'}</span>
              </span>
            </div>
            <h3 className="text-sm sm:text-[15px] font-black leading-snug">
              {isAr
                ? 'شاهد فيديو لمعرفة تحليل اتجاه الذهب'
                : 'Watch a Video to View Gold Direction Analysis'}
            </h3>
            <p className={`text-[11.5px] leading-relaxed ${mutedText}`}>
              {isAr
                ? 'قراءة متعددة الأطر الزمنية (اليومي، 4 ساعات، ساعة، 15 دقيقة) مع قوة توافق المؤشرات الفنية وإمكانية تنزيل ومشاركة صورة التحليل.'
                : 'Multi-timeframe readout (1D, 4H, 1H, 15M) with technical indicator alignment strength plus downloadable PNG card.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="watch-video-gold-analysis-btn"
          onClick={() => void handleWatchSingleVideo()}
          disabled={status === 'watching' || status === 'loading-analysis'}
          className="w-full sm:w-auto shrink-0 h-11 px-4 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
        >
          {status === 'watching' || status === 'loading-analysis' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>
                {status === 'watching'
                  ? isAr
                    ? 'جاري عرض الفيديو الإعلاني...'
                    : 'Playing Rewarded Video...'
                  : isAr
                    ? 'جاري تجهيز تحليل الذهب...'
                    : 'Loading Gold Analysis...'}
              </span>
            </>
          ) : (
            <>
              <PlayCircle className="w-4 h-4 shrink-0" />
              <span>
                {isAdFree
                  ? isAr
                    ? 'عرض تحليل اتجاه الذهب'
                    : 'View Gold Direction Analysis'
                  : isAr
                    ? 'شاهد فيديو لمعرفة تحليل اتجاه الذهب'
                    : 'Watch a Video to View Gold Direction Analysis'}
              </span>
            </>
          )}
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          data-testid="rewarded-gold-direction-feedback"
          className={`mt-3 rounded-xl px-3 py-2.5 text-[11.5px] leading-relaxed border space-y-2 ${
            feedback.tone === 'err'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              : 'bg-[#14161F] border-white/12 text-[#D4D7DE]'
          }`}
        >
          <p className="font-semibold">{feedback.text}</p>
          <div className="flex flex-wrap items-center gap-2">
            {feedback.tone === 'err' && (
              <button
                type="button"
                data-testid="retry-rewarded-gold-direction"
                onClick={() => void handleWatchSingleVideo()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-[#F5F6F8] font-bold text-[11px] transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isAr ? 'إعادة المحاولة' : 'Retry'}</span>
              </button>
            )}
            {webFallbackOpen && onOpenTechnicalAnalysis && (
              <button
                type="button"
                data-testid="open-technical-analysis-from-rewarded"
                onClick={onOpenTechnicalAnalysis}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-[11px] transition cursor-pointer"
              >
                <span>{isAr ? 'افتح تحليل اتجاه الذهب وصورة التحليل' : 'Open Gold Direction & Shareable Card'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {!isAdFree && <PremiumUpgradeBanner context="gold-direction" compact className="mt-3" />}
    </section>
  );
};

export default RewardedGoldDirectionCard;
