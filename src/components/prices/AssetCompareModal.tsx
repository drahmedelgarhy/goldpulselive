import React, { useState } from 'react';
import { X, Scale, ArrowLeftRight, Check, AlertTriangle, TrendingUp, ShieldAlert } from 'lucide-react';
import { DetailedMarketAsset } from '../../data/marketsData';

interface AssetCompareModalProps {
  isOpen: boolean;
  onClose: () => void;
  allAssets: DetailedMarketAsset[];
  initialAsset1?: DetailedMarketAsset;
}

export const AssetCompareModal: React.FC<AssetCompareModalProps> = ({
  isOpen,
  onClose,
  allAssets,
  initialAsset1,
}) => {
  const [asset1Id, setAsset1Id] = useState<string>(initialAsset1?.id || allAssets[0]?.id || 'xauusd');
  const [asset2Id, setAsset2Id] = useState<string>(
    allAssets.find((a) => a.id !== (initialAsset1?.id || 'xauusd'))?.id || 'gold-egypt'
  );

  if (!isOpen) return null;

  const asset1 = allAssets.find((a) => a.id === asset1Id) || allAssets[0];
  const asset2 = allAssets.find((a) => a.id === asset2Id) || allAssets[1] || allAssets[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050506]/85 backdrop-blur-sm animate-in fade-in duration-200 dir-rtl">
      <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-[#0B0B0F] rounded-3xl border border-white/10 shadow-2xl p-6 sm:p-8 space-y-6">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE]">
              <Scale className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white">
                أداة المقارنة المباشرة بين الأصول
              </h2>
              <p className="text-xs text-[#8A8F99]">
                قارن بين أصلين ماليين جنبًا إلى جنب في الأداء المالي، المخاطر، والعوامل الأساسية
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-[#111115] border border-white/10 text-[#8A8F99] hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Asset Selector Header */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#050506] p-4 rounded-2xl border border-white/10">
          <div>
            <label className="block text-xs font-bold text-[#8A8F99] mb-1.5">
              الأصل الأول (الأساسي)
            </label>
            <select
              value={asset1Id}
              onChange={(e) => setAsset1Id(e.target.value)}
              className="w-full py-2.5 px-3 rounded-xl bg-[#111115] border border-white/10 text-xs font-bold text-white focus:outline-none focus:border-[#C9A24B]"
            >
              {allAssets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.symbol} - {a.nameAr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#8A8F99] mb-1.5">
              الأصل الثاني (للمقارنة)
            </label>
            <select
              value={asset2Id}
              onChange={(e) => setAsset2Id(e.target.value)}
              className="w-full py-2.5 px-3 rounded-xl bg-[#111115] border border-white/10 text-xs font-bold text-white focus:outline-none focus:border-[#C9A24B]"
            >
              {allAssets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.symbol} - {a.nameAr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Comparison Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Asset 1 Card */}
          <div className="bg-[#111115] p-5 rounded-2xl border border-white/10 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#17171D] text-[#D4D7DE] border border-[#C9A24B]/30 uppercase">
                  {asset1.category}
                </span>
                <h3 className="text-lg font-black text-white mt-1">
                  {asset1.nameAr}
                </h3>
                <span className="text-xs text-[#8A8F99] font-mono">{asset1.symbol}</span>
              </div>
              <div className="text-left font-mono">
                <span className="text-xl font-extrabold text-white block">
                  {asset1.price.toLocaleString('en-US')} {asset1.currency}
                </span>
                <span
                  className={`text-xs font-bold ${
                    asset1.change >= 0 ? 'text-[#D4D7DE]' : 'text-[#8A8F99]'
                  }`}
                >
                  {asset1.change >= 0 ? '+' : ''}
                  {asset1.changePercent.toFixed(2)}%
                </span>
              </div>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="bg-[#0B0B0F] p-2.5 rounded-xl border border-white/10">
                <span className="text-[#8A8F99] block text-[10px]">الأعلى 24س:</span>
                <span className="font-bold text-white">{asset1.high}</span>
              </div>
              <div className="bg-[#0B0B0F] p-2.5 rounded-xl border border-white/10">
                <span className="text-[#8A8F99] block text-[10px]">الأدنى 24س:</span>
                <span className="font-bold text-white">{asset1.low}</span>
              </div>
            </div>

            {/* Pros */}
            <div>
              <h4 className="text-xs font-bold text-[#D4D7DE] mb-2 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> أهم المزايا
              </h4>
              <ul className="space-y-1 text-xs text-[#B0B5BF]">
                {asset1.guide.prosAr.map((pro, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-[#D4D7DE] font-bold">•</span>
                    <span>{pro}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Asset 2 Card */}
          <div className="bg-[#111115] p-5 rounded-2xl border border-white/10 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#17171D] text-[#D4D7DE] border border-white/15 uppercase">
                  {asset2.category}
                </span>
                <h3 className="text-lg font-black text-white mt-1">
                  {asset2.nameAr}
                </h3>
                <span className="text-xs text-[#8A8F99] font-mono">{asset2.symbol}</span>
              </div>
              <div className="text-left font-mono">
                <span className="text-xl font-extrabold text-white block">
                  {asset2.price.toLocaleString('en-US')} {asset2.currency}
                </span>
                <span
                  className={`text-xs font-bold ${
                    asset2.change >= 0 ? 'text-[#D4D7DE]' : 'text-[#8A8F99]'
                  }`}
                >
                  {asset2.change >= 0 ? '+' : ''}
                  {asset2.changePercent.toFixed(2)}%
                </span>
              </div>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="bg-[#0B0B0F] p-2.5 rounded-xl border border-white/10">
                <span className="text-[#8A8F99] block text-[10px]">الأعلى 24س:</span>
                <span className="font-bold text-white">{asset2.high}</span>
              </div>
              <div className="bg-[#0B0B0F] p-2.5 rounded-xl border border-white/10">
                <span className="text-[#8A8F99] block text-[10px]">الأدنى 24س:</span>
                <span className="font-bold text-white">{asset2.low}</span>
              </div>
            </div>

            {/* Pros */}
            <div>
              <h4 className="text-xs font-bold text-[#D4D7DE] mb-2 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> أهم المزايا
              </h4>
              <ul className="space-y-1 text-xs text-[#B0B5BF]">
                {asset2.guide.prosAr.map((pro, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-[#D4D7DE] font-bold">•</span>
                    <span>{pro}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom CTA */}
        <div className="flex justify-end pt-2">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-bold text-xs transition cursor-pointer"
          >
            إغلاق أداة المقارنة
          </button>
        </div>
      </div>
    </div>
  );
};
