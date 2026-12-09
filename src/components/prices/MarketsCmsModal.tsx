import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, Edit3, Save, RefreshCw, Star, Flame, Layers, CheckCircle2, ShieldCheck } from 'lucide-react';
import { DetailedMarketAsset, MARKET_CATEGORIES } from '../../data/marketsData';
import { MarketsCmsService } from '../../services/marketsCms';

interface MarketsCmsModalProps {
  isOpen: boolean;
  onClose: () => void;
  assets: DetailedMarketAsset[];
  onAssetsUpdate: (updated: DetailedMarketAsset[]) => void;
}

export const MarketsCmsModal: React.FC<MarketsCmsModalProps> = ({
  isOpen,
  onClose,
  assets,
  onAssetsUpdate,
}) => {
  const [activeTab, setActiveTab] = useState<'list' | 'add' | 'edit'>('list');
  const [editingAsset, setEditingAsset] = useState<DetailedMarketAsset | null>(null);

  // New asset form state
  const [formData, setFormData] = useState<Partial<DetailedMarketAsset>>({
    id: '',
    symbol: '',
    nameAr: '',
    nameEn: '',
    category: 'gold',
    tvSymbol: 'OANDA:XAUUSD',
    price: 100,
    change: 0,
    changePercent: 0,
    open: 100,
    high: 105,
    low: 98,
    prevClose: 100,
    volume: '10K',
    unit: '$',
    currency: 'USD',
    descriptionAr: '',
    isFeatured: false,
    isTrending: false,
    displayOrder: assets.length + 1,
    guide: {
      overviewAr: 'نبذة عن الأصل وشرح عام لطريقة تداوله والعوامل المؤثرة عليه.',
      howItWorksAr: 'شرح آلية العمل والتسعير المباشر.',
      fundamentalFactorsAr: ['العوامل الاقتصادية الأولى', 'أسعار الفائدة', 'العرض والطلب'],
      howToTradeAr: ['تداول عقود الفروقات', 'الاستثمار طويل الأجل'],
      bestTradingTimesAr: ['جلسة نيويورك ولندن'],
      risksAr: ['التقلبات السعرية المرتفعة'],
      prosAr: ['سيولة عالية', 'سهولة التسييل'],
      consAr: ['مخاطر الرافعة المالية'],
      commonMistakesAr: ['عدم استخدام وقف الخسارة'],
      faqs: [{ question: 'ما هو هذا الأصل؟', answer: 'أصل مالي يتيح فرص التداول والادخار.' }],
    },
  });

  if (!isOpen) return null;

  const handleToggleFeatured = (id: string) => {
    const updated = MarketsCmsService.toggleFeatured(id);
    onAssetsUpdate(updated);
  };

  const handleToggleTrending = (id: string) => {
    const updated = MarketsCmsService.toggleTrending(id);
    onAssetsUpdate(updated);
  };

  const handleDelete = (id: string) => {
    if (window.confirm('هل أنت تأكد من حذف هذا الأصل من مركز الأسواق؟')) {
      const updated = MarketsCmsService.deleteAsset(id);
      onAssetsUpdate(updated);
    }
  };

  const handleResetToDefault = () => {
    if (window.confirm('هل تريد إعادة تعيين كافة البيانات إلى الوضع الافتراضي؟')) {
      const updated = MarketsCmsService.resetToDefaults();
      onAssetsUpdate(updated);
    }
  };

  const startEdit = (asset: DetailedMarketAsset) => {
    setEditingAsset(asset);
    setFormData(asset);
    setActiveTab('edit');
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.id || !formData.symbol || !formData.nameAr) {
      alert('يرجى ملء جميع الحقول الأساسية (الرمز، الاسم العربي، الموُرف ID)');
      return;
    }

    if (activeTab === 'edit' && editingAsset) {
      const updated = MarketsCmsService.updateAsset(editingAsset.id, formData);
      onAssetsUpdate(updated);
    } else {
      const updated = MarketsCmsService.addAsset(formData as DetailedMarketAsset);
      onAssetsUpdate(updated);
    }

    setActiveTab('list');
    setEditingAsset(null);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div 
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200 dir-rtl"
      dir="rtl"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-5xl max-h-[90vh] overflow-y-auto bg-[#0B0B0F] rounded-3xl border border-white/10 shadow-2xl p-6 sm:p-8 space-y-6 text-white"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE]">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white">
                لوحة إدارة محتوى مركز الأسواق CMS
              </h2>
              <p className="text-xs text-[#8A8F99]">
                إضافة، حذف، تعديل محتوى وصفحات الهبوط الخاصة بالأصول بدون تعديل الكود
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-[#111115] border border-white/10 text-[#B0B5BF] hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Tabs */}
        <div className="flex items-center justify-between bg-[#111115] p-1.5 rounded-2xl border border-white/10 text-xs font-bold">
          <div className="flex gap-2">
            <button
              onClick={() => {
                setActiveTab('list');
                setEditingAsset(null);
              }}
              className={`px-4 py-2 rounded-xl transition cursor-pointer ${
                activeTab === 'list'
                  ? 'bg-[#C9A24B] text-[#050506] font-black shadow-sm'
                  : 'text-[#8A8F99] hover:text-white'
              }`}
            >
              دليل الأصول ({assets.length})
            </button>
            <button
              onClick={() => {
                setActiveTab('add');
                setEditingAsset(null);
                setFormData({
                  id: 'asset_' + Date.now(),
                  symbol: 'NEW/USD',
                  nameAr: 'أصل مالي جديد',
                  nameEn: 'New Asset',
                  category: 'gold',
                  tvSymbol: 'OANDA:XAUUSD',
                  price: 100,
                  change: 0,
                  changePercent: 0,
                  open: 100,
                  high: 105,
                  low: 98,
                  prevClose: 100,
                  volume: '10K',
                  unit: '$',
                  currency: 'USD',
                  descriptionAr: 'وصف مختصر للأصل الجديد.',
                  isFeatured: false,
                  isTrending: false,
                  displayOrder: assets.length + 1,
                  guide: {
                    overviewAr: 'نبذة عن الأصل الجديد.',
                    howItWorksAr: 'شرح آلية العمل.',
                    fundamentalFactorsAr: ['عامل 1', 'عامل 2'],
                    howToTradeAr: ['طريقة 1'],
                    bestTradingTimesAr: ['جلسة نيويورك'],
                    risksAr: ['مخاطرة 1'],
                    prosAr: ['مزية 1'],
                    consAr: ['عيب 1'],
                    commonMistakesAr: ['خطأ 1'],
                    faqs: [{ question: 'سؤال 1؟', answer: 'جواب 1.' }],
                  },
                });
              }}
              className={`px-4 py-2 rounded-xl transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'add'
                  ? 'bg-[#C9A24B] text-[#050506] font-black shadow-sm'
                  : 'text-[#8A8F99] hover:text-white'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة أصل جديد</span>
            </button>
          </div>

          <button
            onClick={handleResetToDefault}
            className="px-3 py-1.5 rounded-xl bg-[#17171D] border border-white/10 text-[#B0B5BF] hover:text-white hover:border-[#C9A24B]/35 text-[11px] transition flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>إعادة التعيين للافتراضي</span>
          </button>
        </div>

        {/* Tab 1: Asset Directory List */}
        {activeTab === 'list' && (
          <div className="space-y-3">
            <div className="overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#111115] text-[#8A8F99] font-bold border-b border-white/10">
                  <tr>
                    <th className="py-3 px-4">الأصل والرمز</th>
                    <th className="py-3 px-4">التصنيف</th>
                    <th className="py-3 px-4">السعر الحلي</th>
                    <th className="py-3 px-4">مميز (Featured)</th>
                    <th className="py-3 px-4">شائع (Trending)</th>
                    <th className="py-3 px-4 text-center">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 font-mono">
                  {assets.map((asset) => (
                    <tr key={asset.id} className="hover:bg-[#111115] transition">
                      <td className="py-3 px-4 font-sans">
                        <span className="font-extrabold text-white block">
                          {asset.nameAr}
                        </span>
                        <span className="text-[10px] text-[#8A8F99] font-mono">{asset.symbol}</span>
                      </td>
                      <td className="py-3 px-4 font-sans">
                        <span className="px-2 py-0.5 rounded bg-[#111115] border border-white/10 text-[10px] font-bold uppercase text-[#D4D7DE]">
                          {asset.category}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-white">
                        {asset.price} {asset.currency}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          onClick={() => handleToggleFeatured(asset.id)}
                          className={`p-1.5 rounded-lg border transition cursor-pointer ${
                            asset.isFeatured
                              ? 'bg-[#C9A24B] border-[#C9A24B] text-[#050506]'
                              : 'bg-[#111115] border-white/10 text-[#8A8F99] hover:text-white'
                          }`}
                          title="تبديل الحالة إلى مميز"
                        >
                          <Star className="w-4 h-4 fill-current" />
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          onClick={() => handleToggleTrending(asset.id)}
                          className={`p-1.5 rounded-lg border transition cursor-pointer ${
                            asset.isTrending
                              ? 'bg-[#17171D] border-[#C9A24B]/50 text-white'
                              : 'bg-[#111115] border-white/10 text-[#8A8F99] hover:text-white'
                          }`}
                          title="تبديل الحالة إلى شائع"
                        >
                          <Flame className="w-4 h-4 fill-current" />
                        </button>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => startEdit(asset)}
                            className="p-1.5 rounded-lg bg-[#111115] border border-white/10 text-[#D4D7DE] hover:text-white hover:border-[#C9A24B]/40 transition cursor-pointer"
                            title="تعديل المحتوى"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(asset.id)}
                            className="p-1.5 rounded-lg bg-[#111115] border border-white/10 text-[#8A8F99] hover:text-white hover:border-white/25 transition cursor-pointer"
                            title="حذف الأصل"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 2/3: Add / Edit Asset Form */}
        {(activeTab === 'add' || activeTab === 'edit') && (
          <form onSubmit={handleFormSubmit} className="space-y-4 text-xs">
            <h3 className="font-extrabold text-sm text-white border-b border-white/10 pb-2">
              {activeTab === 'edit' ? `تعديل بيانات الأصل: ${editingAsset?.symbol}` : 'إضافة أصل مالي جديد'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-[#D4D7DE] mb-1">المُعرف Unique Slug (ID)</label>
                <input
                  type="text"
                  value={formData.id || ''}
                  onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 font-mono text-white focus:outline-none focus:border-[#C9A24B]/50"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-[#D4D7DE] mb-1">رمز التداول (Symbol)</label>
                <input
                  type="text"
                  value={formData.symbol || ''}
                  onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 font-mono text-white focus:outline-none focus:border-[#C9A24B]/50"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-[#D4D7DE] mb-1">التصنيف الرئيسي (Category)</label>
                <select
                  value={formData.category || 'precious_metals'}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value as any })}
                  className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 font-bold text-white focus:outline-none focus:border-[#C9A24B]/50"
                >
                  {MARKET_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.nameAr}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#D4D7DE] mb-1">الاسم بالعربية (Name Ar)</label>
                <input
                  type="text"
                  value={formData.nameAr || ''}
                  onChange={(e) => setFormData({ ...formData, nameAr: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 text-white focus:outline-none focus:border-[#C9A24B]/50"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-[#D4D7DE] mb-1">الاسم بالإنجليزية (Name En)</label>
                <input
                  type="text"
                  value={formData.nameEn || ''}
                  onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 text-white focus:outline-none focus:border-[#C9A24B]/50"
                />
              </div>

              <div>
                <label className="block font-bold text-[#D4D7DE] mb-1">رمز الشارت TradingView Symbol</label>
                <input
                  type="text"
                  value={formData.tvSymbol || ''}
                  onChange={(e) => setFormData({ ...formData, tvSymbol: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 font-mono text-white focus:outline-none focus:border-[#C9A24B]/50"
                />
              </div>

              <div>
                <label className="block font-bold text-[#D4D7DE] mb-1">السعر المباشر الحالي (Price)</label>
                <input
                  type="number"
                  step="any"
                  value={formData.price ?? 0}
                  onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                  className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 font-mono text-white focus:outline-none focus:border-[#C9A24B]/50"
                />
              </div>

              <div>
                <label className="block font-bold text-[#D4D7DE] mb-1">نسبة التغير (Change %)</label>
                <input
                  type="number"
                  step="any"
                  value={formData.changePercent ?? 0}
                  onChange={(e) => setFormData({ ...formData, changePercent: parseFloat(e.target.value) || 0 })}
                  className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 font-mono text-white focus:outline-none focus:border-[#C9A24B]/50"
                />
              </div>

              <div>
                <label className="block font-bold text-[#D4D7DE] mb-1">العملة (Currency)</label>
                <input
                  type="text"
                  value={formData.currency || ''}
                  onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 text-white focus:outline-none focus:border-[#C9A24B]/50"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#D4D7DE] mb-1">الوصف المختصر (Description Ar)</label>
              <textarea
                value={formData.descriptionAr || ''}
                onChange={(e) => setFormData({ ...formData, descriptionAr: e.target.value })}
                rows={2}
                className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 text-white focus:outline-none focus:border-[#C9A24B]/50"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('list');
                  setEditingAsset(null);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#111115] border border-white/10 text-[#B0B5BF] hover:text-white font-bold transition cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black transition flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>حفظ البيانات</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
