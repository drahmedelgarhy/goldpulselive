import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  User,
  Mail,
  MapPin,
  Calendar,
  Globe,
  CheckCircle2,
  Users,
  MessageSquare,
  ThumbsUp,
  Edit3,
  Camera,
  Save,
  Twitter,
  Send,
  Linkedin,
  Briefcase,
  TrendingUp,
  X,
  Check,
  Upload,
  Trash2,
  Facebook,
  Instagram,
  Youtube,
  Video,
  Github,
  MessageCircle,
  Phone,
  Share2,
  Award,
  Shield,
  AlertTriangle,
  Lock,
  Loader2,
} from 'lucide-react';
import { UserProfile, SocialLinks } from '../../types/dashboard';
import { authService } from '../../services/authService';
import { resolveApiUrl } from '../../services/capacitorRuntimeBridge';

async function readFileAsSafeImageDataUrl(file: File, maxBytes: number): Promise<string> {
  if (!/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) {
    throw new Error('صيغة الصورة غير مدعومة. يرجى اختيار PNG أو JPG أو WEBP أو GIF.');
  }
  if (file.size > maxBytes) {
    throw new Error(`حجم الصورة يتجاوز الحد المسموح (${Math.round(maxBytes / (1024 * 1024))} ميجابايت).`);
  }
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.readAsDataURL(file);
  });
}

async function uploadProfileImage(dataUrl: string, folder: 'avatars' | 'covers', fileName: string): Promise<{ url: string }> {
  const token = authService.getAuthToken();
  const res = await fetch(resolveApiUrl('/api/upload'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ fileData: dataUrl, fileName, folder }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.url) {
    throw new Error(data?.error || 'تعذر رفع الصورة على الخادم.');
  }
  return { url: String(data.url) };
}
import { useLanguage } from '../../providers/AppConfigProvider';
import { UserAvatar } from '../UserAvatar';

interface ProfileTabProps {
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
}

const POPULAR_COUNTRIES: Record<string, string[]> = {
  'المملكة العربية السعودية': ['الرياض', 'جدة', 'الدمام', 'مكة المكرمة', 'المدينة المنورة', 'الخبر'],
  'الإمارات العربية المتحدة': ['دبي', 'أبوظبي', 'الشارقة', 'العين', 'عجمان'],
  'الكويت': ['الكويت العاصمة', 'حولي', 'الأحمدي', 'الجهة', 'الفروانية'],
  'قطر': ['الدوحة', 'الريان', 'الوكرة', 'الخور'],
  'مصر': ['القاهرة', 'الإسكندرية', 'الجيزة', 'المنصورة', 'طنطا'],
  'الأردن': ['عمان', 'إربد', 'الزرقاء', 'العقبة'],
  'سلطنة عمان': ['مسقط', 'صلالة', 'صحار', 'نزوى'],
  'البحرين': ['المنامة', 'المحرق', 'الرفاع'],
  'المغرب': ['الدار البيضاء', 'الرباط', 'مراكش', 'طنجة', 'فاس'],
  'العراق': ['بغداد', 'أربيل', 'البصرة', 'الموصل', 'النجف'],
  'الجزائر': ['الجزائر العاصمة', 'وهران', 'قسنطينة'],
  'تونس': ['تونس العاصمة', 'صفاقس', 'سوسة'],
  'لبنان': ['بيروت', 'طرابلس', 'صيدا'],
  'تركيا': ['إسطنبول', 'أنقرة', 'إزمير'],
  'أخرى': ['أخرى / غير مدرج'],
};

const TIMEZONE_OPTIONS = [
  { value: 'Asia/Riyadh', label: 'Asia/Riyadh (GMT+3)' },
  { value: 'Africa/Cairo', label: 'Africa/Cairo (GMT+2/GMT+3)' },
  { value: 'Asia/Dubai', label: 'Asia/Dubai (GMT+4)' },
  { value: 'Asia/Kuwait', label: 'Asia/Kuwait (GMT+3)' },
  { value: 'Asia/Qatar', label: 'Asia/Qatar (GMT+3)' },
  { value: 'Asia/Amman', label: 'Asia/Amman (GMT+3)' },
  { value: 'Asia/Beirut', label: 'Asia/Beirut (GMT+2/GMT+3)' },
  { value: 'Africa/Casablanca', label: 'Africa/Casablanca (GMT+1)' },
  { value: 'Europe/Istanbul', label: 'Europe/Istanbul (GMT+3)' },
  { value: 'Europe/London', label: 'Europe/London (GMT+0)' },
  { value: 'America/New_York', label: 'America/New_York (GMT-5)' },
];

export const ProfileTab: React.FC<ProfileTabProps> = ({ user, onUserUpdated }) => {
  const { setUserLanguage } = useLanguage();
  const [isEditing, setIsEditing] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const draftStorageKey = `gp_profile_draft_${user.id}`;
  
  // Profile Fields State
  const [fullName, setFullName] = useState(user.fullName || '');
  const [username, setUsername] = useState(user.username || '');
  const [email, setEmail] = useState(user.email || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl || user.avatar_url || '');
  const [coverUrl, setCoverUrl] = useState(user.coverUrl || user.cover_url || '');
  const [bio, setBio] = useState(user.bio || '');
  const [country, setCountry] = useState(user.country || '');
  const [city, setCity] = useState(user.city || '');
  const [tradingExperience, setTradingExperience] = useState(user.tradingExperience || '');
  const [favoriteMarketsInput, setFavoriteMarketsInput] = useState(
    (user.favoriteMarkets || []).join('، ')
  );
  const [website, setWebsite] = useState(user.website || user.socialLinks?.website || '');
  
  // Social Links State (11 Platforms)
  const [facebook, setFacebook] = useState(user.socialLinks?.facebook || user.facebook || '');
  const [instagram, setInstagram] = useState(user.socialLinks?.instagram || user.instagram || '');
  const [twitter, setTwitter] = useState(user.socialLinks?.twitter || user.twitter || '');
  const [telegram, setTelegram] = useState(user.socialLinks?.telegram || user.telegram || '');
  const [linkedin, setLinkedin] = useState(user.socialLinks?.linkedin || user.linkedin || '');
  const [youtube, setYoutube] = useState(user.socialLinks?.youtube || user.youtube || '');
  const [tiktok, setTiktok] = useState(user.socialLinks?.tiktok || user.tiktok || '');
  const [github, setGithub] = useState(user.socialLinks?.github || user.github || '');
  const [discord, setDiscord] = useState(user.socialLinks?.discord || user.discord || '');
  const [whatsapp, setWhatsapp] = useState(user.socialLinks?.whatsapp || user.whatsapp || '');

  const [language, setLanguageState] = useState(user.language || 'ar');
  const [timezone, setTimezoneState] = useState(user.timezone || 'Asia/Riyadh');

  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [currentPassInput, setCurrentPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [confirmPassInput, setConfirmPassInput] = useState('');
  const [passwordStatus, setPasswordStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [isUpdatingPass, setIsUpdatingPass] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Permanent Account Deletion (Google Play & Apple App Store compliance)
  const [showDeletePanel, setShowDeletePanel] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteAcknowledged, setDeleteAcknowledged] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteStatus, setDeleteStatus] = useState<{ ok: boolean; text: string; requestId?: string } | null>(null);

  const activeProviders = authService.getActiveAuthProviders();
  const isGoogleOnlyAccount =
    activeProviders.includes('google.com') && !activeProviders.includes('password');

  const maxBioLength = 500;

  const syncFieldsFromUser = useCallback((source: UserProfile) => {
    setFullName(source.fullName || '');
    setUsername(source.username || '');
    setEmail(source.email || '');
    setPhone(source.phone || '');
    setAvatarUrl(source.avatarUrl || source.avatar_url || '');
    setCoverUrl(source.coverUrl || source.cover_url || '');
    setBio(source.bio || '');
    setCountry(source.country || '');
    setCity(source.city || '');
    setTradingExperience(source.tradingExperience || '');
    setFavoriteMarketsInput((source.favoriteMarkets || []).join('، '));
    setWebsite(source.website || source.socialLinks?.website || '');
    setFacebook(source.socialLinks?.facebook ?? source.facebook ?? '');
    setInstagram(source.socialLinks?.instagram ?? source.instagram ?? '');
    setTwitter(source.socialLinks?.twitter ?? source.twitter ?? '');
    setTelegram(source.socialLinks?.telegram ?? source.telegram ?? '');
    setLinkedin(source.socialLinks?.linkedin ?? source.linkedin ?? '');
    setYoutube(source.socialLinks?.youtube ?? source.youtube ?? '');
    setTiktok(source.socialLinks?.tiktok ?? source.tiktok ?? '');
    setGithub(source.socialLinks?.github ?? source.github ?? '');
    setDiscord(source.socialLinks?.discord ?? source.discord ?? '');
    setWhatsapp(source.socialLinks?.whatsapp ?? source.whatsapp ?? '');
    setLanguageState(source.language || 'ar');
    setTimezoneState(source.timezone || 'Asia/Riyadh');
  }, []);

  // Keep form synced with fresh server/prop updates whenever user is not mid-edit
  useEffect(() => {
    if (!isEditing) {
      syncFieldsFromUser(user);
    }
  }, [user, isEditing, syncFieldsFromUser]);

  // Persist unsaved edits in sessionStorage while editing so a network drop never loses typed data
  useEffect(() => {
    if (!isEditing || typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(
        draftStorageKey,
        JSON.stringify({
          fullName, username, phone, avatarUrl, coverUrl, bio, country, city,
          tradingExperience, favoriteMarketsInput, website,
          facebook, instagram, twitter, telegram, linkedin, youtube, tiktok, github, discord, whatsapp,
          language, timezone,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [
    isEditing, draftStorageKey, fullName, username, phone, avatarUrl, coverUrl, bio, country, city,
    tradingExperience, favoriteMarketsInput, website,
    facebook, instagram, twitter, telegram, linkedin, youtube, tiktok, github, discord, whatsapp,
    language, timezone,
  ]);

  const clearDraft = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.removeItem(draftStorageKey);
    } catch {}
  }, [draftStorageKey]);

  const flashSaved = useCallback((msg: string) => {
    setSavedMessage(msg);
    window.setTimeout(() => setSavedMessage(null), 3800);
  }, []);

  // Check if form is modified (Dirty State) — email is read-only auth identity
  const isDirty =
    fullName !== (user.fullName || '') ||
    username !== (user.username || '') ||
    phone !== (user.phone || '') ||
    avatarUrl !== (user.avatarUrl || user.avatar_url || '') ||
    coverUrl !== (user.coverUrl || user.cover_url || '') ||
    bio !== (user.bio || '') ||
    country !== (user.country || '') ||
    city !== (user.city || '') ||
    tradingExperience !== (user.tradingExperience || '') ||
    favoriteMarketsInput !== (user.favoriteMarkets || []).join('، ') ||
    website !== (user.website || user.socialLinks?.website || '') ||
    facebook !== (user.socialLinks?.facebook ?? user.facebook ?? '') ||
    instagram !== (user.socialLinks?.instagram ?? user.instagram ?? '') ||
    twitter !== (user.socialLinks?.twitter ?? user.twitter ?? '') ||
    telegram !== (user.socialLinks?.telegram ?? user.telegram ?? '') ||
    linkedin !== (user.socialLinks?.linkedin ?? user.linkedin ?? '') ||
    youtube !== (user.socialLinks?.youtube ?? user.youtube ?? '') ||
    tiktok !== (user.socialLinks?.tiktok ?? user.tiktok ?? '') ||
    github !== (user.socialLinks?.github ?? user.github ?? '') ||
    discord !== (user.socialLinks?.discord ?? user.discord ?? '') ||
    whatsapp !== (user.socialLinks?.whatsapp ?? user.whatsapp ?? '') ||
    language !== (user.language || 'ar') ||
    timezone !== (user.timezone || 'Asia/Riyadh');

  const handleAvatarFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMessage(null);
    setUploadingAvatar(true);
    try {
      const dataUrl = await readFileAsSafeImageDataUrl(file, 3 * 1024 * 1024);
      const uploaded = await uploadProfileImage(dataUrl, 'avatars', file.name);
      const nextUrl = uploaded.url;
      setAvatarUrl(nextUrl);
      if (!isEditing) {
        const res = await authService.updateProfileAsync({ avatarUrl: nextUrl, avatar_url: nextUrl });
        if (res.success && res.user) {
          syncFieldsFromUser(res.user);
          onUserUpdated(res.user);
          flashSaved('تم رفع وحفظ الصورة الشخصية بنجاح!');
        } else {
          setAvatarUrl(user.avatarUrl || user.avatar_url || '');
          setErrorMessage(res.error || 'تعذر حفظ الصورة الشخصية على الخادم.');
        }
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'تعذر رفع الصورة الشخصية. تأكد من الصيغة والحجم (حتى 3 ميجابايت).');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleCoverFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMessage(null);
    setUploadingCover(true);
    try {
      const dataUrl = await readFileAsSafeImageDataUrl(file, 5 * 1024 * 1024);
      const uploaded = await uploadProfileImage(dataUrl, 'covers', file.name);
      const nextUrl = uploaded.url;
      setCoverUrl(nextUrl);
      if (!isEditing) {
        const res = await authService.updateProfileAsync({ coverUrl: nextUrl, cover_url: nextUrl });
        if (res.success && res.user) {
          syncFieldsFromUser(res.user);
          onUserUpdated(res.user);
          flashSaved('تم رفع وحفظ صورة الغلاف بنجاح!');
        } else {
          setCoverUrl(user.coverUrl || user.cover_url || '');
          setErrorMessage(res.error || 'تعذر حفظ صورة الغلاف على الخادم.');
        }
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'تعذر رفع صورة الغلاف. تأكد من الصيغة والحجم (حتى 5 ميجابايت).');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleDeleteAvatar = async () => {
    setErrorMessage(null);
    if (!isEditing) {
      setUploadingAvatar(true);
      try {
        const res = await authService.updateProfileAsync({ avatarUrl: '', avatar_url: '' });
        if (res.success && res.user) {
          syncFieldsFromUser(res.user);
          onUserUpdated(res.user);
          flashSaved('تم حذف الصورة الشخصية وحفظ التعديل.');
        } else {
          setErrorMessage(res.error || 'تعذر حذف الصورة الشخصية.');
        }
      } finally {
        setUploadingAvatar(false);
      }
    } else {
      setAvatarUrl('');
    }
  };

  const handleDeleteCover = async () => {
    setErrorMessage(null);
    if (!isEditing) {
      setUploadingCover(true);
      try {
        const res = await authService.updateProfileAsync({ coverUrl: '', cover_url: '' });
        if (res.success && res.user) {
          syncFieldsFromUser(res.user);
          onUserUpdated(res.user);
          flashSaved('تم حذف صورة الغلاف وحفظ التعديل.');
        } else {
          setErrorMessage(res.error || 'تعذر حذف صورة الغلاف.');
        }
      } finally {
        setUploadingCover(false);
      }
    } else {
      setCoverUrl('');
    }
  };

  const handleCountryChange = (selectedCountry: string) => {
    setCountry(selectedCountry);
    const cities = POPULAR_COUNTRIES[selectedCountry];
    if (cities && cities.length > 0) {
      setCity(cities[0]);
    } else {
      setCity('');
    }
  };

  const handleSave = async () => {
    setErrorMessage(null);
    if (uploadingAvatar || uploadingCover) {
      setErrorMessage('يرجى الانتظار حتى يكتمل رفع الصورة أولًا.');
      return;
    }

    // Validation
    if (!fullName.trim()) {
      setErrorMessage('الرجاء إدخال الاسم الكامل.');
      return;
    }
    if (!username.trim() || username.trim().length < 3) {
      setErrorMessage('اسم المستخدم يجب أن يحتوي على 3 أحرف على الأقل.');
      return;
    }

    const favoriteMarkets = favoriteMarketsInput
      .split(/[,،]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const socialLinks: SocialLinks = {
      facebook: facebook.trim(),
      instagram: instagram.trim(),
      twitter: twitter.trim(),
      telegram: telegram.trim(),
      linkedin: linkedin.trim(),
      youtube: youtube.trim(),
      tiktok: tiktok.trim(),
      github: github.trim(),
      discord: discord.trim(),
      whatsapp: whatsapp.trim(),
      website: website.trim(),
    };

    // Never send raw base64 data: URLs to /api/users/profile/me (legacy safety guard)
    const cleanAvatarUrl = /^data:/i.test(avatarUrl) ? '' : avatarUrl.trim();
    const cleanCoverUrl = /^data:/i.test(coverUrl) ? '' : coverUrl.trim();

    setIsSaving(true);
    try {
      const result = await authService.updateProfileAsync({
        fullName: fullName.trim(),
        username: username.trim().toLowerCase(),
        phone: phone.trim(),
        avatarUrl: cleanAvatarUrl,
        avatar_url: cleanAvatarUrl,
        coverUrl: cleanCoverUrl,
        cover_url: cleanCoverUrl,
        bio: bio.slice(0, maxBioLength).trim(),
        country: country.trim(),
        city: city.trim(),
        tradingExperience,
        favoriteMarkets,
        website: website.trim(),
        socialLinks,
        language,
        timezone,
      });

      if (result.success && result.user) {
        if (result.user.language === 'ar' || result.user.language === 'en') {
          setUserLanguage(result.user.language);
        }
        clearDraft();
        syncFieldsFromUser(result.user);
        onUserUpdated(result.user);
        setIsEditing(false);
        flashSaved('تم حفظ البيانات وتحديث الملف الشخصي بنجاح!');
      } else {
        setErrorMessage(result.error || 'فشل حفظ التعديلات.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'فشل حفظ التعديلات. تم الاحتفاظ بمسودة بياناتك.');
    } finally {
      setIsSaving(false);
    }
  };

  const resolvedCoverSrc = coverUrl
    ? (/^\/uploads\//.test(coverUrl) ? resolveApiUrl(coverUrl) : coverUrl)
    : '';

  return (
    <div className="space-y-8 animate-fadeIn font-['Cairo',sans-serif]">
      
      {/* Toast Saved Notification */}
      {savedMessage && (
        <div className="p-4 rounded-2xl bg-[#111115] border border-[#C9A24B]/50 text-[#F5F6F8] font-black text-xs flex items-center gap-2 shadow-2xl">
          <Check className="w-5 h-5 stroke-[3] text-[#C9A24B]" />
          <span>{savedMessage}</span>
        </div>
      )}

      {/* Hidden File Inputs for Avatar & Cover Upload */}
      <input
        type="file"
        ref={avatarInputRef}
        onChange={handleAvatarFileSelect}
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="hidden"
      />
      <input
        type="file"
        ref={coverInputRef}
        onChange={handleCoverFileSelect}
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="hidden"
      />

      {/* Profile Header Card with Editable Cover Banner & Avatar */}
      <div className="bg-[#0B0B0F] rounded-3xl border border-[#22222A] relative overflow-hidden shadow-2xl">
        
        {/* Cover Banner */}
        <div className="relative h-36 sm:h-52 w-full overflow-hidden bg-gradient-to-r from-[#0B0B0F] via-[#111115] to-[#070709] group">
          {resolvedCoverSrc ? (
            <img src={resolvedCoverSrc} alt="Cover Banner" className="w-full h-full object-cover brightness-90 transition group-hover:scale-105 duration-500" />
          ) : (
            <div className="w-full h-full bg-gradient-to-r from-[#0B0B0F] via-[#111115] to-[#070709] flex items-center justify-center">
              <Award className="w-12 h-12 text-white/15" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0F] via-transparent to-transparent" />
          
          {/* Cover Controls (Top-Left) */}
          <div className="absolute top-3 left-3 flex items-center gap-2 z-20">
            <button
              type="button"
              disabled={uploadingCover}
              onClick={() => coverInputRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-[#050506]/85 hover:bg-[#111115] text-[#F5F6F8] text-xs font-bold flex items-center gap-1.5 border border-white/20 backdrop-blur-md shadow-lg transition cursor-pointer disabled:opacity-60"
            >
              {uploadingCover ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C9A24B]" />
              ) : (
                <Camera className="w-3.5 h-3.5 text-[#D4D7DE]" />
              )}
              <span>{uploadingCover ? 'جاري الرفع...' : coverUrl ? 'تغيير صورة الغلاف' : 'إضافة غلاف'}</span>
            </button>
            {coverUrl && !uploadingCover && (
              <button
                type="button"
                onClick={handleDeleteCover}
                className="p-1.5 rounded-xl bg-[#141418] hover:bg-[#1C1C22] text-[#B0B5BF] border border-white/20 backdrop-blur-md transition cursor-pointer"
                title="حذف صورة الغلاف"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* User Identity Info Over Cover */}
        <div className="px-6 pb-6 pt-0 relative z-10 -mt-12 sm:-mt-16">
          <div className="flex flex-col sm:flex-row items-center sm:items-end justify-between gap-6 text-center sm:text-right">
            
            <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5">
              
              {/* Avatar Component & Quick Action Buttons */}
              <div className="flex flex-col items-center gap-2 shrink-0">
                <div className="relative group shrink-0">
                  <UserAvatar
                    user={{ fullName, username, avatarUrl }}
                    className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl border-4 border-[#0B0B0F] shadow-2xl"
                    textClassName="text-2xl font-black text-[#F5F6F8]"
                  />
                  <span className="absolute -top-1 -right-1 p-1.5 rounded-2xl bg-[#111115] border border-[#C9A24B]/45 text-[#D4D7DE] shadow-lg" title="حساب موثق">
                    <Shield className="w-3.5 h-3.5" />
                  </span>
                </div>

                {/* Avatar Controls: Upload / Delete */}
                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                    className="px-2.5 py-1 rounded-xl bg-[#22222A] hover:bg-[#2A2A35] text-[#F5F6F8] text-[10px] font-bold flex items-center gap-1 border border-white/10 transition cursor-pointer disabled:opacity-60"
                    title="رفع صورة جديدة"
                  >
                    {uploadingAvatar ? (
                      <Loader2 className="w-3 h-3 animate-spin text-[#C9A24B]" />
                    ) : (
                      <Upload className="w-3 h-3 text-[#D4D7DE]" />
                    )}
                    <span>{uploadingAvatar ? 'جاري الرفع...' : avatarUrl ? 'تغيير' : 'رفع صورة'}</span>
                  </button>

                  {avatarUrl && !uploadingAvatar && (
                    <button
                      type="button"
                      onClick={handleDeleteAvatar}
                      className="px-2 py-1 rounded-xl bg-[#141418] hover:bg-[#1C1C22] text-[#B0B5BF] text-[10px] font-bold flex items-center gap-1 border border-white/20 transition cursor-pointer"
                      title="حذف الصورة"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>حذف</span>
                    </button>
                  )}
                </div>
              </div>

              {/* User Main Identity */}
              <div className="space-y-1 pt-2 sm:pt-0">
                <div className="flex items-center justify-center sm:justify-start gap-2.5 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-black text-[#F5F6F8]">{fullName || 'مستخدم GoldPulse Live'}</h2>
                  <span title="عضو موثق">
                    <CheckCircle2 className="w-4 h-4 text-[#D4D7DE]" />
                  </span>
                </div>

                <p className="text-xs font-mono text-[#8A8F99]">@{username}</p>
                <p className="text-xs text-[#B0B5BF] max-w-xl leading-relaxed pt-1">{bio || 'غير مضاف'}</p>

                <div className="flex items-center justify-center sm:justify-start gap-4 text-xs font-bold text-[#8A8F99] pt-2 flex-wrap">
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span>{(country || city) ? `${country}${city ? ` - ${city}` : ''}` : 'غير مضاف'}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span>{tradingExperience || 'غير مضاف'}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span>عضو منذ {user.createdAt ? new Date(user.createdAt).toLocaleDateString('ar-EG') : '2025'}</span>
                  </span>
                </div>
              </div>

            </div>

            {/* Edit Profile Toggle Button */}
            <button
              type="button"
              onClick={() => {
                if (isEditing) {
                  clearDraft();
                  syncFieldsFromUser(user);
                  setIsEditing(false);
                } else {
                  try {
                    const rawDraft = window.sessionStorage.getItem(draftStorageKey);
                    if (rawDraft) {
                      const d = JSON.parse(rawDraft);
                      if (typeof d.fullName === 'string') setFullName(d.fullName);
                      if (typeof d.username === 'string') setUsername(d.username);
                      if (typeof d.phone === 'string') setPhone(d.phone);
                      if (typeof d.bio === 'string') setBio(d.bio);
                      if (typeof d.country === 'string') setCountry(d.country);
                      if (typeof d.city === 'string') setCity(d.city);
                      if (typeof d.tradingExperience === 'string') setTradingExperience(d.tradingExperience);
                      if (typeof d.favoriteMarketsInput === 'string') setFavoriteMarketsInput(d.favoriteMarketsInput);
                      if (typeof d.website === 'string') setWebsite(d.website);
                      if (typeof d.facebook === 'string') setFacebook(d.facebook);
                      if (typeof d.instagram === 'string') setInstagram(d.instagram);
                      if (typeof d.twitter === 'string') setTwitter(d.twitter);
                      if (typeof d.telegram === 'string') setTelegram(d.telegram);
                      if (typeof d.linkedin === 'string') setLinkedin(d.linkedin);
                      if (typeof d.youtube === 'string') setYoutube(d.youtube);
                      if (typeof d.tiktok === 'string') setTiktok(d.tiktok);
                      if (typeof d.github === 'string') setGithub(d.github);
                      if (typeof d.discord === 'string') setDiscord(d.discord);
                      if (typeof d.whatsapp === 'string') setWhatsapp(d.whatsapp);
                      if (typeof d.language === 'string') setLanguageState(d.language);
                      if (typeof d.timezone === 'string') setTimezoneState(d.timezone);
                    }
                  } catch {}
                  setIsEditing(true);
                }
                setErrorMessage(null);
              }}
              className="px-6 py-2.5 rounded-2xl bg-[#070709] hover:bg-[#22222A] text-[#F5F6F8] font-black text-xs border border-[#22222A] transition flex items-center gap-2 cursor-pointer shadow-lg shrink-0"
            >
              <Edit3 className="w-4 h-4 text-[#D4D7DE]" />
              <span>{isEditing ? 'إلغاء التعديل' : 'تعديل الملف الشخصي'}</span>
            </button>

          </div>
        </div>

      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div className="p-3.5 rounded-2xl bg-[#141418] border border-white/20 text-[#B0B5BF] text-xs font-bold flex items-center gap-2.5 animate-fadeIn">
          <X className="w-4 h-4 shrink-0 text-[#B0B5BF]" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Main Profile Edit / Display Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Form Fields */}
        <div className="lg:col-span-8 space-y-6">
          
          <div className="bg-[#0B0B0F] rounded-3xl p-6 sm:p-8 border border-[#22222A] space-y-6 shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#22222A]">
              <h3 className="text-base font-black text-[#F5F6F8] flex items-center gap-2">
                <User className="w-5 h-5 text-[#D4D7DE]" />
                <span>تفاصيل الحساب والهوية الشخصية</span>
              </h3>
              {isEditing && (
                <span className="text-xs font-bold text-[#D4D7DE]">وضع التعديل المباشر</span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
              
              {/* Full Name */}
              <div className="space-y-1.5">
                <label className="text-[#8A8F99] font-bold block">الاسم الكامل:</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none"
                    placeholder="الاسم الثلاثي"
                  />
                ) : (
                  <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-black text-[#F5F6F8]">
                    {fullName || 'غير مضاف'}
                  </div>
                )}
              </div>

              {/* Username */}
              <div className="space-y-1.5">
                <label className="text-[#8A8F99] font-bold block">اسم المستخدم (المعرف):</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none font-mono"
                    placeholder="username"
                  />
                ) : (
                  <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-mono text-[#D4D7DE]">
                    @{username || 'غير مضاف'}
                  </div>
                )}
              </div>

              {/* Email (Read-only verified auth identity) */}
              <div className="space-y-1.5">
                <label className="text-[#8A8F99] font-bold flex items-center gap-1.5">
                  <span>البريد الإلكتروني:</span>
                  <Lock className="w-3 h-3 text-[#8A8F99]" />
                </label>
                <div
                  className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-mono text-[#D4D7DE] truncate opacity-85"
                  title="البريد الإلكتروني مرتبط بهوية تسجيل الدخول الموثقة"
                >
                  {email || 'غير مضاف'}
                </div>
                {isEditing && (
                  <p className="text-[10px] text-[#8A8F99]">
                    البريد الإلكتروني مرتبط بحساب الدخول الموثق ولا يُعدَّل مباشرة من هذه الواجهة.
                  </p>
                )}
              </div>

              {/* Phone */}
              <div className="space-y-1.5">
                <label className="text-[#8A8F99] font-bold block">رقم الهاتف:</label>
                {isEditing ? (
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none dir-ltr text-right"
                    placeholder="+966 50 000 0000"
                  />
                ) : (
                  <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-mono text-[#D4D7DE]">
                    {phone || 'غير مضاف'}
                  </div>
                )}
              </div>

              {/* Bio / About me */}
              <div className="sm:col-span-2 space-y-1.5">
                <div className="flex justify-between items-center text-xs font-bold text-[#8A8F99]">
                  <span>نبذة تعريفية (Bio):</span>
                  {isEditing && (
                    <span className="font-mono text-[11px] text-[#D4D7DE]">
                      {bio.length}/{maxBioLength}
                    </span>
                  )}
                </div>
                {isEditing ? (
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value.slice(0, maxBioLength))}
                    rows={3}
                    className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none leading-relaxed resize-none"
                    placeholder="اكتب نبذة عن خبرتك واسلوبك في التداول..."
                  />
                ) : (
                  <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#D4D7DE] leading-relaxed">
                    {bio || 'غير مضاف'}
                  </div>
                )}
              </div>

              {/* Country Selection Dropdown */}
              <div className="space-y-1.5">
                <label className="text-[#8A8F99] font-bold block">الدولة:</label>
                {isEditing ? (
                  <select
                    value={country}
                    onChange={(e) => handleCountryChange(e.target.value)}
                    className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none"
                  >
                    <option value="">اختر الدولة...</option>
                    {country && !POPULAR_COUNTRIES[country] && (
                      <option value={country}>{country}</option>
                    )}
                    {Object.keys(POPULAR_COUNTRIES).map((cKey) => (
                      <option key={cKey} value={cKey}>
                        {cKey}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-bold text-[#F5F6F8]">
                    {country || 'غير مضاف'}
                  </div>
                )}
              </div>

              {/* City Selection Dropdown / Input */}
              <div className="space-y-1.5">
                <label className="text-[#8A8F99] font-bold block">المدينة:</label>
                {isEditing ? (
                  country && POPULAR_COUNTRIES[country] && POPULAR_COUNTRIES[country].length > 0 ? (
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none"
                    >
                      <option value="">اختر المدينة...</option>
                      {city && !POPULAR_COUNTRIES[country].includes(city) && (
                        <option value={city}>{city}</option>
                      )}
                      {POPULAR_COUNTRIES[country].map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none"
                      placeholder="اسم المدينة"
                    />
                  )
                ) : (
                  <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-bold text-[#F5F6F8]">
                    {city || 'غير مضاف'}
                  </div>
                )}
              </div>

              {/* Trading Experience Level */}
              <div className="space-y-1.5">
                <label className="text-[#8A8F99] font-bold block">مستوى خبرة التداول:</label>
                {isEditing ? (
                  <select
                    value={tradingExperience}
                    onChange={(e) => setTradingExperience(e.target.value)}
                    className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none"
                  >
                    <option value="">اختر مستوى الخبرة...</option>
                    <option value="مبتدئ (أقل من سنة)">مبتدئ (أقل من سنة)</option>
                    <option value="متوسط (1 - 3 سنوات)">متوسط (1 - 3 سنوات)</option>
                    <option value="محترف (3 - 7 سنوات)">محترف (3 - 7 سنوات)</option>
                    <option value="خبير أسواق (8+ سنوات)">خبير أسواق (8+ سنوات)</option>
                  </select>
                ) : (
                  <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-bold text-[#F5F6F8]">
                    {tradingExperience || 'غير مضاف'}
                  </div>
                )}
              </div>

              {/* Favorite Markets */}
              <div className="space-y-1.5">
                <label className="text-[#8A8F99] font-bold block">الأسواق المفضلة:</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={favoriteMarketsInput}
                    onChange={(e) => setFavoriteMarketsInput(e.target.value)}
                    className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none"
                    placeholder="الذهب، البيتكوين، النفط، الفوركس"
                  />
                ) : (
                  <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-bold text-[#F5F6F8] flex flex-wrap gap-1.5">
                    {user.favoriteMarkets && user.favoriteMarkets.length > 0 ? (
                      user.favoriteMarkets.map((mk, idx) => (
                        <span key={idx} className="px-2.5 py-0.5 rounded-lg bg-[#17171D] border border-white/10 text-[#D4D7DE] text-[11px]">
                          {mk}
                        </span>
                      ))
                    ) : (
                      <span className="text-[#8A8F99] font-normal">غير مضاف</span>
                    )}
                  </div>
                )}
              </div>

              {/* Language Preference */}
              <div className="space-y-1.5">
                <label className="text-[#8A8F99] font-bold block">لغة النظام المفضلة:</label>
                {isEditing ? (
                  <select
                    value={language}
                    onChange={(e) => setLanguageState(e.target.value)}
                    className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none"
                  >
                    <option value="ar">العربية (Arabic)</option>
                    <option value="en">English</option>
                  </select>
                ) : (
                  <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-bold text-[#F5F6F8]">
                    {language === 'en' ? 'English' : 'العربية'}
                  </div>
                )}
              </div>

              {/* Timezone Preference */}
              <div className="space-y-1.5">
                <label className="text-[#8A8F99] font-bold block">المنطقة الزمنية (Timezone):</label>
                {isEditing ? (
                  <select
                    value={timezone}
                    onChange={(e) => setTimezoneState(e.target.value)}
                    className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none font-mono"
                  >
                    {timezone && !TIMEZONE_OPTIONS.some((t) => t.value === timezone) && (
                      <option value={timezone}>{timezone}</option>
                    )}
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-mono text-[#D4D7DE]">
                    {timezone || 'غير مضاف'}
                  </div>
                )}
              </div>

            </div>

            {/* Social Media Section Heading */}
            <div className="pt-6 border-t border-[#22222A]">
              <h4 className="text-sm font-black text-[#F5F6F8] mb-4 flex items-center gap-2">
                <Share2 className="w-4 h-4 text-[#D4D7DE]" />
                <span>حسابات التواصل الاجتماعي والموقع الإلكتروني</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                
                {/* Website */}
                <div className="space-y-1.5">
                  <label className="text-[#8A8F99] font-bold flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span>الموقع الإلكتروني:</span>
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none font-mono"
                      placeholder="https://yourwebsite.com"
                    />
                  ) : (
                    website ? (
                      <a
                        href={website.startsWith('http') ? website : `https://${website}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-mono text-[#D4D7DE] hover:underline block truncate"
                      >
                        {website}
                      </a>
                    ) : (
                      <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#8A8F99]">
                        غير مضاف
                      </div>
                    )
                  )}
                </div>

                {/* Facebook */}
                <div className="space-y-1.5">
                  <label className="text-[#8A8F99] font-bold flex items-center gap-1.5">
                    <Facebook className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span>Facebook:</span>
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={facebook}
                      onChange={(e) => setFacebook(e.target.value)}
                      className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none font-mono"
                      placeholder="https://facebook.com/username"
                    />
                  ) : (
                    <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-mono text-[#D4D7DE] truncate">
                      {facebook || 'غير مضاف'}
                    </div>
                  )}
                </div>

                {/* Instagram */}
                <div className="space-y-1.5">
                  <label className="text-[#8A8F99] font-bold flex items-center gap-1.5">
                    <Instagram className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span>Instagram:</span>
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={instagram}
                      onChange={(e) => setInstagram(e.target.value)}
                      className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none font-mono"
                      placeholder="https://instagram.com/username"
                    />
                  ) : (
                    <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-mono text-[#D4D7DE] truncate">
                      {instagram || 'غير مضاف'}
                    </div>
                  )}
                </div>

                {/* X / Twitter */}
                <div className="space-y-1.5">
                  <label className="text-[#8A8F99] font-bold flex items-center gap-1.5">
                    <Twitter className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span>X (Twitter):</span>
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={twitter}
                      onChange={(e) => setTwitter(e.target.value)}
                      className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none font-mono"
                      placeholder="https://x.com/username"
                    />
                  ) : (
                    <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-mono text-[#D4D7DE] truncate">
                      {twitter || 'غير مضاف'}
                    </div>
                  )}
                </div>

                {/* Telegram */}
                <div className="space-y-1.5">
                  <label className="text-[#8A8F99] font-bold flex items-center gap-1.5">
                    <Send className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span>Telegram:</span>
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={telegram}
                      onChange={(e) => setTelegram(e.target.value)}
                      className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none font-mono"
                      placeholder="https://t.me/username"
                    />
                  ) : (
                    <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-mono text-[#D4D7DE] truncate">
                      {telegram || 'غير مضاف'}
                    </div>
                  )}
                </div>

                {/* LinkedIn */}
                <div className="space-y-1.5">
                  <label className="text-[#8A8F99] font-bold flex items-center gap-1.5">
                    <Linkedin className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span>LinkedIn:</span>
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={linkedin}
                      onChange={(e) => setLinkedin(e.target.value)}
                      className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none font-mono"
                      placeholder="https://linkedin.com/in/username"
                    />
                  ) : (
                    <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-mono text-[#D4D7DE] truncate">
                      {linkedin || 'غير مضاف'}
                    </div>
                  )}
                </div>

                {/* YouTube */}
                <div className="space-y-1.5">
                  <label className="text-[#8A8F99] font-bold flex items-center gap-1.5">
                    <Youtube className="w-3.5 h-3.5 text-[#B0B5BF]" />
                    <span>YouTube:</span>
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={youtube}
                      onChange={(e) => setYoutube(e.target.value)}
                      className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none font-mono"
                      placeholder="https://youtube.com/@channel"
                    />
                  ) : (
                    <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-mono text-[#D4D7DE] truncate">
                      {youtube || 'غير مضاف'}
                    </div>
                  )}
                </div>

                {/* TikTok */}
                <div className="space-y-1.5">
                  <label className="text-[#8A8F99] font-bold flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span>TikTok:</span>
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={tiktok}
                      onChange={(e) => setTiktok(e.target.value)}
                      className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none font-mono"
                      placeholder="https://tiktok.com/@username"
                    />
                  ) : (
                    <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-mono text-[#D4D7DE] truncate">
                      {tiktok || 'غير مضاف'}
                    </div>
                  )}
                </div>

                {/* GitHub */}
                <div className="space-y-1.5">
                  <label className="text-[#8A8F99] font-bold flex items-center gap-1.5">
                    <Github className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span>GitHub:</span>
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={github}
                      onChange={(e) => setGithub(e.target.value)}
                      className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none font-mono"
                      placeholder="https://github.com/username"
                    />
                  ) : (
                    <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-mono text-[#D4D7DE] truncate">
                      {github || 'غير مضاف'}
                    </div>
                  )}
                </div>

                {/* Discord */}
                <div className="space-y-1.5">
                  <label className="text-[#8A8F99] font-bold flex items-center gap-1.5">
                    <MessageCircle className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span>Discord:</span>
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={discord}
                      onChange={(e) => setDiscord(e.target.value)}
                      className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none font-mono"
                      placeholder="username#0000 أو رابط السيرفر"
                    />
                  ) : (
                    <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-mono text-[#D4D7DE] truncate">
                      {discord || 'غير مضاف'}
                    </div>
                  )}
                </div>

                {/* WhatsApp */}
                <div className="space-y-1.5">
                  <label className="text-[#8A8F99] font-bold flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span>WhatsApp:</span>
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      className="w-full p-3 rounded-2xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none font-mono"
                      placeholder="+966500000000"
                    />
                  ) : (
                    <div className="p-3 rounded-2xl bg-[#070709] border border-[#22222A] font-mono text-[#D4D7DE] truncate">
                      {whatsapp || 'غير مضاف'}
                    </div>
                  )}
                </div>

              </div>
            </div>

            {/* Save Button Action */}
            {isEditing && (
              <button
                type="button"
                onClick={handleSave}
                disabled={!isDirty || isSaving}
                className={`w-full py-4 rounded-2xl font-black text-xs shadow-xl transition flex items-center justify-center gap-2 cursor-pointer active:scale-95 ${
                  isDirty && !isSaving
                    ? 'bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506]'
                    : 'bg-[#22222A] text-[#8A8F99] cursor-not-allowed opacity-60'
                }`}
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'جاري الحفظ...' : isDirty ? 'حفظ التغييرات وتحديث الملف الشخصي' : 'لا توجد تغييرات معلقة'}</span>
              </button>
            )}

            {/* Security & Change Password Section */}
            <div className="bg-[#0B0B0F] rounded-3xl p-6 border border-[#22222A] space-y-4 shadow-xl">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-black text-[#D4D7DE] uppercase tracking-wider flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#D4D7DE]" />
                  <span>الأمان وتغيير كلمة المرور</span>
                </h4>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35">
                  {user.authProvider ? `متصل: ${user.authProvider}` : 'جلسة مؤمنة'}
                </span>
              </div>

              {passwordStatus && (
                <div
                  className={`p-3 rounded-xl text-xs font-bold border ${
                    passwordStatus.ok
                      ? 'bg-[#111115] border-[#C9A24B]/40 text-[#F5F6F8]'
                      : 'bg-[#141418] border-white/20 text-[#B0B5BF]'
                  }`}
                >
                  {passwordStatus.text}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <input
                  type="password"
                  value={currentPassInput}
                  onChange={(e) => setCurrentPassInput(e.target.value)}
                  placeholder="كلمة المرور الحالية"
                  className="p-3 rounded-xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#D4D7DE] outline-none"
                />
                <input
                  type="password"
                  value={newPassInput}
                  onChange={(e) => setNewPassInput(e.target.value)}
                  placeholder="كلمة المرور الجديدة (8+ أحرف)"
                  className="p-3 rounded-xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#D4D7DE] outline-none"
                />
                <input
                  type="password"
                  value={confirmPassInput}
                  onChange={(e) => setConfirmPassInput(e.target.value)}
                  placeholder="تأكيد كلمة المرور"
                  className="p-3 rounded-xl bg-[#070709] border border-[#22222A] text-[#F5F6F8] focus:border-[#D4D7DE] outline-none"
                />
              </div>

              <button
                type="button"
                disabled={isUpdatingPass}
                onClick={async () => {
                  setPasswordStatus(null);
                  if (newPassInput.length < 8) {
                    setPasswordStatus({ ok: false, text: 'كلمة المرور الجديدة يجب أن لا تقل عن 8 خانات.' });
                    return;
                  }
                  if (newPassInput !== confirmPassInput) {
                    setPasswordStatus({ ok: false, text: 'كلمتا المرور غير متطابقتين.' });
                    return;
                  }
                  setIsUpdatingPass(true);
                  const res = await authService.changePassword(currentPassInput, newPassInput);
                  setIsUpdatingPass(false);
                  setPasswordStatus({ ok: res.success, text: res.message });
                  if (res.success) {
                    setCurrentPassInput('');
                    setNewPassInput('');
                    setConfirmPassInput('');
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/25 text-[#D4D7DE] hover:bg-white/5 font-black text-xs transition cursor-pointer disabled:opacity-50"
              >
                {isUpdatingPass ? 'جاري التحديث...' : 'تحديث كلمة المرور'}
              </button>
            </div>

            {/* Danger Zone: Permanent Account Deletion (Google Play & App Store Compliance) */}
            <div className="pt-6 border-t border-red-500/20 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h4 className="text-xs font-black text-red-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Trash2 className="w-4 h-4 text-red-400" />
                    <span>حذف الحساب نهائياً</span>
                  </h4>
                  <p className="text-[11px] text-[#8A8F99] leading-relaxed">
                    يمسح هذا الإجراء حسابك في Firebase Authentication، وملفك الشخصي، ومحافظك، وتنبيهاتك، وجلساتك بشكل نهائي لا يمكن التراجع عنه.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowDeletePanel((prev) => !prev);
                    setDeleteStatus(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/35 text-red-300 font-black text-xs transition cursor-pointer shrink-0 flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{showDeletePanel ? 'إغلاق نموذج الحذف' : 'حذف الحساب'}</span>
                </button>
              </div>

              {showDeletePanel && (
                <div className="p-5 rounded-2xl bg-[#070709] border border-red-500/35 space-y-4">
                  <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 text-[11px] text-red-200 leading-relaxed flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-black text-red-300">تحذير: هذه العملية نهائية ولا يمكن استرجاع الحساب بعدها.</p>
                      <p>
                        سيتم حذف حساب المصادقة، بيانات الملف الشخصي، المحافظ، التنبيهات، الإعدادات، وإلغاء جميع الجلسات فوراً. السجلات المالية أو الفواتير التي يُلزم القانون بالاحتفاظ بها يتم فصلها وإخفاء الهوية عنها فقط دون حذفها محاسبياً.
                      </p>
                    </div>
                  </div>

                  {deleteStatus && (
                    <div
                      className={`p-3 rounded-xl text-xs font-bold border ${
                        deleteStatus.ok
                          ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                          : 'bg-red-500/10 border-red-500/35 text-red-300'
                      }`}
                    >
                      <p>{deleteStatus.text}</p>
                      {deleteStatus.requestId && (
                        <p className="mt-1 font-mono text-[11px]">رقم المرجع: {deleteStatus.requestId}</p>
                      )}
                    </div>
                  )}

                  {!isGoogleOnlyAccount && (
                    <div>
                      <label className="block text-[11px] font-bold text-[#D4D7DE] mb-1.5 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-[#C9A24B]" />
                        <span>أدخل كلمة المرور الحالية لتأكيد هويتك:</span>
                      </label>
                      <input
                        type="password"
                        value={deletePassword}
                        onChange={(e) => setDeletePassword(e.target.value)}
                        placeholder="كلمة المرور الحالية"
                        className="w-full p-3 rounded-xl bg-[#0B0B0F] border border-[#22222A] text-xs text-[#F5F6F8] focus:border-red-400 outline-none"
                      />
                    </div>
                  )}

                  {isGoogleOnlyAccount && (
                    <div className="p-3 rounded-xl bg-[#0B0B0F] border border-white/10 text-[11px] text-[#B0B5BF]">
                      حسابك مسجّل عبر <strong className="text-[#F5F6F8]">Google</strong>؛ عند الضغط على تأكيد الحذف سيُطلب منك إعادة التحقق عبر حساب Google لضمان أمان العملية.
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-bold text-[#D4D7DE] mb-1.5">
                      سبب الحذف (اختياري):
                    </label>
                    <select
                      value={deleteReason}
                      onChange={(e) => setDeleteReason(e.target.value)}
                      className="w-full p-3 rounded-xl bg-[#0B0B0F] border border-[#22222A] text-xs text-[#F5F6F8] outline-none"
                    >
                      <option value="">اختر السبب (اختياري)...</option>
                      <option value="privacy">مخاوف تتعلق بالخصوصية</option>
                      <option value="not_needed">لم أعد بحاجة للخدمة</option>
                      <option value="duplicate">لدي حساب آخر</option>
                      <option value="other">أسباب أخرى</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#D4D7DE] mb-1.5">
                      اكتب كلمة <strong className="text-[#F5F6F8]">حذف</strong> أو <strong className="text-[#F5F6F8]">DELETE</strong> للتأكيد:
                    </label>
                    <input
                      type="text"
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder="حذف"
                      className="w-full p-3 rounded-xl bg-[#0B0B0F] border border-[#22222A] text-xs font-bold text-[#F5F6F8] focus:border-red-400 outline-none"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-[11px] text-[#B0B5BF] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={deleteAcknowledged}
                      onChange={(e) => setDeleteAcknowledged(e.target.checked)}
                      className="mt-0.5 accent-red-500"
                    />
                    <span>أقر بأن حذف الحساب نهائي وسيؤدي إلى مسح بياناتي الشخصية وجلساتي دون إمكانية التراجع.</span>
                  </label>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={isDeletingAccount}
                      onClick={async () => {
                        setDeleteStatus(null);
                        if (!deleteAcknowledged) {
                          setDeleteStatus({ ok: false, text: 'يرجى تأكيد فهمك بأن عملية الحذف نهائية.' });
                          return;
                        }
                        if (!isGoogleOnlyAccount && !deletePassword.trim()) {
                          setDeleteStatus({ ok: false, text: 'يرجى إدخال كلمة المرور الحالية لتأكيد هويتك.' });
                          return;
                        }
                        if (
                          deleteConfirmText.trim().toLowerCase() !== 'delete' &&
                          deleteConfirmText.trim() !== 'حذف'
                        ) {
                          setDeleteStatus({ ok: false, text: 'يرجى كتابة كلمة "حذف" أو "DELETE" في خانة التأكيد.' });
                          return;
                        }
                        setIsDeletingAccount(true);
                        const res = await authService.deleteOwnAccount({
                          password: deletePassword || undefined,
                          confirmationText: deleteConfirmText,
                          reason: deleteReason || undefined,
                          source: 'in_app',
                          reauthMethod: isGoogleOnlyAccount ? 'google' : 'password',
                        });
                        setIsDeletingAccount(false);
                        setDeleteStatus({ ok: res.success, text: res.message, requestId: res.requestId });
                        if (res.success && typeof window !== 'undefined') {
                          setTimeout(() => {
                            window.location.href = '/';
                          }, 1200);
                        }
                      }}
                      className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs transition cursor-pointer disabled:opacity-50 flex items-center gap-2"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>
                        {isDeletingAccount
                          ? 'جاري التحقق وحذف الحساب نهائياً...'
                          : isGoogleOnlyAccount
                          ? 'تأكيد عبر Google وحذف الحساب نهائياً'
                          : 'تأكيد حذف الحساب نهائياً'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={isDeletingAccount}
                      onClick={() => {
                        setShowDeletePanel(false);
                        setDeletePassword('');
                        setDeleteConfirmText('');
                        setDeleteAcknowledged(false);
                        setDeleteStatus(null);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#0B0B0F] border border-white/15 text-[#B0B5BF] hover:text-[#F5F6F8] font-bold text-xs cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                </div>
              )}
            </div>

          </div>

        </div>

        {/* Right Column: Activity, Stats & Badges */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Stats Card */}
          <div className="bg-[#0B0B0F] rounded-3xl p-6 border border-[#22222A] space-y-4 shadow-xl">
            <h4 className="text-xs font-black text-[#D4D7DE] uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#D4D7DE]" />
              <span>إحصائيات تفاعل الحساب</span>
            </h4>
            
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#070709] border border-[#22222A] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 text-[#D4D7DE]" />
                  <span className="font-bold text-[#D4D7DE]">المتابعون</span>
                </div>
                <span className="font-black text-[#F5F6F8] font-mono text-sm">{user.followersCount || 0}</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#070709] border border-white/15 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <MessageSquare className="w-4 h-4 text-[#D4D7DE]" />
                  <span className="font-bold text-[#D4D7DE]">المنشورات والردود</span>
                </div>
                <span className="font-black text-[#F5F6F8] font-mono text-sm">{(user.postsCount || 0) + (user.commentsCount || 0)}</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#070709] border border-white/15 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ThumbsUp className="w-4 h-4 text-[#D4D7DE]" />
                  <span className="font-bold text-[#D4D7DE]">الإعجابات المحصلة</span>
                </div>
                <span className="font-black text-[#F5F6F8] font-mono text-sm">{user.likesCount || 0}</span>
              </div>
            </div>
          </div>

          {/* Membership Tier Card */}
          <div className="bg-[#0B0B0F] rounded-3xl p-6 border border-white/15 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#F5F6F8]">عضوية الحساب</span>
              <span className="px-3 py-1 rounded-full bg-[#111115] text-[#D4D7DE] font-black text-xs border border-white/15">
                {user.membershipPlan && !/^(super[\s_-]*admin|admin)$/i.test(user.membershipPlan.trim())
                  ? user.membershipPlan
                  : 'عضو مفعّل'}
              </span>
            </div>
            <p className="text-xs text-[#8A8F99] leading-relaxed">
              تتيح لك عضويتك الوصول الكامل للتحليلات المباشرة وإشارات الذكاء الاصطناعي على مدار الساعة.
            </p>
          </div>

        </div>

      </div>

    </div>
  );
};
