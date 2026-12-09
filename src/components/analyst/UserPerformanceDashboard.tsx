import React, { useState, useEffect } from 'react';
import { chartAnalystService } from '../../services/chartAnalystService';
import {
  PerformanceTrackerSummary,
  UserAnalyticsStats,
  CreditTransactionRecord,
} from '../../types/chartAnalyst';
import {
  TrendingUp,
  Target,
  BarChart2,
  CheckCircle2,
  Coins,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  Clock,
} from 'lucide-react';

interface UserPerformanceDashboardProps {
  onOpenBuyCoins?: () => void;
}

export const UserPerformanceDashboard: React.FC<UserPerformanceDashboardProps> = ({
  onOpenBuyCoins,
}) => {
  const [stats, setStats] = useState<UserAnalyticsStats>(() => chartAnalystService.getUserAnalytics());
  const [usage, setUsage] = useState(() => chartAnalystService.getUserUsage());
  const [transactions, setTransactions] = useState<CreditTransactionRecord[]>(() =>
    chartAnalystService.getWalletTransactions()
  );
  const [tracker, setTracker] = useState<PerformanceTrackerSummary | null>(null);
  const [loadingTracker, setLoadingTracker] = useState(false);

  const loadPerformance = async () => {
    setLoadingTracker(true);
    setStats(chartAnalystService.getUserAnalytics());
    setUsage(chartAnalystService.getUserUsage());
    setTransactions(chartAnalystService.getWalletTransactions());
    try {
      const res = await chartAnalystService.fetchPerformanceTracker('me');
      if (res?.performance) {
        setTracker(res.performance);
      }
    } finally {
      setLoadingTracker(false);
    }
  };

  useEffect(() => {
    loadPerformance();
    const unsub = chartAnalystService.subscribe(() => {
      setStats(chartAnalystService.getUserAnalytics());
      setUsage(chartAnalystService.getUserUsage());
      setTransactions(chartAnalystService.getWalletTransactions());
    });
    return () => {
      unsub();
    };
  }, []);

  const totalSetups = tracker?.trackedSetups ?? stats.totalAnalyses;
  const closedVerified =
    tracker?.verifiedClosed ?? stats.successfulAnalyses + stats.failedAnalyses;
  const tpWins =
    tracker
      ? tracker.tp1Hits + tracker.tp2Hits + tracker.tp3Hits
      : stats.successfulAnalyses;
  const slLosses = tracker?.slHits ?? stats.failedAnalyses;
  const invalidatedOrExpired = tracker?.expiredOrInvalidated ?? 0;
  const winRateDisplay =
    typeof tracker?.winRatePct === 'number'
      ? `${tracker.winRatePct}%`
      : closedVerified > 0
      ? `${stats.winRatePercentage}%`
      : 'قيد التجميع';

  return (
    <div dir="rtl" className="space-y-6 font-['Cairo',sans-serif]">
      {/* Header Banner */}
      <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/40 text-xs font-bold">
              <BarChart2 className="w-3.5 h-3.5" />
              <span>AI Performance Tracker — القياس الواقعي للأداء</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              تتبع نتائج التوصيات وسجل التوكنز الشفاف
            </h2>
            <p className="text-xs text-[#8A8F99] max-w-2xl leading-relaxed">
              تُحسب معدلات النجاح بناءً على الإغلاقات الموثقة فعلياً في السوق (TP / SL / Invalidation). لا يتم عرض أي نسب نجاح ترويجية قبل اكتمال 30 صفقة موثقة إحصائياً، ولا يدّعي النظام تدريباً ذاتياً آلياً من تلقاء نفسه.
            </p>
          </div>

          <div className="bg-[#111115] border border-[#C9A24B]/40 rounded-2xl p-5 text-center min-w-[230px] space-y-1">
            <span className="text-xs text-[#8A8F99] font-bold block">
              نسبة النجاح الموثقة (Verified Win Rate)
            </span>
            <div className="text-2xl sm:text-3xl font-black text-white flex items-center justify-center gap-2">
              <span className={closedVerified > 0 ? 'text-white' : 'text-[#D4D7DE]'}>
                {winRateDisplay}
              </span>
              <TrendingUp className="w-5 h-5 text-[#D4D7DE]" />
            </div>
            <span className="text-[11px] text-[#8A8F99] block">
              الصفقات المغلقة الموثقة: {closedVerified} / الحد الإحصائي: 30
            </span>
            <button
              onClick={loadPerformance}
              disabled={loadingTracker}
              className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-bold text-[#D4D7DE] hover:text-white cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingTracker ? 'animate-spin' : ''}`} />
              <span>تحديث الإحصائيات</span>
            </button>
          </div>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0B0B0F] border border-white/10 p-5 rounded-2xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#8A8F99] font-bold">إجمالي التحليلات المسجلة</span>
            <BarChart2 className="w-4 h-4 text-[#D4D7DE]" />
          </div>
          <div className="text-2xl font-black text-white">{totalSetups}</div>
          <p className="text-[11px] text-[#8A8F99]">
            قيد المتابعة: {tracker?.pendingSetups ?? stats.pendingAnalyses}
          </p>
        </div>

        <div className="bg-[#0B0B0F] border border-white/10 p-5 rounded-2xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#8A8F99] font-bold">أهداف محققة / وقف خسارة</span>
            <CheckCircle2 className="w-4 h-4 text-[#D4D7DE]" />
          </div>
          <div className="text-2xl font-black text-white">
            {tpWins} <span className="text-sm text-[#8A8F99]">/</span>{' '}
            <span className="text-[#B0B5BF]">{slLosses}</span>
          </div>
          <p className="text-[11px] text-[#8A8F99]">
            ملغاة أو منتهية: {invalidatedOrExpired}
          </p>
        </div>

        <div className="bg-[#0B0B0F] border border-white/10 p-5 rounded-2xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#8A8F99] font-bold">متوسط العائد للمخاطرة</span>
            <Target className="w-4 h-4 text-[#D4D7DE]" />
          </div>
          <div className="text-2xl font-black text-white">
            {typeof tracker?.avgPlannedRR === 'number'
              ? `1:${tracker.avgPlannedRR}`
              : stats.avgRiskRewardRatio}
          </div>
          <p className="text-[11px] text-[#8A8F99]">
            أكثر الأصول تحليلاً: {stats.mostUsedPair}
          </p>
        </div>

        <div className="bg-[#0B0B0F] border border-white/10 p-5 rounded-2xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#8A8F99] font-bold">رصيد التوكنز المتاح</span>
            <Coins className="w-4 h-4 text-[#D4D7DE]" />
          </div>
          <div className="text-2xl font-black text-white">{usage.creditsBalance} توكن</div>
          <div className="flex items-center justify-between text-[11px] text-[#8A8F99]">
            <span>المستهلك: {usage.totalCreditsUsed}</span>
            {onOpenBuyCoins && (
              <button
                onClick={onOpenBuyCoins}
                className="text-[#D4D7DE] hover:text-white font-bold hover:underline cursor-pointer"
              >
                شحن توكنز
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Breakdown by Asset & Timeframe + Calibration Honesty Notice */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-6 space-y-4">
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <Target className="w-5 h-5 text-[#D4D7DE]" />
            <span>الأداء حسب الأصل والإطار الزمني</span>
          </h3>

          {tracker && (tracker.byAsset.length > 0 || tracker.byTimeframe.length > 0) ? (
            <div className="space-y-4 text-xs">
              <div className="space-y-2">
                <span className="text-[#8A8F99] font-bold block">حسب الرمز المالي:</span>
                {tracker.byAsset.slice(0, 6).map((row) => (
                  <div
                    key={row.symbol}
                    className="flex items-center justify-between bg-[#111115] border border-white/10 px-3 py-2 rounded-xl"
                  >
                    <span className="font-bold text-white">{row.symbol}</span>
                    <span className="text-[#8A8F99]">الإجمالي: {row.total}</span>
                    <span className="text-[#D4D7DE] font-bold">أهداف: {row.wins}</span>
                    <span className="text-[#B0B5BF] font-bold">مغلق: {row.closed}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <span className="text-[#8A8F99] font-bold block">حسب الإطار الزمني:</span>
                <div className="flex flex-wrap gap-2">
                  {tracker.byTimeframe.slice(0, 6).map((tf) => (
                    <div
                      key={tf.timeframe}
                      className="bg-[#111115] border border-white/10 px-3 py-1.5 rounded-xl text-[11px] text-[#B0B5BF]"
                    >
                      <strong className="text-[#D4D7DE]">{tf.timeframe}</strong>:{' '}
                      <span className="text-white">{tf.total}</span> ({tf.wins}W / {Math.max(0, tf.closed - tf.wins)}L)
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-[#111115] border border-white/10 rounded-xl p-5 text-xs text-[#8A8F99] space-y-2">
              <div className="flex items-center gap-2 text-[#D4D7DE] font-bold">
                <AlertCircle className="w-4 h-4" />
                <span>لا توجد صفقات مغلقة موثقة بعد</span>
              </div>
              <p>
                بعد إتمام تحليلات الشارت، يمكنك فحص السوق الفعلي أو توثيق حالة TP/SL من سجل التحليلات ليبدأ النظام ببناء سجل أداء إحصائي دقيق.
              </p>
            </div>
          )}
        </div>

        {/* Token Policy & Integrity */}
        <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-6 space-y-4">
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#D4D7DE]" />
            <span>سياسة التوكنز والشفافية الإحصائية</span>
          </h3>
          <div className="space-y-2.5 text-xs text-[#B0B5BF] leading-relaxed">
            <div className="bg-[#111115] border border-white/10 rounded-xl p-3.5">
              <strong className="text-[#F5F6F8] block mb-1">1 توكن = 1 تحليل شارت ناجح</strong>
              <span>
                يتم التحقق من الرصيد على السيرفر قبل البدء، ولا يُخصم أي توكن عند فشل المعالجة أو عدم وضوح الشارت أو طلب التأكيد اليدوي من المستخدم.
              </span>
            </div>
            <div className="bg-[#111115] border border-white/10 rounded-xl p-3.5">
              <strong className="text-[#D4D7DE] block mb-1">الفصل الكامل بين المقاييس</strong>
              <span>
                نسبة ثقة قراءة الشارت لا تعني نسبة ربح مضمونة، والاحتمالية الإحصائية المقدرة لا يتم تفعيلها إلا عند توفر 30 صفقة مغلقة موثقة على الأقل.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Purchase & Consumption Ledger */}
      <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#D4D7DE]" />
            <span>سجل عمليات الشراء واستهلاك التوكنز</span>
          </h3>
          <span className="text-xs text-[#8A8F99]">آخر {Math.min(transactions.length, 20)} عملية</span>
        </div>

        {transactions.length === 0 ? (
          <p className="text-xs text-[#8A8F99] py-6 text-center bg-[#111115] border border-white/10 rounded-xl">
            لا توجد حركات توكنز مسجلة في حسابك حتى الآن.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[#8A8F99]">
                  <th className="py-2.5 px-3">التاريخ</th>
                  <th className="py-2.5 px-3">النوع</th>
                  <th className="py-2.5 px-3">الوصف</th>
                  <th className="py-2.5 px-3">مضاف / مخصوم</th>
                  <th className="py-2.5 px-3">الرصيد المتبقي</th>
                </tr>
              </thead>
              <tbody>
                {transactions.slice(0, 20).map((tx) => (
                  <tr key={tx.id} className="border-b border-white/10 text-[#D4D7DE]">
                    <td className="py-2.5 px-3 whitespace-nowrap text-[#8A8F99]">
                      {new Date(tx.timestamp).toLocaleDateString('ar-EG', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-[#D4D7DE]">{tx.reason}</td>
                    <td className="py-2.5 px-3">{tx.descriptionAr}</td>
                    <td className="py-2.5 px-3 font-black">
                      {tx.creditsAdded > 0 ? (
                        <span className="text-white">+{tx.creditsAdded}</span>
                      ) : tx.creditsUsed > 0 ? (
                        <span className="text-[#B0B5BF]">-{tx.creditsUsed}</span>
                      ) : (
                        <span className="text-[#8A8F99]">0</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-white">{tx.creditsRemaining}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
