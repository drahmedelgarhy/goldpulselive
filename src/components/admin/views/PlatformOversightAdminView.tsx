import React, { useEffect, useState } from'react';
import {
  Activity,
  Bell,
  BookOpen,
  Calculator,
  Coins,
  CreditCard,
  FileCheck2,
  Globe2,
  Newspaper,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Users,
} from'lucide-react';
import { paymentService } from'../../../services/paymentService';
import { getNormalizedTier } from'../../../services/subscriptionService';

interface PlatformOversightAdminViewProps {
  onSuccessToast?: (msg: string) => void;
  onNavigateView?: (viewKey: string) => void;
}

export const PlatformOversightAdminView: React.FC<PlatformOversightAdminViewProps> = ({
  onSuccessToast,
  onNavigateView,
}) => {
  const [analytics, setAnalytics] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refundOrderId, setRefundOrderId] = useState('');
  const [refundReason, setRefundReason] = useState('Customer requested refund');
  const [downgradeUser, setDowngradeUser] = useState(true);
  const [submittingRefund, setSubmittingRefund] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const [statsData, logsData] = await Promise.all([
      paymentService.fetchAdminBusinessAnalytics(),
      paymentService.fetchAdminAuditLogs(),
    ]);
    if (statsData?.areas) {
      setAnalytics(statsData.areas);
    }
    setAuditLogs(logsData);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRefundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundOrderId.trim()) return;
    setSubmittingRefund(true);
    const result = await paymentService.refundPaymentOrder({
      orderId: refundOrderId.trim(),
      reason: refundReason.trim() ||'Admin refund',
      downgradeUser,
    });
    setSubmittingRefund(false);
    if (result.success) {
      onSuccessToast?.(result.message ||'تم تنفيذ الاسترداد وتسجيله في Audit Log.');
      setRefundOrderId('');
      await loadData();
    } else {
      alert(result.error ||'تعذر تنفيذ الاسترداد');
    }
  };

  const areas = analytics || {};
  const tierDist = areas.membershipsAndPayments?.tierDistribution || { FREE: 0, PRO: 0, VIP: 0 };

  const cards = [
    {
      num:'1',
      title:'محرك الأسعار والمصادر الحية',
      subtitle: areas.priceEngine?.hasLiveCache ?'Live Cache Active' :'Standby / Polling',
      metric:`${(areas.priceEngine?.metalsTracked || ['XAU/USD','XAG/USD','XPT/USD','XPD/USD']).join(' •')} | ${areas.priceEngine?.egyptKaratsCount || 7} عيارات مصرية`,
      icon: Coins,
      navKey:'dashboard',
    },
    {
      num:'2',
      title:'الدول والسبائك والعيارات',
      subtitle:`${areas.countriesAndBullion?.countriesCount || 0} دولة + مقارنة دولية`,
      metric:`${areas.countriesAndBullion?.bullionWeightsCount || 11} وزن سبيكة مع حاسبة المصنعية والكاش باك`,
      icon: Globe2,
      navKey:'countries-admin',
    },
    {
      num:'3',
      title:'الأخبار وموجزات RSS (10 أقسام)',
      subtitle:`${areas.newsAndRss?.categoriesCount || 10} تصنيفات`,
      metric:`مقالات RSS المخزنة: ${areas.newsAndRss?.rssCachedItems || 0}`,
      icon: Newspaper,
      navKey:'news-admin',
    },
    {
      num:'4',
      title:'الأكاديمية ومسارات التعلم والاختبارات',
      subtitle:`${areas.academy?.totalLessons || 35} درساً`,
      metric:`${areas.academy?.learningTracksCount || 3} مسارات + اختبارات 3 أسئلة + حفظ وتقدم`,
      icon: BookOpen,
      navKey:'academy-admin',
    },
    {
      num:'5',
      title:'الحاسبات وقائمة المتابعة والمحفظة الذكية',
      subtitle:`${areas.toolsAndPortfolios?.totalTools || 0} أداة • ${areas.toolsAndPortfolios?.portfolioAggregate?.activePortfolios || 0} محفظة نشطة`,
      metric:`إجمالي مقتنيات المحافظ (إحصاء مجمّع بدون PII): ${areas.toolsAndPortfolios?.portfolioAggregate?.totalHoldings || 0} أصل • ذهب نقي: ${areas.toolsAndPortfolios?.portfolioAggregate?.metalGrams?.gold || 0}g + حاسبة الزكاة 85g/595g`,
      icon: Calculator,
      navKey:'dashboard',
    },
    {
      num:'6',
      title:'المستخدمون وطرق المصادقة',
      subtitle:`${areas.usersAndAuth?.totalUsers || 0} مستخدم`,
      metric:`المسؤولون: ${areas.usersAndAuth?.adminsCount || 0} | مزودو الدخول: Local + Firebase Email & Google`,
      icon: Users,
      navKey:'users',
    },
    {
      num:'7',
      title:'العضويات و Google Play و AdMob/Meta',
      subtitle:`FREE: ${tierDist.FREE} • PRO: ${tierDist.PRO} • VIP: ${tierDist.VIP}`,
      metric:`إيراد معتمد: $${areas.membershipsAndPayments?.approvedRevenueUsd || 0} • Google Play Billing + Ad-Free (${areas.membershipsAndPayments?.googlePlayBillingReady ? 'Ready' : 'Pending'}) • AdMob/Meta Mediation (${areas.membershipsAndPayments?.adMobMediationReady ? 'Ready' : 'Pending'})`,
      icon: CreditCard,
      navKey:'payments-admin',
    },
    {
      num:'8',
      title:'التنبيهات الذكية و Web Push',
      subtitle:`${areas.alertsAndPush?.pushSubscribersCount || 0} مشترك Push`,
      metric:`إشعارات محفّزة مسجلة: ${areas.alertsAndPush?.alertsTriggeredCount || 0} (بوابة live-only مفعّلة)`,
      icon: Bell,
      navKey:'notifications',
    },
    {
      num:'9',
      title:'الموسوعة و SEO وخرائط الموقع',
      subtitle:`${areas.seoAndLegal?.seoKeywordsStats?.totalCount || 0} كلمة مفتاحية SEO • ${(areas.seoAndLegal?.sitemaps || []).length || 7} Sitemaps`,
      metric:`النطاق: ${areas.seoAndLegal?.canonicalDomain || 'https://goldpulselive.com'} • تحديثات الموسوعة و /library-sitemap.xml مفعّلة`,
      icon: FileCheck2,
      navKey:'seo-admin',
    },
    {
      num:'10',
      title:'أمان النظام وسجل المراجعة Audit Log',
      subtitle:`${areas.securityAndAudit?.adminAuditLogsCount || auditLogs.length} إجراء مسجل`,
      metric:`Webhooks: ${areas.securityAndAudit?.webhookLogsCount || 0} • حالة القواعد: ${areas.securityAndAudit?.firestoreRulesStatus ||'5/5'}`,
      icon: ShieldCheck,
      navKey:'system',
    },
  ];

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#111115]/60 bg-[#0A0A0D] p-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#B8BDC8]/15 text-[#B8BDC8] text-xs font-black mb-2">
            <Activity className="w-4 h-4" />
            <span>GoldPulse Live 10-Area Oversight Center</span>
          </div>
          <h2 className="text-xl font-black text-white">مركز الإشراف الإداري الشامل (10 محاور)</h2>
          <p className="text-xs text-[#B0B5BF] mt-1">
            مراقبة حقيقية لبيانات السيرفر، توزيع العضويات ({getNormalizedTier('Free')} / {getNormalizedTier('Gold Membership')} / {getNormalizedTier('Royal Membership')})، الاسترداد والفواتير، وسجل المراجعة الإدارية.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="px-4 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#050506] font-black text-xs flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ?'animate-spin' :''}`} />
          <span>تحديث الإحصائيات</span>
        </button>
      </div>

      {/* 10 Oversight Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.num}
              className="rounded-2xl border border-white/15 bg-[#0A0A0D]/90 hover:border-[#C9A24B]/50 p-4 flex items-start justify-between gap-3 transition-all"
            >
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-[#050506] border border-white/15 text-[#F5F6F8] shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black px-2 py-0.5 rounded bg-[#B8BDC8]/15 text-[#B8BDC8]">
                      #{card.num}
                    </span>
                    <h3 className="text-sm font-black text-white">{card.title}</h3>
                  </div>
                  <p className="text-xs font-bold text-[#F5F6F8]">{card.subtitle}</p>
                  <p className="text-[11px] text-[#B0B5BF] leading-relaxed">{card.metric}</p>
                </div>
              </div>
              {onNavigateView && (
                <button
                  type="button"
                  onClick={() => onNavigateView(card.navKey)}
                  className="px-3 py-1.5 rounded-lg bg-[#050506] hover:bg-[#0A0A0D] text-xs font-bold text-[#D4D7DE] border border-white/15 shrink-0 cursor-pointer"
                >
                  فتح القسم
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Refund & Invoice Quick Tool + Audit Log Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleRefundSubmit}
          className="rounded-3xl border border-white/15 bg-[#0A0A0D] p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-[#F5F6F8]" />
            <h3 className="text-sm font-black text-white">استرداد طلب / معاينة فاتورة</h3>
          </div>
          <input
            type="text"
            value={refundOrderId}
            onChange={(e) => setRefundOrderId(e.target.value)}
            placeholder="أدخل معرف الطلب (Order / USDT ID)"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
          />
          <input
            type="text"
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            placeholder="سبب الاسترداد (يُسجّل في Audit Log)"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
          />
          <label className="flex items-center gap-2 text-xs text-[#D4D7DE] cursor-pointer">
            <input
              type="checkbox"
              checked={downgradeUser}
              onChange={(e) => setDowngradeUser(e.target.checked)}
              className="rounded border-slate-600"
            />
            <span>تخفيض عضوية المستخدم إلى FREE تلقائياً عند الاسترداد</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={submittingRefund || !refundOrderId.trim()}
              className="px-4 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#C9A24B] disabled:opacity-40 text-[#050506] font-black text-xs cursor-pointer"
            >
              {submittingRefund ?'جارٍ التنفيذ...' :'تسجيل استرداد (Refund)'}
            </button>
            {refundOrderId.trim() && (
              <a
                href={paymentService.getInvoiceUrl(refundOrderId.trim(),'html')}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl border border-[#B8BDC8]/50 text-[#B8BDC8] text-xs font-bold hover:bg-[#B8BDC8]/10"
              >
                عرض الفاتورة HTML
              </a>
            )}
          </div>
        </form>

        <div className="lg:col-span-2 rounded-3xl border border-white/15 bg-[#0A0A0D] p-5 space-y-3">
          <h3 className="text-sm font-black text-white">سجل المراجعة الإدارية الدائم (Admin Audit Log)</h3>
          <div className="overflow-x-auto max-h-64 overflow-y-auto">
            {auditLogs.length === 0 ? (
              <p className="text-xs text-[#B0B5BF] py-6 text-center">
                لا توجد أحداث إدارية مسجلة بعد — يتم التسجيل تلقائياً عند الموافقة على الطلبات أو رفضها أو تنفيذ الاسترداد.
              </p>
            ) : (
              <table className="w-full text-xs text-right">
                <thead className="text-[#B0B5BF] border-b border-white/15">
                  <tr>
                    <th className="py-2 px-2">الوقت</th>
                    <th className="py-2 px-2">الإجراء</th>
                    <th className="py-2 px-2">المسؤول</th>
                    <th className="py-2 px-2">المرجع</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-[#D4D7DE]">
                  {auditLogs.slice(0, 20).map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 px-2 font-mono text-[11px]">
                        {new Date(log.timestamp).toLocaleString('ar-EG')}
                      </td>
                      <td className="py-2 px-2 font-black text-[#F5F6F8]">{log.action}</td>
                      <td className="py-2 px-2">{log.actor}</td>
                      <td className="py-2 px-2 font-mono text-[11px]">{log.targetId}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
