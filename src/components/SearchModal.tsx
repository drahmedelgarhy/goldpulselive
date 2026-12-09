import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, 
  X, 
  Coins, 
  GraduationCap, 
  ArrowLeft, 
  Calculator, 
  TrendingUp, 
  Globe, 
  Clock, 
  Trash2, 
  Check,
  ChevronRight
} from 'lucide-react';
import { useMarketData } from '../providers/MarketDataProvider';
import { GlobalSearchEngine, SearchResultItem, SearchCategoryType } from '../services/globalSearchEngine';
import { useAppConfig } from '../providers/AppConfigProvider';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectAsset?: (symbolOrSlug: string) => void;
  onSelectArticle?: (slug: string) => void;
  onNavigateTab?: (tabId: string, slug?: string) => void;
  onNavigateCountry?: (countrySlug: string, isSilver?: boolean) => void;
  onNavigateTool?: (toolSlug: string) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  onSelectAsset,
  onSelectArticle,
  onNavigateTab,
  onNavigateCountry,
  onNavigateTool,
}) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';

  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<SearchCategoryType>('all');
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const { liveMarketAssets } = useMarketData();
  const inputRef = useRef<HTMLInputElement>(null);

  // Load recent searches from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('goldpulse_recent_searches');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setRecentSearches(parsed.slice(0, 6));
        }
      }
    } catch (e) {
      // ignore
    }
  }, []);

  const saveRecentSearch = (term: string) => {
    if (!term || term.trim().length < 2) return;
    const clean = term.trim();
    const updated = [clean, ...recentSearches.filter((s) => s !== clean)].slice(0, 6);
    setRecentSearches(updated);
    try {
      localStorage.setItem('goldpulse_recent_searches', JSON.stringify(updated));
    } catch (e) {
      // ignore
    }
  };

  const removeRecentSearch = (e: React.MouseEvent, term: string) => {
    e.stopPropagation();
    const updated = recentSearches.filter((s) => s !== term);
    setRecentSearches(updated);
    try {
      localStorage.setItem('goldpulse_recent_searches', JSON.stringify(updated));
    } catch (err) {
      // ignore
    }
  };

  const clearAllRecent = () => {
    setRecentSearches([]);
    localStorage.removeItem('goldpulse_recent_searches');
  };

  // Keyboard Navigation & Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        isOpen ? onClose() : null;
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setSelectedIndex(0);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Search Results
  const results = GlobalSearchEngine.search(query, liveMarketAssets, activeCategory, 25);

  const handleSelectResult = (item: SearchResultItem) => {
    if (query.trim()) {
      saveRecentSearch(query.trim());
    }

    onClose();

    if (item.type === 'tool') {
      if (onNavigateTool) {
        onNavigateTool(item.toolSlug || 'gold-making-fee');
      } else if (onNavigateTab) {
        onNavigateTab('tools', item.toolSlug);
      }
      return;
    }

    if (item.type === 'article') {
      if (onSelectArticle && item.articleSlug) {
        onSelectArticle(item.articleSlug);
      } else if (onNavigateTab) {
        onNavigateTab('academy', item.articleSlug);
      }
      return;
    }

    if (item.type === 'asset' || item.type === 'karat') {
      if (onSelectAsset && item.assetId) {
        onSelectAsset(item.assetId);
      } else if (item.countrySlug && onNavigateCountry) {
        onNavigateCountry(item.countrySlug);
      } else if (onNavigateTab) {
        onNavigateTab('prices', item.assetId);
      }
      return;
    }

    if (item.type === 'country') {
      const isSilver = item.iconType === 'silver';
      if (onNavigateCountry && item.countrySlug) {
        onNavigateCountry(item.countrySlug, isSilver);
      } else if (onNavigateTab) {
        onNavigateTab(item.countrySlug === 'egypt' ? 'egypt-gold' : 'prices', item.countrySlug);
      }
      return;
    }

    if (item.tabId && onNavigateTab) {
      onNavigateTab(item.tabId);
    }
  };

  const handleKeyDownInput = (e: React.KeyboardEvent) => {
    if (results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const selected = results[selectedIndex];
      if (selected) {
        handleSelectResult(selected);
      }
    }
  };

  // Highlight matched terms in text
  const renderHighlightedText = (text: string, term: string) => {
    if (!term || !text) return text;
    const cleanTerm = term.trim();
    if (!cleanTerm) return text;

    try {
      const parts = text.split(new RegExp(`(${cleanTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
      return parts.map((part, i) =>
        part.toLowerCase() === cleanTerm.toLowerCase() ? (
          <mark key={i} className="bg-[#C9A24B]/25 text-[#F5F6F8] font-black rounded px-0.5">
            {part}
          </mark>
        ) : (
          part
        )
      );
    } catch (e) {
      return text;
    }
  };

  const getIconForItem = (iconType: string) => {
    switch (iconType) {
      case 'tool':
        return <Calculator className="w-4 h-4 text-[#D4D7DE]" />;
      case 'gold':
      case 'karat':
        return <Coins className="w-4 h-4 text-[#D4D7DE]" />;
      case 'silver':
        return <Coins className="w-4 h-4 text-[#8A8F99]" />;
      case 'crypto':
        return <Coins className="w-4 h-4 text-[#D4D7DE]" />;
      case 'stock':
        return <TrendingUp className="w-4 h-4 text-[#D4D7DE]" />;
      case 'country':
        return <Globe className="w-4 h-4 text-[#D4D7DE]" />;
      case 'academy':
        return <GraduationCap className="w-4 h-4 text-[#D4D7DE]" />;
      case 'technical':
        return <TrendingUp className="w-4 h-4 text-[#D4D7DE]" />;
      default:
        return <Search className="w-4 h-4 text-[#8A8F99]" />;
    }
  };

  return (
    <div className="fixed inset-0 bg-[#050506]/80 backdrop-blur-md z-50 flex items-start justify-center pt-8 sm:pt-16 px-2 sm:px-4 pt-safe pb-safe">
      <div className="bg-[#0A0A0D] rounded-3xl max-w-3xl w-full border border-white/10 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
        
        {/* Search Input Bar */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center gap-3 bg-[#111115]">
          <Search className="w-5 h-5 text-[#D4D7DE] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDownInput}
            placeholder={isAr ? "ابحث عن: عيار 21، حاسبة المصنعية، زكاة الذهب، RSI، BTC، أبل، أسعار مصر..." : "Search for: Gold 21K, Making fee calculator, Zakat, RSI, BTC, Apple..."}
            className="w-full bg-transparent text-[#F5F6F8] font-bold text-sm sm:text-base focus:outline-none placeholder-[#8A8F99]"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1 text-[#8A8F99] hover:text-[#F5F6F8] rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={onClose}
            className="px-2.5 py-1 text-xs font-bold text-[#D4D7DE] hover:text-[#F5F6F8] bg-[#17171D] border border-white/10 rounded-xl cursor-pointer"
          >
            {isAr ? 'إغلاق' : 'Close'}
          </button>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-white/10 overflow-x-auto no-scrollbar bg-[#0A0A0D]">
          {[
            { id: 'all', label: isAr ? 'الكل' : 'All' },
            { id: 'markets', label: isAr ? 'الأسواق والأسعار' : 'Markets & Prices' },
            { id: 'countries', label: isAr ? 'أسعار الدول' : 'Country Prices' },
            { id: 'technical', label: isAr ? 'التحليل الفني والشارت' : 'Technical & AI Chart' },
            { id: 'tools', label: isAr ? 'الأدوات والحاسبات' : 'Tools & Calculators' },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => {
                setActiveCategory(cat.id as SearchCategoryType);
                setSelectedIndex(0);
              }}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap transition-all cursor-pointer ${
                activeCategory === cat.id
                  ? 'bg-[#C9A24B] text-[#050506] font-black'
                  : 'text-[#8A8F99] hover:text-[#F5F6F8] hover:bg-[#17171D]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Recent Searches Header (if query is empty) */}
        {!query && recentSearches.length > 0 && (
          <div className="px-4 pt-3 pb-2 border-b border-white/10 flex items-center justify-between text-xs text-[#8A8F99]">
            <span className="flex items-center gap-1.5 font-bold">
              <Clock className="w-3.5 h-3.5 text-[#D4D7DE]" />
              {isAr ? 'عمليات البحث الأخيرة' : 'Recent Searches'}
            </span>
            <button
              onClick={clearAllRecent}
              className="text-[10px] text-[#B0B5BF] hover:text-[#F5F6F8] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              {isAr ? 'مسح الكل' : 'Clear All'}
            </button>
          </div>
        )}

        {/* Recent Searches Badges (if query is empty) */}
        {!query && recentSearches.length > 0 && (
          <div className="px-4 py-2.5 flex flex-wrap gap-2 border-b border-white/10 bg-[#111115]/50">
            {recentSearches.map((s, idx) => (
              <span
                key={idx}
                onClick={() => setQuery(s)}
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] text-[#D4D7DE] text-xs font-bold border border-white/10 cursor-pointer hover:border-[#C9A24B]/45 transition-all"
              >
                <span>{s}</span>
                <button
                  onClick={(e) => removeRecentSearch(e, s)}
                  className="text-[#8A8F99] hover:text-[#F5F6F8] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Results Body */}
        <div className="p-3 sm:p-4 overflow-y-auto space-y-2 text-xs flex-1">
          {results.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <Search className="w-10 h-10 text-[#8A8F99] mx-auto opacity-50" />
              <p className="font-bold text-[#B0B5BF] text-sm">
                {isAr ? `لم نتمكن من العثور على نتائج تطابق "${query}"` : `No results found for "${query}"`}
              </p>
              <p className="text-xs text-[#8A8F99] max-w-sm mx-auto">
                {isAr 
                  ? 'جرب البحث عن كلمات أخرى مثل: "عيار 21"، "مصنعية الذهب"، "زكاة الذهب"، "RSI"، "BTC"، "أبل"'
                  : 'Try searching for: "Gold 21K", "Making Fee", "Gold Zakat", "RSI", "BTC", "Apple"'}
              </p>
            </div>
          ) : (
            results.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              const displayTitle = isAr ? item.titleAr : (item.titleEn || item.titleAr);
              const displayDesc = isAr ? item.descriptionAr : ((item as any).descriptionEn || item.descriptionAr);

              return (
                <div
                  key={item.id}
                  onClick={() => handleSelectResult(item)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`p-3 rounded-2xl flex items-center justify-between cursor-pointer transition-all duration-150 border ${
                    isSelected
                      ? 'bg-[#17171D] border-[#C9A24B]/55 shadow-sm'
                      : 'bg-[#111115] border-white/10 hover:border-[#C9A24B]/35'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#17171D] border border-white/10 flex items-center justify-center shrink-0">
                      {getIconForItem(item.iconType)}
                    </div>

                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-[#F5F6F8] truncate">
                          {renderHighlightedText(displayTitle, query)}
                        </span>
                        {item.badge && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-[#17171D] text-[#D4D7DE] border border-[#C9A24B]/35 shrink-0">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#8A8F99] line-clamp-1">
                        {renderHighlightedText(displayDesc, query)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pr-2">
                    <ChevronRight className="w-4 h-4 text-[#8A8F99] ltr:rotate-0 rtl:rotate-180" />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Shortcut Legend */}
        <div className="p-3 bg-[#050506] border-t border-white/10 text-[11px] text-[#8A8F99] flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <span>{isAr ? 'استخدم' : 'Use'} <kbd className="font-mono bg-[#111115] px-1.5 py-0.5 rounded border border-white/10">↑</kbd> <kbd className="font-mono bg-[#111115] px-1.5 py-0.5 rounded border border-white/10">↓</kbd> {isAr ? 'لتنقل' : 'to navigate'}</span>
            <span><kbd className="font-mono bg-[#111115] px-1.5 py-0.5 rounded border border-white/10">Enter</kbd> {isAr ? 'للإختيار' : 'to select'}</span>
          </div>
          <span className="text-[#D4D7DE] font-extrabold">GoldPulse Live Global Search Engine v2.0</span>
        </div>

      </div>
    </div>
  );
};
