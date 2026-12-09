import React, { useState, useEffect } from'react';
import {
  Megaphone,
  Plus,
  Trash2,
  Edit3,
  Eye,
  MousePointer,
  Percent,
  CheckCircle2,
  XCircle,
  Calendar,
  Code,
  Image as ImageIcon,
  Video,
  ExternalLink,
  RotateCcw,
  Crosshair,
  Search,
  Filter,
  X,
  Clock,
  ToggleLeft,
  ToggleRight,
  Layers,
  AlertCircle
} from'lucide-react';
import {
  adsManagerService,
  AdItem,
  AD_PLACEMENTS,
  AdPlacementId,
  AdType,
  TargetWindow
} from'../../../services/adsManagerService';
import { AdNetworksMediationControlPanel } from './AdNetworksMediationControlPanel';

interface AdsAdminViewProps {
  onSuccessToast?: (msg: string) => void;
}

export const AdsAdminView: React.FC<AdsAdminViewProps> = ({ onSuccessToast }) => {
  const [ads, setAds] = useState<AdItem[]>(() => adsManagerService.getAllAds());
  const [selectedPlacementFilter, setSelectedPlacementFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAdId, setEditingAdId] = useState<string | null>(null);

  // Form State
  const [formName, setFormName] = useState('');
  const [formPlacement, setFormPlacement] = useState<AdPlacementId>('top-header');
  const [formEnabled, setFormEnabled] = useState(true);
  const [formType, setFormType] = useState<AdType>('media');
  const [formHtmlCode, setFormHtmlCode] = useState('');
  const [formMediaUrl, setFormMediaUrl] = useState('');
  const [formMediaType, setFormMediaType] = useState<'image' |'video'>('image');
  const [formTargetUrl, setFormTargetUrl] = useState('');
  const [formTargetWindow, setFormTargetWindow] = useState<TargetWindow>('_blank');
  const [formStartDate, setFormStartDate] = useState('');
  const [formEndDate, setFormEndDate] = useState('');
  const [formPopupDelay, setFormPopupDelay] = useState<number>(5);

  useEffect(() => {
    const sync = () => {
      setAds(adsManagerService.getAllAds());
    };
    sync();
    const unsub = adsManagerService.subscribe(sync);
    return () => unsub();
  }, []);

  const totalAds = ads.length;
  const activeAdsCount = ads.filter((a) => a.enabled).length;
  const totalImpressions = ads.reduce((acc, a) => acc + (a.impressions || 0), 0);
  const totalClicks = ads.reduce((acc, a) => acc + (a.clicks || 0), 0);
  const avgCtr = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(2) :'0.00';

  const resetForm = () => {
    setEditingAdId(null);
    setFormName('');
    setFormPlacement('top-header');
    setFormEnabled(true);
    setFormType('media');
    setFormHtmlCode('');
    setFormMediaUrl('');
    setFormMediaType('image');
    setFormTargetUrl('');
    setFormTargetWindow('_blank');
    setFormStartDate('');
    setFormEndDate('');
    setFormPopupDelay(5);
  };

  const handleOpenCreateModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (ad: AdItem) => {
    setEditingAdId(ad.id);
    setFormName(ad.name);
    setFormPlacement(ad.placement);
    setFormEnabled(ad.enabled);
    setFormType(ad.type);
    setFormHtmlCode(ad.htmlCode ||'');
    setFormMediaUrl(ad.mediaUrl ||'');
    setFormMediaType(ad.mediaType ||'image');
    setFormTargetUrl(ad.targetUrl ||'');
    setFormTargetWindow(ad.targetWindow ||'_blank');
    setFormStartDate(ad.startDate ||'');
    setFormEndDate(ad.endDate ||'');
    setFormPopupDelay(ad.popupDelaySeconds || 5);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      alert('يرجى كتابة اسم الإعلان');
      return;
    }

    adsManagerService.saveAd({
      id: editingAdId || undefined,
      name: formName.trim(),
      placement: formPlacement,
      enabled: formEnabled,
      type: formType,
      htmlCode: formHtmlCode,
      mediaUrl: formMediaUrl,
      mediaType: formMediaType,
      targetUrl: formTargetUrl,
      targetWindow: formTargetWindow,
      startDate: formStartDate,
      endDate: formEndDate,
      popupDelaySeconds: formPopupDelay,
    });

    setIsModalOpen(false);
    resetForm();
    if (onSuccessToast) {
      onSuccessToast(editingAdId ?'تم تحديث الإعلان بنجاح' :'تم إضافة الإعلان الجديد بنجاح');
    }
  };

  const handleToggleStatus = (id: string) => {
    adsManagerService.toggleAdStatus(id);
    if (onSuccessToast) {
      onSuccessToast('تم تغيير حالة الإعلان');
    }
  };

  const handleDeleteAd = (id: string) => {
    if (window.confirm('هل أنت تأكد من حذف هذا الإعلان نهائياً؟')) {
      adsManagerService.deleteAd(id);
      if (onSuccessToast) {
        onSuccessToast('تم حذف الإعلان بنجاح');
      }
    }
  };

  const handleResetStats = (id: string) => {
    if (window.confirm('هل ترغب في إعادة ضبط إحصائيات المشاهدات والنقرات لهذا الإعلان؟')) {
      adsManagerService.resetAdStats(id);
      if (onSuccessToast) {
        onSuccessToast('تم تصفير إحصائيات الإعلان');
      }
    }
  };

  const filteredAds = ads.filter((ad) => {
    if (selectedPlacementFilter !=='ALL' && ad.placement !== selectedPlacementFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        ad.name.toLowerCase().includes(q) ||
        ad.placement.toLowerCase().includes(q) ||
        (ad.targetUrl && ad.targetUrl.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 animate-fadeIn pb-12 dir-rtl">
      
      {/* Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#0A0A0D] via-[#0A0A0D] to-[#0A0A0D] border border-white/15 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#C9A24B] p-0.5 shadow-lg shrink-0">
            <div className="w-full h-full bg-[#050506] rounded-[14px] flex items-center justify-center text-[#F5F6F8]">
              <Megaphone className="w-7 h-7" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-white">
                � Ads Manager (إدارة الإعلانات)
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#C9A24B]/15 border border-[#C9A24B]/35 text-[#F5F6F8] text-xs font-mono font-black">
                25 Placements
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-1">
              نظام شامل للتحكم بكل المجموعات الإعلانية (Google AdSense, Ad Manager, Banners, Media) مع جدولة وإحصائيات نقرات ومشاهدات مباشرة.
            </p>
          </div>
        </div>

        <button
          onClick={handleOpenCreateModal}
          className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#C9A24B] to-[#C9A24B] text-[#050506] font-black text-xs hover:opacity-90 transition flex items-center gap-2 shadow-xl cursor-pointer self-end md:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة إعلان جديد</span>
        </button>
      </div>

      {/* Centralized 3-Network Mediation Control & Telemetry Panel (AdMob + Meta + Unity Ads) */}
      <AdNetworksMediationControlPanel onSuccessToast={onSuccessToast} />

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15">
          <div className="flex items-center justify-between text-gray-400 text-xs mb-1">
            <span>إجمالي الإعلانات</span>
            <Layers className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <span className="text-xl font-black text-white font-mono">{totalAds}</span>
        </div>

        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15">
          <div className="flex items-center justify-between text-gray-400 text-xs mb-1">
            <span>الإعلانات النشطة</span>
            <CheckCircle2 className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <span className="text-xl font-black text-[#F5F6F8] font-mono">{activeAdsCount}</span>
        </div>

        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15">
          <div className="flex items-center justify-between text-gray-400 text-xs mb-1">
            <span>إجمالي الظهور</span>
            <Eye className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <span className="text-xl font-black text-[#F5F6F8] font-mono">{totalImpressions.toLocaleString()}</span>
        </div>

        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15">
          <div className="flex items-center justify-between text-gray-400 text-xs mb-1">
            <span>إجمالي النقرات</span>
            <MousePointer className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <span className="text-xl font-black text-[#F5F6F8] font-mono">{totalClicks.toLocaleString()}</span>
        </div>

        <div className="col-span-2 lg:col-span-1 p-4 rounded-2xl bg-[#0A0A0D] border border-white/15">
          <div className="flex items-center justify-between text-gray-400 text-xs mb-1">
            <span>معدل النقرات (CTR)</span>
            <Percent className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <span className="text-xl font-black text-[#F5F6F8] font-mono">{avgCtr}%</span>
        </div>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 flex flex-col md:flex-row items-center justify-between gap-4">
        
        {/* Placement Filter */}
        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0 scrollbar-none">
          <button
            onClick={() => setSelectedPlacementFilter('ALL')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
              selectedPlacementFilter ==='ALL'
                ?'bg-[#C9A24B] text-[#050506] shadow-md'
                :'bg-[#111115] text-gray-400 hover:text-white border border-white/15'
            }`}
          >
            الكل ({ads.length})
          </button>

          {AD_PLACEMENTS.map((p) => {
            const count = ads.filter((a) => a.placement === p.id).length;
            if (count === 0 && selectedPlacementFilter !== p.id) return null;
            return (
              <button
                key={p.id}
                onClick={() => setSelectedPlacementFilter(p.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                  selectedPlacementFilter === p.id
                    ?'bg-[#C9A24B] text-[#050506] shadow-md'
                    :'bg-[#111115] text-gray-400 hover:text-white border border-white/15'
                }`}
              >
                <span>{p.nameAr}</span>
                <span className="px-1.5 py-0.2 rounded-full bg-[#0A0A0D]/20 text-[10px] font-mono">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-gray-400 absolute right-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث عن إعلان..."
            className="w-full pr-9 pl-3 py-2 rounded-xl bg-[#050506] border border-white/15 text-white text-xs focus:border-[#C9A24B] focus:outline-none"
          />
        </div>

      </div>

      {/* Ads Table / List */}
      {filteredAds.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0A0A0D] border border-white/15 text-center space-y-3">
          <Megaphone className="w-12 h-12 text-gray-600 mx-auto" />
          <h3 className="text-base font-black text-white">لا توجد إعلانات مطابقة</h3>
          <p className="text-xs text-gray-400">
            قم بالضغط على"إضافة إعلان جديد" لتحديد مكان إعلاني وتفعيل شبكة الإعلانات الخاصة بك.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredAds.map((ad) => {
            const pInfo = AD_PLACEMENTS.find((p) => p.id === ad.placement);
            const ctr = ad.impressions > 0 ? ((ad.clicks / ad.impressions) * 100).toFixed(2) :'0.00';

            return (
              <div
                key={ad.id}
                className="p-5 rounded-2xl bg-[#0A0A0D] border border-white/15 hover:border-[#C9A24B]/45 transition flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4"
              >
                
                {/* Info */}
                <div className="flex items-start gap-4 flex-1">
                  <div className="w-12 h-12 rounded-xl bg-[#111115] border border-white/15 flex items-center justify-center text-[#F5F6F8] shrink-0">
                    {ad.type ==='code' ?<Code className="w-6 h-6" /> : ad.mediaType ==='video' ?<Video className="w-6 h-6" /> :<ImageIcon className="w-6 h-6" />}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-black text-white">{ad.name}</h3>
                      
                      {/* Placement Badge */}
                      <span className="px-2.5 py-0.5 rounded-full bg-[#C9A24B]/15 border border-[#C9A24B]/35 text-[#F5F6F8] text-[10px] font-bold">
                        � {pInfo?.nameAr || ad.placement}
                      </span>

                      {/* Type badge */}
                      <span className="px-2 py-0.5 rounded bg-gray-800 text-gray-300 text-[10px] font-mono">
                        {ad.type ==='code' ?'HTML/Script' : ad.mediaType ==='video' ?'Video MP4' :'Image Banner'}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 text-[11px] text-gray-400 flex-wrap">
                      {ad.targetUrl && (
                        <a
                          href={ad.targetUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#F5F6F8] hover:underline flex items-center gap-1 dir-ltr font-mono"
                        >
                          <span>{ad.targetUrl}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}

                      {(ad.startDate || ad.endDate) && (
                        <div className="flex items-center gap-1 text-gray-400">
                          <Clock className="w-3.5 h-3.5 text-[#F5F6F8]" />
                          <span>جدولة: {ad.startDate ||'فوري'} ➔ {ad.endDate ||'مفتوح'}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Metrics */}
                <div className="flex items-center gap-4 px-4 py-2 rounded-xl bg-[#050506] border border-white/15 self-stretch lg:self-auto justify-between lg:justify-start">
                  <div className="text-center px-2">
                    <span className="text-[10px] text-gray-500 block">الظهور</span>
                    <span className="text-xs font-black text-[#F5F6F8] font-mono">{ad.impressions}</span>
                  </div>
                  <div className="w-px h-6 bg-[#17171D]" />
                  <div className="text-center px-2">
                    <span className="text-[10px] text-gray-500 block">النقرات</span>
                    <span className="text-xs font-black text-[#F5F6F8] font-mono">{ad.clicks}</span>
                  </div>
                  <div className="w-px h-6 bg-[#17171D]" />
                  <div className="text-center px-2">
                    <span className="text-[10px] text-gray-500 block">CTR</span>
                    <span className="text-xs font-black text-[#F5F6F8] font-mono">{ctr}%</span>
                  </div>
                </div>

                {/* Action Controls */}
                <div className="flex items-center gap-2 self-end lg:self-auto">
                  <button
                    onClick={() => handleToggleStatus(ad.id)}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      ad.enabled
                        ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                        :'bg-gray-800 text-gray-400 border border-gray-700'
                    }`}
                  >
                    {ad.enabled ?<ToggleRight className="w-4 h-4" /> :<ToggleLeft className="w-4 h-4" />}
                    <span>{ad.enabled ?'مفعل' :'معطل'}</span>
                  </button>

                  <button
                    onClick={() => handleResetStats(ad.id)}
                    title="تصفير الإحصائيات"
                    className="p-2 rounded-xl bg-[#111115] text-gray-400 hover:text-[#F5F6F8] border border-white/15 transition cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => handleOpenEditModal(ad)}
                    className="p-2 rounded-xl bg-[#111115] text-gray-300 hover:text-white border border-white/15 hover:border-[#C9A24B]/45 transition cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => handleDeleteAd(ad.id)}
                    className="p-2 rounded-xl bg-[#111115] text-[#D4D7DE] hover:bg-[#17171D] border border-white/15 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* CREATE / EDIT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A0A0D]/80 backdrop-blur-md animate-fadeIn dir-rtl overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-[#0A0A0D] border border-white/15 rounded-3xl shadow-2xl p-6 space-y-5 my-8">
            
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-white/15">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#C9A24B]/15 text-[#F5F6F8] flex items-center justify-center font-black">
                  <Megaphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    {editingAdId ?'تعديل الإعلان الإعلاني' :'إنشاء إعلان جديد'}
                  </h3>
                  <p className="text-xs text-gray-400">حدد المكان والنوع لتضمين الإعلان تلقائياً في الواجهة</p>
                </div>
              </div>

              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-full bg-[#111115] text-gray-400 hover:text-white border border-white/15 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              
              {/* Ad Name & Enable Status */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-gray-300 block mb-1">اسم الإعلان *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="مثال: إعلان بنك الأهلي - أعلى الهيدر"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs focus:border-[#C9A24B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-300 block mb-1">الحالة</label>
                  <button
                    type="button"
                    onClick={() => setFormEnabled(!formEnabled)}
                    className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                      formEnabled
                        ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                        :'bg-gray-800 text-gray-400 border border-gray-700'
                    }`}
                  >
                    {formEnabled ?<CheckCircle2 className="w-4 h-4" /> :<XCircle className="w-4 h-4" />}
                    <span>{formEnabled ?'مفعل (Enable)' :'معطل (Disable)'}</span>
                  </button>
                </div>
              </div>

              {/* Placement Picker (25 Places) */}
              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1">مكان الإعلان (Placement) *</label>
                <select
                  value={formPlacement}
                  onChange={(e) => setFormPlacement(e.target.value as AdPlacementId)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs focus:border-[#C9A24B] focus:outline-none cursor-pointer"
                >
                  {AD_PLACEMENTS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nameAr}
                    </option>
                  ))}
                </select>
                <span className="text-[10px] text-gray-400 mt-1 block">
                  {AD_PLACEMENTS.find((p) => p.id === formPlacement)?.description}
                </span>
              </div>

              {/* Popup Delay if Placement is popup-delay */}
              {formPlacement ==='popup-delay' && (
                <div className="p-3 rounded-xl bg-[#17171D] border border-[#C9A24B]/35 space-y-1">
                  <label className="text-xs font-bold text-[#F5F6F8] block">زمن ظهور النافذة المنبثقة (بالثواني):</label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    value={formPopupDelay}
                    onChange={(e) => setFormPopupDelay(Number(e.target.value))}
                    className="w-32 px-3 py-1.5 rounded-lg bg-[#050506] border border-white/15 text-white text-xs font-mono"
                  />
                </div>
              )}

              {/* Ad Type Switcher */}
              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1.5">نوع الإعلان:</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFormType('media')}
                    className={`p-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                      formType ==='media'
                        ?'bg-[#C9A24B]/15 border-[#C9A24B]/35 text-[#F5F6F8]'
                        :'bg-[#050506] border-white/15 text-gray-400'
                    }`}
                  >
                    <ImageIcon className="w-4 h-4" />
                    <span>صورة / فيديو / بنر (Media)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormType('code')}
                    className={`p-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                      formType ==='code'
                        ?'bg-[#C9A24B]/15 border-[#C9A24B]/35 text-[#F5F6F8]'
                        :'bg-[#050506] border-white/15 text-gray-400'
                    }`}
                  >
                    <Code className="w-4 h-4" />
                    <span>كود HTML / JS / AdSense</span>
                  </button>
                </div>
              </div>

              {/* CODE Input */}
              {formType ==='code' ? (
                <div>
                  <label className="text-xs font-bold text-gray-300 block mb-1">
                    كود HTML / JavaScript أو شفرة Google AdSense:
                  </label>
                  <textarea
                    rows={5}
                    value={formHtmlCode}
                    onChange={(e) => setFormHtmlCode(e.target.value)}
                    placeholder="<script async src='https://pagead2.googlesyndication.com/...'></script> ..."
                    className="w-full p-3 rounded-xl bg-[#050506] border border-white/15 text-[#F5F6F8] font-mono text-xs focus:border-[#C9A24B] focus:outline-none dir-ltr"
                  />
                </div>
              ) : (
                /* MEDIA Inputs */
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                      <label className="text-xs font-bold text-gray-300 block mb-1">رابط الصورة أو الفيديو (Media URL):</label>
                      <input
                        type="url"
                        value={formMediaUrl}
                        onChange={(e) => setFormMediaUrl(e.target.value)}
                        placeholder="https://example.com/banner.gif أو .png أو .mp4"
                        className="w-full px-3.5 py-2 rounded-xl bg-[#050506] border border-white/15 text-white text-xs font-mono focus:border-[#C9A24B] focus:outline-none dir-ltr"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">نوع الوسيط:</label>
                      <select
                        value={formMediaType}
                        onChange={(e) => setFormMediaType(e.target.value as'image' |'video')}
                        className="w-full px-3 py-2 rounded-xl bg-[#050506] border border-white/15 text-white text-xs cursor-pointer"
                      >
                        <option value="image">صورة (Image / GIF / SVG)</option>
                        <option value="video">فيديو (MP4 Video)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                      <label className="text-xs font-bold text-gray-300 block mb-1">رابط التوجيه عند الضغط (Target URL):</label>
                      <input
                        type="url"
                        value={formTargetUrl}
                        onChange={(e) => setFormTargetUrl(e.target.value)}
                        placeholder="https://advertiser-website.com/promo"
                        className="w-full px-3.5 py-2 rounded-xl bg-[#050506] border border-white/15 text-white text-xs font-mono focus:border-[#C9A24B] focus:outline-none dir-ltr"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">طريقة الفتح:</label>
                      <select
                        value={formTargetWindow}
                        onChange={(e) => setFormTargetWindow(e.target.value as TargetWindow)}
                        className="w-full px-3 py-2 rounded-xl bg-[#050506] border border-white/15 text-white text-xs cursor-pointer"
                      >
                        <option value="_blank">نافذة جديدة (_blank)</option>
                        <option value="_self">نفس الصفحة (_self)</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Scheduling (Start / End Date) */}
              <div className="p-3.5 rounded-xl bg-[#050506] border border-white/15 space-y-2">
                <span className="text-xs font-bold text-[#F5F6F8] block">⏰ جدولة العرض (اختياري):</span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-gray-400 block mb-1">تاريخ ووقت البداية:</label>
                    <input
                      type="datetime-local"
                      value={formStartDate}
                      onChange={(e) => setFormStartDate(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#0A0A0D] border border-white/15 text-white text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-gray-400 block mb-1">تاريخ ووقت الانتهاء:</label>
                    <input
                      type="datetime-local"
                      value={formEndDate}
                      onChange={(e) => setFormEndDate(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#0A0A0D] border border-white/15 text-white text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Submit CTA */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/15">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#111115] text-gray-300 text-xs font-bold hover:text-white transition cursor-pointer"
                >
                  إلغاء
                </button>

                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#C9A24B] to-[#C9A24B] text-[#050506] font-black text-xs hover:opacity-90 transition cursor-pointer shadow-lg"
                >
                  {editingAdId ?'حفظ التعديلات' :'إضافة الإعلان'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
};
