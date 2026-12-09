import React, { useState, useEffect, useRef } from 'react';
import { FinancialYmylNotice } from '../common/FinancialYmylNotice';
import {
  UploadCloud,
  FileImage,
  Coins,
  Clock,
  CheckCircle2,
  AlertCircle,
  Download,
  Share2,
  Copy,
  RefreshCw,
  Eye,
  TrendingUp,
  TrendingDown,
  Minus,
  ShieldCheck,
  Target,
  Layers,
  X,
  Bookmark,
  Bell,
  Star,
  BarChart2,
  History,
  Check,
  Shield,
  Maximize2,
  Trash2,
  FileText,
  Calculator,
  GitBranch,
  Activity,
} from 'lucide-react';
import { chartAnalystService } from '../../services/chartAnalystService';
import { authService } from '../../services/authService';
import { GoldPriceLogo } from '../brand/GoldPriceLogo';
import { PremiumUpgradeBanner } from '../premium/PremiumUpgradeBanner';
import { UserAvatar } from '../UserAvatar';
import { formatEnglishNumber } from '../../utils/tokenFormatter';
import { exportAnalysisToPdf } from '../../utils/chartReportPdfExporter';
import { updateHeadMetaData } from '../../utils/seo';
import {
  analyzeUploadedChartLocally,
  extractChartFocusLevels,
  renderNativeCandlesToDataUrl,
  type LocalVisionClientMeta,
} from '../../utils/localChartVision';
import {
  AIAnalysisResult,
  AnalysisMode,
  UserAnalystUsage,
  AIAnalystSettings,
  PipelineStageResult,
  VerificationStatusType,
} from '../../types/chartAnalyst';
import { BeforeAfterSlider } from './BeforeAfterSlider';
import { InstitutionalChartCanvas } from './InstitutionalChartCanvas';
import { ChartAnnotator } from './ChartAnnotator';
import { AnalysisHistoryPage } from './AnalysisHistoryPage';
import { UserPerformanceDashboard } from './UserPerformanceDashboard';
import { ShareAnalysisModal } from './ShareAnalysisModal';
import { UserFeedbackModal } from './UserFeedbackModal';
import { NotificationsDrawer } from './NotificationsDrawer';
import { RewardedTokenCard } from '../ads/RewardedTokenCard';
import { admobService } from '../../services/admobService';
import { useLanguage } from '../../providers/AppConfigProvider';

interface ChartAnalystWorkspaceProps {
  onOpenBuyCoins?: () => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  initialFile?: File | null;
  onInitialFileConsumed?: () => void;
}

const DEFAULT_NINE_STAGES: { id: number; nameAr: string }[] = [
  { id: 1, nameAr: 'التحقق من وضع التحليل والمدخلات' },
  { id: 2, nameAr: 'التعرف المحلي / تهيئة شارت السوق الحي' },
  { id: 3, nameAr: 'جلب الشموع الحية متعددة الأطر الزمنية' },
  { id: 4, nameAr: 'حساب المؤشرات الكمية والهيكل السعري' },
  { id: 5, nameAr: 'كشف مناطق Smart Money Concepts (SMC)' },
  { id: 6, nameAr: 'بناء سيناريو الصفقة ومناطق الدخول' },
  { id: 7, nameAr: 'التحقق الحسابي الصارم من R:R والوقف' },
  { id: 8, nameAr: 'معايرة الثقة وجودة الإعداد وحداثة البيانات' },
  { id: 9, nameAr: 'إصدار التقرير المؤسسي والشارت المرسوم' },
];

const fmtPrice = (val: number | null | undefined) =>
  typeof val === 'number' && Number.isFinite(val)
    ? val.toLocaleString('en-US', { maximumFractionDigits: 4 })
    : 'غير محدد';

export const ChartAnalystWorkspace: React.FC<ChartAnalystWorkspaceProps> = ({
  onOpenBuyCoins,
  onOpenAuth,
  initialFile,
  onInitialFileConsumed,
}) => {
  const { language, dir } = useLanguage();
  const isAr = language === 'ar';
  const [settings, setSettings] = useState<AIAnalystSettings>(chartAnalystService.getSettings());
  const [usage, setUsage] = useState<UserAnalystUsage>(chartAnalystService.getUserUsage());
  const [recentHistory, setRecentHistory] = useState<AIAnalysisResult[]>(
    chartAnalystService.getAnalysisHistory()
  );
  const currentUser = authService.getCurrentUser();

  // Navigation Tabs
  const [mainView, setMainView] = useState<'workspace' | 'history' | 'analytics'>('workspace');

  // Mode, Upload & Controls State
  const [analysisMode, setAnalysisMode] = useState<AnalysisMode>('live_market');
  const [selectedImageBase64, setSelectedImageBase64] = useState<string | null>(null);
  const [imageFileName, setImageFileName] = useState<string>('');
  const [imageClientMeta, setImageClientMeta] = useState<any>(null);
  const [localVisionMeta, setLocalVisionMeta] = useState<LocalVisionClientMeta | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [manualMarketType, setManualMarketType] = useState<string>('AUTO');
  const [manualSymbol, setManualSymbol] = useState<string>('XAU/USD');
  const [customSymbolText, setCustomSymbolText] = useState<string>('');
  const [manualTimeframe, setManualTimeframe] = useState<string>('H1');

  // Confirmation Flow State (when chart has missing or low-confidence fields)
  const [pendingConfirmation, setPendingConfirmation] = useState<{
    message: string;
    detectedSymbol?: string | null;
    symbolConfidence?: number;
    symbolStatus?: string;
    detectedTimeframe?: string | null;
    timeframeConfidence?: number;
    timeframeStatus?: string;
    platformProfile?: string | null;
    platform?: string | null;
    platformConfidence?: number;
    brokerName?: string | null;
    currentPrice?: number | null;
    priceScale?: number[];
    chartDirection?: string | null;
    visibleIndicators?: Array<{ name: string; rawText: string; confidence: number }>;
    fieldsRequiringConfirmation?: Array<'symbol' | 'timeframe'>;
  } | null>(null);
  const [confirmSymbolInput, setConfirmSymbolInput] = useState<string>('');
  const [confirmTimeframeInput, setConfirmTimeframeInput] = useState<string>('');

  // Analysis Execution & Results State
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);
  const [analysisStepIndex, setAnalysisStepIndex] = useState(0);
  const [currentResult, setCurrentResult] = useState<AIAnalysisResult | null>(null);
  const [chartViewTab, setChartViewTab] = useState<'annotated' | 'compare' | 'original' | 'snapshot'>('annotated');
  const [copySuccess, setCopySuccess] = useState<string | null>(null);
  const [isSharedReadOnly, setIsSharedReadOnly] = useState<boolean>(false);

  // Risk & Position Size Calculator
  const [accountCapitalUsd, setAccountCapitalUsd] = useState<number>(10000);
  const [riskPercent, setRiskPercent] = useState<number>(1);

  // Outcome Tracking State
  const [showTrackerBar, setShowTrackerBar] = useState(false);
  const [checkingMarketOutcome, setCheckingMarketOutcome] = useState(false);
  const [outcomeFeedbackMsg, setOutcomeFeedbackMsg] = useState<string | null>(null);

  // Modals & Drawers
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const [shareAnalysis, setShareAnalysis] = useState<AIAnalysisResult | null>(null);
  const [feedbackAnalysis, setFeedbackAnalysis] = useState<AIAnalysisResult | null>(null);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [showZeroBalanceModal, setShowZeroBalanceModal] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const annotatedSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    updateHeadMetaData({
      title: 'محلل الشارت الذكي والمؤسسي (Quant Chart Analyst) | نبض الذهب مباشر',
      description: 'تحليل كمي ومؤسسي لشموع السوق وهياكل Smart Money (Order Blocks, FVG, BOS/CHoCH) مع حساب مستويات الدخول والوقف والأهداف.',
    });
    const user = authService.getCurrentUser();
    chartAnalystService.refreshUserTokenBalance(user?.id, user?.email);

    const urlParams = new URLSearchParams(window.location.search);
    const queryShareToken = urlParams.get('share');
    const pathMatch = window.location.pathname.match(/\/chart-analyst\/share\/([^/?#]+)/i);
    const shareToken = queryShareToken || (pathMatch ? decodeURIComponent(pathMatch[1]) : null);

    if (shareToken) {
      chartAnalystService.fetchSharedAnalysis(shareToken).then((sharedItem) => {
        if (sharedItem) {
          setCurrentResult(sharedItem);
          setIsSharedReadOnly(true);
          setMainView('workspace');
        }
      });
    }

    const unsub = chartAnalystService.subscribe(() => {
      setSettings(chartAnalystService.getSettings());
      setUsage(chartAnalystService.getUserUsage());
      setRecentHistory(chartAnalystService.getAnalysisHistory());
    });

    return () => {
      unsub();
    };
  }, []);

  useEffect(() => {
    admobService.setAnalysisInProgress(isAnalyzing);
    return () => admobService.setAnalysisInProgress(false);
  }, [isAnalyzing]);

  // Paste Image Support (Ctrl+V)
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (mainView !== 'workspace' || isAnalyzing) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i += 1) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) {
            handleFileChange(blob);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [mainView, isAnalyzing]);

  useEffect(() => {
    if (!initialFile) return;
    setMainView('workspace');
    setAnalysisMode('image_and_market');
    handleFileChange(initialFile);
    onInitialFileConsumed?.();
  }, [initialFile]);

  const handleFileChange = (file: File) => {
    setUploadError(null);
    setPendingConfirmation(null);

    const sizeMb = file.size / (1024 * 1024);
    const maxMb = settings.maxImageSizeMb || 10;
    if (sizeMb > maxMb) {
      setUploadError(
        `حجم الصورة يتجاوز الحد المسموح (${sizeMb.toFixed(1)} MB). الحد الأقصى هو ${maxMb} MB.`
      );
      return;
    }

    const allowed = settings.allowedFormats || ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    const mimeLower = (file.type || '').toLowerCase();
    const extAllowed = /\.(png|jpe?g|webp)$/i.test(file.name || '');
    const isMimeAllowed = allowed.includes(mimeLower) || (!mimeLower && extAllowed);
    if (!isMimeAllowed) {
      setUploadError('صيغة الملف غير مدعومة. الصيغ المقبولة فقط: PNG, JPG, JPEG, WEBP.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      if (!e.target?.result) return;
      const base64Str = e.target.result as string;

      const localInspection = await analyzeUploadedChartLocally(base64Str, file.name);
      if (!localInspection.isValidImage) {
        setUploadError(
          localInspection.localMeta.validationIssueAr ||
            `أبعاد الصورة صغيرة جداً (${localInspection.width}×${localInspection.height}). الحد الأدنى المطلوب هو 320×200 بكسل.`
        );
        return;
      }

      const clarityStatus: 'ممتازة' | 'متوسطة' | 'منخفضة' =
        localInspection.clarityStatus === 'high'
          ? 'ممتازة'
          : localInspection.clarityStatus === 'medium'
          ? 'متوسطة'
          : 'منخفضة';

      let hashHex = 'N/A';
      try {
        const arrayBuffer = await file.arrayBuffer();
        const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
        hashHex = Array.from(new Uint8Array(hashBuffer))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      } catch {
        hashHex = 'N/A';
      }

      const sizeKb = (file.size / 1024).toFixed(1);
      const formattedSize =
        file.size >= 1024 * 1024 ? `${(file.size / (1024 * 1024)).toFixed(2)} MB` : `${sizeKb} KB`;

      setSelectedImageBase64(base64Str);
      setImageFileName(file.name);
      setLocalVisionMeta(localInspection.localMeta);
      setIsSharedReadOnly(false);
      setImageClientMeta({
        originalWidth: localInspection.width,
        originalHeight: localInspection.height,
        originalDimensions: `${localInspection.width} × ${localInspection.height} px`,
        originalFileSizeBytes: file.size,
        originalFileSizeFormatted: formattedSize,
        mimeType: file.type || 'image/png',
        originalHash: hashHex,
        fileName: file.name,
        clarityStatus,
        contrastScore: localInspection.contrastScore,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleClearImage = () => {
    setSelectedImageBase64(null);
    setImageFileName('');
    setImageClientMeta(null);
    setLocalVisionMeta(null);
    setUploadError(null);
    setPendingConfirmation(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSwitchAnalysisMode = (mode: AnalysisMode) => {
    setAnalysisMode(mode);
    setUploadError(null);
    setPendingConfirmation(null);
    if (mode === 'live_market') {
      if (manualSymbol === 'AUTO') setManualSymbol('XAU/USD');
      if (manualTimeframe === 'AUTO') setManualTimeframe('H1');
    } else {
      setManualSymbol('AUTO');
      setManualTimeframe('AUTO');
    }
  };

  const handleStartAnalysis = async (
    confirmedByUser = false,
    explicitConfirmOverrides?: { symbol?: string; timeframe?: string }
  ) => {
    if (isAnalyzing) return;
    if (analysisMode === 'image_and_market' && !selectedImageBase64) return;

    const customSymTrimmed = customSymbolText.trim().toUpperCase();
    if (analysisMode === 'live_market' && manualSymbol === 'CUSTOM' && !customSymTrimmed) {
      setUploadError('يرجى إدخال رمز الأصل المالي المخصص (مثل ETH/USD أو AAPL) قبل بدء التحليل.');
      return;
    }

    if (confirmedByUser && analysisMode === 'image_and_market') {
      const candidateSym = (explicitConfirmOverrides?.symbol || '').trim();
      const candidateTf = (explicitConfirmOverrides?.timeframe || '').trim();
      if (!candidateSym || candidateSym === 'AUTO') {
        setUploadError('يرجى تحديد أو إدخال رمز الأصل المالي (مثل XAU/USD) لتأكيد الشارت.');
        return;
      }
      if (!candidateTf || candidateTf === 'AUTO') {
        setUploadError('يرجى اختيار الإطار الزمني (مثل M15 أو H1) لتأكيد الشارت.');
        return;
      }
    }

    if (!authService.isLoggedIn()) {
      if (onOpenAuth) onOpenAuth('login');
      else setUploadError('يرجى تسجيل الدخول أولاً لإجراء التحليل.');
      return;
    }

    const currentUser = authService.getCurrentUser();
    const isExempt = chartAnalystService.isExemptFromCoinDeduction(currentUser?.email);
    if (!isExempt && (usage.creditsBalance || 0) <= 0) {
      setShowZeroBalanceModal(true);
      return;
    }

    setUploadError(null);
    setIsAnalyzing(true);
    setAnalysisStepIndex(0);
    setPendingConfirmation(null);
    setOutcomeFeedbackMsg(null);
    setShowTrackerBar(false);

    const stepInterval = setInterval(() => {
      setAnalysisStepIndex((prev) => (prev < DEFAULT_NINE_STAGES.length - 1 ? prev + 1 : prev));
    }, 650);

    try {
      const effectiveSymbol = explicitConfirmOverrides?.symbol?.trim()
        ? explicitConfirmOverrides.symbol.trim().toUpperCase()
        : manualSymbol === 'CUSTOM'
        ? customSymTrimmed || undefined
        : manualSymbol !== 'AUTO'
        ? manualSymbol
        : analysisMode === 'live_market'
        ? 'XAU/USD'
        : undefined;

      const effectiveTimeframe = explicitConfirmOverrides?.timeframe?.trim()
        ? explicitConfirmOverrides.timeframe.trim()
        : manualTimeframe !== 'AUTO'
        ? manualTimeframe
        : analysisMode === 'live_market'
        ? 'H1'
        : undefined;

      const userOverrides = {
        manualMarketType: manualMarketType !== 'AUTO' ? manualMarketType : undefined,
        manualSymbol: effectiveSymbol,
        manualTimeframe: effectiveTimeframe,
        confirmedByUser: confirmedByUser || analysisMode === 'live_market',
      };

      const result = await chartAnalystService.analyzeChartImage(
        analysisMode === 'live_market' ? '' : selectedImageBase64,
        currentUser?.email,
        analysisMode === 'live_market' ? { analysisMode: 'live_market' } : imageClientMeta,
        {
          analysisMode,
          localVisionMeta: analysisMode === 'image_and_market' ? localVisionMeta || undefined : undefined,
          userOverrides,
        }
      );

      clearInterval(stepInterval);
      setAnalysisStepIndex(DEFAULT_NINE_STAGES.length - 1);
      setIsAnalyzing(false);

      if (result.needsConfirmation) {
        const dp = result.detectedPartial || {};
        const preSym = dp.symbol && dp.symbol !== 'AUTO' ? String(dp.symbol) : '';
        const preTf = dp.timeframe && dp.timeframe !== 'AUTO' ? String(dp.timeframe) : '';

        setConfirmSymbolInput(preSym);
        setConfirmTimeframeInput(preTf);

        if (preSym && manualSymbol === 'AUTO') {
          setCustomSymbolText(preSym);
          setManualSymbol('CUSTOM');
        }
        if (preTf && manualTimeframe === 'AUTO') {
          setManualTimeframe(preTf);
        }
        setPendingConfirmation({
          message:
            result.unreadableReasonAr ||
            'يرجى مراجعة وتأكيد الحقول غير الواضحة في الصورة قبل متابعة التحليل الكمي (0 توكن مخصوم).',
          detectedSymbol: dp.symbol || null,
          symbolConfidence: dp.symbolConfidence,
          symbolStatus: dp.symbolStatus,
          detectedTimeframe: dp.timeframe || null,
          timeframeConfidence: dp.timeframeConfidence,
          timeframeStatus: dp.timeframeStatus,
          platformProfile: dp.platformProfile || null,
          platform: dp.platform || null,
          platformConfidence: dp.platformConfidence,
          brokerName: dp.brokerName || null,
          currentPrice: dp.currentPrice ?? null,
          priceScale: dp.priceScale || [],
          chartDirection: dp.chartDirection || null,
          visibleIndicators: dp.visibleIndicators || [],
          fieldsRequiringConfirmation: dp.fieldsRequiringConfirmation || ['symbol', 'timeframe'],
        });
        return;
      }

      setCurrentResult(result);
      setIsSharedReadOnly(false);
      setChartViewTab('annotated');
    } catch (err: any) {
      clearInterval(stepInterval);
      setIsAnalyzing(false);
      setUploadError(err?.message || 'حدث خطأ أثناء معالجة التحليل (لم يتم خصم أي توكن).');
    }
  };

  const activeTradeSetup = currentResult?.tradeSetupDetails || (currentResult as any)?.tradeSetup;
  const activeMtf = currentResult?.mtfAnalysis || (currentResult as any)?.multiTimeframe;
  const activeSmcElements = currentResult?.smcAnalysis?.elements || [];
  const activeIndicators = currentResult?.indicatorsList || (currentResult as any)?.indicators || [];
  const activeFreshness = currentResult?.dataFreshness;

  const mtfAvailableFrames = (activeMtf?.frames || []).filter(
    (f: any) => f && f.available !== false && f.trend !== 'unavailable'
  );
  const mtfAlignedFrames = mtfAvailableFrames.filter(
    (f: any) => (f.trend || f.bias) === currentResult?.trend
  );
  const mtfAlignmentPct =
    mtfAvailableFrames.length > 0
      ? Math.round((mtfAlignedFrames.length / mtfAvailableFrames.length) * 100)
      : null;

  const handleLoadDemoShowcase = async () => {
    if (isLoadingDemo || isAnalyzing) return;
    setIsLoadingDemo(true);
    setUploadError(null);
    setPendingConfirmation(null);
    try {
      const res = await fetch('/api/chart-analyst/demo-showcase');
      const json = await res.json();
      if (!res.ok || !json.success || !json.analysis) {
        setUploadError(json.error || 'تعذر تحميل المعاينة الاستعراضية الحية حالياً.');
        return;
      }
      const demoAnalysis: AIAnalysisResult = { ...json.analysis };
      if (Array.isArray(demoAnalysis.ohlcvCandles) && demoAnalysis.ohlcvCandles.length >= 2) {
        const cleanBase = renderNativeCandlesToDataUrl(demoAnalysis.ohlcvCandles, {
          symbol: demoAnalysis.pairSymbol || 'XAU/USD',
          timeframe: demoAnalysis.timeframe || 'H1',
          currentPrice: Number(demoAnalysis.currentPrice || 0),
          tradeType: demoAnalysis.tradeType,
          sourceName: demoAnalysis.dataFreshness?.sourceName || 'Market Feed',
          focusLevels: extractChartFocusLevels(demoAnalysis),
        });
        if (cleanBase && !demoAnalysis.rawImageUrl) {
          demoAnalysis.rawImageUrl = cleanBase;
        }
        demoAnalysis.annotatedImageUrl = await ChartAnnotator.generateAnnotatedImage(
          cleanBase || demoAnalysis.rawImageUrl || '',
          demoAnalysis
        );
      }
      setCurrentResult(demoAnalysis);
      setIsSharedReadOnly(true);
      setChartViewTab('annotated');
      setTimeout(() => {
        annotatedSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } catch {
      setUploadError('حدث خطأ أثناء تحميل المعاينة الاستعراضية الحية.');
    } finally {
      setIsLoadingDemo(false);
    }
  };

  const handleCopyTradeDetails = () => {
    if (!currentResult) return;
    const text = [
      `GoldPulse Live NATIVE QUANT ANALYST — ${currentResult.pairSymbol} (${currentResult.timeframe})`,
      `القرار: ${currentResult.tradeType} | التقييم: ${currentResult.setupGrade}`,
      `سعر الدخول: ${fmtPrice(currentResult.optimalEntry)}`,
      activeTradeSetup?.optimalEntryZone
        ? `نطاق الدخول المثالي: ${fmtPrice(activeTradeSetup.optimalEntryZone.min)} - ${fmtPrice(activeTradeSetup.optimalEntryZone.max)}`
        : '',
      `وقف الخسارة (SL): ${fmtPrice(currentResult.stopLoss)}`,
      `الهدف 1 (TP1): ${fmtPrice(currentResult.takeProfit1)}`,
      `الهدف 2 (TP2): ${fmtPrice(currentResult.takeProfit2)}`,
      `الهدف 3 (TP3): ${fmtPrice(currentResult.takeProfit3)}`,
      `العائد للمخاطرة: ${currentResult.riskRewardRatio || 'N/A'}`,
      `شروط الإلغاء: ${currentResult.invalidationDetailsAr || '-'}`,
    ]
      .filter(Boolean)
      .join('\n');

    navigator.clipboard.writeText(text);
    setCopySuccess('تم نسخ تفاصيل الصفقة بنجاح');
    setTimeout(() => setCopySuccess(null), 3000);
  };

  const handleDownloadAnnotated = () => {
    if (!currentResult) return;
    const url = currentResult.annotatedImageUrl || currentResult.rawImageUrl;
    const a = document.createElement('a');
    a.href = url;
    a.download = `GOLDPRICE_${currentResult.pairSymbol?.replace(/[^A-Z0-9]/gi, '_') || 'Chart'}_${currentResult.timeframe || 'TF'}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSaveBookmark = () => {
    if (!currentResult) return;
    const isBookmarked = chartAnalystService.toggleBookmark(currentResult.id);
    setCurrentResult({ ...currentResult, isBookmarked });
    setCopySuccess(isBookmarked ? 'تم حفظ التحليل في مفضلة حسابك' : 'تمت إزالة التحليل من المفضلة');
    setTimeout(() => setCopySuccess(null), 2500);
  };

  const handleTrackMarketOutcome = async (status?: VerificationStatusType) => {
    if (!currentResult) return;
    setCheckingMarketOutcome(true);
    setOutcomeFeedbackMsg(null);
    try {
      const payload = status ? { status } : { autoCheckMarket: true };
      const res = await chartAnalystService.trackOrVerifyOutcome(currentResult.id, payload);
      if (res.success && res.analysis) {
        setCurrentResult({ ...currentResult, ...res.analysis });
        setOutcomeFeedbackMsg(
          res.marketCheck?.noteAr || `تم تحديث حالة تتبع الصفقة إلى: ${res.analysis.verificationStatus}`
        );
      } else {
        setOutcomeFeedbackMsg(res.error || 'تعذر الاتصال بخدمة التتبع، يمكنك التحديث من سجل التحليلات.');
      }
    } finally {
      setCheckingMarketOutcome(false);
    }
  };

  // Position Calculator Derivation
  const calcEntry = currentResult?.optimalEntry ?? 0;
  const calcSl = currentResult?.stopLoss ?? 0;
  const riskUsd = Number(((accountCapitalUsd * riskPercent) / 100).toFixed(2));
  const stopDistance = calcEntry > 0 && calcSl > 0 ? Math.abs(calcEntry - calcSl) : 0;
  const suggestedUnits = stopDistance > 0 ? Number((riskUsd / stopDistance).toFixed(3)) : 0;
  const tp1ProfitUsd =
    stopDistance > 0 && currentResult?.takeProfit1
      ? Number((suggestedUnits * Math.abs(currentResult.takeProfit1 - calcEntry)).toFixed(2))
      : 0;

  const unreadNotifs = (chartAnalystService.getUserNotifications() || []).filter(
    (n) => n && !n.isRead
  ).length;

  const confRaw = currentResult?.evaluationMetrics?.analysisConfidence as any;
  const confScore =
    typeof confRaw === 'number'
      ? confRaw
      : typeof confRaw?.score === 'number'
      ? confRaw.score
      : Number(currentResult?.confidenceScore ?? 0);
  const confLabelAr =
    (typeof confRaw === 'object' ? confRaw?.labelAr : null) ||
    (currentResult?.evaluationMetrics as any)?.confidenceRationaleAr ||
    'وضوح البيانات السعرية والشموع الحية المستخرجة';

  const qualRaw = currentResult?.evaluationMetrics?.setupQuality as any;
  const qualityScore =
    typeof qualRaw === 'number'
      ? qualRaw
      : typeof qualRaw?.score === 'number'
      ? qualRaw.score
      : Number(currentResult?.goldPulseScore ?? 0);
  const qualityLabelAr =
    (typeof qualRaw === 'object' ? qualRaw?.labelAr : null) ||
    (currentResult?.evaluationMetrics as any)?.setupQualityRationaleAr ||
    'توافق الهيكل والمؤشرات والعائد للمخاطرة';

  const estWinObj = currentResult?.evaluationMetrics?.estimatedWinProbability as any;
  const estWinProb =
    typeof estWinObj === 'number'
      ? estWinObj
      : typeof estWinObj?.probabilityPercent === 'number'
      ? estWinObj.probabilityPercent
      : null;
  const estWinLabelAr =
    (typeof estWinObj === 'object' ? estWinObj?.displayLabelAr : null) || 'قيد المعايرة الإحصائية';
  const estWinNoteAr =
    (typeof estWinObj === 'object' ? estWinObj?.methodologyNoteAr : null) ||
    (currentResult?.evaluationMetrics as any)?.winProbabilityNoteAr ||
    'تتطلب عرض النسبة المئوية إغلاق 30 صفقة موثقة على الأقل في الأداء التاريخي.';

  const displayedStages: Array<PipelineStageResult & { nameAr?: string }> =
    currentResult?.pipelineStages ||
    DEFAULT_NINE_STAGES.map((s, idx) => ({
      id: String(s.id) as PipelineStageResult['id'],
      stepNumber: s.id,
      titleAr: s.nameAr,
      titleEn: '',
      nameAr: s.nameAr,
      summaryAr: '',
      durationMs: 0,
      status: isAnalyzing
        ? idx < analysisStepIndex
          ? 'completed'
          : idx === analysisStepIndex
          ? 'warning'
          : 'skipped'
        : 'skipped',
    }));

  return (
    <div
      dir={dir}
      className="min-h-screen w-full max-w-full overflow-x-clip bg-[#050506] text-white pt-4 pb-12 font-sans"
    >
      {/* Top Institutional Workspace Header (De-crowded & Responsive on Mobile) */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 mb-5 min-w-0 space-y-3">
        <PremiumUpgradeBanner context="chart-analyst" compact />
        <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-3.5 sm:p-6 shadow-2xl">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-5">
            <div className="flex items-center sm:items-start gap-3 sm:gap-4 min-w-0">
              <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-2xl bg-[#050506] border border-[#C9A24B]/40 p-1.5 sm:p-2 flex items-center justify-center shrink-0">
                <GoldPriceLogo variant="icon" className="w-full h-full" />
              </div>
              <div className="space-y-1 min-w-0 flex-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#111115] border border-[#C9A24B]/30 text-[#D4D7DE] text-[10px] sm:text-[11px] font-bold max-w-full">
                  <Activity className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-[#DFBE6F]" />
                  <span className="truncate">
                    {isAr
                      ? 'محرك GoldPulse Live الكمي الأصلي • تحليل فوري'
                      : 'GoldPulse Live Native Quant Engine • Instant Analysis'}
                  </span>
                </div>
                <h1 className="text-base sm:text-2xl font-black text-white leading-snug">
                  {isAr
                    ? 'محلل الشارتات الكمي الأصلي متعدد الأطر الزمنية'
                    : 'GoldPulse Live Multi-Timeframe Quantitative Chart Analyst'}
                </h1>
                <p className="hidden sm:block text-xs text-[#8A8F99] max-w-2xl">
                  {isAr
                    ? 'تحليل خوارزمي محلي فائق الدقة يجمع بين حسابات المؤشرات الفعلية ومفاهيم السيولة الذكية (SMC) وبيانات الشموع الحية مع شارت مرسوم بدقة وتقرير احترافي من 10 أقسام.'
                    : 'High-precision local quantitative engine combining real indicator calculations, Smart Money Concepts (SMC), and live candles with annotated charts and a 10-section institutional report.'}
                </p>
              </div>
            </div>

            {/* Responsive User Account + Token Balance + Buy Tokens Bar (Never clipped on Mobile) */}
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-2 sm:gap-3 shrink-0 pt-2 lg:pt-0 border-t border-white/5 lg:border-t-0">
              {currentUser && (
                <div className="flex items-center gap-2 min-w-0 max-w-[46%] sm:max-w-[200px] px-2.5 py-1.5 rounded-xl bg-[#050506] border border-white/10">
                  <UserAvatar
                    user={currentUser}
                    className="w-7 h-7 rounded-lg shrink-0"
                    textClassName="text-[10px] font-black"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold text-[#F5F6F8] truncate">
                      {currentUser.fullName || currentUser.username}
                    </div>
                    <div className="text-[9.5px] text-[#8A8F99] font-bold truncate">حساب نشط</div>
                  </div>
                </div>
              )}

              <div className="bg-[#050506] border border-white/10 rounded-xl px-3 sm:px-4 py-2 flex items-center gap-2.5 min-w-0">
                <div className="p-1.5 sm:p-2 rounded-lg bg-[#111115] border border-[#C9A24B]/30 text-[#DFBE6F] shrink-0">
                  <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] sm:text-[11px] text-[#8A8F99] block font-bold truncate">
                    الرصيد المتاح
                  </span>
                  <div className="text-xs sm:text-sm font-black text-white whitespace-nowrap">
                    {usage.hasUnlimitedCoins ? (
                      <span className="text-[#DFBE6F]">غير محدود</span>
                    ) : (
                      <span>
                        <strong className="text-white text-sm sm:text-base font-mono">
                          {formatEnglishNumber(usage.creditsBalance || 0)}
                        </strong>{' '}
                        توكن
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {onOpenBuyCoins && (
                <button
                  onClick={onOpenBuyCoins}
                  className="px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span>شراء التوكنز</span>
                </button>
              )}

              <button
                onClick={() => setIsNotifOpen(true)}
                aria-label="الإشعارات"
                className="hidden lg:flex relative p-3 rounded-xl bg-[#050506] border border-white/10 text-[#B0B5BF] hover:text-white hover:border-[#C9A24B]/50 transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifs > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#C9A24B] text-[#050506] text-[10px] font-black flex items-center justify-center">
                    {unreadNotifs}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Sub-Navigation Tabs (Single clean horizontal scroll row on mobile) */}
          <div className="flex items-center gap-2 mt-4 pt-3.5 border-t border-white/10 overflow-x-auto no-scrollbar whitespace-nowrap">
            <button
              onClick={() => setMainView('workspace')}
              className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 sm:gap-2 shrink-0 transition-colors cursor-pointer ${
                mainView === 'workspace'
                  ? 'bg-[#C9A24B] text-[#050506]'
                  : 'bg-[#050506] text-[#B0B5BF] border border-white/10 hover:border-[#C9A24B]/50 hover:text-white'
              }`}
            >
              <Target className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>مساحة التحليل الذكي</span>
            </button>

            <button
              onClick={() => setMainView('history')}
              className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 sm:gap-2 shrink-0 transition-colors cursor-pointer ${
                mainView === 'history'
                  ? 'bg-[#C9A24B] text-[#050506]'
                  : 'bg-[#050506] text-[#B0B5BF] border border-white/10 hover:border-[#C9A24B]/50 hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>سجل التحليلات ({recentHistory.length})</span>
            </button>

            <button
              onClick={() => setMainView('analytics')}
              className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 sm:gap-2 shrink-0 transition-colors cursor-pointer ${
                mainView === 'analytics'
                  ? 'bg-[#C9A24B] text-[#050506]'
                  : 'bg-[#050506] text-[#B0B5BF] border border-white/10 hover:border-[#C9A24B]/50 hover:text-white'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>مؤشرات الأداء والتوكنز</span>
            </button>
          </div>

          {/* Native Android Rewarded Video Token Card (5 Videos = 1 Token via SSV) */}
          <div className="mt-4">
            <RewardedTokenCard compact onOpenAuth={onOpenAuth} />
          </div>
        </div>
      </div>

      {/* Optional Admin Notice Banner */}
      {settings.bannerNoticeAr && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 mb-5 min-w-0">
          <div className="bg-[#0B0B0F] border border-[#C9A24B]/40 rounded-xl px-4 py-3 text-xs text-[#D4D7DE] font-bold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{settings.bannerNoticeAr}</span>
          </div>
        </div>
      )}

      {/* Main Content Body */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 space-y-6 min-w-0">
        {mainView === 'history' ? (
          <AnalysisHistoryPage
            onSelectAnalysis={(analysis) => {
              setCurrentResult(analysis);
              setSelectedImageBase64(analysis.rawImageUrl || null);
              setIsSharedReadOnly(false);
              setMainView('workspace');
              setChartViewTab('annotated');
            }}
            onOpenShareModal={(analysis) => setShareAnalysis(analysis)}
          />
        ) : mainView === 'analytics' ? (
          <UserPerformanceDashboard onOpenBuyCoins={onOpenBuyCoins} />
        ) : (
          <>
            {isSharedReadOnly && currentResult && (
              <div className="bg-[#0B0B0F] border border-[#C9A24B]/50 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#D4D7DE]">
                  <Share2 className="w-4 h-4" />
                  <span>
                    أنت تستعرض تقريراً مشاركاً عبر رابط آمن ({currentResult.pairSymbol} —{' '}
                    {currentResult.timeframe}).
                  </span>
                </div>
                <button
                  onClick={() => {
                    setIsSharedReadOnly(false);
                    setCurrentResult(null);
                    window.history.replaceState({}, '', '/chart-analyst');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#050506] border border-white/10 text-xs text-[#D4D7DE] hover:border-[#C9A24B]/60 hover:text-white cursor-pointer"
                >
                  تحليل شارت جديد
                </button>
              </div>
            )}

            {/* Mode Switcher Bar: Live Market Quant ($0 AI) vs Uploaded Chart + Market Sync */}
            <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-2 flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => handleSwitchAnalysisMode('live_market')}
                className={`flex-1 py-3 px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  analysisMode === 'live_market'
                    ? 'bg-[#C9A24B] text-[#050506] shadow-lg shadow-[#C9A24B]/15'
                    : 'bg-[#050506] text-[#B0B5BF] border border-white/10 hover:border-[#C9A24B]/40 hover:text-white'
                }`}
              >
                <Activity className="w-4 h-4" />
                <span>تحليل السوق الحي المباشر (بدون صورة • مجاني $0 API)</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchAnalysisMode('image_and_market')}
                className={`flex-1 py-3 px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  analysisMode === 'image_and_market'
                    ? 'bg-[#C9A24B] text-[#050506] shadow-lg shadow-[#C9A24B]/15'
                    : 'bg-[#050506] text-[#B0B5BF] border border-white/10 hover:border-[#C9A24B]/40 hover:text-white'
                }`}
              >
                <FileImage className="w-4 h-4" />
                <span>تحليل صورة شارت + مطابقة السوق الحي</span>
              </button>
            </div>

            {/* Mode Workspace + Controls Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left/Main 7 Cols: Live Market Quant Card OR Upload Dropzone */}
              <div className="lg:col-span-7 min-w-0 max-w-full bg-[#0B0B0F] border border-white/10 rounded-2xl p-4 sm:p-6 shadow-[0_20px_50px_rgba(6,11,20,0.7)] space-y-4">
                {analysisMode === 'live_market' ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-base font-black text-white flex items-center gap-2">
                          <Activity className="w-5 h-5 text-[#D4D7DE]" />
                          <span>محطة التحليل الكمي الحي (Live Market Quant Terminal)</span>
                        </h2>
                        <p className="text-[11px] text-[#8A8F99] mt-0.5">
                          يجلب الشموع الحية عبر الأطر الزمنية ويرسم شارتاً احترافياً بالصفقة دون الحاجة لرفع صورة
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/40 text-[#D4D7DE] text-[11px] font-black">
                        Zero-Cost Native Engine ($0.00 AI)
                      </span>
                    </div>

                    {/* Quick Asset Pills */}
                    <div className="bg-[#050506] border border-white/10 rounded-xl p-4 space-y-2.5">
                      <span className="text-[11px] font-bold text-[#8A8F99] block">
                        اختيار سريع للأصل المالي:
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {[
                          'XAU/USD',
                          'XAG/USD',
                          'BTC/USD',
                          'ETH/USD',
                          'EUR/USD',
                          'GBP/USD',
                          'NAS100',
                          'SPX500',
                          'USOIL',
                        ].map((sym) => (
                          <button
                            key={sym}
                            type="button"
                            onClick={() => setManualSymbol(sym)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                              manualSymbol === sym
                                ? 'bg-[#C9A24B] text-[#050506]'
                                : 'bg-[#0B0B0F] border border-white/10 text-[#B0B5BF] hover:border-[#C9A24B]/50 hover:text-white'
                            }`}
                          >
                            {sym}
                          </button>
                        ))}
                      </div>

                      <span className="text-[11px] font-bold text-[#8A8F99] block pt-2">
                        الإطار الزمني المستهدف:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {['M5', 'M15', 'M30', 'H1', 'H4', 'Daily', 'Weekly'].map((tf) => (
                          <button
                            key={tf}
                            type="button"
                            onClick={() => setManualTimeframe(tf)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                              manualTimeframe === tf
                                ? 'bg-[#D4D7DE] text-[#050506]'
                                : 'bg-[#0B0B0F] border border-white/10 text-[#B0B5BF] hover:border-[#C9A24B]/50 hover:text-white'
                            }`}
                          >
                            {tf}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Active Native Quant & SMC Capabilities Matrix */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="bg-[#050506] border border-white/10 rounded-xl p-3.5 space-y-1.5">
                        <strong className="text-[#F5F6F8] block text-[11px]">
                          الخوارزميات الكمية النشطة:
                        </strong>
                        <p className="text-[11px] text-[#B0B5BF] leading-relaxed">
                          EMA 9/20/50/100/200 • RSI (14) + Divergence • MACD (12,26,9) • Bollinger (20,2) • ATR (14) • Fibonacci • S/R Clustering • VWAP & Real Volume (عند توفرها)
                        </p>
                      </div>
                      <div className="bg-[#050506] border border-white/10 rounded-xl p-3.5 space-y-1.5">
                        <strong className="text-[#F5F6F8] block text-[11px]">
                          وحدات Smart Money Concepts (SMC):
                        </strong>
                        <p className="text-[11px] text-[#B0B5BF] leading-relaxed">
                          Order Blocks • Mitigation Blocks • FVG (مع استبعاد فجوات العطلة) • BOS & CHoCH • Equal Highs / Lows • Liquidity Sweeps • Supply / Demand • Premium & Discount
                        </p>
                      </div>
                    </div>

                    {uploadError && (
                      <div className="p-3.5 rounded-xl bg-[#111115] border border-white/20 text-xs text-[#B0B5BF] font-bold flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{uploadError}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-base font-black text-white flex items-center gap-2">
                          <FileImage className="w-5 h-5 text-[#D4D7DE]" />
                          <span>منطقة رفع الشارت (Local CV + Market Sync)</span>
                        </h2>
                        <p className="text-[11px] text-[#8A8F99] mt-0.5">
                          PNG, JPG, JPEG, WEBP — فحص محلي ذكي + مطابقة مع الشموع السعرية الحية
                        </p>
                      </div>
                      {selectedImageBase64 && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setZoomImageUrl(selectedImageBase64)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#050506] border border-white/10 text-[11px] font-bold text-[#D4D7DE] hover:border-[#C9A24B]/50 flex items-center gap-1 cursor-pointer"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                            <span>تكبير</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-2.5 py-1.5 rounded-lg bg-[#050506] border border-white/10 text-[11px] font-bold text-[#D4D7DE] hover:text-white hover:border-[#C9A24B]/50 flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>استبدال</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleClearImage}
                            className="px-2.5 py-1.5 rounded-lg bg-[#111115] border border-white/20 text-[11px] font-bold text-[#B0B5BF] hover:bg-[#17171D] flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFileChange(f);
                      }}
                    />

                    {!selectedImageBase64 ? (
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragOver(true);
                        }}
                        onDragLeave={() => setIsDragOver(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDragOver(false);
                          const f = e.dataTransfer.files?.[0];
                          if (f) handleFileChange(f);
                        }}
                        onClick={() => fileInputRef.current?.click()}
                        className={`relative rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center cursor-pointer transition-all bg-[#050506] shadow-inner ${
                          isDragOver
                            ? 'border-[#C9A24B] bg-[#C9A24B]/5'
                            : 'border-white/15 hover:border-[#C9A24B]/60'
                        }`}
                      >
                        <div className="w-16 h-16 rounded-2xl bg-[#0B0B0F] border border-[#C9A24B]/30 flex items-center justify-center mx-auto mb-4 shadow-lg">
                          <UploadCloud className="w-8 h-8 text-[#D4D7DE]" />
                        </div>
                        <h3 className="text-sm sm:text-base font-black text-white">
                          اسحب صورة الشارت وأفلتها هنا أو اضغط للاختيار
                        </h3>
                        <p className="text-xs text-[#8A8F99] mt-1.5">
                          الحد الأدنى 320×200 بكسل • الحد الأقصى {settings.maxImageSizeMb || 10} MB • يدعم TradingView و MT4/MT5 و Binance
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#050506] h-64 sm:h-72">
                          <img
                            src={selectedImageBase64}
                            alt={imageFileName || 'Uploaded Chart'}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        {imageClientMeta && (
                          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#050506] border border-white/10 rounded-xl px-3.5 py-2 text-[11px]">
                            <span className="text-[#B0B5BF] font-bold truncate max-w-[180px]">
                              {imageFileName}
                            </span>
                            <span className="text-[#D4D7DE] font-bold" dir="ltr">
                              {imageClientMeta.originalDimensions} • {imageClientMeta.originalFileSizeFormatted}
                            </span>
                            {localVisionMeta?.detectedSymbol && (
                              <span className="px-2 py-0.5 rounded bg-[#111115] text-[#D4D7DE] font-bold">
                                تم رصد: {localVisionMeta.detectedSymbol}
                                {localVisionMeta.detectedTimeframe ? ` (${localVisionMeta.detectedTimeframe})` : ''}
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-md font-bold border ${
                                imageClientMeta.clarityStatus === 'ممتازة'
                                  ? 'bg-[#111115] border-[#C9A24B]/35 text-white'
                                  : imageClientMeta.clarityStatus === 'متوسطة'
                                  ? 'bg-[#111115] border-white/15 text-[#D4D7DE]'
                                  : 'bg-[#111115] border-white/10 text-[#B0B5BF]'
                              }`}
                            >
                              وضوح الشموع: {imageClientMeta.clarityStatus}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {uploadError && (
                      <div className="p-3.5 rounded-xl bg-[#111115] border border-white/20 text-xs text-[#B0B5BF] font-bold flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{uploadError}</span>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Right 5 Cols: Market / Pair / Timeframe Controls + Execution CTA */}
              <div className="lg:col-span-5 min-w-0 max-w-full bg-[#0B0B0F] border border-white/10 rounded-2xl p-4 sm:p-6 shadow-xl flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="border-b border-white/10 pb-3">
                    <h2 className="text-base font-black text-white">إعدادات الأصل والمحرك الكمي</h2>
                    <p className="text-[11px] text-[#8A8F99] mt-0.5">
                      {analysisMode === 'live_market'
                        ? 'اختر الأصل المالي والإطار الزمني لتوليد تحليل كمي حي كامل.'
                        : 'اترك الخيارات على Auto-Detect ليقرأ الفاحص المحلي اسم الملف والشارت، أو حددها يدوياً.'}
                    </p>
                  </div>

                  {/* Market Type */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#B0B5BF] block">نوع السوق</label>
                    <select
                      value={manualMarketType}
                      onChange={(e) => setManualMarketType(e.target.value)}
                      className="w-full bg-[#050506] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                    >
                      <option value="AUTO">تحديد تلقائي ذكي (Auto-Detect)</option>
                      <option value="gold_metal">الذهب والمعادن النفيسة (Gold & Metals)</option>
                      <option value="forex">العملات الأجنبية (Forex)</option>
                      <option value="crypto">العملات الرقمية (Crypto)</option>
                      <option value="indices">المؤشرات العالمية (Indices)</option>
                      <option value="stocks">الأسهم (Stocks)</option>
                    </select>
                  </div>

                  {/* Pair / Symbol */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#B0B5BF] block">الرمز / الزوج المالي</label>
                    <select
                      value={manualSymbol}
                      onChange={(e) => setManualSymbol(e.target.value)}
                      className="w-full bg-[#050506] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                    >
                      {analysisMode === 'image_and_market' && (
                        <option value="AUTO">تحديد تلقائي من الشارت (Auto-Detect)</option>
                      )}
                      <option value="XAU/USD">الذهب الفوري XAU/USD</option>
                      <option value="XAG/USD">الفضة الفورية XAG/USD</option>
                      <option value="BTC/USD">البيتكوين BTC/USD</option>
                      <option value="ETH/USD">الإيثيريوم ETH/USD</option>
                      <option value="SOL/USD">سولانا SOL/USD</option>
                      <option value="EUR/USD">اليورو دولار EUR/USD</option>
                      <option value="GBP/USD">الباوند دولار GBP/USD</option>
                      <option value="USD/JPY">الدولار ين USD/JPY</option>
                      <option value="NAS100">ناسداك NAS100</option>
                      <option value="SPX500">ستاندرد آند بورز SPX500</option>
                      <option value="US30">داو جونز US30</option>
                      <option value="USOIL">النفط الخام WTI (USOIL)</option>
                      <option value="CUSTOM">إدخال رمز مخصص...</option>
                    </select>
                    {manualSymbol === 'CUSTOM' && (
                      <input
                        type="text"
                        dir="ltr"
                        placeholder="مثال: BNB/USD أو AAPL"
                        value={customSymbolText}
                        onChange={(e) => setCustomSymbolText(e.target.value)}
                        className="w-full mt-2 bg-[#050506] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-[#8A8F99] focus:outline-none focus:border-[#C9A24B]"
                      />
                    )}
                  </div>

                  {/* Timeframe */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#B0B5BF] block">الإطار الزمني (Timeframe)</label>
                    <select
                      value={manualTimeframe}
                      onChange={(e) => setManualTimeframe(e.target.value)}
                      className="w-full bg-[#050506] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                    >
                      {analysisMode === 'image_and_market' && (
                        <option value="AUTO">تحديد تلقائي من الشارت (Auto-Detect)</option>
                      )}
                      <option value="M1">1 Minute (M1)</option>
                      <option value="M5">5 Minutes (M5)</option>
                      <option value="M15">15 Minutes (M15)</option>
                      <option value="M30">30 Minutes (M30)</option>
                      <option value="H1">1 Hour (H1)</option>
                      <option value="H4">4 Hours (H4)</option>
                      <option value="Daily">Daily (D1)</option>
                      <option value="Weekly">Weekly (W1)</option>
                      <option value="Monthly">Monthly (MN)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between text-[11px] text-[#B0B5BF] bg-[#050506] px-3.5 py-2.5 rounded-xl border border-white/10">
                    <span>الخصم عند التحليل الناجح:</span>
                    <strong className="text-white">1 توكن فقط (0 عند الفشل)</strong>
                  </div>

                  <button
                    type="button"
                    disabled={(analysisMode === 'image_and_market' && !selectedImageBase64) || isAnalyzing}
                    onClick={() => handleStartAnalysis(false)}
                    className="w-full py-3.5 px-5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] disabled:opacity-40 disabled:cursor-not-allowed text-[#050506] font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#C9A24B]/15 transition-all cursor-pointer"
                  >
                    {isAnalyzing ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>جاري تنفيذ التحليل الكمي (9 مراحل)...</span>
                      </>
                    ) : (
                      <>
                        <Activity className="w-4 h-4" />
                        <span>
                          {analysisMode === 'live_market'
                            ? 'بدء التحليل الكمي الحي الآن'
                            : 'بدء تحليل الشارت ومطابقة السوق'}
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isLoadingDemo || isAnalyzing}
                    onClick={handleLoadDemoShowcase}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#050506] hover:bg-[#111115] border border-white/15 hover:border-[#C9A24B]/50 text-[#D4D7DE] font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isLoadingDemo ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>جاري تحميل المعاينة الحية (XAU/USD)...</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5 text-[#D4D7DE]" />
                        <span>معاينة نموذج تحليل مؤسسي تفاعلي حي — XAU/USD (بدون خصم توكن)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive Partial-Field Confirmation Box (0 tokens deducted) */}
            {pendingConfirmation && (
              <div className="bg-[#0B0B0F] border border-[#C9A24B]/60 rounded-2xl p-5 sm:p-6 space-y-5 shadow-2xl">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-[#D4D7DE] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h3 className="text-sm font-black text-white">
                      تأكيد حقول الشارت قبل بدء التحليل الكمي (لم يتم خصم أي توكن • 0 Token)
                    </h3>
                    <p className="text-xs text-[#B0B5BF] leading-relaxed">
                      {pendingConfirmation.message}
                    </p>
                  </div>
                </div>

                {/* Extracted Visual Intelligence Preview */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
                  <div className="bg-[#050506] border border-white/10 rounded-xl p-2.5">
                    <span className="text-[#8A8F99] block">المنصة المكتشفة</span>
                    <strong className="text-white">
                      {pendingConfirmation.platformProfile || pendingConfirmation.platform || 'غير محددة'}
                      {pendingConfirmation.brokerName ? ` • ${pendingConfirmation.brokerName}` : ''}
                    </strong>
                  </div>
                  <div className="bg-[#050506] border border-white/10 rounded-xl p-2.5">
                    <span className="text-[#8A8F99] block">حالة رمز الأصل</span>
                    <strong
                      className={
                        pendingConfirmation.symbolStatus === 'detected'
                          ? 'text-white'
                          : pendingConfirmation.symbolStatus === 'low_confidence'
                          ? 'text-[#D4D7DE]'
                          : 'text-[#B0B5BF]'
                      }
                    >
                      {pendingConfirmation.symbolStatus === 'detected'
                        ? `تم الرصد (${pendingConfirmation.detectedSymbol} • ${pendingConfirmation.symbolConfidence}%)`
                        : pendingConfirmation.symbolStatus === 'low_confidence'
                        ? `ثقة منخفضة (${pendingConfirmation.detectedSymbol} • ${pendingConfirmation.symbolConfidence}%)`
                        : 'غير ظاهر في الصورة'}
                    </strong>
                  </div>
                  <div className="bg-[#050506] border border-white/10 rounded-xl p-2.5">
                    <span className="text-[#8A8F99] block">حالة الإطار الزمني</span>
                    <strong
                      className={
                        pendingConfirmation.timeframeStatus === 'detected'
                          ? 'text-white'
                          : pendingConfirmation.timeframeStatus === 'low_confidence'
                          ? 'text-[#D4D7DE]'
                          : 'text-[#B0B5BF]'
                      }
                    >
                      {pendingConfirmation.timeframeStatus === 'detected'
                        ? `تم الرصد (${pendingConfirmation.detectedTimeframe} • ${pendingConfirmation.timeframeConfidence}%)`
                        : pendingConfirmation.timeframeStatus === 'low_confidence'
                        ? `ثقة منخفضة (${pendingConfirmation.detectedTimeframe} • ${pendingConfirmation.timeframeConfidence}%)`
                        : 'غير ظاهر في الصورة'}
                    </strong>
                  </div>
                  <div className="bg-[#050506] border border-white/10 rounded-xl p-2.5">
                    <span className="text-[#8A8F99] block">محور الأسعار والسعر المرئي</span>
                    <strong className="text-[#D4D7DE] font-mono" dir="ltr">
                      {pendingConfirmation.currentPrice
                        ? fmtPrice(pendingConfirmation.currentPrice)
                        : pendingConfirmation.priceScale && pendingConfirmation.priceScale.length >= 2
                        ? `${pendingConfirmation.priceScale.length} levels`
                        : 'غير مقروء'}
                    </strong>
                  </div>
                </div>

                {/* Inline Instrument & Timeframe Selectors */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#050506] border border-white/10 rounded-xl p-4">
                  <div className="space-y-2">
                    <label className="text-xs font-black text-white flex items-center justify-between">
                      <span>1. رمز الأصل المالي (Instrument)</span>
                      {pendingConfirmation.fieldsRequiringConfirmation?.includes('symbol') ? (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[#111115] border border-white/15 text-[#D4D7DE]">
                          يتطلب تأكيدك
                        </span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[#111115] border border-[#C9A24B]/35 text-white">
                          مكتشف تلقائياً (قابل للتعديل)
                        </span>
                      )}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={confirmSymbolInput}
                      onChange={(e) => setConfirmSymbolInput(e.target.value.toUpperCase())}
                      placeholder="مثال: XAU/USD أو BTC/USD أو EUR/USD"
                      className="w-full bg-[#0B0B0F] border border-white/10 focus:border-[#C9A24B] rounded-xl px-3 py-2 text-xs font-mono font-bold text-white focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        'XAU/USD',
                        'XAG/USD',
                        'BTC/USD',
                        'ETH/USD',
                        'SOL/USD',
                        'EUR/USD',
                        'GBP/USD',
                        'USD/JPY',
                        'NAS100',
                        'SPX500',
                        'US30',
                        'USOIL',
                      ].map((sym) => (
                        <button
                          key={sym}
                          type="button"
                          onClick={() => setConfirmSymbolInput(sym)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                            confirmSymbolInput === sym
                              ? 'bg-[#C9A24B] text-[#050506]'
                              : 'bg-[#0B0B0F] border border-white/10 text-[#B0B5BF] hover:border-[#C9A24B]/60'
                          }`}
                        >
                          {sym}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-black text-white flex items-center justify-between">
                      <span>2. الإطار الزمني (Timeframe)</span>
                      {pendingConfirmation.fieldsRequiringConfirmation?.includes('timeframe') ? (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[#111115] border border-white/15 text-[#D4D7DE]">
                          يتطلب تأكيدك
                        </span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[#111115] border border-[#C9A24B]/35 text-white">
                          مكتشف تلقائياً (قابل للتعديل)
                        </span>
                      )}
                    </label>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'Daily', 'Weekly', 'Monthly'].map((tf) => (
                        <button
                          key={tf}
                          type="button"
                          onClick={() => setConfirmTimeframeInput(tf)}
                          className={`px-3 py-2 rounded-xl text-xs font-black cursor-pointer transition-colors ${
                            confirmTimeframeInput === tf
                              ? 'bg-[#D4D7DE] text-[#050506]'
                              : 'bg-[#0B0B0F] border border-white/10 text-[#B0B5BF] hover:border-[#C9A24B]/50'
                          }`}
                        >
                          {tf}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      handleStartAnalysis(true, {
                        symbol: confirmSymbolInput.trim(),
                        timeframe: confirmTimeframeInput.trim(),
                      })
                    }
                    disabled={
                      isAnalyzing ||
                      !confirmSymbolInput.trim() ||
                      confirmSymbolInput.trim() === 'AUTO' ||
                      !confirmTimeframeInput.trim() ||
                      confirmTimeframeInput.trim() === 'AUTO'
                    }
                    className="px-5 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] disabled:opacity-40 disabled:cursor-not-allowed text-[#050506] font-black text-xs cursor-pointer"
                  >
                    تأكيد ({confirmSymbolInput.trim() || 'اختر الرمز'} •{' '}
                    {confirmTimeframeInput.trim() || 'اختر الفريم'}) وإكمال التحليل الآن
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingConfirmation(null)}
                    className="px-4 py-2.5 rounded-xl bg-[#050506] border border-white/10 text-xs text-[#B0B5BF] hover:text-white cursor-pointer"
                  >
                    تعديل الصورة
                  </button>
                </div>
              </div>
            )}

            {/* 9-Stage Pipeline Progress Strip */}
            {(isAnalyzing || currentResult?.pipelineStages) && (
              <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs sm:text-sm font-black text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#D4D7DE]" />
                    <span>سير مراحل التحقق الهندسي التسع (9-Stage Validation Pipeline)</span>
                  </h3>
                  {currentResult?.latencyMs && (
                    <span className="text-[11px] text-[#8A8F99] font-mono">
                      {(currentResult.latencyMs / 1000).toFixed(2)}s
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-9 gap-2">
                  {displayedStages.map((stage, idx) => {
                    const statusVal = String(stage.status || '');
                    const isPassed = statusVal === 'completed' || statusVal === 'passed';
                    const isWarn = statusVal === 'warning';
                    const isFail = statusVal === 'failed';
                    const isRun = isAnalyzing && !currentResult?.pipelineStages && idx === analysisStepIndex;
                    const stepNum = stage.stepNumber ?? idx + 1;
                    const stageLabel = stage.titleAr || stage.nameAr || '';
                    return (
                      <div
                        key={stage.id || idx}
                        title={stage.summaryAr || stageLabel}
                        className={`p-2.5 rounded-xl border text-[11px] space-y-1 transition-all ${
                          isPassed
                            ? 'bg-[#111115] border-[#C9A24B]/35 text-[#D4D7DE]'
                            : isWarn
                            ? 'bg-[#111115] border-white/20 text-[#D4D7DE]'
                            : isFail
                            ? 'bg-[#111115] border-white/10 text-[#B0B5BF]'
                            : isRun
                            ? 'bg-[#111115] border-white/25 text-white'
                            : 'bg-[#050506] border-white/10 text-[#8A8F99]'
                        }`}
                      >
                        <div className="flex items-center justify-between font-black">
                          <span>#{stepNum}</span>
                          {isPassed ? (
                            <Check className="w-3.5 h-3.5 text-[#D4D7DE]" />
                          ) : isFail ? (
                            <X className="w-3.5 h-3.5 text-[#B0B5BF]" />
                          ) : isRun ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#D4D7DE]" />
                          ) : null}
                        </div>
                        <div className="font-bold leading-snug text-[10px]">{stageLabel}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Aborted Result Alert (when pipeline stops cleanly with 0 tokens deducted) */}
            {currentResult && currentResult.isAbortedResult && (
              <div className="bg-[#0B0B0F] border border-white/20 rounded-2xl p-6 space-y-3">
                <div className="flex items-center gap-2 text-[#D4D7DE] font-black text-sm">
                  <AlertCircle className="w-5 h-5" />
                  <span>توقف التحليل للحفاظ على الدقة — لم يتم خصم أي توكن (0 توكن)</span>
                </div>
                <p className="text-xs text-[#B0B5BF] whitespace-pre-line leading-relaxed">
                  {currentResult.unreadableReasonAr || currentResult.rationaleAr}
                </p>
              </div>
            )}

            {/* Full Institutional Results Workspace */}
            {currentResult && !currentResult.isAbortedResult && (
              <div className="space-y-6">
                {/* Copy / Status Toast */}
                {(copySuccess || outcomeFeedbackMsg) && (
                  <div className="bg-[#111115] border border-[#C9A24B]/40 rounded-xl px-4 py-3 text-xs font-bold text-[#D4D7DE] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{copySuccess || outcomeFeedbackMsg}</span>
                  </div>
                )}

                {isSharedReadOnly && currentResult.id === 'demo_showcase_xauusd_h1' && (
                  <div className="bg-[#111115] border border-white/15 rounded-xl px-4 py-3 text-xs text-[#D4D7DE] flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">
                      معاينة استعراضية تفاعلية حية (Showcase) لزوج XAU/USD — بدون أي خصم توكن. سجّل الدخول بحسابك لإجراء تحليل خاص وحفظه.
                    </span>
                    <span className="text-[11px] font-mono text-[#D4D7DE]">0 Tokens Charged</span>
                  </div>
                )}

                {/* Executive Institutional Decision Header Bar */}
                <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-xl">
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={`px-4 py-2 rounded-xl text-sm font-black inline-flex items-center gap-2 border ${
                        currentResult.tradeType === 'BUY'
                          ? 'bg-[#111115] border-[#C9A24B]/50 text-[#D4D7DE]'
                          : currentResult.tradeType === 'SELL'
                          ? 'bg-[#111115] border-white/25 text-[#B0B5BF]'
                          : 'bg-[#111115] border-white/15 text-[#8A8F99]'
                      }`}
                    >
                      {currentResult.tradeType === 'BUY' ? (
                        <TrendingUp className="w-4 h-4" />
                      ) : currentResult.tradeType === 'SELL' ? (
                        <TrendingDown className="w-4 h-4" />
                      ) : (
                        <Minus className="w-4 h-4" />
                      )}
                      <span>القرار: {currentResult.tradeType}</span>
                    </span>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-lg sm:text-xl font-black text-white">
                          {currentResult.pairSymbol}
                        </h2>
                        <span className="px-2 py-0.5 rounded-md bg-[#050506] border border-white/10 text-xs font-mono font-bold text-[#D4D7DE]">
                          {currentResult.timeframe}
                        </span>
                        {currentResult.currentPrice && (
                          <span className="text-sm font-mono font-black text-white" dir="ltr">
                            {fmtPrice(currentResult.currentPrice)}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#8A8F99] mt-0.5">
                        الاتجاه العام:{' '}
                        <strong className="text-[#D4D7DE]">
                          {currentResult.trend === 'bullish'
                            ? 'صاعد (Bullish)'
                            : currentResult.trend === 'bearish'
                            ? 'هابط (Bearish)'
                            : 'عرضي (Sideways)'}
                        </strong>{' '}
                        • {currentResult.trendStrengthAr}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <div className="bg-[#050506] border border-white/10 px-3 py-2 rounded-xl">
                      <span className="text-[10px] text-[#8A8F99] block">توافق MTF</span>
                      <strong className="text-[#D4D7DE] font-black">
                        {mtfAlignmentPct !== null
                          ? `${mtfAlignedFrames.length}/${mtfAvailableFrames.length} أطر (${mtfAlignmentPct}%)`
                          : 'إطار مفرد'}
                      </strong>
                    </div>
                    <div className="bg-[#050506] border border-white/10 px-3 py-2 rounded-xl">
                      <span className="text-[10px] text-[#8A8F99] block">العائد للمخاطرة</span>
                      <strong className="text-white font-mono font-black">
                        {currentResult.riskRewardRatio || 'N/A'}
                      </strong>
                    </div>
                    <div className="bg-[#050506] border border-white/10 px-3 py-2 rounded-xl">
                      <span className="text-[10px] text-[#8A8F99] block">تصنيف الصفقة</span>
                      <strong className="text-white font-black">Grade {currentResult.setupGrade}</strong>
                    </div>
                  </div>
                </div>

                {/* Extracted Chart OCR & Visual Recognition Summary (for uploaded screenshots) */}
                {currentResult.analysisMode === 'image_and_market' && currentResult.recognition && (
                  <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                      <span className="text-xs font-black text-white flex items-center gap-2">
                        <Eye className="w-4 h-4 text-[#D4D7DE]" />
                        <span>بيانات الشارت المستخرجة محلياً (Tesseract OCR + Sharp CV)</span>
                      </span>
                      <span className="text-[11px] font-mono text-[#D4D7DE]" dir="ltr">
                        {currentResult.recognition.platformProfile || currentResult.recognition.platform}
                        {currentResult.recognition.brokerName
                          ? ` • ${currentResult.recognition.brokerName}`
                          : ''}{' '}
                        ({currentResult.recognition.platformConfidence ?? 80}%)
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-[11px]">
                      <div className="bg-[#050506] border border-white/10 rounded-xl p-2.5">
                        <span className="text-[#8A8F99] block">الرمز المستخرج</span>
                        <strong className="text-white font-mono">
                          {currentResult.recognition.tradingSymbol} (
                          {currentResult.recognition.symbolConfidence}%)
                        </strong>
                      </div>
                      <div className="bg-[#050506] border border-white/10 rounded-xl p-2.5">
                        <span className="text-[#8A8F99] block">الفريم المستخرج</span>
                        <strong className="text-[#D4D7DE] font-mono">
                          {currentResult.recognition.timeframe} (
                          {currentResult.recognition.timeframeConfidence}%)
                        </strong>
                      </div>
                      <div className="bg-[#050506] border border-white/10 rounded-xl p-2.5">
                        <span className="text-[#8A8F99] block">سعر اللقطة المرئي</span>
                        <strong className="text-white font-mono" dir="ltr">
                          {currentResult.recognition.extractedVisiblePrice
                            ? fmtPrice(currentResult.recognition.extractedVisiblePrice)
                            : 'مطابق للسوق'}
                        </strong>
                      </div>
                      <div className="bg-[#050506] border border-white/10 rounded-xl p-2.5">
                        <span className="text-[#8A8F99] block">محور الأسعار (Y-Axis)</span>
                        <strong className="text-[#D4D7DE] font-mono" dir="ltr">
                          {currentResult.recognition.priceScale?.length || 0} مستويات
                        </strong>
                      </div>
                      <div className="bg-[#050506] border border-white/10 rounded-xl p-2.5">
                        <span className="text-[#8A8F99] block">مؤشرات الشارت المرصودة</span>
                        <strong className="text-[#D4D7DE]">
                          {currentResult.recognition.visibleIndicators?.length
                            ? currentResult.recognition.visibleIndicators.map((i) => i.name).join('، ')
                            : 'شموع صافية'}
                        </strong>
                      </div>
                      <div className="bg-[#050506] border border-white/10 rounded-xl p-2.5">
                        <span className="text-[#8A8F99] block">توقيتات المحور (X-Axis)</span>
                        <strong className="text-[#B0B5BF] font-mono" dir="ltr">
                          {currentResult.recognition.visibleTimestamps?.length
                            ? currentResult.recognition.visibleTimestamps.slice(0, 2).join(' .. ')
                            : 'غير مقروء'}
                        </strong>
                      </div>
                    </div>
                  </div>
                )}

                {/* Genuine Market Feed Freshness & Zero-Cost Native Provenance Banner */}
                {activeFreshness && (
                  <div
                    className={`rounded-xl px-4 py-3 text-xs border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      activeFreshness.isStale && !activeFreshness.isWeekendClosure
                        ? 'bg-[#111115] border-[#C9A24B]/40 text-[#D4D7DE]'
                        : activeFreshness.isWeekendClosure
                        ? 'bg-[#111115] border-white/15 text-[#D4D7DE]'
                        : 'bg-[#111115] border-[#C9A24B]/35 text-[#D4D7DE]'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold">
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>{activeFreshness.noticeAr || `مصدر البيانات: ${activeFreshness.sourceName}`}</span>
                    </div>
                    <div className="text-[11px] font-mono opacity-85" dir="ltr">
                      {activeFreshness.sourceName} • AI Cost: $0.00
                    </div>
                  </div>
                )}

                {/* 3 Strictly Separated Evaluation Metrics */}
                <div
                  className={`grid grid-cols-1 sm:grid-cols-2 ${
                    settings.showGoldPulseScore !== false ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
                  } gap-4`}
                >
                  <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-4 space-y-2">
                    <span className="text-[11px] text-[#8A8F99] font-bold block">
                      1. ثقة قراءة البيانات (Analysis Confidence)
                    </span>
                    <div className="text-2xl font-black text-white">{confScore}%</div>
                    <div className="h-1.5 bg-[#050506] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#D4D7DE] rounded-full"
                        style={{ width: `${Math.min(100, confScore)}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-[#8A8F99]">{confLabelAr}</p>
                  </div>

                  <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-4 space-y-2">
                    <span className="text-[11px] text-[#8A8F99] font-bold block">
                      2. جودة إعداد الصفقة (Setup Quality)
                    </span>
                    <div className="text-2xl font-black text-white">
                      {qualityScore}/100{' '}
                      <span className="text-xs px-2 py-0.5 rounded bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35">
                        Grade {currentResult.setupGrade}
                      </span>
                    </div>
                    <div className="h-1.5 bg-[#050506] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#C9A24B] rounded-full"
                        style={{ width: `${Math.min(100, qualityScore)}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-[#8A8F99]">{qualityLabelAr}</p>
                  </div>

                  <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-4 space-y-2">
                    <span className="text-[11px] text-[#8A8F99] font-bold block">
                      3. الاحتمالية الإحصائية المقدرة (Win Probability)
                    </span>
                    {typeof estWinProb === 'number' ? (
                      <div className="text-2xl font-black text-white">{estWinProb}%</div>
                    ) : (
                      <div className="text-xs font-black text-[#D4D7DE]">{estWinLabelAr}</div>
                    )}
                    <p className="text-[10px] text-[#8A8F99] leading-relaxed">{estWinNoteAr}</p>
                  </div>

                  {settings.showGoldPulseScore !== false && (
                    <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-4 space-y-2">
                      <span className="text-[11px] text-[#8A8F99] font-bold block">
                        تقييم GoldPulse Live الموحد
                      </span>
                      <div className="text-2xl font-black text-white">
                        {currentResult.goldPulseScore}/100{' '}
                        <span className="text-xs text-[#D4D7DE]">{currentResult.goldPulseRating}</span>
                      </div>
                      <p className="text-[10px] text-[#8A8F99] line-clamp-2">
                        {currentResult.goldPulseScoreRationaleAr}
                      </p>
                    </div>
                  )}
                </div>

                {/* Interactive Institutional Chart vs Snapshot & Original Section */}
                <div
                  ref={annotatedSectionRef}
                  className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-3 sm:p-6 space-y-4 min-w-0 max-w-full overflow-hidden"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
                    <div>
                      <h3 className="text-base font-black text-white flex items-center gap-2">
                        <Eye className="w-5 h-5 text-[#D4D7DE]" />
                        <span>غرفة الشارت التفاعلي المؤسسي (Interactive Analysis Terminal)</span>
                      </h3>
                      <p className="text-[11px] text-[#8A8F99]">
                        رسم كمي تفاعلي فائق الوضوح بدون تداخل عناوين مع محور أسعار مخصص، تكبير وتنقل، وفصل كامل لطبقات التحليل.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => setChartViewTab('annotated')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          chartViewTab === 'annotated'
                            ? 'bg-[#C9A24B] text-[#050506]'
                            : 'bg-[#050506] text-[#B0B5BF] border border-white/10 hover:text-white'
                        }`}
                      >
                        الشارت التفاعلي المؤسسي
                      </button>
                      <button
                        onClick={() => setChartViewTab('compare')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          chartViewTab === 'compare'
                            ? 'bg-[#C9A24B] text-[#050506]'
                            : 'bg-[#050506] text-[#B0B5BF] border border-white/10 hover:text-white'
                        }`}
                      >
                        مقارنة قبل / بعد
                      </button>
                      <button
                        onClick={() => setChartViewTab('original')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          chartViewTab === 'original'
                            ? 'bg-[#C9A24B] text-[#050506]'
                            : 'bg-[#050506] text-[#B0B5BF] border border-white/10 hover:text-white'
                        }`}
                      >
                        الصورة الأصلية
                      </button>
                      <button
                        onClick={() => setChartViewTab('snapshot')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          chartViewTab === 'snapshot'
                            ? 'bg-[#C9A24B] text-[#050506]'
                            : 'bg-[#050506] text-[#B0B5BF] border border-white/10 hover:text-white'
                        }`}
                      >
                        لقطة التقرير (PNG)
                      </button>
                      {(chartViewTab === 'original' || chartViewTab === 'snapshot') && (
                        <button
                          onClick={() =>
                            setZoomImageUrl(
                              chartViewTab === 'original'
                                ? currentResult.rawImageUrl
                                : currentResult.annotatedImageUrl || currentResult.rawImageUrl
                            )
                          }
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#050506] text-[#D4D7DE] border border-white/10 hover:border-[#C9A24B]/50 flex items-center gap-1 cursor-pointer"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                          <span>تكبير</span>
                        </button>
                      )}
                      <button
                        onClick={handleDownloadAnnotated}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#050506] text-[#D4D7DE] border border-[#C9A24B]/40 hover:bg-[#111115] hover:text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>PNG</span>
                      </button>
                    </div>
                  </div>

                  {chartViewTab === 'compare' ? (
                    <BeforeAfterSlider
                      beforeImage={currentResult.rawImageUrl}
                      afterImage={currentResult.annotatedImageUrl || currentResult.rawImageUrl}
                    />
                  ) : chartViewTab === 'annotated' &&
                    Array.isArray(currentResult.ohlcvCandles) &&
                    currentResult.ohlcvCandles.length >= 2 ? (
                    <InstitutionalChartCanvas analysis={currentResult} />
                  ) : (
                    <div className="space-y-3">
                      {chartViewTab === 'original' &&
                        currentResult.analysisMode === 'image_and_market' && (
                          <div className="p-3 rounded-xl bg-[#111115] border border-white/15 text-[11px] text-[#D4D7DE]">
                            ملاحظة دقة الإحداثيات: هذه هي صورتك المرفوعة الأصلية دون تعديل؛ بينما تُسقط المناطق والمستويات الكميّة في التبويب التفاعلي على شموع السوق المتزامنة لضمان تطابق السعر والمحور بنسبة 100% دون تخمين على البكسل.
                          </div>
                        )}
                      <div className="rounded-xl overflow-hidden bg-[#050506] border border-white/10 max-h-[560px]">
                        <img
                          src={
                            chartViewTab === 'original'
                              ? currentResult.rawImageUrl
                              : currentResult.annotatedImageUrl || currentResult.rawImageUrl
                          }
                          alt={currentResult.pairSymbol}
                          className="w-full h-full max-h-[540px] object-contain mx-auto"
                        />
                      </div>
                    </div>
                  )}

                  {/* Annotation Color Legend */}
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#B0B5BF] pt-1">
                    <span className="font-bold text-[#8A8F99]">دليل التخطيط:</span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#D4D7DE]" /> منطقة الدخول (Entry Zone)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#B0B5BF]" /> وقف الخسارة و OB-/Supply
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#C9A24B]" /> الأهداف و OB+/Demand
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#D4D7DE]" /> فجوة القيمة العادلة (FVG)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#C9A24B]" /> السيولة والسعر الحالي
                    </span>
                  </div>
                </div>

                {/* Institutional Trade Setup Card + Interactive Position Calculator */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Trade Setup Card (7 cols) */}
                  <div className="lg:col-span-7 min-w-0 max-w-full bg-[#0B0B0F] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                      <div>
                        <span className="text-xs text-[#8A8F99] block">خطة الصفقة المؤسسية</span>
                        <h3 className="text-lg font-black text-white">
                          {currentResult.pairSymbol} • {currentResult.timeframe} •{' '}
                          <span className="text-[#D4D7DE]">
                            {currentResult.currentPrice
                              ? `السعر الحالي: ${fmtPrice(currentResult.currentPrice)}`
                              : currentResult.assetLabelAr}
                          </span>
                        </h3>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-black inline-flex items-center gap-1.5 border ${
                            currentResult.tradeType === 'BUY'
                              ? 'bg-[#111115] border-[#C9A24B]/50 text-[#D4D7DE]'
                              : currentResult.tradeType === 'SELL'
                              ? 'bg-[#111115] border-white/25 text-[#B0B5BF]'
                              : 'bg-[#111115] border-white/15 text-[#8A8F99]'
                          }`}
                        >
                          {currentResult.tradeType === 'BUY' ? (
                            <TrendingUp className="w-4 h-4" />
                          ) : currentResult.tradeType === 'SELL' ? (
                            <TrendingDown className="w-4 h-4" />
                          ) : (
                            <Minus className="w-4 h-4" />
                          )}
                          <span>{currentResult.tradeType}</span>
                        </span>
                        <span className="px-3 py-1.5 rounded-xl bg-[#050506] border border-white/10 text-xs font-black text-[#D4D7DE]">
                          R:R {currentResult.riskRewardRatio || 'N/A'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                      <div className="bg-[#050506] border border-white/10 p-3 rounded-xl">
                        <span className="text-[#8A8F99] block mb-1">الدخول الأساسي</span>
                        <strong className="text-white text-sm font-black">
                          {fmtPrice(currentResult.optimalEntry)}
                        </strong>
                      </div>
                      <div className="bg-[#050506] border border-white/20 p-3 rounded-xl">
                        <span className="text-[#8A8F99] block mb-1">وقف الخسارة (SL)</span>
                        <strong className="text-[#B0B5BF] text-sm font-black">
                          {fmtPrice(currentResult.stopLoss)}
                        </strong>
                      </div>
                      <div className="bg-[#050506] border border-white/10 p-3 rounded-xl">
                        <span className="text-[#8A8F99] block mb-1">نمط التنفيذ</span>
                        <strong className="text-[#D4D7DE] text-xs font-black">
                          {activeTradeSetup?.executionMode === 'IMMEDIATE'
                            ? 'دخول فوري وفق الشروط'
                            : activeTradeSetup?.executionMode === 'NO_TRADE'
                            ? 'انتظار ومراقبة'
                            : 'انتظار تأكيد السعر'}
                        </strong>
                      </div>

                      <div className="bg-[#050506] border border-[#C9A24B]/40 p-3 rounded-xl">
                        <span className="text-[#8A8F99] block mb-1">الهدف الأول (TP1)</span>
                        <strong className="text-white text-sm font-black">
                          {fmtPrice(currentResult.takeProfit1)}
                        </strong>
                      </div>
                      <div className="bg-[#050506] border border-[#C9A24B]/40 p-3 rounded-xl">
                        <span className="text-[#8A8F99] block mb-1">الهدف الثاني (TP2)</span>
                        <strong className="text-white text-sm font-black">
                          {fmtPrice(currentResult.takeProfit2)}
                        </strong>
                      </div>
                      <div className="bg-[#050506] border border-[#C9A24B]/40 p-3 rounded-xl">
                        <span className="text-[#8A8F99] block mb-1">الهدف الثالث (TP3)</span>
                        <strong className="text-white text-sm font-black">
                          {fmtPrice(currentResult.takeProfit3)}
                        </strong>
                      </div>
                    </div>

                    {activeTradeSetup?.optimalEntryZone && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="bg-[#050506] border border-white/10 p-3 rounded-xl">
                          <span className="text-[#8A8F99] block mb-1">نطاق الدخول المثالي:</span>
                          <strong className="text-white">
                            {fmtPrice(activeTradeSetup.optimalEntryZone.min)} —{' '}
                            {fmtPrice(activeTradeSetup.optimalEntryZone.max)}
                          </strong>
                        </div>
                        {activeTradeSetup.alternativeEntryZone && (
                          <div className="bg-[#050506] border border-white/10 p-3 rounded-xl">
                            <span className="text-[#8A8F99] block mb-1">نطاق الدخول البديل (ثانوي):</span>
                            <strong className="text-[#D4D7DE]">
                              {fmtPrice(activeTradeSetup.alternativeEntryZone.min)} —{' '}
                              {fmtPrice(activeTradeSetup.alternativeEntryZone.max)}
                            </strong>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="space-y-2 text-xs bg-[#050506] border border-white/10 p-4 rounded-xl">
                      <div>
                        <strong className="text-[#D4D7DE]">شروط التفعيل والتأكيد: </strong>
                        <span className="text-[#B0B5BF]">
                          {currentResult.entryConditionsAr ||
                            activeTradeSetup?.activationConditionsAr?.join(' • ') ||
                            activeTradeSetup?.confirmationTriggersAr?.join(' • ') ||
                            'انتظار إغلاق شمعة واضحة داخل منطقة الدخول.'}
                        </span>
                      </div>
                      <div>
                        <strong className="text-[#B0B5BF]">شرط الإلغاء (Invalidation): </strong>
                        <span className="text-[#B0B5BF]">
                          {currentResult.invalidationDetailsAr ||
                            activeTradeSetup?.invalidationConditionAr}
                        </span>
                      </div>
                      {(activeTradeSetup?.validityDurationAr || activeTradeSetup?.validityWindowAr) && (
                        <div>
                          <strong className="text-[#D4D7DE]">صلاحية الإعداد: </strong>
                          <span className="text-[#B0B5BF]">
                            {activeTradeSetup.validityDurationAr || activeTradeSetup.validityWindowAr}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Interactive Risk & Position Size Calculator (5 cols) */}
                  <div className="lg:col-span-5 min-w-0 max-w-full bg-[#0B0B0F] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4">
                    <h3 className="text-base font-black text-white flex items-center gap-2 border-b border-white/10 pb-3">
                      <Calculator className="w-5 h-5 text-[#D4D7DE]" />
                      <span>حاسبة المخاطرة وحجم الصفقة</span>
                    </h3>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1">
                        <label className="text-[#8A8F99] font-bold block">رأس المال ($)</label>
                        <input
                          type="number"
                          min={10}
                          value={accountCapitalUsd}
                          onChange={(e) => setAccountCapitalUsd(Math.max(0, Number(e.target.value)))}
                          className="w-full bg-[#050506] border border-white/10 rounded-xl px-3 py-2 text-white font-bold focus:outline-none focus:border-[#C9A24B]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[#8A8F99] font-bold block">نسبة المخاطرة (%)</label>
                        <input
                          type="number"
                          min={0.1}
                          max={10}
                          step={0.25}
                          value={riskPercent}
                          onChange={(e) => setRiskPercent(Math.max(0.1, Number(e.target.value)))}
                          className="w-full bg-[#050506] border border-white/10 rounded-xl px-3 py-2 text-white font-bold focus:outline-none focus:border-[#C9A24B]"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {[0.5, 1, 2].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setRiskPercent(pct)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                            riskPercent === pct
                              ? 'bg-[#C9A24B] text-[#050506]'
                              : 'bg-[#050506] border border-white/10 text-[#B0B5BF] hover:text-white'
                          }`}
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2.5 bg-[#050506] border border-white/10 rounded-xl p-4 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#8A8F99]">قيمة المخاطرة بالدولار:</span>
                        <strong className="text-[#B0B5BF]">${riskUsd.toLocaleString('en-US')}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#8A8F99]">مسافة وقف الخسارة (نقطة سعرية):</span>
                        <strong className="text-white">
                          {stopDistance > 0 ? stopDistance.toFixed(4) : 'غير متوفر'}
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#8A8F99]">حجم المركز المقترح (Units / Qty):</span>
                        <strong className="text-white text-sm font-black">
                          {suggestedUnits > 0 ? `${suggestedUnits} وحدة` : 'يتطلب مسافة وقف'}
                        </strong>
                      </div>
                      <div className="flex justify-between pt-2 border-t border-white/10">
                        <span className="text-[#8A8F99]">العائد المتوقع عند TP1:</span>
                        <strong className="text-white">
                          {tp1ProfitUsd > 0 ? `+$${tp1ProfitUsd.toLocaleString('en-US')}` : '-'}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Multi-Timeframe Intelligence (MTF) Section */}
                {activeMtf && (
                  <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4 min-w-0 max-w-full overflow-hidden">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
                      <h3 className="text-base font-black text-white flex items-center gap-2">
                        <GitBranch className="w-5 h-5 text-[#D4D7DE]" />
                        <span>التكامل متعدد الأطر الزمنية (Multi-Timeframe Intelligence)</span>
                      </h3>
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                          activeMtf.available
                            ? 'bg-[#111115] text-[#D4D7DE] border-[#C9A24B]/40'
                            : 'bg-[#111115] text-[#D4D7DE] border-white/15'
                        }`}
                      >
                        {activeMtf.available
                          ? `متصل بتغذية حية (${activeMtf.sourceLabel || 'Market Feed'})`
                          : 'إطار زمني واحد فقط'}
                      </span>
                    </div>

                    {(activeMtf.noticeAr || (activeMtf as any).fallbackNoticeAr) && (
                      <div className="p-3 rounded-xl bg-[#111115] border border-[#C9A24B]/35 text-xs text-[#D4D7DE]">
                        {activeMtf.noticeAr || (activeMtf as any).fallbackNoticeAr}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="bg-[#050506] border border-white/10 p-3.5 rounded-xl">
                        <span className="text-[#8A8F99] block mb-1">الاتجاه طويل المدى (Daily/Weekly/Monthly)</span>
                        <strong className="text-white uppercase">{activeMtf.longTermBias}</strong>
                      </div>
                      <div className="bg-[#050506] border border-white/10 p-3.5 rounded-xl">
                        <span className="text-[#8A8F99] block mb-1">الاتجاه متوسط المدى (H4/H1)</span>
                        <strong className="text-white uppercase">{activeMtf.mediumTermBias}</strong>
                      </div>
                      <div className="bg-[#050506] border border-white/10 p-3.5 rounded-xl">
                        <span className="text-[#8A8F99] block mb-1">الاتجاه قصير المدى (M30–M1)</span>
                        <strong className="text-white uppercase">{activeMtf.shortTermBias}</strong>
                      </div>
                    </div>

                    {activeMtf.frames.length > 0 && (
                      <div className="w-full max-w-full overflow-x-auto rounded-xl border border-white/10">
                        <table className="w-full min-w-[480px] text-right text-xs">
                          <thead>
                            <tr className="border-b border-white/10 text-[#8A8F99]">
                              <th className="py-2 px-3">الفريم</th>
                              <th className="py-2 px-3">المصدر</th>
                              <th className="py-2 px-3">الاتجاه</th>
                              <th className="py-2 px-3">الهيكل</th>
                              <th className="py-2 px-3">EMA 9 / 20 / 50 / 200</th>
                              <th className="py-2 px-3">RSI 14</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeMtf.frames.map((frame: any) => (
                              <tr key={frame.timeframe} className="border-b border-white/10">
                                <td className="py-2 px-3 font-black text-white">{frame.timeframe}</td>
                                <td className="py-2 px-3 text-[#8A8F99]">
                                  {frame.source || activeMtf.sourceLabel || '-'}
                                </td>
                                <td className="py-2 px-3 font-bold text-white uppercase">
                                  {frame.trend || frame.bias || '-'}
                                </td>
                                <td className="py-2 px-3 text-[#B0B5BF]">
                                  {frame.structureNoteAr || frame.structure || '-'}
                                </td>
                                <td className="py-2 px-3 text-[#D4D7DE] font-mono" dir="ltr">
                                  {fmtPrice(frame.ema9)} / {fmtPrice(frame.ema20)} / {fmtPrice(frame.ema50)} /{' '}
                                  {fmtPrice(frame.ema200)}
                                </td>
                                <td className="py-2 px-3 text-[#D4D7DE]">
                                  {typeof frame.rsi14 === 'number' ? frame.rsi14.toFixed(1) : '-'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="bg-[#050506] border border-white/10 p-3.5 rounded-xl space-y-1.5">
                        <strong className="text-white block">نقاط التوافق (Strong & Weak Confluences):</strong>
                        {activeMtf.strongConfluencesAr && activeMtf.strongConfluencesAr.length > 0 && (
                          <div className="space-y-1">
                            {activeMtf.strongConfluencesAr.map((c, i) => (
                              <p key={`s_${i}`} className="text-[#D4D7DE] font-bold">
                                • [قوي] {c}
                              </p>
                            ))}
                          </div>
                        )}
                        {activeMtf.weakConfluencesAr && activeMtf.weakConfluencesAr.length > 0 && (
                          <div className="space-y-1">
                            {activeMtf.weakConfluencesAr.map((c, i) => (
                              <p key={`w_${i}`} className="text-[#B0B5BF]">
                                • [متوسط] {c}
                              </p>
                            ))}
                          </div>
                        )}
                        {(!activeMtf.strongConfluencesAr?.length &&
                          !activeMtf.weakConfluencesAr?.length &&
                          activeMtf.confluencesAr.length > 0) &&
                          activeMtf.confluencesAr.map((c, i) => (
                            <p key={i} className="text-[#B0B5BF]">
                              • {c}
                            </p>
                          ))}
                        {!activeMtf.confluencesAr.length &&
                          !activeMtf.strongConfluencesAr?.length &&
                          !activeMtf.weakConfluencesAr?.length && (
                            <p className="text-[#8A8F99]">لا توجد نقاط توافق إضافية خارج الفريم الحالي.</p>
                          )}
                      </div>
                      <div className="bg-[#050506] border border-white/10 p-3.5 rounded-xl space-y-1">
                        <strong className="text-[#D4D7DE] block">نقاط التعارض (Conflicts):</strong>
                        {activeMtf.conflictsAr.length > 0 ? (
                          activeMtf.conflictsAr.map((c, i) => (
                            <p key={i} className="text-[#B0B5BF]">
                              • {c}
                            </p>
                          ))
                        ) : (
                          <p className="text-[#8A8F99]">لم تُرصد تعارضات هيكلية حادة بين الأطر المتوفرة.</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Price Action, SMC Map & Technical Indicators */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* SMC + Price Action */}
                  <div className="min-w-0 max-w-full bg-[#0B0B0F] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4">
                    <h3 className="text-base font-black text-white">
                      تحليل Smart Money Concepts & Price Action
                    </h3>
                    {currentResult.priceAction && (
                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div className="bg-[#050506] border border-white/10 p-3 rounded-xl">
                          <span className="text-[#8A8F99] block">الزخم والتقلب</span>
                          <strong className="text-white text-[11px] leading-snug block mt-0.5">
                            {currentResult.priceAction.momentumAr ||
                              (currentResult.priceAction as any).momentumState}{' '}
                            •{' '}
                            {currentResult.priceAction.volatilityAr ||
                              (currentResult.priceAction as any).volatilityState}
                          </strong>
                        </div>
                        <div className="bg-[#050506] border border-white/10 p-3 rounded-xl">
                          <span className="text-[#8A8F99] block">نطاق التوازن SMC</span>
                          <strong className="text-white uppercase">
                            {currentResult.smcAnalysis?.currentZonePosition ||
                              currentResult.smartMoney?.equilibriumZone?.zone ||
                              'غير محدد'}
                          </strong>
                        </div>
                      </div>
                    )}

                    <div className="space-y-2 text-xs">
                      <div className="bg-[#050506] border border-white/10 p-3 rounded-xl space-y-1.5">
                        <strong className="text-[#D4D7DE] block">
                          مناطق SMC المؤسسية الموثقة ({activeSmcElements.length}):
                        </strong>
                        {activeSmcElements.length > 0 ? (
                          activeSmcElements.slice(0, 12).map((el, i) => {
                            const st = el.status || 'active';
                            const isLive = st === 'unmitigated' || st === 'active';
                            const isPart = st === 'partially_mitigated';
                            return (
                              <div
                                key={i}
                                className="flex flex-col gap-0.5 border-b border-white/10 pb-1.5 last:border-b-0 last:pb-0"
                              >
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-black text-white">
                                      {el.category} {el.timeframe ? `(${el.timeframe})` : ''}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                        isLive
                                          ? 'bg-[#111115] text-white border-[#C9A24B]/35'
                                          : isPart
                                          ? 'bg-[#111115] text-[#D4D7DE] border-white/15'
                                          : 'bg-[#111115] text-[#8A8F99] border-white/10'
                                      }`}
                                    >
                                      {isLive ? 'نشطة' : isPart ? 'مختبرة جزئياً' : 'مستهلكة'}
                                    </span>
                                  </div>
                                  <span className="text-[#D4D7DE] font-mono text-[11px]" dir="ltr">
                                    [{fmtPrice(el.minPrice)} – {fmtPrice(el.maxPrice)}]
                                  </span>
                                </div>
                                <p className="text-[#B0B5BF] text-[11px]">{el.locationAr}</p>
                              </div>
                            );
                          })
                        ) : (
                          <p className="text-[#8A8F99]">
                            {currentResult.smcAnalysis?.summaryAr ||
                              'لم تُرصد مناطق SMC غير مغطاة في النطاق الحالي.'}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Verified Indicators Only */}
                  <div className="min-w-0 max-w-full bg-[#0B0B0F] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4">
                    <h3 className="text-base font-black text-white">
                      المؤشرات الفنية الكمية (بدون أرقام مختلقة)
                    </h3>
                    {activeIndicators.length > 0 ? (
                      <div className="space-y-2.5">
                        {activeIndicators.map((ind: any, idx: number) => (
                          <div
                            key={idx}
                            className="bg-[#050506] border border-white/10 p-3 rounded-xl flex items-center justify-between gap-3 text-xs"
                          >
                            <div>
                              <strong className="text-white">{ind.name}</strong>
                              <p className="text-[11px] text-[#8A8F99]">
                                {ind.signalAr || ind.interpretationAr}
                              </p>
                            </div>
                            <div className="text-left shrink-0">
                              <div className="font-black text-white">
                                {ind.valueText || 'غير متاح'}
                              </div>
                              <div className="text-[10px] text-[#D4D7DE]">{ind.source}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#8A8F99] bg-[#050506] border border-white/10 p-4 rounded-xl">
                        لم تكن هناك مؤشرات متوفرة لهذه الأداة.
                      </p>
                    )}
                  </div>
                </div>

                {/* Alternative Scenarios Matrix */}
                {currentResult.scenariosMatrix && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-[#0B0B0F] border border-[#C9A24B]/40 rounded-2xl p-5 space-y-2 text-xs">
                      <h4 className="font-black text-white text-sm">السيناريو الصاعد</h4>
                      <p className="text-[#B0B5BF] leading-relaxed">
                        {currentResult.scenariosMatrix.bullish.summaryAr}
                      </p>
                      <div className="pt-2 border-t border-white/10 text-[11px] text-[#8A8F99]">
                        <strong className="text-[#D4D7DE]">التأكيد: </strong>
                        {currentResult.scenariosMatrix.bullish.confirmationAr}
                      </div>
                    </div>

                    <div className="bg-[#0B0B0F] border border-white/20 rounded-2xl p-5 space-y-2 text-xs">
                      <h4 className="font-black text-[#D4D7DE] text-sm">السيناريو الهابط</h4>
                      <p className="text-[#B0B5BF] leading-relaxed">
                        {currentResult.scenariosMatrix.bearish.summaryAr}
                      </p>
                      <div className="pt-2 border-t border-white/10 text-[11px] text-[#8A8F99]">
                        <strong className="text-[#B0B5BF]">التأكيد: </strong>
                        {currentResult.scenariosMatrix.bearish.confirmationAr}
                      </div>
                    </div>

                    <div className="bg-[#0B0B0F] border border-white/15 rounded-2xl p-5 space-y-2 text-xs">
                      <h4 className="font-black text-[#D4D7DE] text-sm">السيناريو المحايد / العرضي</h4>
                      <p className="text-[#B0B5BF] leading-relaxed">
                        {currentResult.scenariosMatrix.neutral.summaryAr}
                      </p>
                      <div className="pt-2 border-t border-white/10 text-[11px] text-[#8A8F99]">
                        <strong className="text-[#B0B5BF]">حدود النطاق: </strong>
                        {currentResult.scenariosMatrix.neutral.confirmationAr}
                      </div>
                    </div>
                  </div>
                )}

                {/* Complete 10-Section Institutional Arabic Report */}
                <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-6 space-y-4">
                  <h3 className="text-base font-black text-white flex items-center gap-2 border-b border-white/10 pb-3">
                    <FileText className="w-5 h-5 text-[#D4D7DE]" />
                    <span>التقرير الفني المؤسسي الكامل (10 أقسام احترافية)</span>
                  </h3>

                  {currentResult.reportSections ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      {[
                        { t: '1. ملخص السوق', v: currentResult.reportSections.marketSummaryAr },
                        {
                          t: '2. الاتجاه العام',
                          v:
                            currentResult.reportSections.overallTrendAr ||
                            (currentResult.reportSections as any).generalTrendAr,
                        },
                        {
                          t: '3. هيكل السوق (Market Structure)',
                          v: currentResult.reportSections.marketStructureAr,
                        },
                        {
                          t: '4. السيولة و Smart Money',
                          v:
                            currentResult.reportSections.smartMoneyAnalysisAr ||
                            (currentResult.reportSections as any).smartMoneyAr,
                        },
                        {
                          t: '5. المؤشرات الفنية الفعالة',
                          v: currentResult.reportSections.technicalIndicatorsAr,
                        },
                        {
                          t: '6. استراتيجية الدخول المثالية',
                          v: currentResult.reportSections.entryStrategyAr,
                        },
                        {
                          t: '7. الأهداف ووقف الخسارة',
                          v:
                            currentResult.reportSections.stopLossAndTargetsAr ||
                            (currentResult.reportSections as any).stopAndTargetsAr,
                        },
                        {
                          t: '8. إدارة المخاطر وحجم الصفقة',
                          v: currentResult.reportSections.riskManagementAr,
                        },
                        {
                          t: '9. السيناريوهات البديلة',
                          v: currentResult.reportSections.alternativeScenariosAr,
                        },
                        {
                          t: '10. القرار النهائي المحايد',
                          v: currentResult.reportSections.finalVerdictAr,
                        },
                      ].map((sec) => (
                        <div
                          key={sec.t}
                          className="bg-[#050506] border border-white/10 border-r-2 border-r-[#C9A24B]/60 p-4 rounded-xl space-y-1.5"
                        >
                          <h4 className="font-black text-white">{sec.t}</h4>
                          <p className="text-[#B0B5BF] leading-relaxed">{sec.v}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-[#050506] border border-white/10 p-4 rounded-xl text-xs text-[#B0B5BF] leading-relaxed">
                      {currentResult.rationaleAr}
                    </div>
                  )}
                </div>

                {/* Engine Signals & Verified Elements Audit Log */}
                <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <h3 className="text-base font-black text-white flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-[#D4D7DE]" />
                      <span>سجل الإشارات والعناصر المعتمدة من المحرك (Engine Audit Log)</span>
                    </h3>
                    <span className="px-2.5 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-[11px] font-mono font-bold">
                      {currentResult.modelUsed || 'goldprice-native-quant-v2'} • $0.00 AI Cost
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                    <div className="bg-[#050506] border border-white/10 p-3 rounded-xl">
                      <span className="text-[10px] text-[#8A8F99] block">الشموع المحللة</span>
                      <strong className="text-white font-mono">
                        {currentResult.ohlcvCandles?.length || 0} شمعة
                      </strong>
                    </div>
                    <div className="bg-[#050506] border border-white/10 p-3 rounded-xl">
                      <span className="text-[10px] text-[#8A8F99] block">عناصر SMC</span>
                      <strong className="text-[#D4D7DE] font-mono">
                        {activeSmcElements.length} منطقة
                      </strong>
                    </div>
                    <div className="bg-[#050506] border border-white/10 p-3 rounded-xl">
                      <span className="text-[10px] text-[#8A8F99] block">أحداث BOS / CHoCH</span>
                      <strong className="text-white font-mono">
                        {(currentResult.priceAction?.bos?.length || 0) +
                          (currentResult.priceAction?.choch?.length || 0)}
                      </strong>
                    </div>
                    <div className="bg-[#050506] border border-white/10 p-3 rounded-xl">
                      <span className="text-[10px] text-[#8A8F99] block">المؤشرات الكمية</span>
                      <strong className="text-white font-mono">
                        {activeIndicators.length} مؤشر
                      </strong>
                    </div>
                    <div className="bg-[#050506] border border-white/10 p-3 rounded-xl">
                      <span className="text-[10px] text-[#8A8F99] block">الدعوم والمقاومات</span>
                      <strong className="text-white font-mono">
                        {(currentResult.supportLevels?.length || 0) +
                          (currentResult.resistanceLevels?.length || 0)} مستوى
                      </strong>
                    </div>
                    <div className="bg-[#050506] border border-white/10 p-3 rounded-xl">
                      <span className="text-[10px] text-[#8A8F99] block">أسباب القرار / التبرير</span>
                      <strong className="text-[#D4D7DE] font-mono">
                        {currentResult.latencyMs ? `${(currentResult.latencyMs / 1000).toFixed(2)}s` : 'فوري'}
                      </strong>
                    </div>
                  </div>

                  {currentResult.rationaleAr && (
                    <div className="bg-[#050506] border border-white/10 p-3.5 rounded-xl text-xs text-[#B0B5BF] leading-relaxed">
                      <strong className="text-white block mb-1">خلاصة قرار المحرك الكمي:</strong>
                      {currentResult.rationaleAr}
                    </div>
                  )}
                </div>

                {/* 6 Mandatory Action Buttons Bar + Feedback + Inline Outcome Tracker */}
                <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      onClick={handleSaveBookmark}
                      className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 border cursor-pointer transition-colors ${
                        currentResult.isBookmarked
                          ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B]'
                          : 'bg-[#050506] text-white border-white/10 hover:border-[#C9A24B]/60'
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${currentResult.isBookmarked ? 'fill-[#050506]' : ''}`} />
                      <span>{currentResult.isBookmarked ? 'محفوظ في حسابي' : 'حفظ التحليل في حسابي'}</span>
                    </button>

                    <button
                      onClick={() => {
                        setChartViewTab('annotated');
                        annotatedSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="px-4 py-2.5 rounded-xl text-xs font-black bg-[#050506] text-white border border-white/10 hover:border-[#C9A24B]/60 flex items-center gap-2 cursor-pointer"
                    >
                      <Eye className="w-4 h-4 text-[#D4D7DE]" />
                      <span>عرض الشارت المرسوم</span>
                    </button>

                    <button
                      onClick={() => exportAnalysisToPdf(currentResult)}
                      className="px-4 py-2.5 rounded-xl text-xs font-black bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] flex items-center gap-2 cursor-pointer"
                    >
                      <FileText className="w-4 h-4" />
                      <span>تحميل تقرير PDF</span>
                    </button>

                    <button
                      onClick={handleCopyTradeDetails}
                      className="px-4 py-2.5 rounded-xl text-xs font-black bg-[#050506] text-white border border-white/10 hover:border-[#C9A24B]/50 flex items-center gap-2 cursor-pointer"
                    >
                      <Copy className="w-4 h-4 text-[#D4D7DE]" />
                      <span>نسخ تفاصيل الصفقة</span>
                    </button>

                    <button
                      onClick={() => setShareAnalysis(currentResult)}
                      className="px-4 py-2.5 rounded-xl text-xs font-black bg-[#050506] text-white border border-white/10 hover:border-[#C9A24B]/60 flex items-center gap-2 cursor-pointer"
                    >
                      <Share2 className="w-4 h-4 text-[#D4D7DE]" />
                      <span>مشاركة عبر رابط آمن</span>
                    </button>

                    {!isSharedReadOnly && (
                      <button
                        onClick={() => setShowTrackerBar(!showTrackerBar)}
                        className="px-4 py-2.5 rounded-xl text-xs font-black bg-[#111115] hover:bg-[#17171D] border border-white/15 hover:border-[#C9A24B]/50 text-[#D4D7DE] hover:text-white flex items-center gap-2 cursor-pointer"
                      >
                        <Target className="w-4 h-4" />
                        <span>تتبع نتيجة الصفقة لاحقاً</span>
                      </button>
                    )}

                    {settings.enableFeedback !== false && (
                      <button
                        onClick={() => setFeedbackAnalysis(currentResult)}
                        className="px-4 py-2.5 rounded-xl text-xs font-bold bg-[#050506] text-[#B0B5BF] border border-white/10 hover:text-white hover:border-[#C9A24B]/50 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Star className="w-3.5 h-3.5" />
                        <span>تقييم</span>
                      </button>
                    )}
                  </div>

                  {showTrackerBar && !isSharedReadOnly && (
                    <div className="bg-[#050506] border border-white/10 rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-white">
                          الحالة المسجلة حالياً:{' '}
                          <strong className="text-[#D4D7DE]">
                            {currentResult.verificationStatus || 'PENDING'}
                          </strong>
                        </span>
                        <button
                          onClick={() => handleTrackMarketOutcome()}
                          disabled={checkingMarketOutcome}
                          className="px-3.5 py-1.5 rounded-lg bg-[#111115] text-[#D4D7DE] border border-white/15 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${checkingMarketOutcome ? 'animate-spin' : ''}`}
                          />
                          <span>فحص تلقائي من حركة السوق الفعلي</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-2 text-[11px]">
                        {(
                          [
                            ['TP1_HIT', 'تحقق TP1'],
                            ['TP2_HIT', 'تحقق TP2'],
                            ['TP3_HIT', 'تحقق TP3'],
                            ['SL_HIT', 'ضرب SL'],
                            ['INVALIDATED', 'إلغاء الفكرة'],
                            ['EXPIRED', 'انتهت الصلاحية'],
                          ] as [VerificationStatusType, string][]
                        ).map(([statusKey, label]) => (
                          <button
                            key={statusKey}
                            onClick={() => handleTrackMarketOutcome(statusKey)}
                            disabled={checkingMarketOutcome}
                            className="px-3 py-1.5 rounded-lg bg-[#0B0B0F] border border-white/10 hover:border-[#C9A24B]/60 text-[#D4D7DE] font-bold cursor-pointer"
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Quick Recent History Strip */}
            {recentHistory.length > 0 && (
              <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-white flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#D4D7DE]" />
                    <span>أحدث التحليلات المحفوظة</span>
                  </h3>
                  <button
                    onClick={() => setMainView('history')}
                    className="text-xs font-bold text-[#D4D7DE] hover:text-white hover:underline cursor-pointer"
                  >
                    عرض السجل الكامل
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {recentHistory
                    .filter((h) => h && !h.isAbortedResult)
                    .slice(0, 4)
                    .map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setCurrentResult(item);
                          setSelectedImageBase64(item.rawImageUrl || null);
                          setIsSharedReadOnly(false);
                          setChartViewTab('annotated');
                          window.scrollTo({ top: 320, behavior: 'smooth' });
                        }}
                        className="text-right bg-[#050506] border border-white/10 hover:border-[#C9A24B]/60 rounded-xl p-3 space-y-1.5 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <strong className="text-white">{item.pairSymbol}</strong>
                          <span
                            className={`font-black ${
                              item.tradeType === 'BUY'
                                ? 'text-[#D4D7DE]'
                                : item.tradeType === 'SELL'
                                ? 'text-[#B0B5BF]'
                                : 'text-[#8A8F99]'
                            }`}
                          >
                            {item.tradeType}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#8A8F99] flex items-center justify-between">
                          <span>{item.timeframe}</span>
                          <span>{item.verificationStatus || 'PENDING'}</span>
                        </div>
                      </button>
                    ))}
                </div>
              </div>
            )}
          </>
        )}
        <div className="pt-4">
          <FinancialYmylNotice variant="analysis" />
        </div>
      </div>

      {/* Full-Screen Zoom Lightbox */}
      {zoomImageUrl && (
        <div
          onClick={() => setZoomImageUrl(null)}
          className="fixed inset-0 z-50 bg-[#050506]/95 backdrop-blur-md flex items-center justify-center p-4"
        >
          <button
            onClick={() => setZoomImageUrl(null)}
            className="absolute top-4 left-4 p-2.5 rounded-xl bg-[#0B0B0F] border border-white/10 text-white hover:border-[#C9A24B]/60 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={zoomImageUrl}
            alt="Zoomed Chart"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[90vh] object-contain rounded-xl border border-white/10"
          />
        </div>
      )}

      {/* Share & Feedback Modals */}
      {shareAnalysis && (
        <ShareAnalysisModal analysis={shareAnalysis} onClose={() => setShareAnalysis(null)} />
      )}

      {feedbackAnalysis && (
        <UserFeedbackModal
          analysisId={feedbackAnalysis.id}
          pairSymbol={feedbackAnalysis.pairSymbol}
          onClose={() => setFeedbackAnalysis(null)}
        />
      )}

      {/* Zero Token Balance Modal */}
      {showZeroBalanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050506]/85 backdrop-blur-md p-4">
          <div className="bg-[#0B0B0F] border border-[#C9A24B]/50 rounded-2xl p-6 max-w-md w-full space-y-5 text-center shadow-2xl relative">
            <button
              onClick={() => setShowZeroBalanceModal(false)}
              className="absolute top-4 left-4 text-[#8A8F99] hover:text-white p-1.5 rounded-lg bg-[#050506]"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="w-14 h-14 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-center mx-auto text-[#D4D7DE]">
              <Coins className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-white">رصيد التوكنز غير كافٍ</h3>
              <p className="text-xs text-[#B0B5BF] leading-relaxed">
                رصيدك الحالي 0 توكن. كل تحليل ناجح يستهلك 1 توكن فقط دون أي اشتراك إجباري. اختر الباقة المناسبة للمتابعة.
              </p>
            </div>
            <div className="space-y-2">
              <RewardedTokenCard compact onOpenAuth={onOpenAuth} />
              {onOpenBuyCoins && (
                <button
                  onClick={() => {
                    setShowZeroBalanceModal(false);
                    onOpenBuyCoins();
                  }}
                  className="w-full py-3 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs cursor-pointer"
                >
                  عرض باقات التوكنز وشراء الرصيد
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowZeroBalanceModal(false)}
                className="w-full py-2.5 rounded-xl bg-[#050506] border border-white/10 text-[#B0B5BF] hover:text-white font-bold text-xs cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notifications Drawer */}
      {isNotifOpen && <NotificationsDrawer onClose={() => setIsNotifOpen(false)} />}
    </div>
  );
};
