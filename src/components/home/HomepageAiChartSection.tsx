import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Upload,
  Coins,
  ArrowUpLeft,
  ArrowUpRight,
  CheckCircle2,
  ShieldCheck,
  Image as ImageIcon,
  X,
  BarChart3,
  Zap,
  Lock,
} from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { authService } from '../../services/authService';
import { chartAnalystService } from '../../services/chartAnalystService';
import { UserAnalystUsage } from '../../types/chartAnalyst';

interface HomepageAiChartSectionProps {
  onStartWithFile: (file: File | null) => void;
  onOpenFullAnalyzer: () => void;
  onOpenBuyTokens: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenTechnicalAnalysis?: () => void;
}

export const HomepageAiChartSection: React.FC<HomepageAiChartSectionProps> = ({
  onStartWithFile,
  onOpenFullAnalyzer,
  onOpenBuyTokens,
  onOpenAuth,
  onOpenTechnicalAnalysis,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';

  const [usage, setUsage] = useState<UserAnalystUsage>(() => chartAnalystService.getUserUsage());
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => authService.isLoggedIn());
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const settings = chartAnalystService.getSettings();
  const costPerAnalysis = settings.creditsPerAnalysis || 1;
  const welcomeGiftTokens = settings.welcomeGiftCredits || 5;

  useEffect(() => {
    const syncState = () => {
      const loggedIn = authService.isLoggedIn();
      setIsLoggedIn(loggedIn);
      setUsage(chartAnalystService.getUserUsage());
    };
    syncState();

    const user = authService.getCurrentUser();
    if (user?.id) {
      void chartAnalystService.refreshUserTokenBalance(user.id, user.email).then((fresh) => {
        if (fresh) setUsage(fresh);
      });
    }

    const unsubChart = chartAnalystService.subscribe(syncState);
    const unsubAuth = authService.subscribe(syncState);
    return () => {
      unsubChart();
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleSelectFile = (file: File | null | undefined) => {
    setFileError(null);
    if (!file) return;

    const maxMb = settings.maxImageSizeMb || 10;
    const sizeMb = file.size / (1024 * 1024);
    if (sizeMb > maxMb) {
      setFileError(
        isAr
          ? `حجم الصورة (${sizeMb.toFixed(1)} MB) أكبر من الحد الأقصى (${maxMb} MB).`
          : `Image size (${sizeMb.toFixed(1)} MB) exceeds the ${maxMb} MB limit.`
      );
      return;
    }

    const mime = (file.type || '').toLowerCase();
    const extOk = /\.(png|jpe?g|webp)$/i.test(file.name || '');
    const mimeOk = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(mime) || (!mime && extOk);
    if (!mimeOk) {
      setFileError(
        isAr
          ? 'صيغة غير مدعومة — يرجى رفع صورة PNG أو JPG أو WEBP فقط.'
          : 'Unsupported file format. Please upload a PNG, JPG, or WEBP chart image.'
      );
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const clearSelectedFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setFileError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) handleSelectFile(dropped);
  };

  const handleLaunchAnalysis = () => {
    onStartWithFile(selectedFile);
  };

  const currentBalance = isLoggedIn ? usage.creditsBalance : 0;
  const hasEnoughTokens = !isLoggedIn || usage.hasUnlimitedCoins || currentBalance >= costPerAnalysis;
  const ArrowIcon = isAr ? ArrowUpLeft : ArrowUpRight;

  const steps = isAr
    ? [
        {
          num: '01',
          title: 'ارفع صورة الشارت',
          desc: 'التقط صورة لشارت الذهب (XAU/USD) أو أي سوق من TradingView أو هاتفك.',
        },
        {
          num: '02',
          title: 'تحليل ذكي فوري',
          desc: 'يفحص الذكاء الاصطناعي الاتجاه، الدعوم والمقاومات، ومناطق السيولة.',
        },
        {
          num: '03',
          title: 'قرار واضح ومنظم',
          desc: 'استلم نقاط الدخول المحتملة، الأهداف، ووقف الخسارة وتقييم المخاطرة.',
        },
      ]
    : [
        {
          num: '01',
          title: 'Upload Chart Image',
          desc: 'Drop a screenshot of XAU/USD or any market chart from TradingView or mobile.',
        },
        {
          num: '02',
          title: 'Instant AI Inspection',
          desc: 'Our engine analyzes market structure, trend bias, key zones, and momentum.',
        },
        {
          num: '03',
          title: 'Actionable Structured Report',
          desc: 'Receive entry zones, targets, stop-loss placement, and risk/reward clarity.',
        },
      ];

  return (
    <section
      id="homepage-ai-chart-analyzer"
      dir={isAr ? 'rtl' : 'ltr'}
      aria-labelledby="homepage-ai-chart-heading"
      className="goldprice-panel rounded-3xl p-4 sm:p-6 lg:p-8 border border-[#C9A24B]/30 relative overflow-hidden"
    >
      {/* Subtle decorative corner tint */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -end-24 w-64 h-64 rounded-full bg-[#C9A24B]/10 blur-3xl"
      />

      <div className="relative z-10 space-y-6">
        {/* Top Row: Marketing Headline + Token Balance & Cost Card */}
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/40 text-xs font-extrabold text-[#C9A24B]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'محلل الشارت بالذكاء الاصطناعي · AI Chart Analyzer' : 'AI Chart Analyzer · Live Market Intelligence'}</span>
            </div>

            <h2
              id="homepage-ai-chart-heading"
              className="text-xl sm:text-2xl lg:text-3xl font-black text-[#F5F6F8] leading-tight"
            >
              {isAr
                ? 'عايز تشتري أو تبيع دهب؟ حلّل السوق دلوقتي مجاناً'
                : 'Want to buy or sell gold? Analyze the market right now for free'}
            </h2>

            <p className="text-xs sm:text-sm text-[#C8CBD2] leading-relaxed">
              {isAr
                ? 'ارفع صورة الشارت واحصل خلال ثوانٍ على قراءة فنية احترافية للاتجاه ومناطق الدعم والمقاومة وإدارة المخاطر — مع 5 توكنز ترحيبية مجانية لكل حساب جديد.'
                : 'Upload any chart screenshot for an institutional technical breakdown of trend structure, support/resistance, and risk management — including 5 free welcome tokens for new accounts.'}
            </p>
          </div>

          {/* Live Token Balance & Pre-Execution Cost Box */}
          <div className="shrink-0 w-full lg:w-auto lg:min-w-[290px] rounded-2xl bg-[#111115] border border-white/12 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-[#17171D] border border-[#C9A24B]/40 flex items-center justify-center shrink-0">
                  <Coins className="w-4 h-4 text-[#C9A24B]" />
                </div>
                <div>
                  <div className="text-[11px] font-bold text-[#8A8F99]">
                    {isAr ? 'رصيد التوكنز المتاح' : 'Available AI Tokens'}
                  </div>
                  <div className="text-lg font-black text-[#F5F6F8] font-mono leading-tight">
                    {isLoggedIn ? (
                      usage.hasUnlimitedCoins ? (
                        <span className="text-[#C9A24B]">{isAr ? '∞ غير محدود' : '∞ Unlimited'}</span>
                      ) : (
                        <>
                          {currentBalance.toLocaleString('en-US')}{' '}
                          <span className="text-xs font-bold text-[#C9A24B]">
                            {isAr ? 'توكن' : 'Tokens'}
                          </span>
                        </>
                      )
                    ) : (
                      <span className="text-sm font-black text-[#C9A24B]">
                        {isAr ? `${welcomeGiftTokens} توكنز مجانية عند التسجيل` : `${welcomeGiftTokens} Free Tokens on Sign Up`}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {!isLoggedIn ? (
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="px-3 py-1.5 rounded-xl text-[11px] font-extrabold bg-[#17171D] hover:bg-white/10 text-[#F5F6F8] border border-[#C9A24B]/45 transition cursor-pointer whitespace-nowrap"
                >
                  {isAr ? 'حساب مجاني' : 'Free Account'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenBuyTokens}
                  className="px-3 py-1.5 rounded-xl text-[11px] font-extrabold bg-[#17171D] hover:bg-white/10 text-[#C9A24B] border border-[#C9A24B]/45 transition cursor-pointer whitespace-nowrap"
                >
                  {isAr ? '+ شحن' : '+ Top Up'}
                </button>
              )}
            </div>

            <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#D4D7DE]">
                <Zap className="w-3.5 h-3.5 text-[#C9A24B] shrink-0" />
                {isAr
                  ? `تكلفة التحليل: ${costPerAnalysis} توكن فقط`
                  : `Analysis cost: ${costPerAnalysis} Token`}
              </span>
              <span className="inline-flex items-center gap-1 text-[#8A8F99] font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                {isAr ? '0 خصم عند الفشل' : '0 deducted on error'}
              </span>
            </div>
          </div>
        </div>

        {/* Main 2-Column Interactive Workspace: Dropzone (Left/Start) + 3-Step Guide & CTAs (Right/End) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Interactive Chart Upload Dropzone */}
          <div className="lg:col-span-7 flex flex-col">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={() => !selectedFile && fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !selectedFile) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              aria-label={isAr ? 'منطقة رفع صورة الشارت للتحليل بالذكاء الاصطناعي' : 'Chart image upload dropzone for AI analysis'}
              className={`flex-1 min-h-[210px] rounded-2xl border-2 border-dashed p-5 flex flex-col items-center justify-center text-center transition-all ${
                selectedFile
                  ? 'border-[#C9A24B] bg-[#111115]'
                  : isDragOver
                  ? 'border-[#C9A24B] bg-[#17171D] cursor-pointer'
                  : 'border-white/15 hover:border-[#C9A24B]/60 bg-[#0B0B0E] cursor-pointer'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                className="hidden"
                data-testid="homepage-chart-file-input"
                onChange={(e) => handleSelectFile(e.target.files?.[0])}
              />

              {selectedFile && previewUrl ? (
                <div className="w-full space-y-3" onClick={(e) => e.stopPropagation()}>
                  <div className="relative rounded-xl overflow-hidden border border-white/12 bg-[#0A0A0D] max-h-48 flex items-center justify-center">
                    <img
                      src={previewUrl}
                      alt={selectedFile.name}
                      className="max-h-48 w-auto object-contain"
                    />
                    <button
                      type="button"
                      onClick={clearSelectedFile}
                      aria-label={isAr ? 'إزالة الصورة' : 'Remove image'}
                      className="absolute top-2 end-2 w-8 h-8 rounded-full bg-[#0B0B0E] border border-white/15 text-[#F5F6F8] hover:border-[#C9A24B] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="inline-flex items-center gap-2 min-w-0 text-[#F5F6F8] font-bold">
                      <ImageIcon className="w-4 h-4 text-[#C9A24B] shrink-0" />
                      <span className="truncate max-w-[220px] sm:max-w-xs">{selectedFile.name}</span>
                      <span className="text-[11px] font-mono text-[#8A8F99] shrink-0">
                        ({(selectedFile.size / 1024).toFixed(0)} KB)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-xs font-extrabold text-[#C9A24B] hover:underline cursor-pointer"
                    >
                      {isAr ? 'تغيير الصورة' : 'Change image'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 max-w-md">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-[#111115] border border-[#C9A24B]/40 flex items-center justify-center">
                    <Upload className="w-6 h-6 text-[#C9A24B]" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm sm:text-base font-black text-[#F5F6F8]">
                      {isAr ? 'اسحب صورة الشارت هنا أو اضغط لاختيار ملف' : 'Drag & drop your chart screenshot or click to browse'}
                    </p>
                    <p className="text-xs text-[#8A8F99]">
                      {isAr
                        ? 'يدعم PNG, JPG, WEBP حتى 10MB — مثالي لشارت الذهب XAU/USD، الفضة، العملات والكريبتو'
                        : 'Supports PNG, JPG, WEBP up to 10MB — ideal for Gold XAU/USD, Silver, FX & Crypto'}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#111115] border border-white/15 text-xs font-extrabold text-[#F5F6F8]">
                    <ImageIcon className="w-4 h-4 text-[#C9A24B]" />
                    <span>{isAr ? 'اختيار صورة الشارت' : 'Choose Chart Image'}</span>
                  </div>
                </div>
              )}
            </div>

            {fileError && (
              <p className="mt-2 text-xs font-bold text-rose-500" role="alert">
                {fileError}
              </p>
            )}
          </div>

          {/* 3-Step Usage Guide & Action Buttons */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4 rounded-2xl bg-[#0B0B0E] border border-white/10 p-4 sm:p-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-black text-[#F5F6F8]">
                <BarChart3 className="w-4 h-4 text-[#C9A24B]" />
                <span>{isAr ? 'كيف يعمل التحليل في 3 خطوات؟' : 'How it works in 3 simple steps'}</span>
              </div>

              <div className="space-y-2.5">
                {steps.map((step) => (
                  <div
                    key={step.num}
                    className="flex items-start gap-3 p-2.5 rounded-xl bg-[#111115] border border-white/10"
                  >
                    <span className="px-2 py-0.5 rounded-lg bg-[#17171D] border border-[#C9A24B]/40 text-[11px] font-black font-mono text-[#C9A24B] shrink-0">
                      {step.num}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[#F5F6F8]">{step.title}</div>
                      <p className="text-[11px] text-[#8A8F99] leading-relaxed mt-0.5">
                        {step.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Primary & Secondary CTAs */}
            <div className="space-y-2.5 pt-2 border-t border-white/10">
              {!hasEnoughTokens && isLoggedIn && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#111115] border border-[#C9A24B]/45 text-[11px] font-bold text-[#D4D7DE]">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#C9A24B] shrink-0" />
                    {isAr ? 'رصيدك الحالي 0 توكن — اشحن للمتابعة.' : 'Your balance is 0 tokens — top up to analyze.'}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenBuyTokens}
                    className="text-[#C9A24B] font-black hover:underline cursor-pointer shrink-0"
                  >
                    {isAr ? 'شحن الآن' : 'Top Up'}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleLaunchAnalysis}
                className="w-full py-3 px-4 rounded-xl text-sm font-black text-[#070709] goldprice-btn-gold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  {selectedFile
                    ? isAr
                      ? 'ابدأ تحليل الشارت المرفوع الآن'
                      : 'Analyze Uploaded Chart Now'
                    : isAr
                    ? 'افتح محلل الشارت بالذكاء الاصطناعي'
                    : 'Launch AI Chart Analyzer'}
                </span>
                <ArrowIcon className="w-4 h-4 shrink-0" />
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onOpenFullAnalyzer}
                  className="py-2.5 px-3 rounded-xl text-xs font-extrabold bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] border border-white/12 hover:border-[#C9A24B]/50 flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#C9A24B] shrink-0" />
                  <span>{isAr ? 'نظام التحليل الكامل' : 'Full Analyzer'}</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenBuyTokens}
                  className="py-2.5 px-3 rounded-xl text-xs font-extrabold bg-[#111115] hover:bg-[#17171D] text-[#C9A24B] border border-[#C9A24B]/40 hover:border-[#C9A24B] flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Coins className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAr ? 'شحن التوكنز (AI Tokens)' : 'Buy AI Tokens'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
