import React, { useState, useEffect } from'react';
import { 
  Download, 
  Plus, 
  Trash2, 
  Edit3, 
  Save, 
  X, 
  Search, 
  ToggleLeft, 
  ToggleRight, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  Monitor, 
  Smartphone, 
  Globe, 
  TrendingUp, 
  BookOpen, 
  Code, 
  Layers,
  ArrowUp,
  ArrowDown,
  Crosshair,
  Layout,
  BarChart2,
  Tag,
  Clock,
  Activity,
  Check,
  HelpCircle
} from'lucide-react';
import { 
  downloadCenterService, 
  DownloadItem, 
  DownloadCategory, 
  DownloadLauncherSettings,
  DownloadBadgeTag,
  DownloadPreviewCard,
  DownloadStatItem 
} from'../../../services/downloadCenterService';

interface DownloadCenterAdminViewProps {
  onSuccessToast?: (msg: string) => void;
}

export const DownloadCenterAdminView: React.FC<DownloadCenterAdminViewProps> = ({ onSuccessToast }) => {
  const [activeTab, setActiveTab] = useState<'launcher' |'items'>('launcher');
  
  // Data State
  const [items, setItems] = useState<DownloadItem[]>(() => downloadCenterService.getItems());
  const [launcherSettings, setLauncherSettings] = useState<DownloadLauncherSettings>(() => downloadCenterService.getSettings());

  // Search & Filter for Items Tab
  const [selectedCategory, setSelectedCategory] = useState<DownloadCategory |'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Edit / Create Modal state for Items
  const [editingItem, setEditingItem] = useState<DownloadItem | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // New Badge State for Tag additions
  const [newBadgeText, setNewBadgeText] = useState('');
  const [newBadgeColor, setNewBadgeColor] = useState('text-[#F5F6F8] bg-[#0A0A0D] border-white/15');

  useEffect(() => {
    const unsub = downloadCenterService.subscribe(() => {
      setItems(downloadCenterService.getItems());
      setLauncherSettings(downloadCenterService.getSettings());
    });
    return () => unsub();
  }, []);

  // --- Launcher Settings Handlers ---
  const handleSaveLauncherSettings = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    downloadCenterService.saveSettings(launcherSettings);
    if (onSuccessToast) onSuccessToast('تم حفظ كافة إعدادات مركز التحميل بنجاح! التغييرات مفعلة فوراً.');
  };

  const handleResetLauncherSettings = () => {
    if (window.confirm('هل تريد إعادة تعيين إعدادات العرض والهيرو والإحصائيات والبطاقات للقيم الافتراضية؟')) {
      downloadCenterService.resetSettingsToDefaults();
      setLauncherSettings(downloadCenterService.getSettings());
      if (onSuccessToast) onSuccessToast('تم استعادة الإعدادات الافتراضية بنجاح.');
    }
  };

  const handleBadgeToggle = (badgeId: string) => {
    const updated = launcherSettings.badges.map(b => 
      b.id === badgeId ? { ...b, isEnabled: !b.isEnabled } : b
    );
    setLauncherSettings({ ...launcherSettings, badges: updated });
  };

  const handleBadgeDelete = (badgeId: string) => {
    const updated = launcherSettings.badges.filter(b => b.id !== badgeId);
    setLauncherSettings({ ...launcherSettings, badges: updated });
  };

  const handleAddBadge = () => {
    if (!newBadgeText.trim()) return;
    const newBadge: DownloadBadgeTag = {
      id:`badge_${Date.now()}`,
      textAr: newBadgeText.trim(),
      colorClass: newBadgeColor,
      iconName:'CheckCircle2',
      isEnabled: true
    };
    setLauncherSettings({
      ...launcherSettings,
      badges: [...launcherSettings.badges, newBadge]
    });
    setNewBadgeText('');
    if (onSuccessToast) onSuccessToast('تمت إضافة الكلمة التعريفية/الوسم بنجاح.');
  };

  const handleCardChange = (cardId: string, field: keyof DownloadPreviewCard, value: any) => {
    const updated = launcherSettings.previewCards.map(c => 
      c.id === cardId ? { ...c, [field]: value } : c
    );
    setLauncherSettings({ ...launcherSettings, previewCards: updated });
  };

  const handleStatChange = (statId: string, field: keyof DownloadStatItem, value: any) => {
    const updated = launcherSettings.stats.map(s => 
      s.id === statId ? { ...s, [field]: value } : s
    );
    setLauncherSettings({ ...launcherSettings, stats: updated });
  };

  // --- Downloadable Items Handlers ---
  const handleToggleEnabled = (item: DownloadItem) => {
    downloadCenterService.updateItem(item.id, { isEnabled: !item.isEnabled });
    if (onSuccessToast) onSuccessToast(`تمت تحديث حالة ${item.titleAr} بنجاح.`);
  };

  const handleDeleteItem = (id: string, name: string) => {
    if (window.confirm(`هل أنت تأكد من حذف المنتَج"${name}" نهائياً من مركز التحميل؟`)) {
      downloadCenterService.deleteItem(id);
      if (onSuccessToast) onSuccessToast(`تم حذف ${name} بنجاح.`);
    }
  };

  const handleResetAll = () => {
    if (window.confirm('هل تريد إعادة تعيين كافة بيانات مركز التحميل وقائمة المنتجات للقيم الافتراضية؟')) {
      downloadCenterService.resetToDefaults();
      downloadCenterService.resetSettingsToDefaults();
      if (onSuccessToast) onSuccessToast('تمت إعادة تعيين البيانات الافتراضية بالكامل.');
    }
  };

  const handleMoveOrder = (item: DownloadItem, direction:'up' |'down') => {
    const sorted = downloadCenterService.getItems();
    const idx = sorted.findIndex((i) => i.id === item.id);
    if (idx === -1) return;
    const targetIdx = direction ==='up' ? idx - 1 : idx + 1;
    if (targetIdx< 0 || targetIdx >= sorted.length) return;

    const tempOrder = sorted[idx].order;
    sorted[idx].order = sorted[targetIdx].order;
    sorted[targetIdx].order = tempOrder;

    downloadCenterService.saveItems(sorted);
    if (onSuccessToast) onSuccessToast('تم تغيير ترتيب المنتجات.');
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    if (isCreating) {
      downloadCenterService.addItem(editingItem);
      if (onSuccessToast) onSuccessToast(`تمت إضافة المنتَج"${editingItem.titleAr}" بنجاح.`);
    } else {
      downloadCenterService.updateItem(editingItem.id, editingItem);
      if (onSuccessToast) onSuccessToast(`تمت تحديث بيانات"${editingItem.titleAr}" بنجاح.`);
    }

    setEditingItem(null);
    setIsCreating(false);
  };

  const handleOpenCreate = () => {
    const newItem: DownloadItem = {
      id:'',
      titleAr:'',
      titleEn:'',
      category:'desktop',
      icon:'Download',
      badgeTextAr:'',
      badgeTextEn:'',
      descriptionAr:'',
      descriptionEn:'',
      downloadUrl:'',
      isEnabled: true,
      version:'v1.0.0',
      fileSize:'10 MB',
      lastUpdated: new Date().toISOString().split('T')[0],
      downloadsCount: 0,
      order: items.length + 1
    };
    setEditingItem(newItem);
    setIsCreating(true);
  };

  const filteredItems = items.filter((item) => {
    const matchCat = selectedCategory ==='all' || item.category === selectedCategory;
    const q = searchQuery.toLowerCase().trim();
    const matchSearch = !q || item.titleAr.toLowerCase().includes(q) || item.titleEn.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  return (
    <div className="space-y-6 animate-fadeIn">
      
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-6 rounded-3xl bg-[#0A0A0D] border border-white/15 shadow-xl">
        <div className="space-y-1">
          <h2 className="text-xl font-black text-white flex items-center gap-2">
            <Download className="w-6 h-6 text-[#F5F6F8]" />
            <span>� إدارة مركز التحميل (Download Launcher CMS)</span>
          </h2>
          <p className="text-xs text-gray-400">
            التحكم الكامل في نصوص الهيرو، الإحصائيات الحية، البطاقات، الكلمات التعريفية، وروابط تحميل البرامج بدون تعديل الكود.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleResetAll}
            className="px-4 py-2.5 rounded-2xl bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold text-xs flex items-center gap-2 transition cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 text-[#F5F6F8]" />
            <span>إعادة التعيين بالكامل</span>
          </button>
        </div>
      </div>

      {/* Main Mode Navigation Tabs */}
      <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-[#0A0A0D] border border-white/15">
        <button
          onClick={() => setActiveTab('launcher')}
          className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-black transition flex items-center justify-center gap-2 cursor-pointer ${
            activeTab ==='launcher'
              ?'bg-[#C9A24B] text-[#050506] shadow-lg'
              :'text-gray-400 hover:text-white hover:bg-gray-800/50'
          }`}
        >
          <Crosshair className="w-4 h-4" />
          <span>🎨 إعدادات الهيرو والإحصائيات والبطاقات</span>
        </button>

        <button
          onClick={() => setActiveTab('items')}
          className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-black transition flex items-center justify-center gap-2 cursor-pointer ${
            activeTab ==='items'
              ?'bg-[#C9A24B] text-[#050506] shadow-lg'
              :'text-gray-400 hover:text-white hover:bg-gray-800/50'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>� قائمة المنتجات والبرامج ({items.length})</span>
        </button>
      </div>

      {/* TAB 1: LAUNCHER CONFIGURATION */}
      {activeTab ==='launcher' && (
        <form onSubmit={handleSaveLauncherSettings} className="space-y-6">
          
          {/* Section 1: Hero Header */}
          <div className="p-6 rounded-3xl bg-[#0A0A0D] border border-white/15 space-y-4 shadow-xl">
            <h3 className="text-base font-black text-white flex items-center gap-2 pb-3 border-b border-white/15">
              <Layout className="w-5 h-5 text-[#F5F6F8]" />
              <span>1- عنوان الصفحة والوصف الرئيسي (Hero Header)</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-gray-300 font-bold mb-1.5">عنوان الوسم العلوي (Tagline):</label>
                <input
                  type="text"
                  value={launcherSettings.taglineAr}
                  onChange={(e) => setLauncherSettings({ ...launcherSettings, taglineAr: e.target.value })}
                  placeholder="GoldPulse Live Download Launcher"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-gray-300 font-bold mb-1.5">عنوان الصفحة الرئيسي (Hero Title):</label>
                <input
                  type="text"
                  value={launcherSettings.heroTitleAr}
                  onChange={(e) => setLauncherSettings({ ...launcherSettings, heroTitleAr: e.target.value })}
                  placeholder=" مركز تحميل أدوات GoldPulse Live"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none font-bold"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block text-gray-300 font-bold mb-1.5">الوصف الرئيسي (Hero Description):</label>
              <textarea
                rows={3}
                value={launcherSettings.heroDescriptionAr}
                onChange={(e) => setLauncherSettings({ ...launcherSettings, heroDescriptionAr: e.target.value })}
                placeholder="حمّل جميع تطبيقات وأدوات GoldPulse Live الرسمية..."
                className="w-full px-4 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none leading-relaxed"
              />
            </div>
          </div>

          {/* Section 2: Statistics Section */}
          <div className="p-6 rounded-3xl bg-[#0A0A0D] border border-white/15 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/15">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <BarChart2 className="w-5 h-5 text-[#F5F6F8]" />
                <span>2- قسم الإحصائيات (Statistics Bar)</span>
              </h3>
              <span className="text-[11px] text-gray-400">تعديل الأرقام والنصوص والألوان والأيقونات</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {launcherSettings.stats.map((stat) => (
                <div key={stat.id} className="p-4 rounded-2xl bg-[#050506] border border-white/15 space-y-3 text-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-white/15">
                    <span className="font-bold text-[#F5F6F8]">{stat.labelAr}</span>
                    <span className="text-[10px] text-gray-500 font-mono">#{stat.id}</span>
                  </div>

                  <div>
                    <label className="block text-gray-400 font-bold mb-1">اسم/عنوان الإحصائية:</label>
                    <input
                      type="text"
                      value={stat.labelAr}
                      onChange={(e) => handleStatChange(stat.id,'labelAr', e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-gray-400 font-bold mb-1">القيمة / الرقم:</label>
                    <input
                      type="text"
                      disabled={stat.useAutoValue}
                      value={stat.useAutoValue ?'تلقائي من المخرجات' : stat.valueText}
                      onChange={(e) => handleStatChange(stat.id,'valueText', e.target.value)}
                      placeholder="125,000+ أو مباشر"
                      className="w-full px-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none font-mono disabled:opacity-50"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      id={`auto_${stat.id}`}
                      checked={stat.useAutoValue || false}
                      onChange={(e) => handleStatChange(stat.id,'useAutoValue', e.target.checked)}
                      className="rounded accent-[#C9A24B] cursor-pointer"
                    />
                    <label htmlFor={`auto_${stat.id}`} className="text-gray-300 cursor-pointer">
                      حساب تلقائي من عدد المنتجات/التحميلات
                    </label>
                  </div>

                  <div>
                    <label className="block text-gray-400 font-bold mb-1">لون النص (Color Style):</label>
                    <select
                      value={stat.textColorClass}
                      onChange={(e) => handleStatChange(stat.id,'textColorClass', e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none"
                    >
                      <option value="text-[#F5F6F8]">ذهبي (#C9A24B)</option>
                      <option value="text-[#F5F6F8]">أخضر زمردي (Emerald)</option>
                      <option value="text-[#F5F6F8]">أزرق سماوي (Sky)</option>
                      <option value="text-[#F5F6F8]">بنفسجي (Purple)</option>
                      <option value="text-[#F5F6F8]">كهرماني (Amber)</option>
                      <option value="text-white">أبيض (White)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-gray-400 font-bold mb-1">حالة الخدمة (Status Indicator):</label>
                    <select
                      value={stat.statusState ||''}
                      onChange={(e) => handleStatChange(stat.id,'statusState', e.target.value || undefined)}
                      className="w-full px-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none"
                    >
                      <option value="">بدون مؤشر حالة</option>
                      <option value="online">� متصل (Online)</option>
                      <option value="maintenance">� صيانة (Maintenance)</option>
                      <option value="coming_soon">� قريباً (Coming Soon)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-gray-400 font-bold mb-1">الأيقونة (Icon Name):</label>
                    <input
                      type="text"
                      value={stat.icon ||''}
                      onChange={(e) => handleStatChange(stat.id,'icon', e.target.value)}
                      placeholder="Layers, Download, Clock..."
                      className="w-full px-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none font-mono"
                    />
                  </div>

                </div>
              ))}
            </div>
          </div>

          {/* Section 3: Preview Cards Section */}
          <div className="p-6 rounded-3xl bg-[#0A0A0D] border border-white/15 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/15">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Layout className="w-5 h-5 text-[#F5F6F8]" />
                <span>3- قسم البطاقات (Desktop / Mobile / Extensions / Trading Tools)</span>
              </h3>
              <span className="text-[11px] text-gray-400">التحكم الكامل بكل بطاقة من بطاقات الهيرو</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {launcherSettings.previewCards.map((card) => (
                <div key={card.id} className="p-5 rounded-2xl bg-[#050506] border border-white/15 space-y-3 text-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-white/15">
                    <span className="font-extrabold text-white text-sm">{card.nameAr}</span>
                    <button
                      type="button"
                      onClick={() => handleCardChange(card.id,'isEnabled', !card.isEnabled)}
                      className={`px-3 py-1 rounded-xl font-bold flex items-center gap-1 cursor-pointer transition ${
                        card.isEnabled !== false ?'bg-[#17171D] text-[#F5F6F8]' :'bg-gray-800 text-gray-500'
                      }`}
                    >
                      {card.isEnabled !== false ?<ToggleRight className="w-4 h-4" /> :<ToggleLeft className="w-4 h-4" />}
                      <span>{card.isEnabled !== false ?'مفعلة' :'معطلة'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-gray-400 font-bold mb-1">اسم البطاقة:</label>
                      <input
                        type="text"
                        value={card.nameAr}
                        onChange={(e) => handleCardChange(card.id,'nameAr', e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-gray-400 font-bold mb-1">الوصف الفرعي:</label>
                      <input
                        type="text"
                        value={card.subtitleAr}
                        onChange={(e) => handleCardChange(card.id,'subtitleAr', e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-gray-400 font-bold mb-1">اسم الأيقونة (Icon):</label>
                      <input
                        type="text"
                        value={card.icon}
                        onChange={(e) => handleCardChange(card.id,'icon', e.target.value)}
                        placeholder="Monitor, Smartphone, Globe, TrendingUp"
                        className="w-full px-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-gray-400 font-bold mb-1">رابط أو قسم التوجيه (Link):</label>
                      <input
                        type="text"
                        value={card.buttonLink}
                        onChange={(e) => handleCardChange(card.id,'buttonLink', e.target.value)}
                        placeholder="#section-desktop"
                        className="w-full px-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none font-mono dir-ltr"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-gray-400 font-bold mb-1">لون خلفية البطاقة (Card Style):</label>
                      <input
                        type="text"
                        value={card.cardBgColorClass}
                        onChange={(e) => handleCardChange(card.id,'cardBgColorClass', e.target.value)}
                        placeholder="bg-[#0A0A0D]"
                        className="w-full px-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none font-mono dir-ltr"
                      />
                    </div>

                    <div>
                      <label className="block text-gray-400 font-bold mb-1">لون الأيقونة (Icon Style):</label>
                      <input
                        type="text"
                        value={card.iconColorClass}
                        onChange={(e) => handleCardChange(card.id,'iconColorClass', e.target.value)}
                        placeholder="text-[#F5F6F8] bg-[#111115] border-white/15"
                        className="w-full px-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none font-mono dir-ltr"
                      />
                    </div>
                  </div>

                </div>
              ))}
            </div>
          </div>

          {/* Section 4: Badges Tags Section */}
          <div className="p-6 rounded-3xl bg-[#0A0A0D] border border-white/15 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/15">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Tag className="w-5 h-5 text-[#F5F6F8]" />
                <span>4- قسم الكلمات التعريفية (Badges & Tags)</span>
              </h3>
              <span className="text-[11px] text-gray-400">إضافة / حذف / تعديل الكلمات والوسوم (مثل: ✓ آمن، ✓ رسمي)</span>
            </div>

            {/* Existing Badges List */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {launcherSettings.badges.map((badge) => (
                <div key={badge.id} className="p-3.5 rounded-2xl bg-[#050506] border border-white/15 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className={`px-2.5 py-0.5 rounded-full border font-bold text-[11px] ${badge.colorClass}`}>
                      ✓ {badge.textAr}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleBadgeDelete(badge.id)}
                      className="p-1 rounded-lg text-[#D4D7DE] hover:bg-[#17171D] cursor-pointer"
                      title="حذف الوسم"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div>
                    <label className="block text-gray-400 text-[10px] mb-0.5">النص (الكلمة):</label>
                    <input
                      type="text"
                      value={badge.textAr}
                      onChange={(e) => {
                        const updated = launcherSettings.badges.map(b => b.id === badge.id ? { ...b, textAr: e.target.value } : b);
                        setLauncherSettings({ ...launcherSettings, badges: updated });
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0A0A0D] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] text-gray-400">الحالة:</span>
                    <button
                      type="button"
                      onClick={() => handleBadgeToggle(badge.id)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                        badge.isEnabled ?'bg-[#17171D] text-[#F5F6F8]' :'bg-gray-800 text-gray-500'
                      }`}
                    >
                      {badge.isEnabled ?'ظاهر' :'مخفي'}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Add New Badge Bar */}
            <div className="p-4 rounded-2xl bg-[#050506] border border-white/15 flex flex-col sm:flex-row items-center gap-3 text-xs">
              <input
                type="text"
                value={newBadgeText}
                onChange={(e) => setNewBadgeText(e.target.value)}
                placeholder="أدخل كلمة تعريفية جديدة (مثال: ✓ مجاني)..."
                className="flex-1 w-full px-4 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none"
              />
              
              <select
                value={newBadgeColor}
                onChange={(e) => setNewBadgeColor(e.target.value)}
                className="w-full sm:w-48 px-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none"
              >
                <option value="text-[#F5F6F8] bg-[#0A0A0D] border-white/15">أخضر زمردي (Emerald)</option>
                <option value="text-[#F5F6F8] bg-[#0A0A0D] border-white/15">ذهبي (Gold)</option>
                <option value="text-[#F5F6F8] bg-[#0A0A0D] border-white/15">أزرق سماوي (Sky)</option>
                <option value="text-[#F5F6F8] bg-[#0A0A0D] border-white/15">بنفسجي (Purple)</option>
                <option value="text-[#D4D7DE] bg-[#0A0A0D] border-white/15">وردي (Rose)</option>
              </select>

              <button
                type="button"
                onClick={handleAddBadge}
                className="w-full sm:w-auto px-5 py-2 rounded-xl bg-[#17171D] hover:bg-[#1E1E26] text-white font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة وسم</span>
              </button>
            </div>

          </div>

          {/* Bottom Save Bar */}
          <div className="sticky bottom-6 z-40 p-4 rounded-2xl bg-[#0A0A0D]/95 backdrop-blur-md border border-white/15 shadow-2xl flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={handleResetLauncherSettings}
              className="px-4 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold text-xs flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-[#F5F6F8]" />
              <span>استعادة الافتراضي</span>
            </button>

            <button
              type="submit"
              className="px-8 py-3 rounded-xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#050506] font-black text-xs sm:text-sm flex items-center gap-2 shadow-xl cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>حفظ جميع التغييرات الحالية</span>
            </button>
          </div>

        </form>
      )}

      {/* TAB 2: DOWNLOADABLE PRODUCTS MANAGEMENT */}
      {activeTab ==='items' && (
        <div className="space-y-6">
          
          {/* Action Bar for Items */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl bg-[#0A0A0D] border border-white/15">
            
            {/* Category Filter */}
            <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0 custom-scrollbar text-xs">
              <button
                onClick={() => setSelectedCategory('all')}
                className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap cursor-pointer ${
                  selectedCategory ==='all' ?'bg-[#C9A24B] text-[#050506] font-black' :'bg-[#050506] text-gray-400'
                }`}
              >
                الكل ({items.length})
              </button>
              <button
                onClick={() => setSelectedCategory('desktop')}
                className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap cursor-pointer ${
                  selectedCategory ==='desktop' ?'bg-[#C9A24B] text-[#050506] font-black' :'bg-[#050506] text-gray-400'
                }`}
              >
                سطح المكتب
              </button>
              <button
                onClick={() => setSelectedCategory('mobile')}
                className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap cursor-pointer ${
                  selectedCategory ==='mobile' ?'bg-[#C9A24B] text-[#050506] font-black' :'bg-[#050506] text-gray-400'
                }`}
              >
                الهاتف
              </button>
              <button
                onClick={() => setSelectedCategory('extension')}
                className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap cursor-pointer ${
                  selectedCategory ==='extension' ?'bg-[#C9A24B] text-[#050506] font-black' :'bg-[#050506] text-gray-400'
                }`}
              >
                إضافات المتصفح
              </button>
              <button
                onClick={() => setSelectedCategory('tool')}
                className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap cursor-pointer ${
                  selectedCategory ==='tool' ?'bg-[#C9A24B] text-[#050506] font-black' :'bg-[#050506] text-gray-400'
                }`}
              >
                أدوات MT5
              </button>
              <button
                onClick={() => setSelectedCategory('resource')}
                className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap cursor-pointer ${
                  selectedCategory ==='resource' ?'bg-[#C9A24B] text-[#050506] font-black' :'bg-[#050506] text-gray-400'
                }`}
              >
                المصادر PDF
              </button>
              <button
                onClick={() => setSelectedCategory('developer')}
                className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap cursor-pointer ${
                  selectedCategory ==='developer' ?'bg-[#C9A24B] text-[#050506] font-black' :'bg-[#050506] text-gray-400'
                }`}
              >
                المطورين API
              </button>
            </div>

            {/* Search & Add button */}
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث في البرامج والمصادر..."
                  className="w-full pr-9 pl-3 py-2 rounded-xl bg-[#050506] border border-white/15 text-white text-xs focus:border-[#C9A24B] focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={handleOpenCreate}
                className="px-5 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#050506] font-black text-xs flex items-center gap-2 shrink-0 shadow-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة برنامج</span>
              </button>
            </div>

          </div>

          {/* Products Table */}
          <div className="rounded-3xl bg-[#0A0A0D] border border-white/15 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#0A0A0D] text-gray-400 font-bold border-b border-white/15">
                  <tr>
                    <th className="p-4">الترتيب</th>
                    <th className="p-4">اسم المنتج</th>
                    <th className="p-4">الفئة</th>
                    <th className="p-4">الإصدار</th>
                    <th className="p-4">الحجم</th>
                    <th className="p-4">تاريخ التحديث</th>
                    <th className="p-4">رابط التحميل</th>
                    <th className="p-4 text-center">الحالة</th>
                    <th className="p-4 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredItems.map((item) => (
                    <tr key={item.id} className="hover:bg-[#0A0A0D]/60 transition">
                      <td className="p-4 font-mono font-bold text-[#F5F6F8]">
                        <div className="flex items-center gap-1">
                          <span>#{item.order}</span>
                          <div className="flex flex-col gap-0.5">
                            <button
                              type="button"
                              onClick={() => handleMoveOrder(item,'up')}
                              className="hover:text-white text-gray-500 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveOrder(item,'down')}
                              className="hover:text-white text-gray-500 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="font-extrabold text-white">{item.titleAr}</div>
                        <div className="text-[10px] text-gray-400 font-mono">{item.titleEn}</div>
                      </td>
                      <td className="p-4">
                        <span className="px-2 py-0.5 rounded-full bg-[#050506] text-gray-300 font-mono text-[10px] uppercase border border-white/15">
                          {item.category}
                        </span>
                      </td>
                      <td className="p-4 font-mono text-gray-300">{item.version}</td>
                      <td className="p-4 font-mono text-gray-300">{item.fileSize}</td>
                      <td className="p-4 font-mono text-gray-400">{item.lastUpdated}</td>
                      <td className="p-4">
                        {item.downloadUrl ? (
                          <a
                            href={item.downloadUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-[#F5F6F8] hover:underline max-w-[160px] truncate block font-mono dir-ltr"
                          >
                            {item.downloadUrl}
                          </a>
                        ) : (
                          <span className="text-[10px] text-[#F5F6F8] font-bold">لا يوجد رابط</span>
                        )}
                      </td>
                      <td className="p-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleEnabled(item)}
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-xl text-[11px] font-bold cursor-pointer transition ${
                            item.isEnabled && item.downloadUrl
                              ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                              :'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                          }`}
                        >
                          {item.isEnabled && item.downloadUrl ? (
                            <>
                              <ToggleRight className="w-4 h-4" />
                              <span>مُتاح</span>
                            </>
                          ) : (
                            <>
                              <ToggleLeft className="w-4 h-4" />
                              <span>Coming Soon</span>
                            </>
                          )}
                        </button>
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => { setEditingItem(item); setIsCreating(false); }}
                            className="p-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white transition cursor-pointer"
                            title="تعديل"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.id, item.titleAr)}
                            className="p-2 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] transition cursor-pointer"
                            title="حذف"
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

        </div>
      )}

      {/* Edit / Create Product Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A0A0D]/80 backdrop-blur-md overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-[#0A0A0D] border border-white/15 rounded-3xl shadow-2xl p-6 sm:p-8 my-8 space-y-6">
            
            <div className="flex items-center justify-between pb-4 border-b border-white/15">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-[#F5F6F8]" />
                <span>{isCreating ?'إضافة منتَج جديد لمركز التحميل' :`تعديل منتَج: ${editingItem.titleAr}`}</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="p-2 rounded-xl bg-gray-800 text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-4 text-xs">
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-300 font-bold mb-1">اسم المنتج (عربي):</label>
                  <input
                    type="text"
                    required
                    value={editingItem.titleAr}
                    onChange={(e) => setEditingItem({ ...editingItem, titleAr: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-gray-300 font-bold mb-1">اسم المنتج (English):</label>
                  <input
                    type="text"
                    required
                    value={editingItem.titleEn}
                    onChange={(e) => setEditingItem({ ...editingItem, titleEn: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none font-mono dir-ltr"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-gray-300 font-bold mb-1">الفئة (Category):</label>
                  <select
                    value={editingItem.category}
                    onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value as DownloadCategory })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none"
                  >
                    <option value="desktop">سطح المكتب Desktop</option>
                    <option value="mobile">تطبيقات الهاتف Mobile</option>
                    <option value="extension">إضافات المتصفح Extensions</option>
                    <option value="tool">أدوات تداول Tools</option>
                    <option value="resource">مصادر الأكاديمية PDF</option>
                    <option value="developer">واجهات المطورين API</option>
                  </select>
                </div>

                <div>
                  <label className="block text-gray-300 font-bold mb-1">رقم الإصدار (Version):</label>
                  <input
                    type="text"
                    value={editingItem.version}
                    onChange={(e) => setEditingItem({ ...editingItem, version: e.target.value })}
                    placeholder="v1.0.0"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none font-mono dir-ltr"
                  />
                </div>

                <div>
                  <label className="block text-gray-300 font-bold mb-1">حجم الملف (File Size):</label>
                  <input
                    type="text"
                    value={editingItem.fileSize}
                    onChange={(e) => setEditingItem({ ...editingItem, fileSize: e.target.value })}
                    placeholder="45 MB"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none font-mono dir-ltr"
                  />
                </div>
              </div>

              <div>
                <label className="block text-gray-300 font-bold mb-1">رابط التنزيل المباشر (Download URL):</label>
                <input
                  type="url"
                  value={editingItem.downloadUrl ||''}
                  onChange={(e) => setEditingItem({ ...editingItem, downloadUrl: e.target.value })}
                  placeholder="https://goldpulselive.com/download/..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none font-mono dir-ltr"
                />
                <span className="text-[10px] text-gray-400 mt-1 block">إذا كان الرابط فارغاً، سيعرض الزر حالة"قريباً / Coming Soon" تلقائياً.</span>
              </div>

              <div>
                <label className="block text-gray-300 font-bold mb-1">الوصف المكتوب (عربي):</label>
                <textarea
                  rows={3}
                  value={editingItem.descriptionAr}
                  onChange={(e) => setEditingItem({ ...editingItem, descriptionAr: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-300 font-bold mb-1">تاريخ التحديث (YYYY-MM-DD):</label>
                  <input
                    type="text"
                    value={editingItem.lastUpdated}
                    onChange={(e) => setEditingItem({ ...editingItem, lastUpdated: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:border-[#C9A24B] focus:outline-none font-mono dir-ltr"
                  />
                </div>

                <div>
                  <label className="block text-gray-300 font-bold mb-1">حالة التفعيل والتحميل:</label>
                  <button
                    type="button"
                    onClick={() => setEditingItem({ ...editingItem, isEnabled: !editingItem.isEnabled })}
                    className={`w-full py-2.5 px-4 rounded-xl font-bold flex items-center justify-center gap-2 cursor-pointer ${
                      editingItem.isEnabled
                        ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                        :'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                    }`}
                  >
                    {editingItem.isEnabled ?<ToggleRight className="w-5 h-5" /> :<ToggleLeft className="w-5 h-5" />}
                    <span>{editingItem.isEnabled ?'مُتاح للتحميل' :'قريباً (Coming Soon)'}</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/15">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-5 py-2.5 rounded-2xl bg-gray-800 text-gray-300 font-bold hover:bg-gray-700 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-2xl bg-[#C9A24B] text-[#050506] font-black hover:bg-[#C9A24B] flex items-center gap-2 shadow-lg cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>حفظ البيانات</span>
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
};
