import React, { useState } from 'react';
import { AIAnalysisResult } from '../../types/chartAnalyst';
import { Share2, Copy, Check, MessageCircle, Send, X } from 'lucide-react';

interface ShareAnalysisModalProps {
  analysis: AIAnalysisResult | null;
  onClose: () => void;
}

export const ShareAnalysisModal: React.FC<ShareAnalysisModalProps> = ({
  analysis,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!analysis) return null;

  const tokenOrId = encodeURIComponent(analysis.shareToken || analysis.id);
  const shareUrl = `${window.location.origin}/chart-analyst?share=${tokenOrId}`;
  const fmt = (v: number | null | undefined) =>
    typeof v === 'number' && Number.isFinite(v) ? v.toLocaleString('en-US', { maximumFractionDigits: 4 }) : 'غير محدد';

  const confRaw = analysis.evaluationMetrics?.analysisConfidence;
  const conf =
    typeof confRaw === 'number'
      ? confRaw
      : confRaw?.score ?? analysis.confidenceScore ?? 0;

  const shareText = `تقرير GoldPulse Live AI الفني - ${analysis.pairSymbol} (${analysis.timeframe})
القرار: ${analysis.tradeType}
نقطة الدخول: ${fmt(analysis.optimalEntry)} | الهدف 1: ${fmt(analysis.takeProfit1)} | وقف الخسارة: ${fmt(analysis.stopLoss)}
عرض التقرير والشارت المرسوم عبر الرابط الآمن:
${shareUrl}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
  };

  const handleTelegram = () => {
    window.open(
      `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleX = () => {
    window.open(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-[#050506]/85 backdrop-blur-md flex items-center justify-center p-4 font-['Cairo',sans-serif]"
    >
      <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl space-y-5 p-6">
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">مشاركة التقرير عبر رابط آمن</h3>
              <p className="text-xs text-[#8A8F99]">عرض التقرير الفني والشارت المرسوم للقراءة فقط</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-[#8A8F99] hover:text-white p-2 rounded-xl hover:bg-[#17171D] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-[#050506] border border-white/10 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-black text-white">
              {analysis.pairSymbol} ({analysis.timeframe})
            </span>
            <span className="text-[11px] bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 px-2.5 py-0.5 rounded-md font-bold">
              GoldPulse Live Institutional Report
            </span>
          </div>
          <div className="h-36 rounded-xl overflow-hidden bg-[#0B0B0F] border border-white/10">
            <img
              src={analysis.annotatedImageUrl || analysis.rawImageUrl}
              alt={analysis.pairSymbol}
              className="w-full h-full object-contain"
            />
          </div>
          <div className="flex items-center justify-between text-xs text-[#D4D7DE] font-bold">
            <span>
              التوصية:{' '}
              <strong
                className={
                  analysis.tradeType === 'BUY'
                    ? 'text-[#F5F6F8]'
                    : analysis.tradeType === 'SELL'
                    ? 'text-[#B0B5BF]'
                    : 'text-[#D4D7DE]'
                }
              >
                {analysis.tradeType}
              </strong>
            </span>
            <span>
              درجة الإعداد: <strong className="text-white">{analysis.setupGrade}</strong>
            </span>
            <span>
              ثقة القراءة: <strong className="text-white">{conf}%</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <button
            onClick={handleWhatsApp}
            className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[#111115] hover:bg-[#17171D] border border-[#C9A24B]/35 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 text-[#D4D7DE]" />
            <span>واتساب</span>
          </button>

          <button
            onClick={handleTelegram}
            className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[#111115] hover:bg-[#17171D] border border-white/10 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4 text-[#D4D7DE]" />
            <span>تيليجرام</span>
          </button>

          <button
            onClick={handleX}
            className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[#111115] hover:bg-[#17171D] border border-white/10 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-[#D4D7DE]" />
            <span>منصة X</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#D4D7DE]">الرابط الآمن للتقرير:</label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              dir="ltr"
              value={shareUrl}
              className="w-full bg-[#050506] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-[#D4D7DE] focus:outline-none"
            />
            <button
              onClick={handleCopy}
              className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap cursor-pointer ${
                copied
                  ? 'bg-[#D4D7DE] text-[#050506]'
                  : 'bg-[#C9A24B] text-[#050506] hover:bg-[#DFBE6F]'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>تم النسخ</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>نسخ</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
