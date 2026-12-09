import React, { useState, useEffect } from 'react';
import {
  AIAnalysisResult,
  VerificationStatusType,
} from '../../types/chartAnalyst';
import { chartAnalystService } from '../../services/chartAnalystService';
import { exportAnalysisToPdf } from '../../utils/chartReportPdfExporter';
import {
  Search,
  Bookmark,
  Share2,
  Trash2,
  CheckCircle2,
  Clock,
  FileText,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react';

interface AnalysisHistoryPageProps {
  onSelectAnalysis: (analysis: AIAnalysisResult) => void;
  onOpenShareModal: (analysis: AIAnalysisResult) => void;
}

const fmtPrice = (val: number | null | undefined) =>
  typeof val === 'number' && Number.isFinite(val)
    ? val.toLocaleString('en-US', { maximumFractionDigits: 4 })
    : 'غير محدد';

export const AnalysisHistoryPage: React.FC<AnalysisHistoryPageProps> = ({
  onSelectAnalysis,
  onOpenShareModal,
}) => {
  const [history, setHistory] = useState<AIAnalysisResult[]>(() =>
    chartAnalystService.getAnalysisHistory()
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPair, setSelectedPair] = useState<string>('ALL');
  const [selectedTradeType, setSelectedTradeType] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [onlyBookmarks, setOnlyBookmarks] = useState(false);
  const [editingVerificationId, setEditingVerificationId] = useState<string | null>(null);
  const [checkingMarketId, setCheckingMarketId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const refreshHistory = () => {
    setHistory(chartAnalystService.getAnalysisHistory());
  };

  useEffect(() => {
    const unsub = chartAnalystService.subscribe(refreshHistory);
    return () => {
      unsub();
    };
  }, []);

  const handleToggleBookmark = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    chartAnalystService.toggleBookmark(id);
    refreshHistory();
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('هل أنت متأكد من إزالة هذا التحليل من سجلك؟')) {
      chartAnalystService.deleteAnalysis(id);
      refreshHistory();
    }
  };

  const handleUpdateStatus = async (
    id: string,
    status: VerificationStatusType,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    setEditingVerificationId(null);
    const res = await chartAnalystService.trackOrVerifyOutcome(id, { status });
    if (!res.success) {
      chartAnalystService.updateVerificationStatus(id, status);
    }
    setStatusNotice(`تم تحديث حالة الصفقة إلى: ${status}`);
    setTimeout(() => setStatusNotice(null), 3500);
    refreshHistory();
  };

  const handleCheckMarketOutcome = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCheckingMarketId(id);
    try {
      const res = await chartAnalystService.trackOrVerifyOutcome(id, { autoCheckMarket: true });
      if (res.success && res.marketCheck) {
        setStatusNotice(
          res.marketCheck.noteAr || `تم فحص السوق الفعلي: الحالة ${res.marketCheck.detectedStatus}`
        );
      } else {
        setStatusNotice(res.error || 'تعذر التحقق التلقائي من السوق حالياً، يمكنك التحديث يدوياً.');
      }
      refreshHistory();
    } finally {
      setCheckingMarketId(null);
      setTimeout(() => setStatusNotice(null), 5000);
    }
  };

  const filteredHistory = (history || []).filter((item) => {
    if (onlyBookmarks && !item.isBookmarked) return false;
    if (selectedPair !== 'ALL' && !item.pairSymbol.toUpperCase().includes(selectedPair)) return false;
    if (selectedTradeType !== 'ALL' && item.tradeType !== selectedTradeType) return false;
    if (selectedStatus !== 'ALL' && (item.verificationStatus || 'PENDING') !== selectedStatus) {
      return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        item.pairSymbol.toLowerCase().includes(q) ||
        item.assetLabelAr.toLowerCase().includes(q) ||
        item.timeframe.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const getStatusBadge = (status?: VerificationStatusType) => {
    switch (status) {
      case 'TP1_HIT':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#111115] text-white border border-[#C9A24B]/40">
            تم تحقيق TP1
          </span>
        );
      case 'TP2_HIT':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#111115] text-white border border-[#C9A24B]/50">
            تم تحقيق TP2
          </span>
        );
      case 'TP3_HIT':
      case 'WIN':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#17171D] text-white border border-[#C9A24B]/60">
            ربح كامل TP3
          </span>
        );
      case 'SL_HIT':
      case 'LOSS':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#111115] text-[#B0B5BF] border border-white/15">
            تم ضرب وقف الخسارة
          </span>
        );
      case 'INVALIDATED':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#111115] text-[#8A8F99] border border-white/10">
            تم إلغاء الفكرة الفنية
          </span>
        );
      case 'EXPIRED':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#111115] text-[#8A8F99] border border-white/10">
            منتهي الصلاحية
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#111115] text-[#D4D7DE] border border-white/15">
            قيد المتابعة
          </span>
        );
    }
  };

  return (
    <div dir="rtl" className="space-y-6 font-['Cairo',sans-serif]">
      <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2.5">
              <Clock className="w-6 h-6 text-[#D4D7DE]" />
              <span>سجل التحليلات والتتبع الواقعي للصفقات</span>
            </h2>
            <p className="text-xs text-[#8A8F99] mt-1">
              مراجعة جميع التحليلات المحفوظة، التحقق التلقائي أو اليدوي من نتائج السوق، وتصدير التقارير.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs bg-[#111115] text-[#D4D7DE] px-3 py-1.5 rounded-xl border border-white/10 font-bold">
              إجمالي السجل: {history.length}
            </span>
            <span className="text-xs bg-[#111115] text-[#D4D7DE] px-3 py-1.5 rounded-xl border border-[#C9A24B]/35 font-bold flex items-center gap-1.5">
              <Bookmark className="w-3.5 h-3.5 fill-[#D4D7DE] text-[#D4D7DE]" />
              <span>المفضلة: {(history || []).filter((h) => h && h.isBookmarked).length}</span>
            </span>
          </div>
        </div>

        {statusNotice && (
          <div className="mb-4 px-4 py-2.5 rounded-xl bg-[#111115] border border-[#C9A24B]/40 text-xs font-bold text-[#D4D7DE]">
            {statusNotice}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8A8F99] absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="بحث بالرمز أو الإطار الزمني..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#111115] border border-white/10 rounded-xl pr-9 pl-3 py-2.5 text-xs text-white placeholder-[#8A8F99] focus:outline-none focus:border-[#C9A24B]/60"
            />
          </div>

          <select
            value={selectedPair}
            onChange={(e) => setSelectedPair(e.target.value)}
            className="bg-[#111115] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-[#D4D7DE] focus:outline-none focus:border-[#C9A24B]/60"
          >
            <option value="ALL">جميع الأزواج والأصول</option>
            <option value="XAU">الذهب XAU/USD</option>
            <option value="XAG">الفضة XAG/USD</option>
            <option value="BTC">البيتكوين BTC/USD</option>
            <option value="EUR">اليورو EUR/USD</option>
            <option value="GBP">الباوند GBP/USD</option>
            <option value="NAS">ناسداك NAS100</option>
          </select>

          <select
            value={selectedTradeType}
            onChange={(e) => setSelectedTradeType(e.target.value)}
            className="bg-[#111115] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-[#D4D7DE] focus:outline-none focus:border-[#C9A24B]/60"
          >
            <option value="ALL">جميع التوصيات</option>
            <option value="BUY">شراء BUY</option>
            <option value="SELL">بيع SELL</option>
            <option value="WAIT">انتظار WAIT</option>
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="bg-[#111115] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-[#D4D7DE] focus:outline-none focus:border-[#C9A24B]/60"
          >
            <option value="ALL">جميع حالات التتبع</option>
            <option value="PENDING">قيد المتابعة PENDING</option>
            <option value="TP1_HIT">تحقيق TP1</option>
            <option value="TP2_HIT">تحقيق TP2</option>
            <option value="TP3_HIT">تحقيق TP3 / WIN</option>
            <option value="SL_HIT">وقف الخسارة SL</option>
            <option value="INVALIDATED">إلغاء الفكرة</option>
            <option value="EXPIRED">منتهية</option>
          </select>

          <button
            onClick={() => setOnlyBookmarks(!onlyBookmarks)}
            className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              onlyBookmarks
                ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B]'
                : 'bg-[#111115] text-[#D4D7DE] border-white/10 hover:border-[#C9A24B]/50'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${onlyBookmarks ? 'fill-[#050506]' : ''}`} />
            <span>المفضلة فقط</span>
          </button>
        </div>
      </div>

      {filteredHistory.length === 0 ? (
        <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-12 text-center space-y-3">
          <Clock className="w-10 h-10 text-[#8A8F99] mx-auto" />
          <h3 className="text-base font-bold text-white">لا توجد تحليلات مطابقة</h3>
          <p className="text-xs text-[#8A8F99] max-w-md mx-auto">
            ارفع صورة شارت جديدة في مساحة التحليل لتوثيق خطط التداول ومتابعة نتائجها الفعلية هنا.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredHistory.map((item) => {
            const confRaw = item.evaluationMetrics?.analysisConfidence;
            const conf =
              typeof confRaw === 'number'
                ? confRaw
                : confRaw?.score ?? item.confidenceScore ?? 0;
            const qualityRaw = item.evaluationMetrics?.setupQuality;
            const quality =
              typeof qualityRaw === 'number'
                ? qualityRaw
                : qualityRaw?.score ?? item.goldPulseScore ?? 0;

            return (
              <div
                key={item.id}
                onClick={() => onSelectAnalysis(item)}
                className="bg-[#0B0B0F] border border-white/10 hover:border-[#C9A24B]/50 rounded-2xl overflow-hidden shadow-xl transition-all group cursor-pointer flex flex-col justify-between"
              >
                <div className="relative h-44 bg-[#050506] overflow-hidden">
                  <img
                    src={item.annotatedImageUrl || item.rawImageUrl}
                    alt={item.pairSymbol}
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#050506] via-transparent to-[#050506]/40" />

                  <div className="absolute top-3 right-3 left-3 flex items-center justify-between">
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-black flex items-center gap-1 border backdrop-blur-sm ${
                        item.tradeType === 'BUY'
                          ? 'bg-[#111115]/90 text-[#D4D7DE] border-[#C9A24B]/45'
                          : item.tradeType === 'SELL'
                          ? 'bg-[#111115]/90 text-[#B0B5BF] border-white/20'
                          : 'bg-[#111115]/90 text-[#8A8F99] border-white/10'
                      }`}
                    >
                      {item.tradeType === 'BUY' ? (
                        <TrendingUp className="w-3.5 h-3.5" />
                      ) : item.tradeType === 'SELL' ? (
                        <TrendingDown className="w-3.5 h-3.5" />
                      ) : (
                        <Minus className="w-3.5 h-3.5" />
                      )}
                      <span>{item.tradeType}</span>
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={(e) => handleToggleBookmark(item.id, e)}
                        title="المفضلة"
                        className={`p-1.5 rounded-lg border transition-colors ${
                          item.isBookmarked
                            ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B]'
                            : 'bg-[#111115]/85 text-[#D4D7DE] border-white/15 hover:border-[#C9A24B]/50 hover:text-white'
                        }`}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${item.isBookmarked ? 'fill-[#050506]' : ''}`} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          exportAnalysisToPdf(item);
                        }}
                        title="تصدير PDF"
                        className="p-1.5 rounded-lg bg-[#111115]/85 text-[#D4D7DE] border border-white/15 hover:border-[#C9A24B]/50 hover:text-white"
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenShareModal(item);
                        }}
                        title="مشاركة"
                        className="p-1.5 rounded-lg bg-[#111115]/85 text-[#D4D7DE] border border-white/15 hover:border-[#C9A24B]/50 hover:text-white"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="absolute bottom-2.5 right-3 left-3 flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-black text-white">{item.pairSymbol}</h3>
                      <span className="text-[11px] text-[#B0B5BF] font-bold">
                        {item.assetLabelAr} • {item.timeframe}
                      </span>
                    </div>
                    <span className="bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/30 text-[10px] font-bold px-2 py-0.5 rounded-md">
                      {item.detectedSource || 'Chart'}
                    </span>
                  </div>
                </div>

                <div className="p-4 space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center text-[11px] bg-[#111115] p-2.5 rounded-xl border border-white/10">
                    <div>
                      <span className="text-[#8A8F99] block">الدخول</span>
                      <span className="text-white font-black">{fmtPrice(item.optimalEntry)}</span>
                    </div>
                    <div>
                      <span className="text-[#8A8F99] block">TP1</span>
                      <span className="text-white font-black">{fmtPrice(item.takeProfit1)}</span>
                    </div>
                    <div>
                      <span className="text-[#8A8F99] block">SL</span>
                      <span className="text-[#B0B5BF] font-black">{fmtPrice(item.stopLoss)}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#B0B5BF]">
                    <span>
                      ثقة القراءة: <strong className="text-white">{conf}%</strong>
                    </span>
                    <span>
                      جودة الإعداد: <strong className="text-[#D4D7DE]">{quality}/100</strong>
                    </span>
                    <span className="font-bold text-[#D4D7DE]">
                      {item.riskLevel}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <div>{getStatusBadge(item.verificationStatus)}</div>
                    <div className="text-[10px] text-[#8A8F99]">
                      {new Date(item.timestamp).toLocaleDateString('ar-EG', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>

                  {editingVerificationId === item.id ? (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="p-3 bg-[#111115] border border-[#C9A24B]/40 rounded-xl space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-bold text-[#D4D7DE]">توثيق نتيجة الصفقة:</p>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingVerificationId(null);
                          }}
                          className="text-[10px] text-[#8A8F99] hover:text-white"
                        >
                          إغلاق
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                        <button
                          onClick={(e) => handleUpdateStatus(item.id, 'TP1_HIT', e)}
                          className="p-1.5 bg-[#17171D] text-white rounded border border-[#C9A24B]/35 hover:border-[#C9A24B]/60 font-bold"
                        >
                          حقق TP1
                        </button>
                        <button
                          onClick={(e) => handleUpdateStatus(item.id, 'TP2_HIT', e)}
                          className="p-1.5 bg-[#17171D] text-white rounded border border-[#C9A24B]/40 hover:border-[#C9A24B]/70 font-bold"
                        >
                          حقق TP2
                        </button>
                        <button
                          onClick={(e) => handleUpdateStatus(item.id, 'TP3_HIT', e)}
                          className="p-1.5 bg-[#C9A24B] text-[#050506] rounded border border-[#C9A24B] hover:bg-[#DFBE6F] font-bold"
                        >
                          حقق TP3 بالكامل
                        </button>
                        <button
                          onClick={(e) => handleUpdateStatus(item.id, 'SL_HIT', e)}
                          className="p-1.5 bg-[#0B0B0F] text-[#B0B5BF] rounded border border-white/15 hover:text-white font-bold"
                        >
                          ضرب Stop Loss
                        </button>
                        <button
                          onClick={(e) => handleUpdateStatus(item.id, 'INVALIDATED', e)}
                          className="p-1.5 bg-[#0B0B0F] text-[#8A8F99] rounded border border-white/10 hover:text-white font-bold"
                        >
                          إلغاء الفكرة
                        </button>
                        <button
                          onClick={(e) => handleUpdateStatus(item.id, 'EXPIRED', e)}
                          className="p-1.5 bg-[#0B0B0F] text-[#8A8F99] rounded border border-white/10 hover:text-white font-bold"
                        >
                          منتهية
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 text-[11px] pt-1">
                      <button
                        onClick={(e) => handleCheckMarketOutcome(item.id, e)}
                        disabled={checkingMarketId === item.id}
                        className="font-bold text-[#D4D7DE] hover:text-white flex items-center gap-1 disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${checkingMarketId === item.id ? 'animate-spin' : ''}`}
                        />
                        <span>فحص السوق الفعلي</span>
                      </button>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingVerificationId(item.id);
                        }}
                        className="font-bold text-[#D4D7DE] hover:text-white hover:underline flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>تحديث يدوي</span>
                      </button>

                      <button
                        onClick={(e) => handleDelete(item.id, e)}
                        title="حذف"
                        className="text-[#8A8F99] hover:text-white transition-colors p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
