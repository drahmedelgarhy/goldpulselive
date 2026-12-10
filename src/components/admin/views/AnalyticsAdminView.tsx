import React, { useState, useEffect, useCallback } from'react';
import { BarChart3, Download, Globe, Users, DollarSign, RefreshCw, ShieldCheck, FileJson, FileSpreadsheet, Bot, Sparkles, Search, Smartphone } from'lucide-react';
import { authService } from'../../../services/authService';

interface AnalyticsAdminViewProps {
  onSuccessToast: (msg: string) => void;
}

export const AnalyticsAdminView: React.FC<AnalyticsAdminViewProps> = ({ onSuccessToast }) => {
  const [overview, setOverview] = useState<any>(null);
  const [business, setBusiness] = useState<any>(null);
  const [aiVisibility, setAiVisibility] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const headers = { ...authService.getAuthHeaders() };
      const [ovRes, bzRes, aiRes] = await Promise.all([
        fetch('/api/admin/overview-metrics', { headers }),
        fetch('/api/admin/business-analytics', { headers }),
        fetch('/api/admin/ai-visibility-metrics', { headers }).catch(() => null),
      ]);
      const ovJson = await ovRes.json();
      const bzJson = await bzRes.json();
      if (!ovRes.ok || !ovJson?.success) {
        throw new Error(ovJson?.error ||'تعذر تحميل بيانات التحليلات');
      }
      setOverview(ovJson);
      if (bzRes.ok && bzJson?.success) {
        setBusiness(bzJson);
      }
      if (aiRes && aiRes.ok) {
        const aiJson = await aiRes.json().catch(() => null);
        if (aiJson?.success) {
          setAiVisibility(aiJson);
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message ||'حدث خطأ أثناء تحميل الإحصائيات');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const totalUsers = overview?.users?.total ?? 0;
  const verifiedUsers = overview?.users?.verified ?? 0;
  const activePaid = overview?.subscriptions?.activePaid ?? 0;
  const conversionRate = totalUsers > 0 ? ((activePaid / totalUsers) * 100).toFixed(2) :'0.00';

  const countryEntries: Array<[string, number]> = Object.entries(overview?.users?.countryCounts || {})
    .map(([k, v]) => [k, Number(v || 0)] as [string, number])
    .sort((a, b) => b[1] - a[1]);

  const triggerDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportCSV = () => {
    if (!overview) return;
    const today = new Date().toISOString().slice(0, 10);
    const rows: string[][] = [
      ['المؤشر','القيمة'],
      ['تاريخ التقرير', new Date().toISOString()],
      ['إجمالي المستخدمين', String(overview.users.total)],
      ['المستخدمون الموثقون', String(overview.users.verified)],
      ['المسؤولون', String(overview.users.admins)],
      ['أعضاء الباقة المجانية', String(overview.users.tierCounts?.FREE ?? 0)],
      ['أعضاء PRO', String(overview.users.tierCounts?.PRO ?? 0)],
      ['أعضاء VIP', String(overview.users.tierCounts?.VIP ?? 0)],
      ['الاشتراكات المدفوعة النشطة', String(overview.subscriptions.activePaid)],
      ['إجمالي الإيرادات المؤكدة USD', String(overview.revenue.approvedRevenueUsd)],
      ['الطلبات المعلقة USDT', String(overview.revenue.pendingUsdtCount)],
      ['رصيد التوكنز المتداول', String(overview.tokens.totalBalanceInCirculation)],
      ['إجمالي التوكنز المستهلكة', String(overview.tokens.totalConsumed)],
      ['إجمالي التوصيات', String(overview.signals.total)],
      ['نسبة نجاح التوصيات %', String(overview.signals.winRatePercent)],
      ['عمولات الأفلييت USD', String(overview.affiliate.totalCommissionsUsd)],
      ['تذاكر الدعم المفتوحة', String(overview.support.openTickets)],
      ...(aiVisibility?.totals
        ? [
            ['زيارات الإحالة من الذكاء الاصطناعي (AI Referrals)', String(aiVisibility.totals.aiReferrals ?? 0)],
            ['زيارات زحف بوتات الذكاء الاصطناعي ومحركات البحث', String(aiVisibility.totals.aiBotCrawls ?? 0)],
            ['الزيارات العضوية من محركات البحث', String(aiVisibility.totals.organicSearchVisits ?? 0)],
            ['نقرات التحميل نحو Google Play', String(aiVisibility.totals.googlePlayClicks ?? 0)],
          ]
        : []),
      ...countryEntries.map(([country, count]) => [`الدولة: ${country}`, String(count)]),
    ];
    const csv ='\uFEFF' + rows.map((r) => r.map((c) =>`"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
    triggerDownload(csv,`GOLDPRICE_Analytics_${today}.csv`,'text/csv;charset=utf-8;');
    onSuccessToast('تم تصدير تقرير التحليلات الفعلي بصيغة CSV بنجاح.');
  };

  const handleExportJSON = () => {
    if (!overview) return;
    const today = new Date().toISOString().slice(0, 10);
    const payload = {
      exportedAt: new Date().toISOString(),
      platform:'GoldPulse Live',
      overview,
      businessAreas: business?.areas || null,
      aiVisibility: aiVisibility || null,
    };
    triggerDownload(JSON.stringify(payload, null, 2),`GOLDPRICE_Analytics_${today}.json`,'application/json;charset=utf-8;');
    onSuccessToast('تم تصدير التقرير الكامل بصيغة JSON بنجاح.');
  };

  return (
    <div className="space-y-6 dir-rtl font-['Cairo',sans-serif]">
      {/* Header */}
      <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-black text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#F5F6F8]" />
            <span>مركز التقارير والتحليلات الفعلي (Analytics & Revenue)</span>
          </h1>
          <p className="text-xs text-[#B0B5BF] font-medium mt-1">
            أرقام وإحصائيات مباشرة مستخرجة من قاعدة البيانات الفعليّة للمنصة دون تقديرات افتراضية.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadAnalytics}
            disabled={isLoading}
            className="px-3.5 py-2 rounded-xl bg-[#050506] text-[#F5F6F8] border border-white/15 font-bold text-xs hover:bg-[#111115] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ?'animate-spin' :''}`} />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={!overview}
            className="px-3.5 py-2 rounded-xl bg-[#050506] text-white border border-white/15 font-bold text-xs hover:border-[#C9A24B]/40 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#F5F6F8]" />
            <span>تصدير CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportJSON}
            disabled={!overview}
            className="px-3.5 py-2 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:bg-[#C9A24B] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <FileJson className="w-3.5 h-3.5" />
            <span>تصدير JSON</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 text-[#D4D7DE] text-xs font-bold">
          {errorMsg}
        </div>
      )}

      {/* Real KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 space-y-1">
          <div className="flex items-center justify-between text-[#B0B5BF]">
            <span className="text-xs font-bold">معدل التحويل للعضويات المدفوعة</span>
            <Users className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">{conversionRate}%</div>
          <div className="text-[11px] text-[#B0B5BF]">
            {activePaid} اشتراك نشط من أصل {totalUsers} عضو
          </div>
        </div>

        <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 space-y-1">
          <div className="flex items-center justify-between text-[#B0B5BF]">
            <span className="text-xs font-bold">نسبة توثيق البريد الإلكتروني</span>
            <ShieldCheck className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <div className="text-2xl font-black text-white font-mono">
            {totalUsers > 0 ? ((verifiedUsers / totalUsers) * 100).toFixed(1) :'0.0'}%
          </div>
          <div className="text-[11px] text-[#B0B5BF]">
            {verifiedUsers} حساب موثق من أصل {totalUsers}
          </div>
        </div>

        <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 space-y-1">
          <div className="flex items-center justify-between text-[#B0B5BF]">
            <span className="text-xs font-bold">إجمالي الإيرادات المؤكدة</span>
            <DollarSign className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">
            ${(overview?.revenue?.approvedRevenueUsd ?? 0).toFixed(2)}
          </div>
          <div className="text-[11px] text-[#B0B5BF]">
            بوابات الدفع: ${(overview?.revenue?.completedOrdersUsd ?? 0).toFixed(2)} • USDT: ${(overview?.revenue?.approvedUsdtUsd ?? 0).toFixed(2)}
          </div>
        </div>

        <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 space-y-1">
          <div className="flex items-center justify-between text-[#B0B5BF]">
            <span className="text-xs font-bold">توزيع النطاق الجغرافي</span>
            <Globe className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <div className="text-2xl font-black text-white font-mono">{countryEntries.length}</div>
          <div className="text-[11px] text-[#B0B5BF]">
            {countryEntries[0] ?`الأكثر تسجيلاً: ${countryEntries[0][0]} (${countryEntries[0][1]})` :'لا توجد بيانات دول مسجلة'}
          </div>
        </div>
      </div>

      {/* Breakdown Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 space-y-4">
          <h3 className="text-sm font-black text-white">توزيع الباقات ومؤشرات العضوية</h3>
          <div className="space-y-3">
            {[
              { label:'الباقة المجانية (FREE)', count: overview?.users?.tierCounts?.FREE ?? 0, color:'bg-[#17171D]' },
              { label:'العضوية الذهبية (PRO)', count: overview?.users?.tierCounts?.PRO ?? 0, color:'bg-[#C9A24B]' },
              { label:'العضوية الملكية (VIP)', count: overview?.users?.tierCounts?.VIP ?? 0, color:'bg-[#17171D]' },
            ].map((item) => {
              const pct = totalUsers > 0 ? Math.round((item.count / totalUsers) * 100) : 0;
              return (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[#F5F6F8]">{item.label}</span>
                    <span className="font-mono text-white">{item.count} ({pct}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#050506] overflow-hidden border border-white/15">
                    <div className={`h-full ${item.color}`} style={{ width:`${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 space-y-4">
          <h3 className="text-sm font-black text-white">التوزيع الجغرافي الفعلي للمستخدمين</h3>
          {countryEntries.length === 0 ? (
            <div className="p-8 text-center text-xs font-bold text-[#8A8F99] bg-[#050506] rounded-2xl border border-white/15">
              لا توجد بيانات دول مسجلة حتى الآن
            </div>
          ) : (
            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {countryEntries.map(([country, count]) => {
                const pct = totalUsers > 0 ? ((count / totalUsers) * 100).toFixed(1) :'0.0';
                return (
                  <div key={country} className="p-3 rounded-2xl bg-[#050506] border border-white/15 flex items-center justify-between text-xs">
                    <span className="font-bold text-white">{country}</span>
                    <span className="font-mono text-[#F5F6F8] font-bold">{count} عضو ({pct}%)</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Platform Coverage Snapshot */}
      {business?.areas && (
        <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div className="p-3 rounded-2xl bg-[#050506] border border-white/15">
            <span className="text-[#B0B5BF] block">أخبار RSS المخزنة</span>
            <strong className="text-white text-base font-mono">{business.areas.newsAndRss?.rssCachedItems ?? 0}</strong>
          </div>
          <div className="p-3 rounded-2xl bg-[#050506] border border-white/15">
            <span className="text-[#B0B5BF] block">دروس الأكاديمية</span>
            <strong className="text-white text-base font-mono">{business.areas.academy?.totalLessons ?? 0}</strong>
          </div>
          <div className="p-3 rounded-2xl bg-[#050506] border border-white/15">
            <span className="text-[#B0B5BF] block">مشتركو التنبيهات (Push)</span>
            <strong className="text-[#F5F6F8] text-base font-mono">{business.areas.alertsAndPush?.pushSubscribersCount ?? 0}</strong>
          </div>
          <div className="p-3 rounded-2xl bg-[#050506] border border-white/15">
            <span className="text-[#B0B5BF] block">سجلات الويب هوك</span>
            <strong className="text-[#F5F6F8] text-base font-mono">{business.areas.securityAndAudit?.webhookLogsCount ?? 0}</strong>
          </div>
        </div>
      )}

      {/* AI Visibility, Organic Search & Google Play Telemetry */}
      <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-[#C9A24B]/30 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C9A24B]" />
              <span>مؤشرات الظهور في الذكاء الاصطناعي ومحركات البحث ومتجر Google Play</span>
            </h3>
            <p className="text-[11px] text-[#B0B5BF] mt-0.5">
              رصد مباشر لحركة زحف أنظمة AI، الإحالات من ChatGPT / Perplexity / Gemini، البحث العضوي، ونقرات التحميل الرسمية لتطبيق com.goldpulselive.app.
            </p>
          </div>
          {aiVisibility?.integrations?.utmPlayUrlTemplate && (
            <a
              href={aiVisibility.integrations.utmPlayUrlTemplate}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-[#111115] border border-white/15 text-[11px] font-bold text-[#C9A24B] hover:border-[#C9A24B]/50"
            >
              Google Play (com.goldpulselive.app)
            </a>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-[#050506] border border-white/15 space-y-1">
            <div className="flex items-center justify-between text-[#B0B5BF]">
              <span>إحالات الذكاء الاصطناعي</span>
              <Sparkles className="w-4 h-4 text-[#C9A24B]" />
            </div>
            <strong className="text-xl font-black text-white font-mono block">
              {aiVisibility?.totals?.aiReferrals ?? 0}
            </strong>
            <span className="text-[10px] text-[#8A8F99]">ChatGPT, Perplexity, Gemini, Claude</span>
          </div>

          <div className="p-4 rounded-2xl bg-[#050506] border border-white/15 space-y-1">
            <div className="flex items-center justify-between text-[#B0B5BF]">
              <span>زحف بوتات الذكاء والبحث</span>
              <Bot className="w-4 h-4 text-[#F5F6F8]" />
            </div>
            <strong className="text-xl font-black text-white font-mono block">
              {aiVisibility?.totals?.aiBotCrawls ?? 0}
            </strong>
            <span className="text-[10px] text-[#8A8F99]">OAI-SearchBot, GPTBot, Google-Extended</span>
          </div>

          <div className="p-4 rounded-2xl bg-[#050506] border border-white/15 space-y-1">
            <div className="flex items-center justify-between text-[#B0B5BF]">
              <span>الزيارات العضوية (Search)</span>
              <Search className="w-4 h-4 text-[#F5F6F8]" />
            </div>
            <strong className="text-xl font-black text-white font-mono block">
              {aiVisibility?.totals?.organicSearchVisits ?? 0}
            </strong>
            <span className="text-[10px] text-[#8A8F99]">Google, Bing, DuckDuckGo</span>
          </div>

          <div className="p-4 rounded-2xl bg-[#050506] border border-white/15 space-y-1">
            <div className="flex items-center justify-between text-[#B0B5BF]">
              <span>نقرات متجر Google Play</span>
              <Smartphone className="w-4 h-4 text-[#C9A24B]" />
            </div>
            <strong className="text-xl font-black text-[#C9A24B] font-mono block">
              {aiVisibility?.totals?.googlePlayClicks ?? 0}
            </strong>
            <span className="text-[10px] text-[#8A8F99]">الفوتر، مركز التحميل، وتفاصيل التطبيق</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-[#050506] border border-white/15 space-y-2">
            <h4 className="font-bold text-white">توزيع إحالات الذكاء الاصطناعي</h4>
            {Array.isArray(aiVisibility?.byAiSource) && aiVisibility.byAiSource.length > 0 ? (
              aiVisibility.byAiSource.slice(0, 6).map((item: any) => (
                <div key={item.name} className="flex items-center justify-between text-[11px] text-[#D4D7DE]">
                  <span>{item.name}</span>
                  <span className="font-mono font-bold">{item.count}</span>
                </div>
              ))
            ) : (
              <p className="text-[11px] text-[#8A8F99]">بانتظار تسجيل أول إحالة من منصات AI</p>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-[#050506] border border-white/15 space-y-2">
            <h4 className="font-bold text-white">نشاط بوتات الزحف والاستكشاف</h4>
            {Array.isArray(aiVisibility?.byBot) && aiVisibility.byBot.length > 0 ? (
              aiVisibility.byBot.slice(0, 6).map((item: any) => (
                <div key={item.name} className="flex items-center justify-between text-[11px] text-[#D4D7DE]">
                  <span className="font-mono">{item.name}</span>
                  <span className="font-mono font-bold">{item.count}</span>
                </div>
              ))
            ) : (
              <p className="text-[11px] text-[#8A8F99]">لم تُسجّل زيارات بوتات في هذه الجلسة بعد</p>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-[#050506] border border-white/15 space-y-2">
            <h4 className="font-bold text-white">أكثر الصفحات استشهاداً ووصولاً</h4>
            {Array.isArray(aiVisibility?.topAiLandingPages) && aiVisibility.topAiLandingPages.length > 0 ? (
              aiVisibility.topAiLandingPages.slice(0, 6).map((item: any) => (
                <div key={item.name} className="flex items-center justify-between text-[11px] text-[#D4D7DE] gap-2">
                  <span className="truncate font-mono" dir="ltr">{item.name}</span>
                  <span className="font-mono font-bold shrink-0">{item.count}</span>
                </div>
              ))
            ) : (
              <p className="text-[11px] text-[#8A8F99]">ستظهر المسارات المستشهد بها هنا تلقائياً</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
