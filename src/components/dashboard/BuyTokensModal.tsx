import React, { useEffect } from 'react';
import { X, Coins } from 'lucide-react';
import { BuyTokensTab } from './BuyTokensTab';
import { UserProfile } from '../../types/dashboard';
import { PaymentItem } from '../../types/payment';

interface BuyTokensModalProps {
  isOpen: boolean;
  onClose: () => void;
  user?: UserProfile | null;
  onNavigateTab?: (tabId: string) => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onSubscribePlan?: (item: PaymentItem) => void;
}

export const BuyTokensModal: React.FC<BuyTokensModalProps> = ({
  isOpen,
  onClose,
  user,
  onNavigateTab,
  onOpenAuth,
  onSubscribePlan,
}) => {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="relative w-[95%] sm:w-[920px] max-w-5xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#050506] border border-[#C9A24B]/35 shadow-2xl p-4 sm:p-6 text-start my-auto">
        {/* Sticky Modal Close Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between pb-3 mb-4 border-b border-white/10 bg-[#0B0B0E]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-center text-[#D4D7DE]">
              <Coins className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-black text-[#F5F6F8]">شراء توكنز الذكاء الاصطناعي (Buy Tokens)</h2>
              <p className="text-[11px] text-[#8A8F99]">اختر الباقة المناسبة لشحن رصيد التحليل الفني للشارتات</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-[#111115] text-[#D4D7DE] hover:text-[#F5F6F8] hover:bg-[#17171D] transition cursor-pointer border border-white/10"
            title="إغلاق النافذة"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Inner Content */}
        <BuyTokensTab
          user={user}
          onNavigateTab={(tab) => {
            onClose();
            if (onNavigateTab) onNavigateTab(tab);
          }}
          onOpenAuth={onOpenAuth}
          onSubscribePlan={onSubscribePlan}
          isModal={true}
        />
      </div>
    </div>
  );
};
