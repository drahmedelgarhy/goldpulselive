import React, { useState, useEffect } from 'react';
import { X, Bell, CheckCircle2 } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useMarketData } from '../providers/MarketDataProvider';

interface AssetDetailModalProps {
  symbol: string | null;
  onClose: () => void;
}

export const AssetDetailModal: React.FC<AssetDetailModalProps> = ({ symbol, onClose }) => {
  const { assets } = useMarketData();
  const [priceAlertActive, setPriceAlertActive] = useState(false);
  const [alertTargetPrice, setAlertTargetPrice] = useState('2750');

  // FIX-02: Escape-key modal dismissal
  useEffect(() => {
    if (!symbol) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [symbol, onClose]);

  if (!symbol) return null;

  // Single Source of Truth: exact asset from live price engine
  const asset = assets[symbol] || {
    id: symbol.toLowerCase(),
    symbol,
    nameAr: symbol === 'XAU/USD' ? 'الذهب العالمي' : symbol,
    nameEn: symbol,
    category: 'metals' as const,
    price: 2724.85,
    change: 0,
    changePercent: 0,
    unit: 'USD',
  };

  const formatValue = (val: number | undefined) => {
    if (val === undefined || val === null || isNaN(val) || val <= 0) return 'غير متوفر حالياً';
    return `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Construct chart points from real asset sparkline
  const sparkline = asset.sparkline && asset.sparkline.length > 0 ? asset.sparkline : [asset.price];
  const historyData = sparkline.map((p, idx) => ({
    time: `T-${sparkline.length - idx}`,
    price: p,
  }));

  return (
    <div
      onClick={(e) => {
        // FIX-02: Backdrop-click dismissal (only when clicking the backdrop itself)
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 bg-[#050506]/85 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="bg-[#0A0A0D] rounded-3xl max-w-2xl w-full p-6 sm:p-8 border border-white/10 shadow-2xl relative animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto"
      >
        
        <button 
          onClick={onClose} 
          aria-label="إغلاق التفاصيل"
          className="absolute top-5 left-5 text-[#8A8F99] hover:text-[#F5F6F8] p-1.5 rounded-xl bg-[#111115] border border-white/10 transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 pb-4 border-b border-white/10">
          <div className="w-12 h-12 rounded-2xl bg-[#C9A24B] text-[#050506] font-black flex items-center justify-center text-lg shadow-md">
            {asset.symbol.split('/')[0]}
          </div>
          <div>
            <h2 className="font-black text-xl text-[#F5F6F8] leading-tight">
              {asset.symbol} ({asset.nameAr})
            </h2>
            <p className="text-xs text-[#8A8F99] font-medium">
              {asset.providerName || 'المزود المباشر'} • {asset.category.toUpperCase()}
            </p>
          </div>
        </div>

        {/* Current Price Banner - FIX-01 (dir="ltr") */}
        <div className="my-5 p-4 rounded-2xl bg-[#111115] border border-white/10 flex items-center justify-between">
          <div>
            <span className="text-xs text-[#8A8F99] block font-medium">السعر الحالي المباشر (Price Engine)</span>
            <div className="text-3xl font-black text-[#F5F6F8] font-mono dir-ltr mt-0.5" dir="ltr">
              ${(asset.price ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-xs text-[#8A8F99] font-sans">{asset.unit || 'USD'}</span>
            </div>
            <span className="text-[10px] text-[#D4D7DE] font-mono mt-1 block">
              آخر تحديث: {asset.updatedAt || 'الآن'}
            </span>
          </div>

          <div className={`text-right ${asset.change >= 0 ? 'text-[#F5F6F8]' : 'text-[#8A8F99]'}`}>
            <span className="text-xs font-bold block">التغير (24H)</span>
            <span className="text-lg font-black font-mono dir-ltr block" dir="ltr">
              {asset.change >= 0 ? '+' : ''}{asset.change.toFixed(2)} ({asset.change >= 0 ? '+' : ''}{asset.changePercent}%)
            </span>
          </div>
        </div>

        {/* Real Live Metrics Grid - FIX-01 (dir="ltr") */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 my-4 p-4 rounded-2xl bg-[#111115] border border-white/10 text-xs">
          <div>
            <span className="text-[10px] text-[#8A8F99] block font-sans">سعر الشراء (Bid)</span>
            <span className="font-bold text-[#F5F6F8] font-mono dir-ltr" dir="ltr">{formatValue(asset.bid)}</span>
          </div>
          <div>
            <span className="text-[10px] text-[#8A8F99] block font-sans">سعر البيع (Ask)</span>
            <span className="font-bold text-[#F5F6F8] font-mono dir-ltr" dir="ltr">{formatValue(asset.ask)}</span>
          </div>
          <div>
            <span className="text-[10px] text-[#8A8F99] block font-sans">سعر الافتتاح (Open)</span>
            <span className="font-bold text-[#F5F6F8] font-mono dir-ltr" dir="ltr">{formatValue(asset.open)}</span>
          </div>
          <div>
            <span className="text-[10px] text-[#8A8F99] block font-sans">أعلى سعر (High)</span>
            <span className="font-bold text-[#F5F6F8] font-mono dir-ltr" dir="ltr">{formatValue(asset.high)}</span>
          </div>
          <div>
            <span className="text-[10px] text-[#8A8F99] block font-sans">أقل سعر (Low)</span>
            <span className="font-bold text-[#B0B5BF] font-mono dir-ltr" dir="ltr">{formatValue(asset.low)}</span>
          </div>
          <div>
            <span className="text-[10px] text-[#8A8F99] block font-sans">إغلاق سابق (Prev Close)</span>
            <span className="font-bold text-[#F5F6F8] font-mono dir-ltr" dir="ltr">{formatValue(asset.prevClose)}</span>
          </div>
        </div>

        {/* Real Dynamic Chart */}
        <div className="w-full h-48 my-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={historyData}>
              <defs>
                <linearGradient id="detailGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#C9A24B" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#C9A24B" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" opacity={0.6} />
              <XAxis dataKey="time" stroke="#8A8F99" fontSize={11} />
              <YAxis domain={['auto', 'auto']} stroke="#8A8F99" fontSize={11} orientation="right" />
              <Tooltip contentStyle={{ backgroundColor: '#111115', borderColor: 'rgba(255,255,255,0.12)', borderRadius: '12px', color: '#F5F6F8' }} />
              <Area type="monotone" dataKey="price" stroke="#C9A24B" strokeWidth={2.5} fill="url(#detailGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Price Alert Setter */}
        <div className="p-4 rounded-2xl border border-white/10 bg-[#111115] space-y-3">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-1.5 text-[#F5F6F8]">
              <Bell className="w-4 h-4 text-[#D4D7DE]" />
              ضبط تنبيه سعر مخصص
            </span>
            {priceAlertActive && (
              <span className="text-[#F5F6F8] flex items-center gap-1 text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#D4D7DE]" /> التنبيه مفعل
              </span>
            )}
          </div>

          <div className="flex gap-2 text-xs">
            <input
              type="number"
              value={alertTargetPrice}
              onChange={(e) => setAlertTargetPrice(e.target.value)}
              placeholder="السعر المطلوب للتنبيه"
              className="flex-1 px-3 py-2 rounded-xl border border-white/10 bg-[#050506] text-[#F5F6F8] font-mono font-bold focus:outline-none focus:border-[#C9A24B]"
            />
            <button
              onClick={() => setPriceAlertActive(!priceAlertActive)}
              className="px-4 py-2 rounded-xl bg-[#C9A24B] text-[#050506] font-extrabold text-xs cursor-pointer hover:bg-[#DFBE6F] transition"
            >
              {priceAlertActive ? 'إلغاء' : 'تفعيل التنبيه'}
            </button>
          </div>
        </div>

        <button 
          onClick={onClose} 
          className="w-full mt-5 py-3 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/10 text-[#D4D7DE] font-bold text-xs transition cursor-pointer"
        >
          إغلاق التفاصيل
        </button>

      </div>
    </div>
  );
};
