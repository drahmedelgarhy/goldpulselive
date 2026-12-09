import React, { useState, useEffect } from'react';
import {
  Menu as MenuIcon,
  Plus,
  Trash2,
  Edit3,
  MoveUp,
  MoveDown,
  Check,
  Globe,
  Compass,
  Eye,
  EyeOff,
  X,
  History,
  RotateCcw,
  AlertTriangle,
  Send,
  Save,
  CheckCircle,
  Copy,
  Layers,
  Search,
  ExternalLink,
  Smartphone,
  Monitor,
  Shield,
  Zap,
  Tag,
  Info,
} from'lucide-react';
import { adminService, MenuItem, MenuVersionSnapshot } from'../../../services/adminService';
import { ICON_MAP, renderIcon } from'../../../utils/iconMap';

interface MenuManagerViewProps {
  onSuccessToast: (msg: string) => void;
}

type LocationTab =
  |'header'
  |'explore_dropdown'
  |'mobile'
  |'footer'
  |'account_menu'
  |'admin_quick_links'
  |'trash'
  |'versions';

export const MenuManagerView: React.FC<MenuManagerViewProps> = ({ onSuccessToast }) => {
  const [activeTab, setActiveTab] = useState<LocationTab>('header');
  const [draftMenus, setDraftMenus] = useState<MenuItem[]>(() => adminService.getDraftMenus());
  const [searchQuery, setSearchQuery] = useState('');
  
  // Modals & Drawers
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [publishSummary, setPublishSummary] = useState('');
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Array<{ field: string; message: string; itemId?: string }>>([]);
  const [showValidationModal, setShowValidationModal] = useState(false);

  // Auto-save tracker
  const [lastSavedTime, setLastSavedTime] = useState<string>('');

  // Subscribe to changes
  useEffect(() => {
    const unsubscribe = adminService.subscribe(() => {
      setDraftMenus(adminService.getDraftMenus());
    });
    return unsubscribe;
  }, []);

  const handleUpdateDraft = (newDraft: MenuItem[]) => {
    setDraftMenus(newDraft);
    adminService.saveDraftMenus(newDraft);
    setLastSavedTime(new Date().toLocaleTimeString('ar-EG'));
  };

  // Location Tab Counts
  const getCount = (loc: string) => draftMenus.filter((m) => m.menuLocation === loc || (loc ==='header' && !m.menuLocation)).length;

  // Filter items for current location
  const currentItems = draftMenus
    .filter((m) => {
      if (activeTab ==='header') return m.menuLocation ==='header' || !m.menuLocation;
      return m.menuLocation === activeTab;
    })
    .filter((m) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        m.titleAr.toLowerCase().includes(q) ||
        m.titleEn?.toLowerCase().includes(q) ||
        m.url.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => a.order - b.order);

  // Move Item Up/Down
  const handleMove = (id: string, direction:'up' |'down') => {
    const items = [...currentItems];
    const index = items.findIndex((item) => item.id === id);
    if (index === -1) return;

    const targetIdx = direction ==='up' ? index - 1 : index + 1;
    if (targetIdx< 0 || targetIdx >= items.length) return;

    // Swap orders
    const tempOrder = items[index].order;
    items[index].order = items[targetIdx].order;
    items[targetIdx].order = tempOrder;

    // Merge back into full draft
    const updatedFullDraft = draftMenus.map((m) => {
      if (m.id === items[index].id) return { ...m, order: items[index].order };
      if (m.id === items[targetIdx].id) return { ...m, order: items[targetIdx].order };
      return m;
    });

    handleUpdateDraft(updatedFullDraft);
  };

  // Toggle Hide / Disable
  const handleToggleProp = (id: string, field:'isHidden' |'isDisabled' |'showInHeader' |'showInFooter' |'showInMobile') => {
    const updated = draftMenus.map((m) => {
      if (m.id === id) {
        return { ...m, [field]: !m[field] };
      }
      return m;
    });
    handleUpdateDraft(updated);
    onSuccessToast('تم تحديث حالة الرابط في المسودة');
  };

  // Duplicate Item
  const handleDuplicate = (item: MenuItem) => {
    const newItem: MenuItem = {
      ...item,
      id:`m_dup_${Date.now()}`,
      titleAr:`${item.titleAr} (نسخة)`,
      titleEn:`${item.titleEn ||''} (Copy)`,
      order: currentItems.length + 1,
    };
    handleUpdateDraft([...draftMenus, newItem]);
    onSuccessToast('تم تكرار رابط القائمة بنجاح');
  };

  // Soft Delete
  const handleDelete = (id: string) => {
    adminService.softDeleteMenuItem(id);
    onSuccessToast('تم نقل الرابط إلى سلة المحذوفات');
  };

  // Run Validation
  const handleRunValidation = () => {
    const errors = adminService.validateMenus(draftMenus);
    setValidationErrors(errors);
    setShowValidationModal(true);
  };

  // Publish
  const handlePublishConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const result = adminService.publishMenus(publishSummary.trim() ||'تحديث القوائم والتنقل بالموقع');
    setShowPublishModal(false);
    setPublishSummary('');
    onSuccessToast(` تم نشر القوائم بنجاح وإصدار النسخة المباشرة رقم #${result.versionNumber}`);
  };

  // Save Item Modal submit
  const handleSaveItemModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    let updatedFull: MenuItem[];
    if (isAdding) {
      updatedFull = [...draftMenus, editingItem];
      onSuccessToast('تمت إضافة رابط القائمة إلى المسودة');
    } else {
      updatedFull = draftMenus.map((m) => (m.id === editingItem.id ? editingItem : m));
      onSuccessToast('تم تعديل بيانات رابط القائمة');
    }

    handleUpdateDraft(updatedFull);
    setEditingItem(null);
    setIsAdding(false);
  };

  // Open Add Modal
  const handleOpenAddModal = () => {
    const newItem: MenuItem = {
      id:`m_new_${Date.now()}`,
      menuLocation: activeTab ==='trash' || activeTab ==='versions' ?'header' : activeTab,
      titleAr:'',
      titleEn:'',
      url:'/',
      order: currentItems.length + 1,
      linkType:'internal',
      target:'_self',
      audience:'all',
      deviceVisibility:'all',
      showInHeader: activeTab ==='header',
      showInFooter: activeTab ==='footer',
      showInMobile: true,
      icon:'Globe',
    };
    setEditingItem(newItem);
    setIsAdding(true);
  };

  return (
    <div className="space-y-6 dir-rtl font-sans text-right">
      
      {/* Header Banner */}
      <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#C9A24B]/15 border border-[#C9A24B]/35 flex items-center justify-center text-[#F5F6F8]">
              <MenuIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white flex items-center gap-2">
                مدير القوائم والتنقل (Production Menu Manager)
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 font-bold">
                  Phase 3 Ready
                </span>
              </h1>
              <p className="text-xs text-gray-400 font-medium mt-0.5">
                إدارة شاملة لكافة روابط الهيدر، استكشف، الموبايل، الفوتر والـ Mega Menus بدون أكواد مبرمجة.
              </p>
            </div>
          </div>
        </div>

        {/* Top Action Toolbar */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={handleRunValidation}
            className="px-3.5 py-2 rounded-2xl bg-[#111115] text-gray-200 border border-[#17171D] hover:border-[#C9A24B]/45 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition"
          >
            <CheckCircle className="w-4 h-4 text-[#F5F6F8]" />
            <span>فحص وتدقيق القوائم</span>
          </button>

          <button
            onClick={() => {
              if (confirm('هل أنت تأكد من إلغاء جميع التعديلات في المسودة والرجوع للنسخة المنشورة؟')) {
                adminService.discardDraftMenus();
                onSuccessToast('تم الاسترجاع إلى النسخة المنشورة حالياً');
              }
            }}
            className="px-3.5 py-2 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-white/15 hover:bg-[#17171D] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition"
          >
            <RotateCcw className="w-4 h-4" />
            <span>تجاهل المسودة</span>
          </button>

          <button
            onClick={() => setShowPublishModal(true)}
            className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#C9A24B] to-[#C9A24B] text-[#050506] font-black text-xs hover:brightness-110 flex items-center gap-2 shadow-lg cursor-pointer transition"
          >
            <Send className="w-4 h-4" />
            <span>نشر القوائم للموقع (Publish Live)</span>
          </button>
        </div>
      </div>

      {/* Auto-Save & Status Banner */}
      <div className="bg-[#0A0A0D] px-5 py-3 rounded-2xl border border-white/15 flex items-center justify-between text-xs text-gray-400">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#C9A24B] animate-ping" />
          <span className="font-bold text-gray-300">وضع المحرر الذكي:</span>
          <span>التعديلات تُحفظ تلقائياً كمسودة آمنة (Draft)</span>
          {lastSavedTime && (
            <span className="text-[10px] text-[#F5F6F8] font-mono">
              (آخر حفظ: {lastSavedTime})
            </span>
          )}
        </div>

        <div className="text-[11px] font-medium text-gray-400">
          إجمالي عناصر القوائم:<span className="font-bold text-white">{draftMenus.length}</span>
        </div>
      </div>

      {/* Menu Locations Navigation Tabs */}
      <div className="bg-[#0A0A0D] p-2 rounded-2xl border border-white/15 flex items-center gap-1.5 overflow-x-auto">
        <button
          onClick={() => setActiveTab('header')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab ==='header'
              ?'bg-[#C9A24B] text-[#050506] shadow'
              :'text-gray-300 hover:bg-[#111115]'
          }`}
        >
          <Globe className="w-4 h-4" />
          <span>قائمة الهيدر (Header)</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[#0A0A0D]/30 font-mono">
            {getCount('header')}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('explore_dropdown')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab ==='explore_dropdown'
              ?'bg-[#C9A24B] text-[#050506] shadow'
              :'text-gray-300 hover:bg-[#111115]'
          }`}
        >
          <Compass className="w-4 h-4" />
          <span>قائمة استكشف (Explore)</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[#0A0A0D]/30 font-mono">
            {getCount('explore_dropdown')}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('mobile')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab ==='mobile'
              ?'bg-[#C9A24B] text-[#050506] shadow'
              :'text-gray-300 hover:bg-[#111115]'
          }`}
        >
          <Smartphone className="w-4 h-4" />
          <span>قائمة الموبايل (Mobile Drawer)</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[#0A0A0D]/30 font-mono">
            {getCount('mobile')}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('footer')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab ==='footer'
              ?'bg-[#C9A24B] text-[#050506] shadow'
              :'text-gray-300 hover:bg-[#111115]'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>روابط الفوتر (Footer)</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[#0A0A0D]/30 font-mono">
            {getCount('footer')}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('account_menu')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab ==='account_menu'
              ?'bg-[#C9A24B] text-[#050506] shadow'
              :'text-gray-300 hover:bg-[#111115]'
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>قائمة حسابي (Account)</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[#0A0A0D]/30 font-mono">
            {getCount('account_menu')}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('admin_quick_links')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab ==='admin_quick_links'
              ?'bg-[#C9A24B] text-[#050506] shadow'
              :'text-gray-300 hover:bg-[#111115]'
          }`}
        >
          <Zap className="w-4 h-4" />
          <span>روابط الإدارة السريعة</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[#0A0A0D]/30 font-mono">
            {getCount('admin_quick_links')}
          </span>
        </button>

        <div className="w-px h-6 bg-[#17171D] mx-1" />

        <button
          onClick={() => setActiveTab('trash')}
          className={`px-3 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
            activeTab ==='trash'
              ?'bg-[#17171D] text-white font-black'
              :'text-gray-400 hover:text-[#F5F6F8] hover:bg-[#111115]'
          }`}
        >
          <Trash2 className="w-4 h-4" />
          <span>المحذوفات</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/20 font-mono">
            {adminService.getMenuTrash().length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('versions')}
          className={`px-3 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
            activeTab ==='versions'
              ?'bg-[#17171D] text-white font-black'
              :'text-gray-400 hover:text-[#F5F6F8] hover:bg-[#111115]'
          }`}
        >
          <History className="w-4 h-4" />
          <span>سجل الإصدارات</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/20 font-mono">
            {adminService.getMenuVersions().length}
          </span>
        </button>
      </div>

      {/* Search & Toolbar for Current Location */}
      {activeTab !=='trash' && activeTab !=='versions' && (
        <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-gray-400 absolute right-3 top-3" />
            <input
              type="text"
              placeholder="بحث في روابط هذه القائمة..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pr-9 pl-3 py-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#C9A24B]"
            />
          </div>

          <button
            onClick={handleOpenAddModal}
            className="w-full md:w-auto px-4 py-2.5 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:bg-[#C9A24B] flex items-center justify-center gap-2 cursor-pointer shadow"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة رابط جديد لهذه القائمة</span>
          </button>
        </div>
      )}

      {/* Main List Container */}
      {activeTab !=='trash' && activeTab !=='versions' && (
        <div className="bg-[#0A0A0D] rounded-3xl border border-white/15 shadow-xl overflow-hidden p-4 space-y-3">
          {currentItems.length === 0 ? (
            <div className="py-12 text-center text-gray-500 text-xs">
              لا توجد روابط مسجلة في هذه القائمة حالياً. انقر فوق"إضافة رابط جديد" للبدء.
            </div>
          ) : (
            currentItems.map((item, idx) => (
              <div
                key={item.id}
                className={`p-4 rounded-2xl border transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${
                  item.isHidden
                    ?'bg-[#0A0A0D] border-gray-800/60 opacity-60'
                    :'bg-[#111115] border-white/15 hover:border-[#C9A24B]/45'
                }`}
              >
                {/* Left Drag/Order Handle & Title Info */}
                <div className="flex items-center gap-3.5 flex-1 min-w-0">
                  <div className="flex flex-col items-center gap-1">
                    <button
                      disabled={idx === 0}
                      onClick={() => handleMove(item.id,'up')}
                      className="p-1 rounded bg-[#050506] text-gray-400 hover:text-[#F5F6F8] disabled:opacity-30 disabled:hover:text-gray-400 cursor-pointer"
                      title="تحريك لأعلى"
                    >
                      <MoveUp className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[10px] font-mono font-bold text-[#F5F6F8]">
                      #{idx + 1}
                    </span>
                    <button
                      disabled={idx === currentItems.length - 1}
                      onClick={() => handleMove(item.id,'down')}
                      className="p-1 rounded bg-[#050506] text-gray-400 hover:text-[#F5F6F8] disabled:opacity-30 disabled:hover:text-gray-400 cursor-pointer"
                      title="تحريك لأسفل"
                    >
                      <MoveDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="w-9 h-9 rounded-xl bg-[#050506] border border-white/15 text-[#F5F6F8] flex items-center justify-center shrink-0">
                    {renderIcon(item.icon,'w-4 h-4')}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-black text-white">{item.titleAr}</span>
                      {item.titleEn && (
                        <span className="text-xs font-mono text-gray-400">({item.titleEn})</span>
                      )}
                      {item.badge && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#C9A24B]/15 text-[#F5F6F8] border border-[#C9A24B]/35">
                          {item.badge}
                        </span>
                      )}
                      {item.audience && item.audience !=='all' && (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-[#111115] text-[#F5F6F8]">
                          الجمهور: {item.audience}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-gray-400 mt-1 flex-wrap">
                      <span className="font-mono text-[#F5F6F8] dir-ltr inline-block">
                        {item.url}
                      </span>
                      <span>•</span>
                      <span className="text-[10px] text-gray-500">
                        {item.linkType ==='external' ?'رابط خارجي ↗' :'صفحة داخلية'}
                      </span>
                      {item.target ==='_blank' && (
                        <span className="text-[10px] text-[#F5F6F8] flex items-center gap-1">
                          <ExternalLink className="w-3 h-3" />
                          نافذة جديدة
                        </span>
                      )}
                    </div>

                    {item.description && (
                      <p className="text-[11px] text-gray-400 line-clamp-1 mt-1">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Right Action Controls */}
                <div className="flex items-center gap-2 flex-wrap text-xs self-end md:self-center">
                  <button
                    onClick={() => handleToggleProp(item.id,'isHidden')}
                    className={`px-2.5 py-1.5 rounded-xl border font-bold transition flex items-center gap-1 cursor-pointer text-[11px] ${
                      item.isHidden
                        ?'bg-[#111115] border-white/15 text-[#D4D7DE]'
                        :'bg-[#17171D] border-[#C9A24B]/35 text-[#F5F6F8]'
                    }`}
                  >
                    {item.isHidden ?<EyeOff className="w-3.5 h-3.5" /> :<Eye className="w-3.5 h-3.5" />}
                    <span>{item.isHidden ?'مخفي' :'ظاهر'}</span>
                  </button>

                  <button
                    onClick={() => handleDuplicate(item)}
                    className="p-2 rounded-xl bg-[#050506] hover:bg-[#111115] text-gray-300 border border-white/15 cursor-pointer"
                    title="تكرار الرابط"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => {
                      setEditingItem(JSON.parse(JSON.stringify(item)));
                      setIsAdding(false);
                    }}
                    className="p-2 rounded-xl bg-[#111115] hover:bg-[#C9A24B]/15 text-[#F5F6F8] border border-[#C9A24B]/35 cursor-pointer font-bold flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>تعديل</span>
                  </button>

                  <button
                    onClick={() => handleDelete(item.id)}
                    className="p-2 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] border border-white/15 cursor-pointer"
                    title="نقل للمحذوفات"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Trash Tab Content */}
      {activeTab ==='trash' && (
        <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-white/15">
            <div>
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-[#D4D7DE]" />
                سلة المحذوفات (Menu Items Trash)
              </h3>
              <p className="text-xs text-gray-400 mt-0.5">
                يمكنك استعادة أية رابط حذفته بالخطأ أو حذفه نهائياً من النظام.
              </p>
            </div>
          </div>

          {adminService.getMenuTrash().length === 0 ? (
            <div className="py-12 text-center text-gray-500 text-xs">
              سلة المحذوفات فارغة حالياً.
            </div>
          ) : (
            <div className="space-y-3">
              {adminService.getMenuTrash().map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-white">{item.titleAr} ({item.titleEn})</div>
                    <div className="font-mono text-gray-400 text-[11px]">{item.url}</div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        adminService.restoreTrashMenuItem(item.id);
                        setDraftMenus(adminService.getDraftMenus());
                        onSuccessToast('تمت استعادة الرابط من المحذوفات إلى المسودة');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      استعادة
                    </button>

                    <button
                      onClick={() => {
                        if (confirm('هل أنت تأكد من الحذف النهائي للرابط؟ لا يمكن التراجع عن هذه الخطوة.')) {
                          adminService.permanentlyDeleteTrashMenuItem(item.id);
                          onSuccessToast('تم حذف الرابط نهائياً');
                        }
                      }}
                      className="p-1.5 rounded-xl bg-[#111115] text-[#D4D7DE] border border-white/15 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Version History Tab Content */}
      {activeTab ==='versions' && (
        <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-white/15">
            <div>
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <History className="w-4 h-4 text-[#F5F6F8]" />
                سجل الإصدارات المنشورة (Version Control & Snapshots)
              </h3>
              <p className="text-xs text-gray-400 mt-0.5">
                تتبع كل عمليات النشر والتحديث مع إمكانية استعادة أي إصدار سابق فوراً.
              </p>
            </div>
          </div>

          {adminService.getMenuVersions().length === 0 ? (
            <div className="py-12 text-center text-gray-500 text-xs">
              لا توجد إصدارات منشورة مسجلة حتى الآن. انقر على"نشر القوائم للموقع" لإنشاء أول إصدار snapshot.
            </div>
          ) : (
            <div className="space-y-3">
              {adminService.getMenuVersions().map((ver) => (
                <div
                  key={ver.id}
                  className="p-4 rounded-2xl bg-[#111115] border border-white/15 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-[#F5F6F8] text-sm">
                        الإصدار #{ver.versionNumber}
                      </span>
                      <span className="text-[10px] font-mono text-gray-400">
                        ({new Date(ver.createdAt).toLocaleString('ar-EG')})
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-[#111115] text-[#F5F6F8]">
                        المؤلف: {ver.authorEmail}
                      </span>
                    </div>
                    <p className="text-gray-300 mt-1 font-medium">{ver.changeSummary}</p>
                    <div className="text-[10px] text-gray-500 mt-1">
                      عدد العناصر في هذا الإصدار: {ver.items.length} رابط
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      if (confirm(`هل أنت تأكد من استعادة الإصدار #${ver.versionNumber} للعمل عليه في المسودة؟`)) {
                        adminService.restoreMenuVersion(ver.id);
                        setDraftMenus(adminService.getDraftMenus());
                        onSuccessToast(`تمت استعادة الإصدار #${ver.versionNumber} إلى المسودة بنجاح ✨`);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-[#17171D] text-white font-black hover:bg-[#1E1E26] flex items-center gap-1.5 cursor-pointer shadow"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    استعادة هذا الإصدار للمسودة
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Edit / Add Drawer Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0A0A0D] w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[#C9A24B]/35 shadow-2xl p-6 relative text-right">
            <button
              onClick={() => {
                setEditingItem(null);
                setIsAdding(false);
              }}
              className="absolute top-4 left-4 p-2 rounded-full bg-[#111115] text-gray-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-base font-black text-white mb-4 flex items-center gap-2">
              <Edit3 className="w-5 h-5 text-[#F5F6F8]" />
              {isAdding ?'إضافة رابط جديد إلى القائمة' :`تعديل بيانات الرابط: ${editingItem.titleAr}`}
            </h2>

            <form onSubmit={handleSaveItemModal} className="space-y-4 text-xs">
              
              {/* Location Select */}
              <div>
                <label className="font-bold text-gray-300 block mb-1">مكان القائمة (Menu Location)</label>
                <select
                  value={editingItem.menuLocation ||'header'}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, menuLocation: e.target.value as MenuItem['menuLocation'] })
                  }
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B]"
                >
                  <option value="header">قائمة الهيدر (Header Menu)</option>
                  <option value="explore_dropdown">قائمة استكشف (Explore Dropdown)</option>
                  <option value="mobile">قائمة الموبايل (Mobile Navigation)</option>
                  <option value="footer">قائمة الفوتر (Footer Links)</option>
                  <option value="account_menu">قائمة حسابي (Account Drawer)</option>
                  <option value="admin_quick_links">روابط الإدارة السريعة (Admin Quick Links)</option>
                </select>
              </div>

              {/* Title AR / EN */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-300 block mb-1">اسم الرابط (بالعربية) *</label>
                  <input
                    type="text"
                    required
                    value={editingItem.titleAr ||''}
                    onChange={(e) => setEditingItem({ ...editingItem, titleAr: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B]"
                    placeholder="مثال: أسعار الذهب اليوم"
                  />
                </div>

                <div>
                  <label className="font-bold text-gray-300 block mb-1">English Title</label>
                  <input
                    type="text"
                    value={editingItem.titleEn ||''}
                    onChange={(e) => setEditingItem({ ...editingItem, titleEn: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B] dir-ltr text-left"
                    placeholder="e.g., Gold Prices"
                  />
                </div>
              </div>

              {/* URL & Link Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-300 block mb-1">مسار URL أو الرابط *</label>
                  <input
                    type="text"
                    required
                    value={editingItem.url ||''}
                    onChange={(e) => setEditingItem({ ...editingItem, url: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B] dir-ltr text-left"
                    placeholder="/prices or https://..."
                  />
                </div>

                <div>
                  <label className="font-bold text-gray-300 block mb-1">نوع الرابط (Link Target)</label>
                  <select
                    value={editingItem.target ||'_self'}
                    onChange={(e) => setEditingItem({ ...editingItem, target: e.target.value as'_self' |'_blank' })}
                    className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B]"
                  >
                    <option value="_self">فتح في نفس النافذة (_self)</option>
                    <option value="_blank">فتح في تبويب جديد (_blank)</option>
                  </select>
                </div>
              </div>

              {/* Icon & Badge */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-300 block mb-1">الأيقونة (Icon Name)</label>
                  <select
                    value={editingItem.icon ||'Globe'}
                    onChange={(e) => setEditingItem({ ...editingItem, icon: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B]"
                  >
                    {Object.keys(ICON_MAP).map((iconKey) => (
                      <option key={iconKey} value={iconKey}>
                        {iconKey}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-gray-300 block mb-1">شارة متميزة (Badge Text)</label>
                  <input
                    type="text"
                    value={editingItem.badge ||''}
                    onChange={(e) => setEditingItem({ ...editingItem, badge: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B]"
                    placeholder="مثال: الأكثر طلباً, VIP, جديد"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="font-bold text-gray-300 block mb-1">وصف قصير (لقوائم الـ Explore/Submenu)</label>
                <textarea
                  rows={2}
                  value={editingItem.description ||''}
                  onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B]"
                  placeholder="وصف يبين محتوى هذا القسم عند تحريك الماوس..."
                />
              </div>

              {/* Target Audience & Device Visibility */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-300 block mb-1">الجمهور المستهدف (Audience)</label>
                  <select
                    value={editingItem.audience ||'all'}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, audience: e.target.value as MenuItem['audience'] })
                    }
                    className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B]"
                  >
                    <option value="all">الجميع (All Users)</option>
                    <option value="guest">الزوار فقط (Guests Only)</option>
                    <option value="user">المستخدمون المسجلون (Logged-in)</option>
                    <option value="vip">أعضاء VIP فقط</option>
                    <option value="admin">المشرفون والإدارة (Admins)</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-gray-300 block mb-1">الظهور حسب الجهاز (Device Visibility)</label>
                  <select
                    value={editingItem.deviceVisibility ||'all'}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        deviceVisibility: e.target.value as MenuItem['deviceVisibility'],
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B]"
                  >
                    <option value="all">جميع الأجهزة (Desktop & Mobile)</option>
                    <option value="desktop_only">كمبيوتر فقط (Desktop Only)</option>
                    <option value="mobile_only">موبايل فقط (Mobile Only)</option>
                  </select>
                </div>
              </div>

              {/* Switches */}
              <div className="p-3 rounded-2xl bg-[#111115] border border-white/15 space-y-2">
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="font-bold text-gray-200">إخفاء هذا الرابط من العرض (Hide Link)</span>
                  <input
                    type="checkbox"
                    checked={!!editingItem.isHidden}
                    onChange={(e) => setEditingItem({ ...editingItem, isHidden: e.target.checked })}
                    className="w-4 h-4 rounded text-[#F5F6F8]"
                  />
                </label>

                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="font-bold text-gray-200">تعطيل الضغط على الرابط (Disable Click)</span>
                  <input
                    type="checkbox"
                    checked={!!editingItem.isDisabled}
                    onChange={(e) => setEditingItem({ ...editingItem, isDisabled: e.target.checked })}
                    className="w-4 h-4 rounded text-[#F5F6F8]"
                  />
                </label>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingItem(null);
                    setIsAdding(false);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#111115] text-gray-300 font-bold hover:bg-gray-800"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#C9A24B] text-[#050506] font-black hover:bg-[#C9A24B] shadow"
                >
                  حفظ في المسودة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Publish Live Modal */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0A0A0D] w-full max-w-md rounded-3xl border border-[#C9A24B]/35 shadow-2xl p-6 relative text-right">
            <button
              onClick={() => setShowPublishModal(false)}
              className="absolute top-4 left-4 p-1.5 rounded-full bg-[#111115] text-gray-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-base font-black text-white mb-2 flex items-center gap-2">
              <Send className="w-5 h-5 text-[#F5F6F8]" />
              تأكيد نشر القوائم والتنقل للموقع المباشر
            </h2>
            <p className="text-xs text-gray-400 mb-4 leading-relaxed">
              سيتم تطبييق كل التعديلات المجهزة في المسودة فوراً على الموقع المباشر (Production Live)، وإنشاء لقطة إصدار (Version Snapshot) جديدة.
            </p>

            <form onSubmit={handlePublishConfirm} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1">
                  ملخص التعديلات والإصدار (Release Notes)
                </label>
                <input
                  type="text"
                  value={publishSummary}
                  onChange={(e) => setPublishSummary(e.target.value)}
                  placeholder="مثال: إضافة قسم إشارات وتوصيات التداول وتحديث ترتيب هيدر الموبايل"
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPublishModal(false)}
                  className="px-4 py-2 rounded-xl bg-[#111115] text-gray-300 text-xs font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl bg-gradient-to-r from-[#C9A24B] to-[#C9A24B] text-[#050506] text-xs font-black shadow-lg cursor-pointer"
                >
                  تأكيد النشر المباشر الآن
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Validation Result Modal */}
      {showValidationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0A0A0D] w-full max-w-lg rounded-3xl border border-white/15 shadow-2xl p-6 relative text-right">
            <button
              onClick={() => setShowValidationModal(false)}
              className="absolute top-4 left-4 p-1.5 rounded-full bg-[#111115] text-gray-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-base font-black text-white mb-2 flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-[#F5F6F8]" />
              نتائج تدقيق وفحص سلامة القوائم
            </h2>

            {validationErrors.length === 0 ? (
              <div className="p-4 rounded-2xl bg-[#17171D] border border-[#C9A24B]/35 text-[#F5F6F8] text-xs font-bold space-y-1">
                <div>✨ ممتازة! جميع عناصر وروابط القوائم سليمة وخالية من الأخطاء أو المسارات المكررة.</div>
                <div className="text-[11px] text-gray-400 font-normal">يمكنك النشر المباشر بثقة.</div>
              </div>
            ) : (
              <div className="space-y-3 max-h-[60vh] overflow-y-auto">
                <div className="text-xs text-[#F5F6F8] font-bold">
                  تم اكتشاف {validationErrors.length} ملاحظة/تنبيه في الهيكل:
                </div>
                {validationErrors.map((err, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-[#111115] border border-white/15 text-[#D4D7DE] text-xs flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 text-[#D4D7DE] shrink-0 mt-0.5" />
                    <span>{err.message}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 text-left">
              <button
                onClick={() => setShowValidationModal(false)}
                className="px-5 py-2 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs cursor-pointer"
              >
                فهمت ذلك
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
