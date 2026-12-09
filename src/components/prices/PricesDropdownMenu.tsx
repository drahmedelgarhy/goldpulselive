import React, { useEffect, useRef } from 'react';
import {
  Coins,
  Globe,
  Bitcoin,
  Search,
  ChevronDown,
  BarChart2,
  Building2,
  ChevronLeft
} from 'lucide-react';

interface PricesDropdownMenuProps {
  isOpen: boolean;
  onToggle: (open?: boolean) => void;
  onNavigateSection: (sectionId: string) => void; // 'egypt-gold' | 'egypt-silver' | 'worldwide' | 'crypto' | 'stocks'
  onOpenQuickSearch: () => void;
  activeSection?: string;
}

export const PricesDropdownMenu: React.FC<PricesDropdownMenuProps> = ({
  isOpen,
  onToggle,
  onNavigateSection,
  onOpenQuickSearch,
  activeSection = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        if (isOpen) {
          onToggle(false);
        }
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onToggle]);

  const menuSections = [
    {
      id: 'egypt-gold',
      title: 'أسعار الذهب في مصر',
      desc: 'تحديث مباشر لجميع عيارات الذهب، الجنيه الذهب والسبائك بجميع الشركات',
      icon: Coins,
      colorClass: 'text-[#D4D7DE] bg-[#17171D] border border-[#C9A24B]/30 group-hover:bg-[#C9A24B] group-hover:text-[#050506]',
    },
    {
      id: 'egypt-silver',
      title: 'أسعار الفضة في مصر',
      desc: 'تغطية شاملة لجميع عيارات الفضة وسعر الجرام والسبائك النقية 999',
      icon: BarChart2,
      colorClass: 'text-[#D4D7DE] bg-[#17171D] border border-white/10 group-hover:bg-[#D4D7DE] group-hover:text-[#050506]',
    },
    {
      id: 'worldwide',
      title: 'أسعار الذهب والفضة حول العالم',
      desc: 'شبكة تغطية عالمية شاملة لجميع الدول العربية والأجنبية',
      icon: Globe,
      colorClass: 'text-[#D4D7DE] bg-[#17171D] border border-white/10 group-hover:bg-[#C9A24B] group-hover:text-[#050506]',
    },
    {
      id: 'crypto',
      title: 'العملات الرقمية المشفرة (Cryptocurrencies)',
      desc: 'متابعة لحظية لأسعار بيتكوين، إيثيريوم، سولانا والعملات الرقمية',
      icon: Bitcoin,
      colorClass: 'text-[#D4D7DE] bg-[#17171D] border border-white/10 group-hover:bg-[#C9A24B] group-hover:text-[#050506]',
    },
    {
      id: 'stocks',
      title: 'الأسهم والبورصة العالمية',
      desc: 'تصنيفات الأسهم الأمريكية، التكنولوجيا، البنوك والمؤشرات',
      icon: Building2,
      colorClass: 'text-[#D4D7DE] bg-[#17171D] border border-white/10 group-hover:bg-[#C9A24B] group-hover:text-[#050506]',
    },
    {
      id: 'quick-search',
      title: 'البحث السريع',
      desc: 'مُحرّك البحث المباشر داخل الذهب والفضة والدول والعملات والأسهم',
      icon: Search,
      colorClass: 'text-[#D4D7DE] bg-[#17171D] border border-white/10 group-hover:bg-[#D4D7DE] group-hover:text-[#050506]',
      isSearch: true,
    },
  ];

  return (
    <div ref={containerRef} className="relative inline-block text-right dir-rtl">
      {/* Trigger Button */}
      <button
        onClick={() => onToggle(!isOpen)}
        className={`relative flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl whitespace-nowrap transition-all duration-200 cursor-pointer ${
          isOpen
            ? 'text-[#050506] bg-[#C9A24B] shadow-sm font-extrabold'
            : 'text-[#B0B5BF] hover:text-white hover:bg-[#111115]'
        }`}
      >
        <BarChart2 className={`w-4 h-4 ${isOpen ? 'text-[#050506]' : 'text-[#D4D7DE]'}`} />
        <span>الأسعار</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Flyout Menu Container */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-[min(340px,calc(100vw-1.5rem))] sm:w-[420px] bg-[#0B0B0F] rounded-3xl shadow-2xl border border-white/10 p-4 z-50 animate-in fade-in slide-from-top-2 duration-150">
          
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3 px-1">
            <div className="flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-[#D4D7DE]" />
              <span className="font-extrabold text-xs text-white">
                أقسام مركز الأسعار المباشرة
              </span>
            </div>
            <span className="text-[10px] text-[#D4D7DE] font-mono font-bold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C9A24B]" />
              تحديث مباشر
            </span>
          </div>

          {/* Exactly 6 Sections Grid */}
          <div className="space-y-1.5">
            {menuSections.map((sec) => {
              const Icon = sec.icon;
              return (
                <button
                  key={sec.id}
                  onClick={() => {
                    onToggle(false);
                    if (sec.isSearch) {
                      onOpenQuickSearch();
                    } else {
                      onNavigateSection(sec.id);
                    }
                  }}
                  className="w-full p-2.5 rounded-2xl hover:bg-[#111115] border border-transparent hover:border-[#C9A24B]/35 transition-all group text-right flex items-start gap-3 cursor-pointer"
                >
                  <div className={`p-2.5 rounded-xl transition-colors shrink-0 mt-0.5 ${sec.colorClass}`}>
                    <Icon className="w-4 h-4" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="font-black text-xs text-white transition">
                        {sec.title}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#8A8F99] leading-tight line-clamp-1">
                      {sec.desc}
                    </p>
                  </div>

                  <ChevronLeft className="w-4 h-4 text-[#8A8F99] group-hover:text-white self-center transition-transform group-hover:-translate-x-0.5" />
                </button>
              );
            })}
          </div>

        </div>
      )}
    </div>
  );
};
