import React, { useState, useEffect } from'react';
import {
  Share2,
  Plus,
  Trash2,
  Edit2,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  CheckCircle2,
  X,
  ExternalLink,
  Crosshair,
  Search,
  Globe,
  AlertCircle
} from'lucide-react';
import { socialMediaService, DEFAULT_SOCIAL_PLATFORMS } from'../../../services/socialMediaService';
import { SocialMediaPlatform } from'../../../types';
import { SocialMediaIcon, normalizePlatformKey } from'../../common/SocialMediaIcon';

interface SocialMediaAdminViewProps {
  onSuccessToast?: (msg: string) => void;
}

const PRESET_PLATFORMS = [
  { name:'Facebook', url:'https://facebook.com/goldpulselive.com', username:'@goldpulselive.com' },
  { name:'Instagram', url:'https://instagram.com/goldpulselive.com', username:'@goldpulselive.com' },
  { name:'Threads', url:'https://threads.net/@goldpulselive.com', username:'@goldpulselive.com' },
  { name:'TikTok', url:'https://tiktok.com/@goldpulselive.com', username:'@goldpulselive.com' },
  { name:'YouTube', url:'https://youtube.com/@goldpulselive.com', username:'@goldpulselive.com' },
  { name:'X', url:'https://x.com/goldpulselive.com', username:'@goldpulselive.com' },
  { name:'WhatsApp', url:'https://wa.me/', username:'@goldpulselive.com' },
  { name:'Telegram', url:'https://t.me/goldpulselive.com', username:'@goldpulselive.com' },
  { name:'Snapchat', url:'https://snapchat.com/add/goldpulselive.com', username:'@goldpulselive.com' },
  { name:'LinkedIn', url:'https://linkedin.com/company/goldpulselive.com', username:'@goldpulselive.com' },
  { name:'Discord', url:'https://discord.gg/goldpulselive.com', username:'goldpulselive.com' },
  { name:'Reddit', url:'https://reddit.com/u/goldpulselive.com', username:'goldpulselive.com' },
  { name:'Pinterest', url:'https://pinterest.com/goldpulselive.com', username:'goldpulselive.com' },
];

export const SocialMediaAdminView: React.FC<SocialMediaAdminViewProps> = ({ onSuccessToast }) => {
  const [platforms, setPlatforms] = useState<SocialMediaPlatform[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlatform, setEditingPlatform] = useState<SocialMediaPlatform | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    platformName:'',
    username:'',
    fullUrl:'',
    isActive: true,
  });

  // Load platforms and subscribe
  useEffect(() => {
    const loadData = () => {
      setPlatforms(socialMediaService.getPlatforms());
    };
    loadData();
    const unsubscribe = socialMediaService.subscribe(loadData);
    return () => unsubscribe();
  }, []);

  const handleOpenAddModal = () => {
    setEditingPlatform(null);
    setFormData({
      platformName:'',
      username:'@goldpulselive.com',
      fullUrl:'https://',
      isActive: true,
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (platform: SocialMediaPlatform) => {
    setEditingPlatform(platform);
    setFormData({
      platformName: platform.platformName,
      username: platform.username,
      fullUrl: platform.fullUrl,
      isActive: platform.isActive,
    });
    setIsModalOpen(true);
  };

  const handleSelectPreset = (preset: { name: string; url: string; username: string }) => {
    setFormData((prev) => ({
      ...prev,
      platformName: preset.name,
      fullUrl: preset.url,
      username: preset.username,
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.platformName.trim() || !formData.fullUrl.trim()) {
      alert('برجاء إدخال اسم المنصة والرابط الكامل');
      return;
    }

    if (editingPlatform) {
      socialMediaService.updatePlatform(editingPlatform.id, {
        platformName: formData.platformName,
        username: formData.username,
        fullUrl: formData.fullUrl,
        isActive: formData.isActive,
      });
      onSuccessToast?.(`تم تحديث منصة"${formData.platformName}" بنجاح`);
    } else {
      socialMediaService.addPlatform({
        platformName: formData.platformName,
        username: formData.username,
        fullUrl: formData.fullUrl,
        isActive: formData.isActive,
      });
      onSuccessToast?.(`تم إضافة منصة"${formData.platformName}" بنجاح`);
    }

    setIsModalOpen(false);
  };

  const handleDelete = (platform: SocialMediaPlatform) => {
    if (confirm(`هل أنت متأكد من حذف منصة"${platform.platformName}"؟`)) {
      socialMediaService.deletePlatform(platform.id);
      onSuccessToast?.(`تم حذف منصة"${platform.platformName}"`);
    }
  };

  const handleToggleActive = (platform: SocialMediaPlatform) => {
    socialMediaService.toggleActive(platform.id);
    onSuccessToast?.(
      platform.isActive ?`تم إخفاء منصة"${platform.platformName}"` :`تم إظهار منصة"${platform.platformName}"`
    );
  };

  const handleMove = (id: string, direction:'up' |'down') => {
    socialMediaService.movePlatform(id, direction);
  };

  const handleResetDefaults = () => {
    if (confirm('هل تريد استعادة جميع المنصات 13 الافتراضية؟ سيتم إعادة ترتيب جميع المنصات.')) {
      socialMediaService.resetToDefaults();
      onSuccessToast?.('تم استعادة المنصات الافتراضية بنجاح');
    }
  };

  const filteredPlatforms = platforms.filter(
    (p) =>
      p.platformName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.fullUrl.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeCount = platforms.filter((p) => p.isActive).length;
  const hiddenCount = platforms.filter((p) => !p.isActive).length;

  return (
    <div className="space-y-6 dir-rtl text-right">
      
      {/* Top Banner Header */}
      <div className="bg-[#0A0A0D] rounded-3xl p-6 border border-white/15 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-64 h-64 bg-[#111115] rounded-full blur-3xl pointer-events-none" />
        
        <div className="space-y-1 z-10">
          <div className="flex items-center gap-2 text-xs font-bold text-[#F5F6F8]">
            <Share2 className="w-4 h-4" />
            <span>إدارة التواصل الاجتماعي • Social Media Manager</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white">إدارة صفحات السوشيال ميديا</h1>
          <p className="text-xs text-gray-400">
            أضف وعدل منصات التواصل الاجتماعي الخاصة بـ GoldPulse Live وتتحكم بظهورها وترتيبها فورياً بالواجهة
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 z-10">
          <button
            onClick={handleResetDefaults}
            className="px-3.5 py-2.5 rounded-2xl bg-[#111115] hover:bg-[#17171D] text-gray-300 hover:text-white border border-white/15 text-xs font-bold transition flex items-center gap-2 cursor-pointer"
            title="استعادة الروابط الافتراضية للمنصات 13"
          >
            <RotateCcw className="w-4 h-4 text-[#F5F6F8]" />
            <span className="hidden sm:inline">إعادة ضبط الافتراضي</span>
          </button>

          <button
            onClick={handleOpenAddModal}
            className="px-4 py-2.5 rounded-2xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:opacity-95 transition shadow-lg flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة منصة جديدة</span>
          </button>
        </div>
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#111115] text-[#F5F6F8] border border-white/15 flex items-center justify-center shrink-0">
            <Share2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] text-gray-400 block font-bold">إجمالي المنصات</span>
            <span className="text-lg font-black text-white">{platforms.length} منصة</span>
          </div>
        </div>

        <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 flex items-center justify-center shrink-0">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] text-gray-400 block font-bold">المنصات النشطة (الظاهرة)</span>
            <span className="text-lg font-black text-[#F5F6F8]">{activeCount} منصات</span>
          </div>
        </div>

        <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gray-500/10 text-gray-400 border border-gray-500/20 flex items-center justify-center shrink-0">
            <EyeOff className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] text-gray-400 block font-bold">المنصات المخفية</span>
            <span className="text-lg font-black text-gray-400">{hiddenCount} منصة</span>
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 flex items-center gap-3">
        <Search className="w-4 h-4 text-gray-400 shrink-0" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ابحث برقم المنصة، اسمها، اسم المستخدم، أو الرابط..."
          className="bg-transparent text-xs text-white placeholder-gray-500 focus:outline-none w-full"
        />
        {searchQuery && (
          <button onClick={() => setSearchQuery('')} className="text-xs text-gray-400 hover:text-white">
            مسح
          </button>
        )}
      </div>

      {/* Platforms Table / List */}
      <div className="bg-[#0A0A0D] rounded-3xl border border-white/15 shadow-xl overflow-hidden">
        <div className="p-4 border-b border-white/15 flex items-center justify-between">
          <span className="text-xs font-black text-white flex items-center gap-2">
            <span>قائمة منصات التواصل الاجتماعي (الترتيب ينعكس فوراً بالموقع)</span>
            <span className="px-2 py-0.5 rounded-full bg-[#111115] text-[#F5F6F8] font-mono text-[10px]">
              {filteredPlatforms.length}
            </span>
          </span>
        </div>

        <div className="divide-y divide-white/10 overflow-x-auto">
          {filteredPlatforms.length === 0 ? (
            <div className="p-12 text-center text-gray-500 space-y-2">
              <Share2 className="w-8 h-8 mx-auto text-gray-600 opacity-40" />
              <p className="font-bold text-xs">لا توجد منصات مطابقة للبحث</p>
            </div>
          ) : (
            filteredPlatforms.map((platform, index) => {
              const isFirst = index === 0;
              const isLast = index === filteredPlatforms.length - 1;

              return (
                <div
                  key={platform.id}
                  className={`p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-all hover:bg-[#0A0A0D] ${
                    !platform.isActive ?'opacity-60 bg-[#050506]/50' :''
                  }`}
                >
                  {/* Left Controls & Info */}
                  <div className="flex items-center gap-3 w-full sm:w-auto">
                    
                    {/* Sort Order Move Buttons */}
                    <div className="flex flex-col gap-1 shrink-0">
                      <button
                        disabled={isFirst}
                        onClick={() => handleMove(platform.id,'up')}
                        className={`p-1 rounded-lg border transition ${
                          isFirst
                            ?'text-gray-600 border-gray-800 cursor-not-allowed'
                            :'text-gray-300 hover:text-white border-white/15 bg-[#111115] hover:bg-[#17171D]'
                        }`}
                        title="تحريك لأعلى"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        disabled={isLast}
                        onClick={() => handleMove(platform.id,'down')}
                        className={`p-1 rounded-lg border transition ${
                          isLast
                            ?'text-gray-600 border-gray-800 cursor-not-allowed'
                            :'text-gray-300 hover:text-white border-white/15 bg-[#111115] hover:bg-[#17171D]'
                        }`}
                        title="تحريك لأسفل"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Official Brand Icon Badge */}
                    <div className="w-11 h-11 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-center text-white shrink-0 shadow-md">
                      <SocialMediaIcon iconKey={platform.iconKey} platformName={platform.platformName} className="w-5 h-5 text-[#F5F6F8]" />
                    </div>

                    {/* Platform Details */}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-white">{platform.platformName}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#111115] text-gray-400 border border-white/15">
                          {platform.iconKey || normalizePlatformKey(platform.platformName)}
                        </span>
                        {!platform.isActive && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#111115] text-[#D4D7DE]">
                            مخفي
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-xs text-gray-400 mt-1 font-mono">
                        <span>{platform.username ||'-'}</span>
                        <span>•</span>
                        <a
                          href={platform.fullUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-[#F5F6F8] hover:underline flex items-center gap-1 truncate max-w-[200px] sm:max-w-[320px]"
                        >
                          <span className="truncate">{platform.fullUrl}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Actions Right */}
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    
                    {/* Toggle Active Button */}
                    <button
                      onClick={() => handleToggleActive(platform)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition border ${
                        platform.isActive
                          ?'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/35 hover:bg-[#17171D]'
                          :'bg-gray-800 text-gray-400 border-gray-700 hover:bg-gray-700 hover:text-white'
                      }`}
                      title={platform.isActive ?'تعطيل وإخفاء المنصة' :'تفعيل وإظهار المنصة'}
                    >
                      {platform.isActive ? (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>ظاهر</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>مخفي</span>
                        </>
                      )}
                    </button>

                    {/* Edit Button */}
                    <button
                      onClick={() => handleOpenEditModal(platform)}
                      className="p-2 rounded-xl bg-[#111115] text-gray-300 hover:text-[#F5F6F8] border border-white/15 hover:border-[#C9A24B]/45 transition"
                      title="تعديل بيانات المنصة"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>

                    {/* Delete Button */}
                    <button
                      onClick={() => handleDelete(platform)}
                      className="p-2 rounded-xl bg-[#111115] text-[#D4D7DE] hover:bg-[#17171D] border border-white/15 transition"
                      title="حذف المنصة"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>

                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0A0A0D] w-full max-w-lg rounded-3xl border border-[#C9A24B]/35 shadow-2xl overflow-hidden relative text-right p-6 space-y-5">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-white/15 pb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#111115] text-[#F5F6F8] flex items-center justify-center">
                  <Share2 className="w-4 h-4" />
                </div>
                <h3 className="text-base font-black text-white">
                  {editingPlatform ?'تعديل منصة تواصل اجتماعي' :'إضافة منصة جديدة'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl bg-[#111115] text-gray-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Presets Picker (for New Platforms) */}
            {!editingPlatform && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-gray-400 block">اختيار سريع لمنصة معروفة:</span>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pl-1">
                  {PRESET_PLATFORMS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => handleSelectPreset(preset)}
                      className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 ${
                        formData.platformName.toLowerCase() === preset.name.toLowerCase()
                          ?'bg-[#C9A24B] text-[#050506] border-[#C9A24B]/35'
                          :'bg-[#0A0A0D] text-gray-300 border-white/15 hover:bg-[#111115] hover:text-white'
                      }`}
                    >
                      <SocialMediaIcon platformName={preset.name} className="w-3.5 h-3.5" />
                      <span>{preset.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Form Inputs */}
            <form onSubmit={handleSave} className="space-y-4 text-xs font-medium">
              
              {/* Platform Name & Auto Icon Preview */}
              <div>
                <label className="block text-gray-300 font-bold mb-1.5">اسم المنصة (Platform Name):</label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    required
                    value={formData.platformName ||''}
                    onChange={(e) => setFormData({ ...formData, platformName: e.target.value })}
                    placeholder="مثال: Facebook أو TikTok أو Discord..."
                    className="w-full px-3.5 py-2.5 pl-10 rounded-xl bg-[#0A0A0D] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B]"
                  />
                  <div className="absolute left-3 w-6 h-6 flex items-center justify-center text-[#F5F6F8]">
                    <SocialMediaIcon platformName={formData.platformName} className="w-4 h-4" />
                  </div>
                </div>
                <span className="text-[10px] text-gray-500 mt-1 block">
                  يتم التعرف تلقائياً على شعار المنصة بمجرد كتابة اسمها (أو استخدام الأيقونة العامة في حال عدم وجودها).
                </span>
              </div>

              {/* Username */}
              <div>
                <label className="block text-gray-300 font-bold mb-1.5">اسم المستخدم (Username):</label>
                <input
                  type="text"
                  value={formData.username ||''}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder="مثال: @goldpulselive.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B] font-mono"
                />
              </div>

              {/* Full URL */}
              <div>
                <label className="block text-gray-300 font-bold mb-1.5">الرابط الكامل (Full URL):</label>
                <input
                  type="url"
                  required
                  value={formData.fullUrl ||''}
                  onChange={(e) => setFormData({ ...formData, fullUrl: e.target.value })}
                  placeholder="https://facebook.com/goldpulselive.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B] font-mono dir-ltr text-left"
                />
              </div>

              {/* Active Toggle */}
              <div className="flex items-center justify-between p-3 bg-[#0A0A0D] rounded-2xl border border-white/15">
                <div>
                  <span className="font-bold text-white block">حالة الظهور بالموقع</span>
                  <span className="text-[10px] text-gray-400">إذا تم تعطيلها، لن تظهر بالـ Footer أو أي قسم بالواجهة</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, isActive: !formData.isActive })}
                  className={`w-12 h-6 rounded-full p-1 transition-colors ${
                    formData.isActive ?'bg-[#C9A24B]' :'bg-gray-700'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-[#0A0A0D] transition-transform ${
                      formData.isActive ?'translate-x-0' :'-translate-x-6'
                    }`}
                  />
                </button>
              </div>

              {/* Actions Footer */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/15">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#111115] text-gray-300 hover:text-white font-bold"
                >
                  إلغاء
                </button>

                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#050506] font-black"
                >
                  حفظ البيانات
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
};
