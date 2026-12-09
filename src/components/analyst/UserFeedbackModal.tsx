import React, { useState } from 'react';
import { chartAnalystService } from '../../services/chartAnalystService';
import { Star, X, MessageSquare, Check } from 'lucide-react';

interface UserFeedbackModalProps {
  analysisId: string;
  pairSymbol: string;
  onClose: () => void;
}

export const UserFeedbackModal: React.FC<UserFeedbackModalProps> = ({
  analysisId,
  pairSymbol,
  onClose,
}) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    chartAnalystService.addFeedback(analysisId, rating, comment);
    setSubmitted(true);
    setTimeout(() => {
      onClose();
    }, 1200);
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-[#050506]/85 backdrop-blur-md flex items-center justify-center p-4 font-['Cairo',sans-serif]"
    >
      <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl p-6 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35">
              <MessageSquare className="w-5 h-5" />
            </div>
            <h3 className="text-base font-black text-white">تقييم جودة التحليل</h3>
          </div>
          <button
            onClick={onClose}
            className="text-[#8A8F99] hover:text-white p-1.5 rounded-lg hover:bg-[#17171D] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="py-8 text-center space-y-3">
            <div className="w-12 h-12 bg-[#111115] text-[#F5F6F8] rounded-full flex items-center justify-center mx-auto border border-[#C9A24B]/40">
              <Check className="w-6 h-6" />
            </div>
            <h4 className="text-base font-black text-white">تم حفظ تقييمك بنجاح</h4>
            <p className="text-xs text-[#8A8F99]">يتم تسجيل ملاحظات الجودة في سجل مراجعة الدقة.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs text-[#D4D7DE] font-medium">
              كيف تقيّم وضوح قراءة المستويات وخطة الصفقة لـ{' '}
              <strong className="text-white">{pairSymbol}</strong>؟
            </p>

            <div className="flex items-center justify-center gap-2 py-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  onClick={() => setRating(star)}
                  className="p-1.5 transition-transform hover:scale-115 focus:outline-none cursor-pointer"
                >
                  <Star
                    className={`w-8 h-8 ${
                      star <= rating ? 'text-[#D4D7DE] fill-[#D4D7DE]' : 'text-white/15'
                    }`}
                  />
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-[#D4D7DE] font-bold">ملاحظات إضافية (اختياري):</label>
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="اكتب ملاحظتك حول وضوح الشارت والمناطق المستخرجة..."
                className="w-full bg-[#050506] border border-white/10 rounded-xl p-3 text-xs text-white placeholder-[#8A8F99] focus:outline-none focus:border-[#C9A24B]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black rounded-xl text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>إرسال التقييم</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
