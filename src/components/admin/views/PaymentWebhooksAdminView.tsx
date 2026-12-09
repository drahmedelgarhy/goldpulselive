import React, { useState, useEffect } from'react';
import {
  Webhook,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Search,
  Filter,
  Copy,
  Check,
  Eye,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  ExternalLink,
  Code2,
  Terminal,
  Activity,
  Server
} from'lucide-react';
import { paymentService } from'../../../services/paymentService';
import { WebhookLogRecord } from'../../../types/payment';

interface PaymentWebhooksAdminViewProps {
  onSuccessToast: (msg: string) => void;
}

export const PaymentWebhooksAdminView: React.FC<PaymentWebhooksAdminViewProps> = ({ onSuccessToast }) => {
  const [logs, setLogs] = useState<WebhookLogRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [gatewayFilter, setGatewayFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [webhookUrlsData, setWebhookUrlsData] = useState<{
    baseUrl: string;
    endpoints: Record<string, string>;
    liveVsSandbox: Record<string, string>;
  } | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedPayloadLog, setSelectedPayloadLog] = useState<WebhookLogRecord | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await paymentService.fetchWebhookLogs({
        gateway: gatewayFilter,
        status: statusFilter,
        search: searchQuery,
      });
      if (res.success) {
        setLogs(res.logs || []);
      }

      const urls = await paymentService.fetchWebhookUrls();
      if (urls) {
        setWebhookUrlsData(urls);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [gatewayFilter, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadData();
  };

  const handleCopyUrl = (key: string, url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedKey(key);
    onSuccessToast('تم نسخ رابط الـ Webhook بنجاح');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleClearLogs = async () => {
    if (window.confirm('هل أنت تأكد من مسح جميع سجلات الـ Webhooks المخزنة بالسيرفر؟')) {
      const success = await paymentService.clearWebhookLogs();
      if (success) {
        onSuccessToast('تم مسح جميع سجلات الـ Webhook بنجاح');
        loadData();
      }
    }
  };

  const getStatusBadge = (status: WebhookLogRecord['executionStatus']) => {
    switch (status) {
      case'success':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>ناجح (Success)</span>
          </span>
        );
      case'failed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#111115] text-[#D4D7DE] border border-white/15">
            <XCircle className="w-3.5 h-3.5" />
            <span>فشل (Failed)</span>
          </span>
        );
      case'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>مرفوض (Rejected)</span>
          </span>
        );
      case'idempotent_duplicate':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#111115] text-[#F5F6F8] border border-white/15">
            <Activity className="w-3.5 h-3.5" />
            <span>تكرار يتكرر (Idempotent)</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-gray-500/10 text-gray-400 border border-gray-500/20">
            <span>معالج (Info)</span>
          </span>
        );
    }
  };

  const getSignatureBadge = (sig: WebhookLogRecord['signatureVerified']) => {
    switch (sig) {
      case'verified':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F5F6F8]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>توقيع موثق</span>
          </span>
        );
      case'failed':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D4D7DE]">
            <XCircle className="w-3.5 h-3.5" />
            <span>توقيع غير صالح</span>
          </span>
        );
      case'skipped_no_secret':
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F5F6F8]">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>بدون توقيع</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 font-['Cairo',sans-serif] dir-rtl">
      
      {/* Overview Banner */}
      <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-xl flex flex-col md:flex-row items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-center text-[#F5F6F8]">
              <Webhook className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">إدارة الـ Webhooks وسجلات الاستجابة (Webhooks & Event Logs)</h2>
              <p className="text-xs text-gray-400 mt-0.5">
                مراقبة حية للأحداث الواردة من Kashier و PayPal و Stripe والتحقق من التوقيع ومنع التكرار (Idempotency)
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-white text-xs font-bold transition flex items-center gap-2 border border-[#17171D] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ?'animate-spin text-[#F5F6F8]' :''}`} />
            <span>تحديث السجلات</span>
          </button>

          <button
            onClick={handleClearLogs}
            className="px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] text-xs font-bold transition flex items-center gap-2 border border-white/15 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>مسح السجلات</span>
          </button>
        </div>
      </div>

      {/* Webhook URLs Reference Box */}
      {webhookUrlsData && (
        <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 space-y-4">
          <div className="flex items-center justify-between border-b border-white/15 pb-3">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Server className="w-4 h-4 text-[#F5F6F8]" />
              <span>عناوين الـ Webhook المعتمدة للنظام (Active Webhook Endpoints)</span>
            </h3>
            <span className="text-[11px] font-bold text-gray-400 bg-[#050506] px-3 py-1 rounded-lg border border-white/15">
              Base URL:<span className="text-[#F5F6F8] font-mono">{webhookUrlsData.baseUrl}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {Object.entries(webhookUrlsData.endpoints).map(([key, url]) => (
              <div key={key} className="bg-[#050506] p-3.5 rounded-2xl border border-white/15 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#F5F6F8] uppercase flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5" />
                    <span>{key} Webhook Endpoint</span>
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35">
                    HTTP POST / GET
                  </span>
                </div>

                <div className="p-2 rounded-xl bg-[#0A0A0D] border border-white/15 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-gray-300 truncate dir-ltr select-all">
                    {url}
                  </span>
                  <button
                    onClick={() => handleCopyUrl(key, url)}
                    className="p-1.5 rounded-lg bg-[#111115] hover:bg-[#17171D] text-gray-300 hover:text-white transition cursor-pointer shrink-0"
                    title="نسخ الرابط"
                  >
                    {copiedKey === key ?<Check className="w-3.5 h-3.5 text-[#F5F6F8]" /> :<Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters and Search Bar */}
      <div className="bg-[#0A0A0D] p-4 rounded-3xl border border-white/15 flex flex-col md:flex-row items-center justify-between gap-3">
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث برقم الطلب، المعاملة، الإيميل..."
            className="w-full bg-[#050506] border border-white/15 rounded-xl pr-10 pl-4 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#C9A24B]"
          />
        </form>

        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto">
          {/* Gateway Filter */}
          <div className="flex items-center gap-1 bg-[#050506] p-1 rounded-xl border border-white/15">
            {['all','kashier','paypal','stripe','universal'].map((gw) => (
              <button
                key={gw}
                onClick={() => setGatewayFilter(gw)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer capitalize ${
                  gatewayFilter === gw
                    ?'bg-[#C9A24B] text-[#050506]'
                    :'text-gray-400 hover:text-white'
                }`}
              >
                {gw ==='all' ?'جميع البوابات' : gw}
              </button>
            ))}
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1 bg-[#050506] p-1 rounded-xl border border-white/15">
            {['all','success','failed','rejected','idempotent_duplicate'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  statusFilter === st
                    ?'bg-[#17171D] text-white'
                    :'text-gray-400 hover:text-white'
                }`}
              >
                {st ==='all' ?'الكل' : st ==='success' ?'ناجحة' : st ==='failed' ?'فاشلة' : st ==='rejected' ?'مرفوضة' :'تكرار'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Webhook Logs Table */}
      <div className="bg-[#0A0A0D] rounded-3xl border border-white/15 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="bg-[#050506] text-gray-400 border-b border-white/15">
                <th className="p-4 font-bold">بوابة الدفع</th>
                <th className="p-4 font-bold">اسم الحدث (Event)</th>
                <th className="p-4 font-bold">رقم الطلب والمعاملة</th>
                <th className="p-4 font-bold">المبلغ والعضوية</th>
                <th className="p-4 font-bold">التوقيع الرقمي</th>
                <th className="p-4 font-bold">الحالة والنتيجة</th>
                <th className="p-4 font-bold">التاريخ</th>
                <th className="p-4 font-bold text-center">التفاصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-gray-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#F5F6F8]" />
                    <span>جاري تحميل سجلات الـ Webhook...</span>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-gray-400">
                    <Webhook className="w-8 h-8 mx-auto mb-2 text-gray-600" />
                    <p className="font-bold">لا توجد سجلات Webhook تطابق خيارات التصفية الحالية</p>
                    <p className="text-[11px] text-gray-500 mt-1">سيتم إدراج جميع استجابات وأحداث Kashier و PayPal تلقائياً فور إرسالها.</p>
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#111115] transition">
                    <td className="p-4 font-bold text-white uppercase">
                      <span className="px-2.5 py-1 rounded-lg bg-[#050506] border border-white/15 text-[#F5F6F8]">
                        {log.gateway}
                      </span>
                    </td>
                    <td className="p-4 font-mono font-bold text-gray-300">
                      {log.eventType}
                    </td>
                    <td className="p-4 space-y-1">
                      <div className="font-mono font-bold text-white dir-ltr text-right">
                        #{log.orderId ||'غير محدد'}
                      </div>
                      {log.transactionId && (
                        <div className="font-mono text-[10px] text-gray-500 dir-ltr text-right">
                          TX: {log.transactionId}
                        </div>
                      )}
                    </td>
                    <td className="p-4 space-y-0.5">
                      <div className="font-bold text-[#F5F6F8]">
                        ${log.amount || 0} {log.currency ||'USD'}
                      </div>
                      <div className="text-[11px] text-gray-400">
                        {log.membershipPlan || log.userEmail ||'—'}
                      </div>
                    </td>
                    <td className="p-4">
                      {getSignatureBadge(log.signatureVerified)}
                    </td>
                    <td className="p-4 space-y-1">
                      <div>{getStatusBadge(log.executionStatus)}</div>
                      {log.rejectionReason && (
                        <div className="text-[10px] text-[#D4D7DE] font-medium max-w-xs truncate" title={log.rejectionReason}>
                          {log.rejectionReason}
                        </div>
                      )}
                    </td>
                    <td className="p-4 text-gray-400 font-mono text-[11px] dir-ltr text-right">
                      {new Date(log.timestamp).toLocaleString('ar-EG')}
                    </td>
                    <td className="p-4 text-center">
                      <button
                        onClick={() => setSelectedPayloadLog(log)}
                        className="px-3 py-1.5 rounded-lg bg-[#111115] hover:bg-[#17171D] text-gray-300 hover:text-white transition cursor-pointer flex items-center gap-1 mx-auto"
                      >
                        <Code2 className="w-3.5 h-3.5 text-[#F5F6F8]" />
                        <span>عرض Payload</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payload Inspection Modal */}
      {selectedPayloadLog && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl dir-rtl">
            <div className="p-5 border-b border-white/15 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Code2 className="w-5 h-5 text-[#F5F6F8]" />
                <h3 className="text-base font-black text-white">
                  معاينة Payload الـ Webhook الأصلي #{selectedPayloadLog.id}
                </h3>
              </div>
              <button
                onClick={() => setSelectedPayloadLog(null)}
                className="p-2 rounded-xl bg-[#050506] hover:bg-[#111115] text-gray-400 hover:text-white transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-2 gap-3 text-xs bg-[#050506] p-3.5 rounded-2xl border border-white/15">
                <div><span className="text-gray-500">البوابة:</span><span className="font-bold text-white uppercase">{selectedPayloadLog.gateway}</span></div>
                <div><span className="text-gray-500">اسم الحدث:</span><span className="font-mono text-[#F5F6F8]">{selectedPayloadLog.eventType}</span></div>
                <div><span className="text-gray-500">رقم الطلب:</span><span className="font-mono text-white">{selectedPayloadLog.orderId ||'—'}</span></div>
                <div><span className="text-gray-500">معرف المعاملة:</span><span className="font-mono text-white">{selectedPayloadLog.transactionId ||'—'}</span></div>
                <div><span className="text-gray-500">البريد الإلكتروني:</span><span className="text-white">{selectedPayloadLog.userEmail ||'—'}</span></div>
                <div><span className="text-gray-500">تحديث السيرفر:</span><span className="text-[#F5F6F8] font-medium">{selectedPayloadLog.dbUpdateResult ||'—'}</span></div>
              </div>

              {selectedPayloadLog.originalError && (
                <div className="p-3.5 rounded-2xl bg-[#111115] border border-white/15 text-[#D4D7DE] text-xs font-mono">
                  <div className="font-bold mb-1 text-[#D4D7DE] flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    <span>الرسالة والأخطاء الأصلية المرجعة من بوابة الدفع (Error Transparency):</span>
                  </div>
                  <div>{selectedPayloadLog.originalError}</div>
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-gray-400 mb-2 block flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-[#F5F6F8]" />
                  <span>البيانات الخام المستقبلة (Raw JSON Payload):</span>
                </label>
                <pre className="p-4 rounded-2xl bg-[#050506] border border-white/15 text-[#F5F6F8] font-mono text-xs dir-ltr text-left overflow-x-auto max-h-80 select-all">
                  {JSON.stringify(selectedPayloadLog.rawPayload || {}, null, 2)}
                </pre>
              </div>

              {selectedPayloadLog.headers && (
                <div>
                  <label className="text-xs font-bold text-gray-400 mb-2 block">
                    ترويسات الطلب (HTTP Headers):
                  </label>
                  <pre className="p-4 rounded-2xl bg-[#050506] border border-white/15 text-gray-300 font-mono text-xs dir-ltr text-left overflow-x-auto max-h-40">
                    {JSON.stringify(selectedPayloadLog.headers, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-white/15 bg-[#050506] flex justify-end">
              <button
                onClick={() => setSelectedPayloadLog(null)}
                className="px-5 py-2.5 rounded-xl bg-[#C9A24B] text-[#050506] font-bold text-xs hover:bg-[#C9A24B] transition cursor-pointer"
              >
                إغلاق النافذة
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
