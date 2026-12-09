import React from 'react';
import { X, Printer, Download, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { InvoiceRecord } from '../../types/payment';

interface InvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: InvoiceRecord | null;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  isOpen,
  onClose,
  invoice,
}) => {
  if (!isOpen || !invoice) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#050506]/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto font-['Cairo',sans-serif] dir-rtl print:p-0 print:bg-white print:static">
      
      <div className="bg-[#0B0B0F] border border-white/10 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl relative my-8 print:border-none print:shadow-none print:bg-white print:text-black">
        
        {/* Top Header - hidden in print */}
        <div className="bg-[#111115] px-6 py-4 border-b border-white/10 flex items-center justify-between print:hidden">
          <span className="text-xs font-black text-[#D4D7DE]">فاتورة ضريبية رسمية (Official Invoice)</span>
          
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-xl bg-[#050506] text-[#D4D7DE] text-xs font-bold hover:text-white border border-white/10 flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> طباعة / PDF
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-[#050506] text-[#8A8F99] hover:text-white border border-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Invoice Printable Sheet */}
        <div className="p-8 space-y-6 bg-[#0B0B0F] text-[#F5F6F8] print:bg-white print:text-black">
          
          {/* Logo & Company Title */}
          <div className="flex items-center justify-between pb-6 border-b border-white/10 print:border-black/20">
            <div>
              <h2 className="text-2xl font-black text-white print:text-black">GoldPulse Live</h2>
              <p className="text-xs text-[#8A8F99] print:text-black/70">منصة التحليل الفني والتداول المؤسسي</p>
            </div>

            <div className="text-left font-mono">
              <span className="text-lg font-black block text-white print:text-black">{invoice.invoiceNumber}</span>
              <span className="text-xs text-[#D4D7DE] print:text-black font-bold">{invoice.status}</span>
            </div>
          </div>

          {/* User & Order Details */}
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="space-y-1 min-w-0">
              <span className="text-[#8A8F99] print:text-black/60 block font-bold">صادرة إلى:</span>
              <p className="font-black text-white print:text-black truncate">{invoice.userName}</p>
              <p className="text-[#D4D7DE] print:text-black/80 break-all">{invoice.userEmail}</p>
            </div>

            <div className="space-y-1 text-left">
              <span className="text-[#8A8F99] print:text-black/60 block font-bold">التاريخ والوقت:</span>
              <p className="font-mono text-white print:text-black">{new Date(invoice?.createdAt || Date.now()).toLocaleString('ar-EG')}</p>
              <p className="text-[#8A8F99] print:text-black/60 font-bold">طريقة الدفع: {invoice.paymentMethod}</p>
            </div>
          </div>

          {/* Items Table */}
          <div className="border border-white/10 print:border-black/20 rounded-2xl overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#17171D] print:bg-black/5 text-[#D4D7DE] print:text-black">
                <tr>
                  <th className="py-3 px-4">الوصف / المنتج</th>
                  <th className="py-3 px-4 text-left">الكمية</th>
                  <th className="py-3 px-4 text-left">المبلغ</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="py-4 px-4 font-bold text-white print:text-black">{invoice.itemName}</td>
                  <td className="py-4 px-4 text-left font-mono text-[#D4D7DE] print:text-black/80">1</td>
                  <td className="py-4 px-4 text-left font-mono font-black text-[#F5F6F8] print:text-black">${invoice.amountUsd}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Total Box */}
          <div className="flex justify-end pt-4 border-t border-white/10 print:border-black/20">
            <div className="text-left space-y-1 font-mono">
              <span className="text-xs text-[#8A8F99] print:text-black/60 font-bold block">إجمالي الفاتورة المدفوع:</span>
              <span className="text-3xl font-black text-white print:text-black">${invoice.amountUsd} USD</span>
            </div>
          </div>

          {/* Footer Note */}
          <div className="pt-6 text-center text-[11px] text-[#8A8F99] print:text-black/60 border-t border-white/10 print:border-black/15">
            شكرًا لثقتكم بـ GoldPulse Live. هذه فاتورة إلكترونية صحيحة وموثقة تلقائياً.
          </div>

        </div>

      </div>

    </div>
  );
};
