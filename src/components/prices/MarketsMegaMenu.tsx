import React, { useState, useMemo } from 'react';
import {
  Search,
  ChevronDown,
  Flame,
  Clock,
  TrendingUp,
  Activity,
  ArrowRight,
  BarChart2,
  Globe,
  Star,
  ExternalLink,
  ChevronLeft
} from 'lucide-react';
import { DetailedMarketAsset, MARKET_CATEGORIES } from '../../data/marketsData';

interface MarketsMegaMenuProps {
  assets: DetailedMarketAsset[];
  isOpen: boolean;
  onToggle: (open?: boolean) => void;
  onSelectAsset: (assetId: string) => void;
  onNavigateCategory: (category: string) => void;
  recentlyVisitedIds: string[];
}

export const MarketsMegaMenu: React.FC<MarketsMegaMenuProps> = ({
  assets,
  isOpen,
  onToggle,
  onSelectAsset,
  onNavigateCategory,
  recentlyVisitedIds,
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('gold');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Filtered Assets based on Search
  const searchResults = useMemo(() => {
    if (!searchTerm.trim()) return [];
    const term = searchTerm.toLowerCase().trim();
    return assets.filter(
      (a) =>
        a.nameAr.includes(term) ||
        a.symbol.toLowerCase().includes(term) ||
        a.nameEn.toLowerCase().includes(term) ||
        a.category.toLowerCase().includes(term)
    );
  }, [assets, searchTerm]);

  // Assets in Active Category
  const activeCategoryAssets = useMemo(() => {
    return assets
      .filter((a) => a.category === activeCategory)
      .sort((a, b) => a.displayOrder - b.displayOrder);
  }, [assets, activeCategory]);

  // Featured / Trending / Visited Assets
  const trendingAssets = useMemo(() => assets.filter((a) => a.isTrending).slice(0, 4), [assets]);
  const mostTradedAssets = useMemo(() => assets.filter((a) => a.isMostTraded).slice(0, 4), [assets]);
  const mostViewedAssets = useMemo(() => assets.filter((a) => a.isMostViewed).slice(0, 4), [assets]);

  const recentlyVisitedAssets = useMemo(() => {
    return recentlyVisitedIds
      .map((id) => assets.find((a) => a.id === id))
      .filter((a): a is DetailedMarketAsset => Boolean(a))
      .slice(0, 3);
  }, [assets, recentlyVisitedIds]);

  return (
    <div
      className="relative"
      onMouseEnter={() => {
        if (window.innerWidth >= 1024) onToggle(true);
      }}
      onMouseLeave={() => {
        if (window.innerWidth >= 1024) onToggle(false);
      }}
    >
      {/* Mega Menu Trigger Button in Navbar */}
      <button
        onClick={() => onToggle(!isOpen)}
        className={`relative flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl whitespace-nowrap transition-all duration-200 cursor-pointer ${
          isOpen
            ? 'text-[#050506] bg-[#C9A24B] shadow-sm font-extrabold'
            : 'text-[#B0B5BF] hover:text-white hover:bg-[#111115]'
        }`}
      >
        <BarChart2 className={`w-4 h-4 ${isOpen ? 'text-[#050506]' : 'text-[#D4D7DE]'}`} />
        <span>مركز الأسواق والأسعار</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Flyout Mega Menu Content */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-[95vw] max-w-[920px] bg-[#0B0B0F] rounded-3xl shadow-2xl border border-white/10 p-5 z-50 animate-in fade-in slide-in-from-top-2 duration-200 dir-rtl">
          
          {/* Search & Top Quick Stats Bar */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pb-4 border-b border-white/10 mb-4">
            {/* Quick Search */}
            <div className="relative md:col-span-2">
              <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8A8F99]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ابحث في مركز الأسواق (ذهب، بيتكوين، ناسداك، يورو، نيفيديا...)"
                className="w-full pr-10 pl-4 py-2 rounded-xl bg-[#111115] border border-white/10 text-xs text-white placeholder-[#8A8F99] focus:outline-none focus:border-[#C9A24B]/50"
              />
            </div>

            {/* Quick Link to Hub */}
            <button
              onClick={() => {
                onNavigateCategory('all');
                onToggle(false);
              }}
              className="py-2 px-4 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-[#C9A24B]/35 text-[#D4D7DE] hover:text-white font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <span>استعراض مركز الأسواق المباشر بالكامل</span>
              <ChevronLeft className="w-4 h-4 text-[#D4D7DE]" />
            </button>
          </div>

          {/* Search Mode Output */}
          {searchTerm.trim() ? (
            <div className="space-y-2 max-h-[350px] overflow-y-auto">
              <h4 className="text-xs font-bold text-[#8A8F99] px-1">
                نتائج البحث عن ({searchTerm}):
              </h4>
              {searchResults.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {searchResults.map((asset) => (
                    <button
                      key={asset.id}
                      onClick={() => {
                        onSelectAsset(asset.id);
                        onToggle(false);
                      }}
                      className="p-3 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/40 text-right transition group flex items-center justify-between cursor-pointer"
                    >
                      <div>
                        <span className="font-extrabold text-xs text-white block">
                          {asset.nameAr}
                        </span>
                        <span className="text-[10px] text-[#8A8F99] font-mono">{asset.symbol}</span>
                      </div>
                      <div className="text-left font-mono">
                        <span className="text-xs font-bold text-white block">
                          {asset.price} {asset.currency}
                        </span>
                        <span
                          className={`text-[10px] font-bold ${
                            asset.change >= 0 ? 'text-[#D4D7DE]' : 'text-[#8A8F99]'
                          }`}
                        >
                          {asset.change >= 0 ? '+' : ''}
                          {asset.changePercent.toFixed(2)}%
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-[#8A8F99]">
                  لم يتم العثور على أصل يطابق بحثك.
                </div>
              )}
            </div>
          ) : (
            /* Normal Mega Menu Categories Grid & Sidebar */
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              
              {/* Left/Middle Column: Category Nav & Asset Cards Grid (8 cols) */}
              <div className="md:col-span-8 space-y-4">
                {/* Category Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {MARKET_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setActiveCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer ${
                        activeCategory === cat.id
                          ? 'bg-[#C9A24B] text-[#050506] font-black shadow-sm'
                          : 'bg-[#111115] text-[#D4D7DE] border border-white/10 hover:bg-[#17171D]'
                      }`}
                    >
                      <span>{cat.icon}</span>
                      <span>{cat.nameAr}</span>
                    </button>
                  ))}
                </div>

                {/* Active Category Assets Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeCategoryAssets.map((asset) => (
                    <button
                      key={asset.id}
                      onClick={() => {
                        onSelectAsset(asset.id);
                        onToggle(false);
                      }}
                      className="p-3 rounded-2xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/35 text-right transition group flex items-center justify-between cursor-pointer"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-black text-xs text-white transition">
                            {asset.nameAr}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#8A8F99] line-clamp-1">{asset.descriptionAr}</p>
                      </div>

                      <div className="text-left font-mono pl-1">
                        <span className="text-xs font-black text-white block">
                          {asset.price.toLocaleString('en-US')}
                        </span>
                        <span
                          className={`text-[10px] font-bold ${
                            asset.change >= 0 ? 'text-[#D4D7DE]' : 'text-[#8A8F99]'
                          }`}
                        >
                          {asset.change >= 0 ? '+' : ''}
                          {asset.changePercent.toFixed(2)}%
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                {/* View All Assets Button for Category */}
                <div className="pt-1 flex justify-end">
                  <button
                    onClick={() => {
                      onNavigateCategory(activeCategory);
                      onToggle(false);
                    }}
                    className="text-xs font-bold text-[#D4D7DE] hover:text-white hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>عرض كافة أصول قسم {MARKET_CATEGORIES.find((c) => c.id === activeCategory)?.nameAr}</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Right Sidebar: Trending, Most Traded & Visited (4 cols) */}
              <div className="md:col-span-4 bg-[#111115] p-3.5 rounded-2xl border border-white/10 space-y-4">
                
                {/* Recently Visited */}
                {recentlyVisitedAssets.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-bold text-[#B0B5BF] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#D4D7DE]" />
                      <span>آخر الأصول تمت زيارتها</span>
                    </h4>
                    <div className="space-y-1">
                      {recentlyVisitedAssets.map((asset) => (
                        <button
                          key={asset.id}
                          onClick={() => {
                            onSelectAsset(asset.id);
                            onToggle(false);
                          }}
                          className="w-full p-2 rounded-xl bg-[#0B0B0F] border border-white/10 text-right flex items-center justify-between text-xs hover:border-[#C9A24B]/40 transition cursor-pointer"
                        >
                          <span className="font-bold text-white">{asset.symbol}</span>
                          <span className="font-mono text-[#8A8F99] text-[11px]">{asset.price} {asset.currency}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Trending Assets */}
                <div className="space-y-2">
                  <h4 className="text-[11px] font-bold text-[#B0B5BF] flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span>الأصول الشائعة (Trending)</span>
                  </h4>
                  <div className="space-y-1">
                    {trendingAssets.map((asset) => (
                      <button
                        key={asset.id}
                        onClick={() => {
                          onSelectAsset(asset.id);
                          onToggle(false);
                        }}
                        className="w-full p-2 rounded-xl bg-[#0B0B0F] border border-white/10 text-right flex items-center justify-between text-xs hover:border-[#C9A24B]/40 transition cursor-pointer"
                      >
                        <span className="font-bold text-white">{asset.nameAr}</span>
                        <span
                          className={`font-mono text-[10px] font-bold ${
                            asset.change >= 0 ? 'text-[#D4D7DE]' : 'text-[#8A8F99]'
                          }`}
                        >
                          {asset.change >= 0 ? '+' : ''}
                          {asset.changePercent.toFixed(2)}%
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Most Traded */}
                <div className="space-y-2">
                  <h4 className="text-[11px] font-bold text-[#B0B5BF] flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span>الأكثر تداولاً اليوم</span>
                  </h4>
                  <div className="flex flex-wrap gap-1">
                    {mostTradedAssets.map((asset) => (
                      <button
                        key={asset.id}
                        onClick={() => {
                          onSelectAsset(asset.id);
                          onToggle(false);
                        }}
                        className="px-2 py-1 rounded-lg bg-[#0B0B0F] border border-white/10 text-[10px] font-bold text-[#D4D7DE] hover:text-white hover:border-[#C9A24B]/40 transition cursor-pointer"
                      >
                        {asset.symbol}
                      </button>
                    ))}
                  </div>
                </div>

              </div>
            </div>
          )}

        </div>
      )}
    </div>
  );
};
