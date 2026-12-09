import React, { useEffect, useState, useCallback } from 'react';
import {
  Activity,
  AlertTriangle,
  Clock,
  Coins,
  Globe,
  Info,
  RefreshCw,
  Scale,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { localGoldApi, type LocalGoldSnapshotDto } from '../../services/localGoldApi';

function fmtEgp(n: number | null | undefined, decimals = 0): string {
  if (n === null || n === undefined || !Number.isFinite(n) || n <= 0) return '—';
  return n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function fmtSigned(n: number | null | undefined, decimals = 2): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  const sign = n > 0 ? '+' : '';
  return `${sign}${n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

function fmtTime(iso: string | null | undefined, isAr: boolean): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(isAr ? 'ar-EG' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const EgyptLocalGoldMarketPanel: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { language, dir } = useAppConfig();
  const isAr = language === 'ar';

  const [snapshot, setSnapshot] = useState<LocalGoldSnapshotDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [showDetailsModal, setShowDetailsModal] = useState<boolean>(false);

  const loadSnapshot = useCallback(async () => {
    setLoading(true);
    try {
      const data = await localGoldApi.getPublicSnapshot();
      if (data) setSnapshot(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSnapshot();
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<LocalGoldSnapshotDto | null>)?.detail;
      if (detail && detail.success) {
        setSnapshot(detail);
      } else {
        void loadSnapshot();
      }
    };
    window.addEventListener('goldpulse:local-gold-updated', onUpdated);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadSnapshot();
    }, 30_000);
    return () => {
      window.removeEventListener('goldpulse:local-gold-updated', onUpdated);
      window.clearInterval(timer);
    };
  }, [loadSnapshot]);

  if (!snapshot) {
    if (loading) {
      return (
        <div
          dir={dir}
          className={`rounded-3xl bg-[#0B0B0F] border border-white/10 p-5 animate-pulse space-y-3 ${className}`}
        >
          <div className="h-5 w-52 bg-white/10 rounded-lg" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="h-28 bg-white/5 rounded-2xl" />
            <div className="h-28 bg-white/5 rounded-2xl" />
            <div className="h-28 bg-white/5 rounded-2xl" />
          </div>
        </div>
      );
    }
    return null;
  }

  const modeBadge = (() => {
    switch (snapshot.mode) {
      case 'live_local':
        return {
          cls: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
          dot: 'bg-emerald-400',
        };
      case 'market_average':
        return {
          cls: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
          dot: 'bg-amber-400',
        };
      case 'manual_admin':
        return {
          cls: 'bg-sky-500/15 border-sky-500/40 text-sky-300',
          dot: 'bg-sky-400',
        };
      default:
        return {
          cls: 'bg-white/10 border-white/20 text-[#D4D7DE]',
          dot: 'bg-[#8A8F99]',
        };
    }
  })();

  const gapPositive = (snapshot.gap.gap24Egp ?? 0) > 0;
  const gapNegative = (snapshot.gap.gap24Egp ?? 0) < 0;
  const egpUnit = isAr ? 'ج.م' : 'EGP';

  const secondaryKarats = [
    { key: '24', labelAr: 'عيار 24', labelEn: '24K', purity: '999.9', q: snapshot.karats.k24 },
    { key: '18', labelAr: 'عيار 18', labelEn: '18K', purity: '750', q: snapshot.karats.k18 },
    { key: '14', labelAr: 'عيار 14', labelEn: '14K', purity: '585', q: snapshot.karats.k14 },
    {
      key: 'pound',
      labelAr: 'الجنيه الذهب (8 جم)',
      labelEn: 'Gold Pound (8g 21K)',
      purity: '21K × 8g',
      q: snapshot.karats.goldPound,
    },
  ];

  return (
    <section
      dir={dir}
      data-testid="egypt-local-gold-panel"
      data-pricing-mode={snapshot.mode}
      className={`rounded-3xl bg-[#0B0B0F] border border-[#C9A24B]/35 p-4 sm:p-6 shadow-2xl space-y-5 ${className}`}
    >
      {/* Top Status, Source & Freshness Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              data-testid="local-gold-mode-badge"
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-black ${modeBadge.cls}`}
            >
              <span className={`w-2 h-2 rounded-full ${modeBadge.dot}`} />
              <span>{isAr ? snapshot.modeLabelAr : snapshot.modeLabelEn}</span>
            </span>
            {snapshot.isStale && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[10.5px] font-bold">
                <AlertTriangle className="w-3 h-3" />
                <span>{isAr ? 'المصدر المحلي متأخر — تم التحويل للمرجع' : 'Local source stale — fallback active'}</span>
              </span>
            )}
          </div>
          <h2 className="text-base sm:text-xl font-black text-[#F5F6F8] flex items-center gap-2">
            <Coins className="w-5 h-5 text-[#C9A24B] shrink-0" />
            <span>
              {isAr ? 'أسعار الذهب في سوق الصاغة المصري والفجوة السعرية' : 'Egypt Local Sagha Gold Prices & Price Gap'}
            </span>
          </h2>
          <p className="text-[11px] text-[#8A8F99]">
            {isAr ? 'المصدر الحالي:' : 'Current source:'}{' '}
            <strong className="text-[#D4D7DE]">{isAr ? snapshot.sourceLabelAr : snapshot.sourceLabelEn}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#111115] border border-white/10 text-[11px] text-[#B0B5BF]">
            <Clock className="w-3.5 h-3.5 text-[#C9A24B]" />
            <span>
              {isAr ? 'آخر تحديث:' : 'Updated:'} {fmtTime(snapshot.providerUpdatedAt || snapshot.fetchedAt, isAr)}
            </span>
          </span>
          {snapshot.mode === 'manual_admin' && snapshot.expiresAt && (
            <span
              data-testid="manual-override-ttl-badge"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-[11px] text-sky-300"
            >
              <span>
                {isAr ? 'صالح حتى:' : 'Valid until:'} {fmtTime(snapshot.expiresAt, isAr)}
              </span>
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadSnapshot()}
            aria-label={isAr ? 'تحديث الأسعار' : 'Refresh prices'}
            className="p-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/12 text-[#D4D7DE] cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#C9A24B]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Hero Row: Featured 21K Card + Price Gap & Implied Sagha Dollar Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Featured 21K Card (7 cols) */}
        <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-[#16130C] via-[#111115] to-[#0B0B0F] border border-[#C9A24B]/55 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#C9A24B]/15 border border-[#C9A24B]/40 text-[#DFBE6F] text-[10.5px] font-black mb-1.5">
                {isAr ? 'عيار 21 — الأكثر تداولًا في مصر' : '21K Gold — Egypt Market Benchmark'}
              </span>
              <div className="text-3xl sm:text-4xl font-black text-[#F5F6F8] gp-num" dir="ltr">
                {fmtEgp(snapshot.karats.k21.sell)}{' '}
                <span className="text-sm font-bold text-[#DFBE6F]">{egpUnit}</span>
              </div>
            </div>
            <div className="text-end text-[11px] text-[#8A8F99]">
              <div>{isAr ? 'نقاء 875' : 'Purity 875'}</div>
              <div className="font-mono text-[#D4D7DE] mt-0.5">
                {isAr ? 'هامش التاجر:' : 'Spread:'} {fmtEgp(snapshot.karats.k21.spread)} {egpUnit}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#050506]/80 border border-white/10 p-3">
              <div className="text-[11px] text-[#8A8F99] font-bold">{isAr ? 'سعر البيع للمستهلك' : 'Sell Price'}</div>
              <div className="text-lg sm:text-xl font-black text-[#DFBE6F] gp-num mt-0.5" dir="ltr">
                {fmtEgp(snapshot.karats.k21.sell)} <span className="text-xs">{egpUnit}</span>
              </div>
            </div>
            <div className="rounded-xl bg-[#050506]/80 border border-white/10 p-3">
              <div className="text-[11px] text-[#8A8F99] font-bold">{isAr ? 'سعر الشراء من المستهلك' : 'Buy Price'}</div>
              <div className="text-lg sm:text-xl font-black text-[#F5F6F8] gp-num mt-0.5" dir="ltr">
                {fmtEgp(snapshot.karats.k21.buy)} <span className="text-xs">{egpUnit}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Price Gap & Implied Sagha Dollar Card (5 cols) */}
        <div
          data-testid="local-gold-gap-card"
          className="lg:col-span-5 rounded-2xl bg-[#111115] border border-white/12 p-5 flex flex-col justify-between gap-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-[#F5F6F8]">
              <Scale className="w-4 h-4 text-[#C9A24B]" />
              <span>{isAr ? 'الفجوة السعرية (محلي مقابل عالمي)' : 'Local vs. Global Price Gap'}</span>
            </div>
            <button
              type="button"
              data-testid="open-gap-details-btn"
              onClick={() => setShowDetailsModal(true)}
              className="text-[11px] font-bold text-[#DFBE6F] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" />
              <span>{isAr ? 'التفاصيل' : 'Details'}</span>
            </button>
          </div>

          {snapshot.gap.isVerifiedLocal ? (
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <div className="text-[10.5px] text-[#8A8F99] font-bold">
                    {isAr ? 'الفجوة على عيار 24 (للجرام)' : '24K Gap per Gram'}
                  </div>
                  <div
                    dir="ltr"
                    data-testid="gap-24k-value"
                    className={`text-2xl font-black gp-num inline-flex items-center gap-1 ${
                      gapPositive ? 'text-rose-400' : gapNegative ? 'text-emerald-400' : 'text-[#F5F6F8]'
                    }`}
                  >
                    {gapPositive ? (
                      <TrendingUp className="w-4 h-4" />
                    ) : gapNegative ? (
                      <TrendingDown className="w-4 h-4" />
                    ) : null}
                    <span>{fmtSigned(snapshot.gap.gap24Egp, 2)}</span>
                    <span className="text-xs">{egpUnit}</span>
                  </div>
                </div>
                <span
                  dir="ltr"
                  data-testid="gap-percent-badge"
                  className={`px-2.5 py-1 rounded-xl text-xs font-black font-mono border ${
                    gapPositive
                      ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                      : gapNegative
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : 'bg-white/10 border-white/15 text-[#D4D7DE]'
                  }`}
                >
                  {fmtSigned(snapshot.gap.gapPercent, 2)}%
                </span>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#B0B5BF] pt-2 border-t border-white/10">
                <span>{isAr ? 'الفجوة على عيار 21:' : '21K Gap:'}</span>
                <strong dir="ltr" className="font-mono text-[#F5F6F8]">
                  {fmtSigned(snapshot.gap.gap21Egp, 2)} {egpUnit}
                </strong>
              </div>

              {/* Implied Sagha Dollar: ONLY displayed when strictly verified! */}
              {snapshot.gap.saghaUsdEgp !== null && (
                <div
                  data-testid="implied-sagha-dollar-row"
                  className="flex items-center justify-between text-xs pt-2 border-t border-white/10"
                >
                  <span className="text-[#D4D7DE] font-bold">
                    {isAr ? 'دولار الصاغة الضمني:' : 'Implied Sagha USD:'}
                  </span>
                  <span dir="ltr" className="font-mono font-black text-[#DFBE6F]">
                    {snapshot.gap.saghaUsdEgp.toFixed(2)} {egpUnit}
                    {snapshot.gap.saghaDollarDeltaEgp !== null && (
                      <span className="text-[10px] text-[#8A8F99] ms-1">
                        ({fmtSigned(snapshot.gap.saghaDollarDeltaEgp, 2)})
                      </span>
                    )}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div
              data-testid="gap-unavailable-notice"
              className="rounded-xl bg-[#050506]/80 border border-white/10 p-3.5 text-[11.5px] text-[#B0B5BF] leading-relaxed space-y-1"
            >
              <div className="font-black text-[#F5F6F8] flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#C9A24B]" />
                <span>{isAr ? 'الوضع الاسترشادي العالمي نشط حاليًا' : 'Global Reference Mode Active'}</span>
              </div>
              <p>
                {isAr
                  ? 'لا يتوفر مصدر صاغة محلي مباشر مفعّل حاليًا؛ لذلك تُعرض الأسعار المحسوبة من الأونصة العالمية وسعر الصرف البنكي بدون عرض دولار صاغة ضمني غير موثّق.'
                  : 'No live local Sagha feed is currently active. Theoretical prices from global XAU/USD and official USD/EGP are shown, and Implied Sagha Dollar is hidden.'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Secondary Karats Grid (24K, 18K, 14K, Gold Pound) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {secondaryKarats.map((item) => (
          <div
            key={item.key}
            className="rounded-2xl bg-[#111115] border border-white/10 p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-black text-[#F5F6F8]">{isAr ? item.labelAr : item.labelEn}</span>
              <span className="text-[10px] font-mono text-[#8A8F99]">{item.purity}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-xl bg-[#050506]/75 border border-white/5 p-2">
                <div className="text-[#8A8F99] text-[10px]">{isAr ? 'بيع' : 'Sell'}</div>
                <div className="font-black text-[#DFBE6F] gp-num mt-0.5" dir="ltr">
                  {fmtEgp(item.q.sell)}
                </div>
              </div>
              <div className="rounded-xl bg-[#050506]/75 border border-white/5 p-2">
                <div className="text-[#8A8F99] text-[10px]">{isAr ? 'شراء' : 'Buy'}</div>
                <div className="font-black text-[#F5F6F8] gp-num mt-0.5" dir="ltr">
                  {fmtEgp(item.q.buy)}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Independent Global Reference Strip */}
      <div className="rounded-2xl bg-[#050506]/90 border border-white/10 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="flex items-center justify-between sm:block">
          <div className="text-[10.5px] text-[#8A8F99] flex items-center gap-1">
            <Globe className="w-3.5 h-3.5 text-[#C9A24B]" />
            <span>{isAr ? 'الأونصة العالمية المرجعية (XAU/USD)' : 'Global Reference Ounce (XAU/USD)'}</span>
          </div>
          <div className="font-black font-mono text-[#F5F6F8] mt-0.5" dir="ltr">
            ${fmtEgp(snapshot.globalReference.xauUsd, 2)}
          </div>
        </div>
        <div className="flex items-center justify-between sm:block">
          <div className="text-[10.5px] text-[#8A8F99]">
            {isAr ? 'الدولار البنكي المستخدم في الحساب' : 'Official Bank USD/EGP Used'}
          </div>
          <div className="font-black font-mono text-[#F5F6F8] mt-0.5" dir="ltr">
            {fmtEgp(snapshot.globalReference.bankUsdEgp, 2)} {egpUnit}
          </div>
        </div>
        <div className="flex items-center justify-between sm:block">
          <div className="text-[10.5px] text-[#8A8F99]">
            {isAr ? 'السعر النظري العالمي (عيار 21)' : 'Theoretical Global 21K Price'}
          </div>
          <div className="font-black font-mono text-[#D4D7DE] mt-0.5" dir="ltr">
            {fmtEgp(snapshot.globalReference.k21, 2)} {egpUnit}
          </div>
        </div>
      </div>

      {/* Transparent Disclaimer */}
      <div className="flex items-start gap-2 text-[11px] text-[#8A8F99] leading-relaxed">
        <ShieldCheck className="w-4 h-4 text-[#C9A24B] shrink-0 mt-0.5" />
        <span>{isAr ? snapshot.disclaimerAr : snapshot.disclaimerEn}</span>
      </div>

      {/* Conceptual Separation & Formula Modal */}
      {showDetailsModal && (
        <div
          onClick={() => setShowDetailsModal(false)}
          className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            dir={dir}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-[#0B0B0F] border border-[#C9A24B]/45 p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#F5F6F8]">
                {isAr ? 'تفاصيل الفجوة السعرية والفرق بين العناصر التسعيرية' : 'Price Gap & Pricing Components Breakdown'}
              </h3>
              <button
                type="button"
                onClick={() => setShowDetailsModal(false)}
                className="p-1.5 rounded-xl bg-[#111115] text-[#8A8F99] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs leading-relaxed">
              <div className="rounded-2xl bg-[#111115] border border-white/10 p-3.5 space-y-1">
                <div className="font-black text-[#DFBE6F]">
                  {isAr ? '1. علاوة السوق المحلي والفجوة السعرية (Local Premium & Gap)' : '1. Local Premium & Price Gap'}
                </div>
                <p className="text-[#B0B5BF]">
                  {isAr
                    ? snapshot.gap.conceptualSeparation.localPremiumNoteAr
                    : snapshot.gap.conceptualSeparation.localPremiumNoteEn}
                </p>
              </div>
              <div className="rounded-2xl bg-[#111115] border border-white/10 p-3.5 space-y-1">
                <div className="font-black text-[#DFBE6F]">
                  {isAr ? '2. هامش التاجر (Bid-Ask Spread)' : '2. Dealer Bid-Ask Spread'}
                </div>
                <p className="text-[#B0B5BF]">
                  {isAr
                    ? snapshot.gap.conceptualSeparation.dealerSpreadNoteAr
                    : snapshot.gap.conceptualSeparation.dealerSpreadNoteEn}
                </p>
              </div>
              <div className="rounded-2xl bg-[#111115] border border-white/10 p-3.5 space-y-1">
                <div className="font-black text-[#DFBE6F]">
                  {isAr ? '3. المصنعية والدمغة والضريبة (مستبعدة تمامًا)' : '3. Making Fee, Stamp & VAT (Strictly Excluded)'}
                </div>
                <p className="text-[#B0B5BF]">
                  {isAr
                    ? snapshot.gap.conceptualSeparation.makingFeeAndTaxNoteAr
                    : snapshot.gap.conceptualSeparation.makingFeeAndTaxNoteEn}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
