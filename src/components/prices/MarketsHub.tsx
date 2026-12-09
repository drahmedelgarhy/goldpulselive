import React, { useState, useMemo } from 'react';
import {
  Search,
  Globe,
  Flame,
  Star,
  Layers,
  ArrowRight,
  RefreshCw,
  BarChart2,
  Coins,
  TrendingUp,
  TrendingDown,
  Filter,
  SlidersHorizontal,
  ChevronLeft,
  Activity
} from 'lucide-react';
import { DetailedMarketAsset, MARKET_CATEGORIES } from '../../data/marketsData';
import { ALL_COUNTRIES } from '../../data/countriesData';
import { MarketsCmsModal } from './MarketsCmsModal';
import { SystemMonitoringModal } from './SystemMonitoringModal';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { getLocalizedText } from '../../services/i18n';

interface MarketsHubProps {
  assets: DetailedMarketAsset[];
  onSelectAsset: (assetId: string) => void;
  onNavigateToCountryGold: (slug: string) => void;
  onNavigateToCountrySilver: (slug: string) => void;
  onAssetsUpdate: (updated: DetailedMarketAsset[]) => void;
}

export const MarketsHub: React.FC<MarketsHubProps> = ({
  assets,
  onSelectAsset,
  onNavigateToCountryGold,
  onNavigateToCountrySilver,
  onAssetsUpdate,
}) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isCmsOpen, setIsCmsOpen] = useState<boolean>(false);
  const [isMonitoringOpen, setIsMonitoringOpen] = useState<boolean>(false);

  // Top Markets Spotlight
  const topSpotlight = useMemo(() => {
    return assets.filter((a) => a.isFeatured).slice(0, 6);
  }, [assets]);

  // Trending Spotlight
  const trendingSpotlight = useMemo(() => {
    return assets.filter((a) => a.isTrending).slice(0, 4);
  }, [assets]);

  // Filtered Assets Directory
  const filteredAssets = useMemo(() => {
    return assets.filter((a) => {
      const matchesCat = selectedCategory === 'all' || a.category === selectedCategory;
      const term = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !term ||
        a.nameAr.includes(term) ||
        a.symbol.toLowerCase().includes(term) ||
        a.nameEn.toLowerCase().includes(term);
      return matchesCat && matchesSearch;
    });
  }, [assets, selectedCategory, searchTerm]);

  // Popular Countries for Gold
  const popularCountries = useMemo(() => {
    return ALL_COUNTRIES.filter((c) => c.popular);
  }, []);

  return (
    <div className="space-y-8 pb-16">
      
      {/* Top Banner & Hero Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B0B0F] via-[#050506] to-[#111115] text-white p-6 sm:p-10 border border-white/10 shadow-2xl">
        <div className="relative z-10 space-y-5 max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-xs font-bold">
              <Globe className="w-4 h-4 text-[#D4D7DE] animate-spin-slow" />
              <span>{isAr ? 'مركز الأسواق والأسعار المباشرة 2026' : 'Live Prices & Markets Hub 2026'}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsMonitoringOpen(true)}
                className="px-3.5 py-1.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/35 text-[#D4D7DE] hover:text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
              >
                <Activity className="w-4 h-4 text-[#D4D7DE] animate-pulse" />
                <span>{isAr ? 'حالة المزودين Telemetry' : 'Provider Telemetry'}</span>
              </button>

              {/* CMS Admin Button */}
              <button
                onClick={() => setIsCmsOpen(true)}
                className="px-3.5 py-1.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-[#C9A24B]/30 text-[#D4D7DE] hover:text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
              >
                <Layers className="w-4 h-4 text-[#D4D7DE]" />
                <span>{isAr ? 'إدارة الأسواق CMS' : 'Markets CMS'}</span>
              </button>
            </div>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-white leading-tight">
            {isAr ? 'مركز أسواق الأسعار المباشرة والتحليلات' : 'Live Prices & Technical Analysis Center'}
          </h1>

          <p className="text-xs sm:text-sm text-[#B0B5BF] leading-relaxed">
            {isAr 
              ? 'محرك التغطية اللحظية الشامل لأسعار الذهب، الفضة، العملات الأجنبية، العملات الرقمية، المؤشرات العالمية، الأسهم والسلع. اختر أي أصل مالي للانتقال إلى صفحة الهبوط والتحليل الفني المستقلة الخاصة به.'
              : 'Real-time coverage for Gold, Silver, Forex, Crypto, Global Indices, Stocks, and Commodities. Select any asset for its detailed analysis.'}
          </p>

          {/* Top Ticker Stats Bar */}
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono pt-2 border-t border-white/10">
            {assets.slice(0, 4).map((a) => (
              <div key={a.id} className="flex items-center gap-2 bg-[#111115] px-3 py-1.5 rounded-xl border border-white/10">
                <span className="font-bold text-[#D4D7DE] font-sans">{a.symbol}:</span>
                <span className="font-black text-white">{a.price}</span>
                <span className={`text-[10px] font-bold ${a.change >= 0 ? 'text-[#D4D7DE]' : 'text-[#8A8F99]'}`}>
                  {a.change >= 0 ? '+' : ''}{a.changePercent.toFixed(2)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Featured Spotlight Assets Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-[#D4D7DE]" />
            <span>{isAr ? 'الأصول القياسية الموصى بها (Featured Markets)' : 'Featured Benchmark Markets'}</span>
          </h2>
          <span className="text-xs text-[#8A8F99]">{isAr ? 'أسعار فورية محدثة' : 'Updated Live Prices'}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {topSpotlight.map((asset) => (
            <button
              key={asset.id}
              onClick={() => onSelectAsset(asset.id)}
              className="group p-4 rounded-2xl bg-[#0B0B0F] hover:bg-[#111115] border border-white/10 hover:border-[#C9A24B]/40 transition shadow-sm space-y-2 cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#111115] border border-white/10 text-[#B0B5BF] uppercase">
                  {asset.category}
                </span>
                <span
                  className={`text-[10px] font-bold font-mono px-1.5 py-0.5 rounded border ${
                    asset.change >= 0
                      ? 'bg-[#17171D] border-[#C9A24B]/30 text-[#D4D7DE]'
                      : 'bg-[#111115] border-white/10 text-[#8A8F99]'
                  }`}
                >
                  {asset.change >= 0 ? '+' : ''}
                  {asset.changePercent.toFixed(2)}%
                </span>
              </div>

              <div>
                <h3 className="font-black text-xs text-white transition">
                  {getLocalizedText(asset, 'name', language)}
                </h3>
                <span className="text-[10px] text-[#8A8F99] font-mono">{asset.symbol}</span>
              </div>

              <div className="pt-2 border-t border-white/10 font-mono">
                <span className="text-sm font-black text-white block">
                  {(asset?.price ?? 0).toLocaleString('en-US')} {asset.currency}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Main Filter & Category Directory */}
      <div className="bg-[#0B0B0F] p-5 sm:p-6 rounded-3xl border border-white/10 space-y-5 shadow-sm">
        
        {/* Category Pills & Search Controls */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 border-b border-white/10 pb-5">
          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#C9A24B] text-[#050506] font-black shadow-sm'
                  : 'bg-[#111115] text-[#D4D7DE] border border-white/10 hover:bg-[#17171D]'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{isAr ? `كافة الأسواق (${assets.length})` : `All Markets (${assets.length})`}</span>
            </button>
            {MARKET_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-[#C9A24B] text-[#050506] font-black shadow-sm'
                    : 'bg-[#111115] text-[#D4D7DE] border border-white/10 hover:bg-[#17171D]'
                }`}
              >
                <span>{cat.icon}</span>
                <span>{getLocalizedText(cat, 'name', language)}</span>
              </button>
            ))}
          </div>

          {/* Quick Search */}
          <div className="relative w-full sm:w-64 min-w-0">
            <Search className="w-4 h-4 absolute inset-y-0 my-auto ltr:left-3.5 rtl:right-3.5 text-[#8A8F99]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={isAr ? "ابحث في الأسواق..." : "Search markets..."}
              className="w-full ltr:pl-10 rtl:pr-10 ltr:pr-4 rtl:pl-4 py-2 rounded-xl bg-[#111115] border border-white/10 text-xs text-white placeholder-[#8A8F99] focus:outline-none focus:border-[#C9A24B]/50"
            />
          </div>
        </div>

        {/* Assets Table */}
        <div className="overflow-x-auto rounded-2xl border border-white/10">
          <table className="w-full text-xs">
            <thead className="bg-[#111115] text-[#8A8F99] font-bold border-b border-white/10">
              <tr>
                <th className="py-3.5 px-4 ltr:text-left rtl:text-right">{isAr ? 'الأصل والرمز' : 'Asset & Symbol'}</th>
                <th className="py-3.5 px-4 ltr:text-left rtl:text-right">{isAr ? 'التصنيف' : 'Category'}</th>
                <th className="py-3.5 px-4 ltr:text-left rtl:text-right">{isAr ? 'السعر المباشر' : 'Live Price'}</th>
                <th className="py-3.5 px-4 ltr:text-left rtl:text-right">{isAr ? 'التغير 24س' : '24h Change'}</th>
                <th className="py-3.5 px-4 ltr:text-left rtl:text-right">{isAr ? 'الأعلى 24س' : '24h High'}</th>
                <th className="py-3.5 px-4 ltr:text-left rtl:text-right">{isAr ? 'الأدنى 24س' : '24h Low'}</th>
                <th className="py-3.5 px-4 text-center">{isAr ? 'عرض التحليل' : 'View Analysis'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 font-mono">
              {filteredAssets.map((asset) => (
                <tr
                  key={asset.id}
                  onClick={() => onSelectAsset(asset.id)}
                  className="hover:bg-[#111115] cursor-pointer transition"
                >
                  <td className="py-3.5 px-4 font-sans ltr:text-left rtl:text-right">
                    <span className="font-black text-white block text-xs sm:text-sm">
                      {getLocalizedText(asset, 'name', language)}
                    </span>
                    <span className="text-[10px] text-[#8A8F99] font-mono">{asset.symbol}</span>
                  </td>
                  <td className="py-3.5 px-4 font-sans ltr:text-left rtl:text-right">
                    <span className="px-2 py-0.5 rounded bg-[#111115] border border-white/10 text-[10px] font-bold text-[#D4D7DE] uppercase">
                      {asset.category}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-black text-white ltr:text-left rtl:text-right">
                    {(asset?.price ?? 0).toLocaleString('en-US')} {asset.currency}
                  </td>
                  <td className="py-3.5 px-4 ltr:text-left rtl:text-right">
                    <span
                      className={`font-bold ${
                        asset.change >= 0 ? 'text-[#D4D7DE]' : 'text-[#8A8F99]'
                      }`}
                    >
                      {asset.change >= 0 ? '+' : ''}
                      {asset.changePercent.toFixed(2)}%
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-[#B0B5BF] ltr:text-left rtl:text-right">{asset.high}</td>
                  <td className="py-3.5 px-4 text-[#B0B5BF] ltr:text-left rtl:text-right">{asset.low}</td>
                  <td className="py-3.5 px-4 text-center font-sans">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectAsset(asset.id);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] hover:bg-[#C9A24B] hover:text-[#050506] font-bold text-[11px] transition cursor-pointer"
                    >
                      {isAr ? 'فتح الصفحة' : 'Open Page'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Country Gold & Silver Portal Section */}
      <div className="bg-[#0B0B0F] p-6 rounded-3xl border border-white/10 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              <Coins className="w-5 h-5 text-[#D4D7DE]" />
              <span>{isAr ? 'أسعار الذهب والفضة حسب الدولة (التغطية المحلية)' : 'Gold & Silver Prices by Country'}</span>
            </h2>
            <p className="text-xs text-[#8A8F99]">{isAr ? 'اختر أياً من الدول التالية للوصول المباشر إلى أسعار العيارات' : 'Select a country to view localized gold & silver rates'}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
          {popularCountries.map((c) => (
            <button
              key={c.slug}
              onClick={() => onNavigateToCountryGold(c.slug)}
              className="p-3 rounded-2xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/40 transition group flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <span className="text-xl">{c.flag}</span>
                <span className="font-bold text-xs text-white transition">
                  {getLocalizedText(c, 'name', language)}
                </span>
              </div>
              <ChevronLeft className="w-3.5 h-3.5 text-[#8A8F99] group-hover:text-white rtl:rotate-0 ltr:rotate-180" />
            </button>
          ))}
        </div>
      </div>

      {/* CMS Modal */}
      <MarketsCmsModal
        isOpen={isCmsOpen}
        onClose={() => setIsCmsOpen(false)}
        assets={assets}
        onAssetsUpdate={onAssetsUpdate}
      />

      {/* System Telemetry & Failover Monitoring Modal */}
      <SystemMonitoringModal
        isOpen={isMonitoringOpen}
        onClose={() => setIsMonitoringOpen(false)}
      />
    </div>
  );
};

