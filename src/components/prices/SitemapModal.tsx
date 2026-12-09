import React, { useState, useEffect } from 'react';
import { X, Globe, Copy, Check, ExternalLink, RefreshCw } from 'lucide-react';
import { sitemapService } from '../../services/sitemapService';

interface SitemapModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToGold?: (slug: string) => void;
  onNavigateToSilver?: (slug: string) => void;
}

export const SitemapModal: React.FC<SitemapModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [config, setConfig] = useState(sitemapService.getConfig());

  useEffect(() => {
    if (isOpen) {
      sitemapService.rebuildAllSitemaps();
      setConfig(sitemapService.getConfig());
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyXml = () => {
    const xmlContent = sitemapService.generateSitemapXml('index');
    navigator.clipboard.writeText(xmlContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div 
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-[#050506]/85 backdrop-blur-sm z-50 flex items-center justify-center p-4 dir-rtl"
      dir="rtl"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="bg-[#0B0B0F] rounded-3xl border border-white/10 max-w-2xl w-full p-6 shadow-2xl max-h-[85vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#D4D7DE]" />
            <h2 className="font-extrabold text-base text-white">
              خريطة الموقع المباشرة (Sitemap.xml)
            </h2>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-[#17171D] text-[#8A8F99] hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Top Info */}
        <div className="py-3 text-xs text-[#8A8F99] flex items-center justify-between">
          <span>إجمالي الصفحات المفهرسة: <strong className="text-white font-mono">{config.counts.totalPages} صفحة</strong></span>

          <div className="flex items-center gap-2">
            <a
              href="https://goldpulselive.com/sitemap.xml"
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg bg-[#111115] border border-white/10 text-[#D4D7DE] font-bold flex items-center gap-1.5 hover:bg-[#17171D] hover:text-white transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>فتح Sitemap</span>
            </a>

            <button
              onClick={handleCopyXml}
              className="px-3 py-1.5 rounded-lg bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] font-bold flex items-center gap-1.5 hover:border-[#C9A24B]/60 hover:text-white transition cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'تم النسخ!' : 'نسخ index XML'}</span>
            </button>
          </div>
        </div>

        {/* Breakdown List */}
        <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 py-2 pr-1 text-xs">
          <div className="p-3 rounded-2xl bg-[#111115] border border-white/10 flex justify-between items-center">
            <div>
              <span className="font-black text-white block">Sitemap Index الرئيسية</span>
              <span className="text-[11px] text-[#8A8F99] font-mono">https://goldpulselive.com/sitemap.xml</span>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[#17171D] border border-[#C9A24B]/30 text-[#D4D7DE] font-bold font-mono">Index</span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[#B0B5BF]">
            <div className="p-3 rounded-2xl bg-[#111115] border border-white/10 flex justify-between items-center">
              <span>صفحات النظام الأساسية</span>
              <strong className="text-white font-mono">{config.counts.staticPages}</strong>
            </div>
            <div className="p-3 rounded-2xl bg-[#111115] border border-white/10 flex justify-between items-center">
              <span>الأخبار والتقارير</span>
              <strong className="text-white font-mono">{config.counts.newsCount}</strong>
            </div>
            <div className="p-3 rounded-2xl bg-[#111115] border border-white/10 flex justify-between items-center">
              <span>التحليلات الفنية</span>
              <strong className="text-white font-mono">{config.counts.analysisCount}</strong>
            </div>
            <div className="p-3 rounded-2xl bg-[#111115] border border-white/10 flex justify-between items-center">
              <span>دروس الأكاديمية</span>
              <strong className="text-white font-mono">{config.counts.academyCount}</strong>
            </div>
            <div className="p-3 rounded-2xl bg-[#111115] border border-white/10 flex justify-between items-center">
              <span>الحاسبات والأدوات</span>
              <strong className="text-white font-mono">{config.counts.toolsCount}</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
