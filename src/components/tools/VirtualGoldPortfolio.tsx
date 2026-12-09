import React, { useState, useEffect, useMemo } from 'react';
import { DecimalInput } from '../common/DecimalInput';
import {
  Briefcase,
  Wallet,
  Plus,
  Trash2,
  Edit3,
  Download,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Coins,
  Check,
  X,
  RefreshCw,
  Scale,
  Search,
  Calendar,
  Info,
  Camera,
  ShieldCheck,
  Calculator,
  Lock,
} from 'lucide-react';
import { authService } from '../../services/authService';
import { WalletTransactionsTab } from '../dashboard/WalletTransactionsTab';
import {
  portfolioService,
  VirtualHolding,
  PortfolioCategory,
  PortfolioMetal,
  PORTFOLIO_CATEGORY_SPECS,
  compressPortfolioThumbnail,
  type PortfolioZakatConfig,
} from '../../services/portfolioService';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { APP_CONFIG } from '../../config/appConfig';
import { priceService } from '../../price-engine/PriceService';
import { admobService } from '../../services/admobService';
import { googlePlayBillingService } from '../../services/googlePlayBillingService';
import { ga4Service } from '../../services/ga4Service';

export interface VirtualGoldPortfolioProps {
  onNavigateTab?: (tab: string) => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
}

const SUPPORTED_CURRENCIES = [
  { code: 'USD', symbol: '$', nameAr: 'دولار أمريكي', nameEn: 'US Dollar' },
  { code: 'EGP', symbol: 'ج.م', nameAr: 'جنيه مصري', nameEn: 'Egyptian Pound' },
  { code: 'SAR', symbol: 'ر.س', nameAr: 'ريال سعودي', nameEn: 'Saudi Riyal' },
  { code: 'AED', symbol: 'د.إ', nameAr: 'درهم إماراتي', nameEn: 'UAE Dirham' },
  { code: 'EUR', symbol: '€', nameAr: 'يورو', nameEn: 'Euro' },
  { code: 'KWD', symbol: 'د.ك', nameAr: 'دينار كويتي', nameEn: 'Kuwaiti Dinar' },
  { code: 'QAR', symbol: 'ر.ق', nameAr: 'ريال قطري', nameEn: 'Qatari Riyal' },
  { code: 'GBP', symbol: '£', nameAr: 'جنيه إسترليني', nameEn: 'British Pound' },
];

const KARAT_PURITY: Record<string, number> = {
  '24K': 1.0,
  '22K': 22 / 24,
  '21K': 21 / 24,
  '18K': 18 / 24,
  '14K': 14 / 24,
  '999': 0.999,
  '925': 0.925,
};

const FALLBACK_RATES: Record<string, number> = {
  USD: 1,
  EGP: 49.3,
  SAR: 3.75,
  AED: 3.67,
  EUR: 0.92,
  KWD: 0.31,
  QAR: 3.64,
  GBP: 0.79,
};

export const VirtualGoldPortfolio: React.FC<VirtualGoldPortfolioProps> = ({
  onNavigateTab,
  onOpenAuth,
}) => {
  const { assets, isLive, refreshData, getExchangeRate } = useMarketData();
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const [walletMode, setWalletMode] = useState<'metals' | 'tokens'>('metals');
  const [sessionUser, setSessionUser] = useState(() => authService.getCurrentUser());

  useEffect(() => {
    const unsubAuth = authService.subscribe(() => {
      setSessionUser(authService.getCurrentUser());
    });
    return unsubAuth;
  }, []);

  const [holdings, setHoldings] = useState<VirtualHolding[]>(() => portfolioService.getHoldings());
  const [snapshots, setSnapshots] = useState(() => portfolioService.getSnapshots());
  const [zakatConfig, setZakatConfig] = useState<PortfolioZakatConfig>(() =>
    portfolioService.getZakatConfig()
  );
  const [displayCurrency, setDisplayCurrency] = useState<string>(() => (language === 'ar' ? 'EGP' : 'USD'));
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [noAdsEntitled, setNoAdsEntitled] = useState<boolean>(
    () => admobService.isAdFreeEntitled() || googlePlayBillingService.getCachedEntitlements().no_ads
  );

  // Add/Edit Modal State
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [formCategory, setFormCategory] = useState<PortfolioCategory>('gold_24k_bar');
  const [formTitle, setFormTitle] = useState<string>('');
  const [formKarat, setFormKarat] = useState<string>('24K');
  const [formWeightGrams, setFormWeightGrams] = useState<string>('10');
  const [formQtyCount, setFormQtyCount] = useState<string>('1');
  const [formBuyPrice, setFormBuyPrice] = useState<string>('');
  const [formWorkmanshipPaid, setFormWorkmanshipPaid] = useState<string>('0');
  const [formCurrency, setFormCurrency] = useState<string>(() => (language === 'ar' ? 'EGP' : 'USD'));
  const [formAcquiredAt, setFormAcquiredAt] = useState<string>(() =>
    new Date().toISOString().split('T')[0]
  );
  const [formNotes, setFormNotes] = useState<string>('');
  const [formThumbnail, setFormThumbnail] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string>('');

  // Keep native AdMob overlays suppressed & lock background scroll while modal is open on mobile
  useEffect(() => {
    const modalActive = isFormOpen || Boolean(deleteTargetId);
    try {
      admobService.setExternalOverlayOpen(modalActive, 'portfolio-modal');
    } catch {
      // ignore if unavailable
    }
    if (typeof document !== 'undefined') {
      const prevOverflow = document.body.style.overflow;
      if (modalActive) {
        document.body.style.overflow = 'hidden';
      }
      return () => {
        if (modalActive) {
          document.body.style.overflow = prevOverflow;
        }
        try {
          admobService.setExternalOverlayOpen(false, 'portfolio-modal');
        } catch {
          // ignore
        }
      };
    }
    return undefined;
  }, [isFormOpen, deleteTargetId]);

  // SEO Head
  useEffect(() => {
    const base = APP_CONFIG.PRODUCTION_BASE_URL.replace(/\/$/, '');
    updateHeadMetaData({
      title: isAr
        ? 'محفظة المعادن الثمينة الذكية وحاسبة الزكاة | نبض الذهب مباشر'
        : 'Smart Precious Metals Portfolio & Zakat Calculator | نبض الذهب مباشر',
      description: isAr
        ? 'تتبع قيمة سبائك وجنيهات ومشغولات الذهب والفضة والبلاتين لحظياً وفق الوزن الصافي للمعدن مع حاسبة الزكاة الشرعية (85 جرام ذهب / 595 جرام فضة).'
        : 'Track gold, silver, platinum & palladium holdings with live raw-metal valuation, historical tracking, and Zakat calculator.',
      canonicalUrl: `${base}${buildLocalizedPath('/portfolio', language)}`,
      lang: language,
      noIndex: true,
    });
  }, [isAr, language]);

  // Load holdings & subscribe to updates
  useEffect(() => {
    void portfolioService.loadForCurrentUser();
    const unsubPort = portfolioService.subscribe(() => {
      setHoldings(portfolioService.getHoldings());
      setSnapshots(portfolioService.getSnapshots());
      setZakatConfig(portfolioService.getZakatConfig());
    });
    const unsubPlay = googlePlayBillingService.subscribe(() => {
      setNoAdsEntitled(
        admobService.isAdFreeEntitled() || googlePlayBillingService.getCachedEntitlements().no_ads
      );
    });
    const unsubAds = admobService.subscribe(() => {
      setNoAdsEntitled(admobService.isAdFreeEntitled());
    });
    return () => {
      unsubPort();
      unsubPlay();
      unsubAds();
    };
  }, []);

  // Hide Native AdMob Banner / Native slots immediately whenever any modal/dialog opens in Portfolio
  useEffect(() => {
    admobService.setExternalOverlayOpen(isFormOpen || Boolean(deleteTargetId));
    return () => {
      admobService.setExternalOverlayOpen(false);
    };
  }, [isFormOpen, deleteTargetId]);

  const safeRate = (curr: string): number => {
    try {
      const rate = getExchangeRate(curr, FALLBACK_RATES[curr] || 1);
      return rate > 0 ? rate : FALLBACK_RATES[curr] || 1;
    } catch {
      return FALLBACK_RATES[curr] || 1;
    }
  };

  // Freshness & Stale-Price Halt Gate
  const freshness = priceService.getFreshnessSummary();
  const goldSpotUsd = Number(assets['XAU/USD']?.price || 0);
  const silverSpotUsd = Number(assets['XAG/USD']?.price || 0);
  const platinumSpotUsd = Number((assets as any)['XPT/USD']?.price || 0);
  const palladiumSpotUsd = Number((assets as any)['XPD/USD']?.price || 0);

  const staleAgeMs =
    freshness.latestTickEpochMs > 0
      ? Date.now() - freshness.latestTickEpochMs
      : Number.POSITIVE_INFINITY;
  const isPriceFeedHalted =
    !goldSpotUsd ||
    !silverSpotUsd ||
    freshness.status === 'stale' ||
    (!isLive && !freshness.isLive && staleAgeMs > 300_000);

  useEffect(() => {
    ga4Service.trackWalletAction(walletMode === 'tokens' ? 'open_tokens' : 'open_metals');
  }, [walletMode]);

  const ssrLive =
    (typeof window !== 'undefined' && (window as any).__GP_SSR_INIT__?.liveMarket) || null;
  const effectiveGoldSpot = goldSpotUsd > 0 ? goldSpotUsd : Number(ssrLive?.xauUsd || 0);
  const effectiveSilverSpot = silverSpotUsd > 0 ? silverSpotUsd : Number(ssrLive?.xagUsd || 0);

  const goldGramPureUsd = effectiveGoldSpot / 31.1034768;
  const silverGramPureUsd = effectiveSilverSpot / 31.1034768;
  const platinumGramPureUsd = platinumSpotUsd > 0 ? platinumSpotUsd / 31.1034768 : 0;
  const palladiumGramPureUsd = palladiumSpotUsd > 0 ? palladiumSpotUsd / 31.1034768 : 0;
  const displayExchangeRate = safeRate(displayCurrency);
  const currencyMeta =
    SUPPORTED_CURRENCIES.find((c) => c.code === displayCurrency) || SUPPORTED_CURRENCIES[0];

  const getMetalSpotPerGramUsd = (metal: PortfolioMetal): { price: number; paused: boolean } => {
    if (metal === 'silver') return { price: silverGramPureUsd, paused: isPriceFeedHalted };
    if (metal === 'platinum') {
      return {
        price: platinumGramPureUsd,
        paused: isPriceFeedHalted || platinumGramPureUsd <= 0,
      };
    }
    if (metal === 'palladium') {
      return {
        price: palladiumGramPureUsd,
        paused: isPriceFeedHalted || palladiumGramPureUsd <= 0,
      };
    }
    return { price: goldGramPureUsd, paused: isPriceFeedHalted };
  };

  const computedHoldings = useMemo(() => {
    return holdings.map((h) => {
      const metalStr = String(h.metal || 'gold').toLowerCase();
      const metal: PortfolioMetal =
        metalStr === 'silver' || metalStr === 'xag'
          ? 'silver'
          : metalStr === 'platinum'
            ? 'platinum'
            : metalStr === 'palladium'
              ? 'palladium'
              : 'gold';
      const karat = h.karat || (metal === 'silver' ? '999' : '24K');
      const purity =
        typeof h.purity === 'number' && h.purity > 0
          ? h.purity
          : KARAT_PURITY[karat] ?? (metal === 'silver' ? 0.999 : 1.0);
      const qty = Math.max(1, h.qtyCount || 1);
      const weightTotalGrams = (h.weightGrams || 0) * qty;
      const pureEquivGrams = weightTotalGrams * purity;

      const spotInfo = getMetalSpotPerGramUsd(metal);
      const gramPriceUsd = spotInfo.price * purity;
      const currentValueUsd = spotInfo.paused ? null : weightTotalGrams * gramPriceUsd;
      const currentValueDisplay =
        currentValueUsd !== null ? currentValueUsd * displayExchangeRate : null;

      const purchaseRate = safeRate(h.currency || 'USD');
      const totalCostPurchaseCurr = ((h.buyPrice || 0) + (h.workmanshipPaid || 0)) * qty;
      const costBasisUsd = totalCostPurchaseCurr / (purchaseRate || 1);
      const costBasisDisplay = costBasisUsd * displayExchangeRate;

      const unrealizedPnlDisplay =
        currentValueDisplay !== null ? currentValueDisplay - costBasisDisplay : null;
      const unrealizedPnlPct =
        unrealizedPnlDisplay !== null && costBasisDisplay > 0
          ? (unrealizedPnlDisplay / costBasisDisplay) * 100
          : null;

      return {
        ...h,
        metal,
        karat,
        purity,
        qty,
        weightTotalGrams,
        pureEquivGrams,
        spotPaused: spotInfo.paused,
        currentValueUsd,
        currentValueDisplay,
        costBasisUsd,
        costBasisDisplay,
        unrealizedPnlDisplay,
        unrealizedPnlPct,
      };
    });
  }, [
    holdings,
    goldGramPureUsd,
    silverGramPureUsd,
    platinumGramPureUsd,
    palladiumGramPureUsd,
    displayExchangeRate,
    isPriceFeedHalted,
  ]);

  const summary = useMemo(() => {
    let totalValueUsd = 0;
    let totalValueDisplay = 0;
    let totalCostUsd = 0;
    let totalCostDisplay = 0;
    let totalPureGoldGrams = 0;
    let totalPureSilverGrams = 0;
    let zakatEligibleGoldGrams = 0;
    let zakatEligibleSilverGrams = 0;
    let anySpotPaused = isPriceFeedHalted;

    for (const ch of computedHoldings) {
      totalCostUsd += ch.costBasisUsd;
      totalCostDisplay += ch.costBasisDisplay;
      if (ch.currentValueUsd !== null && ch.currentValueDisplay !== null) {
        totalValueUsd += ch.currentValueUsd;
        totalValueDisplay += ch.currentValueDisplay;
      } else {
        anySpotPaused = true;
      }

      const isWornJewelry =
        ch.type === 'jewelry' ||
        ch.type === 'ring' ||
        ch.type === 'bracelet' ||
        ch.type === 'necklace' ||
        ch.type === 'earring' ||
        ch.category === 'gold_ring' ||
        ch.category === 'gold_bracelet' ||
        ch.category === 'gold_necklace' ||
        ch.category === 'gold_earring' ||
        ch.category === 'gold_21k_jewelry' ||
        ch.category === 'gold_18k_jewelry' ||
        ch.category === 'silver_925_jewelry';

      if (ch.metal === 'gold') {
        totalPureGoldGrams += ch.pureEquivGrams;
        if (!isWornJewelry || zakatConfig.includePersonalJewelry) {
          zakatEligibleGoldGrams += ch.pureEquivGrams;
        }
      } else if (ch.metal === 'silver') {
        totalPureSilverGrams += ch.pureEquivGrams;
        if (!isWornJewelry || zakatConfig.includePersonalJewelry) {
          zakatEligibleSilverGrams += ch.pureEquivGrams;
        }
      }
    }

    const totalPnlDisplay = totalValueDisplay - totalCostDisplay;
    const totalPnlPct = totalCostDisplay > 0 ? (totalPnlDisplay / totalCostDisplay) * 100 : 0;

    return {
      totalValueUsd,
      totalValueDisplay,
      totalCostUsd,
      totalCostDisplay,
      totalPnlDisplay,
      totalPnlPct,
      totalPureGoldGrams,
      totalPureSilverGrams,
      zakatEligibleGoldGrams,
      zakatEligibleSilverGrams,
      anySpotPaused,
    };
  }, [computedHoldings, isPriceFeedHalted, zakatConfig.includePersonalJewelry]);

  // Persist daily snapshot automatically when prices are live and holdings exist
  useEffect(() => {
    if (!isPriceFeedHalted && holdings.length > 0 && summary.totalValueUsd > 0) {
      void portfolioService.recordDailySnapshot(summary.totalValueUsd, summary.totalCostUsd);
    }
  }, [isPriceFeedHalted, holdings.length, summary.totalValueUsd, summary.totalCostUsd]);

  // Zakat calculation: 85g Gold OR 595g Silver threshold, 2.5% when Nisab reached + Hawl completed
  const zakatSummary = useMemo(() => {
    const nisabThresholdUsd =
      zakatConfig.nisabStandard === 'silver_595g'
        ? 595 * silverGramPureUsd
        : 85 * goldGramPureUsd;

    const eligibleValueUsd =
      summary.zakatEligibleGoldGrams * goldGramPureUsd +
      summary.zakatEligibleSilverGrams * silverGramPureUsd;

    const reachesNisab =
      eligibleValueUsd >= nisabThresholdUsd && eligibleValueUsd > 0 && !isPriceFeedHalted;
    const zakatDueDisplay =
      reachesNisab && zakatConfig.hawlCompleted
        ? eligibleValueUsd * 0.025 * displayExchangeRate
        : 0;
    const projectedZakatDisplay = reachesNisab ? eligibleValueUsd * 0.025 * displayExchangeRate : 0;

    return {
      nisabThresholdDisplay: nisabThresholdUsd * displayExchangeRate,
      eligibleValueDisplay: eligibleValueUsd * displayExchangeRate,
      reachesNisab,
      zakatDueDisplay,
      projectedZakatDisplay,
    };
  }, [zakatConfig, silverGramPureUsd, goldGramPureUsd, summary, displayExchangeRate, isPriceFeedHalted]);

  const filteredHoldings = useMemo(() => {
    return computedHoldings.filter((h) => {
      if (filterCategory !== 'all' && h.category !== filterCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (!h.title.toLowerCase().includes(q) && !(h.notes || '').toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [computedHoldings, filterCategory, searchQuery]);

  const normalizeNumericText = (raw: string): string =>
    String(raw || '')
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[,٬]/g, '')
      .replace(/[٫]/g, '.')
      .trim();

  const openAddModal = (presetCat?: PortfolioCategory) => {
    const cat = presetCat || 'gold_24k_bar';
    const spec = PORTFOLIO_CATEGORY_SPECS.find((s) => s.id === cat) || PORTFOLIO_CATEGORY_SPECS[0];
    setEditingId(null);
    setFormCategory(cat);
    setFormTitle(isAr ? spec.nameAr : spec.nameEn);
    setFormKarat(spec.defaultKarat);
    setFormWeightGrams(String(spec.defaultWeightGrams || 10));
    setFormQtyCount('1');
    setFormBuyPrice('');
    setFormWorkmanshipPaid('0');
    setFormCurrency(displayCurrency);
    setFormAcquiredAt(new Date().toISOString().split('T')[0]);
    setFormNotes('');
    setFormThumbnail(undefined);
    setFormError('');
    setIsSubmitting(false);
    setIsFormOpen(true);
  };

  const openEditModal = (item: VirtualHolding) => {
    const cat = (item.category || 'gold_24k_bar') as PortfolioCategory;
    setEditingId(item.id);
    setFormCategory(cat);
    setFormTitle(item.title);
    setFormKarat(item.karat || '24K');
    setFormWeightGrams(String(item.weightGrams));
    setFormQtyCount(String(item.qtyCount || 1));
    setFormBuyPrice(String(item.buyPrice || ''));
    setFormWorkmanshipPaid(String(item.workmanshipPaid || 0));
    setFormCurrency(item.currency || displayCurrency);
    setFormAcquiredAt((item.acquiredAt || '').slice(0, 10) || new Date().toISOString().split('T')[0]);
    setFormNotes(item.notes || '');
    setFormThumbnail(item.thumbnailDataUrl);
    setFormError('');
    setIsSubmitting(false);
    setIsFormOpen(true);
  };

  const handleCategoryChange = (cat: PortfolioCategory) => {
    setFormCategory(cat);
    const spec = PORTFOLIO_CATEGORY_SPECS.find((s) => s.id === cat);
    if (spec) {
      setFormKarat(spec.defaultKarat);
      if (!editingId) {
        setFormTitle(isAr ? spec.nameAr : spec.nameEn);
        setFormWeightGrams(String(spec.defaultWeightGrams || 10));
      }
    }
  };

  const handleThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressPortfolioThumbnail(file);
      setFormThumbnail(compressed);
    } catch {
      setFormError(isAr ? 'تعذر ضغط الصورة المختارة.' : 'Unable to process selected image.');
    }
  };

  const handleSaveHolding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError('');

    const spec =
      PORTFOLIO_CATEGORY_SPECS.find((s) => s.id === formCategory) || PORTFOLIO_CATEGORY_SPECS[0];
    const weight = parseFloat(normalizeNumericText(formWeightGrams));
    const qty = Math.max(1, parseInt(normalizeNumericText(formQtyCount) || '1', 10));
    const buy = Math.max(0, parseFloat(normalizeNumericText(formBuyPrice) || '0'));
    const work = Math.max(0, parseFloat(normalizeNumericText(formWorkmanshipPaid) || '0'));

    if (!formTitle.trim()) {
      setFormError(isAr ? 'يرجى إدخال اسم القطعة أو الأصل.' : 'Please enter an item name.');
      return;
    }
    if (!Number.isFinite(weight) || weight <= 0) {
      setFormError(isAr ? 'يرجى إدخال وزن صحيح بالجرام (أكبر من صفر).' : 'Please enter a valid positive weight in grams.');
      return;
    }
    if (!Number.isFinite(qty) || qty < 1) {
      setFormError(isAr ? 'يرجى إدخال كمية صحيحة (1 على الأقل).' : 'Quantity must be at least 1.');
      return;
    }

    const payload: Omit<VirtualHolding, 'id'> = {
      title: formTitle.trim(),
      category: formCategory,
      type: spec.type,
      metal: spec.metal,
      karat: formKarat,
      purity: KARAT_PURITY[formKarat] ?? spec.defaultPurity,
      weightGrams: weight,
      qtyCount: qty,
      buyPrice: Number.isFinite(buy) ? buy : 0,
      workmanshipPaid: Number.isFinite(work) ? work : 0,
      currency: formCurrency,
      acquiredAt: formAcquiredAt,
      notes: formNotes.trim(),
      thumbnailDataUrl: formThumbnail,
    };

    setIsSubmitting(true);
    try {
      const result = editingId
        ? await portfolioService.updateHolding(editingId, payload)
        : await portfolioService.addHolding(payload);

      if (!result.ok) {
        setFormError(
          result.error ||
            (isAr
              ? 'تعذر حفظ القطعة على الخادم. يرجى المحاولة مرة أخرى.'
              : 'Unable to save item to the server. Please try again.')
        );
        return;
      }

      setIsFormOpen(false);
      setStatusBanner({
        type: 'success',
        text: editingId
          ? isAr
            ? 'تم تحديث بيانات القطعة وحفظها في محفظتك.'
            : 'Gold item updated and saved to your wallet.'
          : result.persistedToServer
            ? isAr
              ? `تمت إضافة "${payload.title}" وحفظها بأمان في حسابك.`
              : `"${payload.title}" saved to your Gold Wallet.`
            : isAr
              ? `تمت إضافة "${payload.title}" محلياً — سجّل الدخول لمزامنتها عبر جميع أجهزتك.`
              : `"${payload.title}" added locally — sign in to sync across all devices.`,
      });
      setTimeout(() => {
        setStatusBanner((prev) => (prev?.type === 'success' ? null : prev));
      }, 4500);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRefreshPrices = async () => {
    setIsRefreshing(true);
    try {
      await refreshData?.();
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  const fmtMoney = (val: number | null) => {
    if (val === null || !Number.isFinite(val)) return '—';
    return `${currencyMeta.symbol}${val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  // Historical chart geometry
  const chartGeometry = useMemo(() => {
    if (snapshots.length < 2) return null;
    const width = 640;
    const height = 160;
    const padX = 12;
    const padY = 16;
    const values = snapshots.map((s) => s.totalValueUsd * displayExchangeRate);
    const minVal = Math.min(...values) * 0.985;
    const maxVal = Math.max(...values) * 1.015;
    const span = Math.max(1, maxVal - minVal);
    const points = snapshots.map((s, idx) => {
      const x = padX + (idx / (snapshots.length - 1)) * (width - padX * 2);
      const y = height - padY - ((s.totalValueUsd * displayExchangeRate - minVal) / span) * (height - padY * 2);
      return { x, y, date: s.date, value: s.totalValueUsd * displayExchangeRate };
    });
    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${height} L ${points[0].x.toFixed(1)} ${height} Z`;
    return { width, height, points, linePath, areaPath };
  }, [snapshots, displayExchangeRate]);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 space-y-6 pb-24">
      {/* Unified Wallet Mode Switcher (Gold & Metals Portfolio <-> AI Tokens & Financial Wallet) */}
      <div className="rounded-2xl bg-[#0B0B0F] border border-white/10 p-1.5 flex flex-wrap sm:flex-nowrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setWalletMode('metals')}
          data-testid="wallet-tab-metals"
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition cursor-pointer ${
            walletMode === 'metals'
              ? 'bg-[#C9A24B] text-[#050506] shadow-md'
              : 'text-[#D4D7DE] hover:bg-[#111115] hover:text-[#F5F6F8]'
          }`}
        >
          <Briefcase className="w-4 h-4 shrink-0" />
          <span>{isAr ? 'محفظة الذهب والمعادن الثمينة' : 'Gold & Metals Portfolio'}</span>
        </button>

        <button
          type="button"
          onClick={() => setWalletMode('tokens')}
          data-testid="wallet-tab-tokens"
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition cursor-pointer ${
            walletMode === 'tokens'
              ? 'bg-[#C9A24B] text-[#050506] shadow-md'
              : 'text-[#D4D7DE] hover:bg-[#111115] hover:text-[#F5F6F8]'
          }`}
        >
          <Wallet className="w-4 h-4 shrink-0" />
          <span>{isAr ? 'محفظة التوكنز والفواتير' : 'AI Tokens & Invoices Wallet'}</span>
        </button>
      </div>

      {walletMode === 'tokens' ? (
        sessionUser && sessionUser.id !== 'usr_guest' && authService.isLoggedIn() ? (
          <WalletTransactionsTab
            user={sessionUser}
            onNavigateTab={(tab) => onNavigateTab?.(tab)}
          />
        ) : (
          <div className="rounded-3xl bg-[#0B0B0F] border border-[#C9A24B]/35 p-8 sm:p-10 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#111115] border border-[#C9A24B]/40 flex items-center justify-center mx-auto text-[#C9A24B]">
              <Lock className="w-7 h-7" />
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#F5F6F8]">
              {isAr ? 'محفظة التوكنز والمدفوعات والفواتير' : 'AI Tokens, Top-Ups & Invoices Wallet'}
            </h2>
            <p className="text-xs sm:text-sm text-[#B0B5BF] max-w-lg mx-auto leading-relaxed">
              {isAr
                ? 'سجّل الدخول لعرض رصيد AI Tokens المتاح لديك وسجل عمليات الشحن والفواتير الموثقة، أو انتقل مباشرة لباقات الشحن.'
                : 'Sign in to inspect your live AI Tokens balance, top-up history, and verified invoices, or explore token packages.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onOpenAuth?.('login')}
                className="px-6 py-3 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs cursor-pointer"
              >
                {isAr ? 'تسجيل الدخول لعرض المحفظة' : 'Sign In to View Wallet'}
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab?.('buy-tokens')}
                className="px-6 py-3 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-[#F5F6F8] font-bold text-xs flex items-center gap-2 cursor-pointer"
              >
                <Coins className="w-4 h-4 text-[#C9A24B]" />
                <span>{isAr ? 'باقات شحن التوكنز' : 'Explore Token Packages'}</span>
              </button>
            </div>
          </div>
        )
      ) : (
      <>
      {/* Header Bar */}
      <div className="rounded-3xl bg-[#0B0B0F] border border-white/10 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/30 text-[11px] font-bold text-[#C9A24B]">
            <Briefcase className="w-3.5 h-3.5" />
            <span>{isAr ? 'المحفظة الذكية للمعادن الثمينة' : 'Smart Precious Metals Portfolio'}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-[#F5F6F8]">
            {isAr ? 'تتبع قيمة مقتنياتك من الذهب والمعادن الثمينة' : 'Track Your Gold & Precious Metals'}
          </h1>
          <p className="text-xs text-[#8A8F99] max-w-2xl">
            {isAr
              ? 'حساب فوري لقيمة المعدن الخام الصافي بعملتك مع سجل تاريخي وحاسبة الزكاة الشرعية.'
              : 'Live raw-metal valuation across 9 asset classes, daily snapshots, and integrated Zakat estimation.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={displayCurrency}
            onChange={(e) => setDisplayCurrency(e.target.value)}
            aria-label={isAr ? 'عملة العرض' : 'Display currency'}
            className="px-3 py-2 rounded-xl bg-[#111115] border border-white/15 text-xs font-bold text-[#F5F6F8]"
          >
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({isAr ? c.nameAr : c.nameEn})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void handleRefreshPrices()}
            className="px-3 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-xs font-bold text-[#D4D7DE] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث الأسعار' : 'Refresh'}</span>
          </button>

          {holdings.length > 0 && (
            <button
              type="button"
              onClick={() => portfolioService.exportPortfolioToCsv(displayCurrency, holdings)}
              className="px-3 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-xs font-bold text-[#D4D7DE] flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openAddModal()}
            data-testid="portfolio-add-btn"
            className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] active:scale-[0.98] text-[#050506] font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer shadow-lg touch-manipulation"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'إضافة ذهب / قطعة جديدة' : 'Add Gold Item'}</span>
          </button>
        </div>
      </div>

      {/* Operation Status Banner (Confirmed Save / Error) */}
      {statusBanner && (
        <div
          role="status"
          data-testid="portfolio-status-banner"
          className={`rounded-2xl px-4 py-3 text-xs font-bold flex items-center justify-between gap-3 border ${
            statusBanner.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
          }`}
        >
          <span className="flex items-center gap-2">
            {statusBanner.type === 'success' ? (
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{statusBanner.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="p-1 rounded-lg hover:bg-white/10 shrink-0 cursor-pointer"
            aria-label={isAr ? 'إغلاق' : 'Dismiss'}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Stale-Price Halt Gate Banner */}
      {isPriceFeedHalted && (
        <div
          role="alert"
          data-testid="portfolio-stale-halt-banner"
          className="rounded-2xl bg-amber-950/35 border border-amber-500/45 p-4 flex items-start gap-3 text-xs text-amber-100"
        >
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <strong className="block font-black">
              {isAr
                ? 'تم إيقاف إعادة التقييم اللحظي مؤقتاً (تحديث الأسعار متوقف أو قديم)'
                : 'Live Revaluation Temporarily Halted (Market Price Feed Stale)'}
            </strong>
            <p className="text-amber-200/80">
              {isAr
                ? 'حفاظاً على دقة حساباتك، لن يتم تحديث القيمة اللحظية إلا بعد استعادة بيانات الأسعار الحية من المزود.'
                : 'Real-time valuation is paused until verified live market spot quotes resume.'}
            </p>
          </div>
        </div>
      )}

      {/* Raw-Metal-Only Disclaimer */}
      <div className="rounded-2xl bg-[#111115] border border-white/10 px-4 py-3 flex items-start gap-2.5 text-[11px] text-[#B0B5BF]">
        <Info className="w-4 h-4 text-[#C9A24B] shrink-0 mt-0.5" />
        <span>
          {isAr
            ? 'تنبيه التقييم: القيمة السوقية المعروضة تعتمد على وزن المعدن الخام الصافي مضروباً في السعر الفوري العالمي، ولا تشمل مصنعية الشراء أو خصم إعادة البيع لدى محلات الصاغة.'
            : 'Valuation Disclaimer: Market valuation reflects net pure raw-metal weight × live spot price only and excludes dealer premiums, workmanship fees, or resale spreads.'}
        </span>
      </div>

      {/* Empty State */}
      {holdings.length === 0 ? (
        <div
          data-testid="portfolio-empty-state"
          className="rounded-3xl bg-[#0B0B0F] border border-dashed border-[#C9A24B]/40 p-8 sm:p-12 text-center space-y-5"
        >
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#141418] border border-[#C9A24B]/30 flex items-center justify-center text-[#C9A24B]">
            <Coins className="w-7 h-7" />
          </div>
          <div className="space-y-2 max-w-md mx-auto">
            <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
              {isAr ? 'محفظتك فارغة حالياً' : 'Your Metals Portfolio Is Empty'}
            </h2>
            <p className="text-xs sm:text-sm text-[#8A8F99]">
              {isAr
                ? 'ابدأ بإضافة سبائك الذهب، الجنيهات، المشغولات، الفضة، البلاتين أو البالاديوم لمتابعة قيمتها وحساب زكاتك بدقة.'
                : 'Add gold bars, sovereign coins, jewelry, silver, platinum, or palladium holdings to track raw value and Zakat.'}
            </p>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2 pt-1 max-w-xl mx-auto">
            <button
              type="button"
              onClick={() => openAddModal('gold_24k_bar')}
              data-testid="quick-add-gold-bar"
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs cursor-pointer touch-manipulation"
            >
              + {isAr ? 'سبيكة ذهب' : 'Gold Bar'}
            </button>
            <button
              type="button"
              onClick={() => openAddModal('gold_21k_coin')}
              data-testid="quick-add-gold-coin"
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-[#F5F6F8] font-bold text-xs cursor-pointer touch-manipulation"
            >
              + {isAr ? 'جنيه / عملة ذهب' : 'Gold Coin'}
            </button>
            <button
              type="button"
              onClick={() => openAddModal('gold_ring')}
              data-testid="quick-add-gold-ring"
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-[#F5F6F8] font-bold text-xs cursor-pointer touch-manipulation"
            >
              + {isAr ? 'خاتم ذهب' : 'Gold Ring'}
            </button>
            <button
              type="button"
              onClick={() => openAddModal('gold_bracelet')}
              data-testid="quick-add-gold-bracelet"
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-[#F5F6F8] font-bold text-xs cursor-pointer touch-manipulation"
            >
              + {isAr ? 'سوار / غويشة' : 'Bracelet'}
            </button>
            <button
              type="button"
              onClick={() => openAddModal('gold_necklace')}
              data-testid="quick-add-gold-necklace"
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-[#F5F6F8] font-bold text-xs cursor-pointer touch-manipulation"
            >
              + {isAr ? 'سلسلة / عقد' : 'Necklace'}
            </button>
            <button
              type="button"
              onClick={() => openAddModal('gold_earring')}
              data-testid="quick-add-gold-earring"
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-[#F5F6F8] font-bold text-xs cursor-pointer touch-manipulation"
            >
              + {isAr ? 'حلق / قرط' : 'Earrings'}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-[#0B0B0F] border border-white/10 p-5 space-y-1.5">
              <div className="text-xs text-[#8A8F99] font-bold">
                {isAr ? 'إجمالي قيمة المعدن الخام' : 'Net Raw Metal Value'}
              </div>
              <div className="text-2xl font-black font-mono text-[#F5F6F8]">
                {summary.anySpotPaused ? '—' : fmtMoney(summary.totalValueDisplay)}
              </div>
              <div className="text-[11px] text-[#8A8F99]">
                {summary.anySpotPaused
                  ? isAr
                    ? 'متوقف بانتظار تحديث الأسعار'
                    : 'Paused pending live feed'
                  : `${holdings.length} ${isAr ? 'أصل مسجل' : 'assets'}`}
              </div>
            </div>

            <div className="rounded-2xl bg-[#0B0B0F] border border-white/10 p-5 space-y-1.5">
              <div className="text-xs text-[#8A8F99] font-bold">
                {isAr ? 'تكلفة الشراء والمصنعية' : 'Total Cost Basis'}
              </div>
              <div className="text-2xl font-black font-mono text-[#D4D7DE]">
                {fmtMoney(summary.totalCostDisplay)}
              </div>
              <div className="text-[11px] text-[#8A8F99]">
                {isAr ? 'شامل المصنعية المدفوعة' : 'Includes acquisition fees'}
              </div>
            </div>

            <div className="rounded-2xl bg-[#0B0B0F] border border-white/10 p-5 space-y-1.5">
              <div className="text-xs text-[#8A8F99] font-bold">
                {isAr ? 'صافي الربح / الخسارة التقديري' : 'Unrealized P&L'}
              </div>
              <div
                className={`text-2xl font-black font-mono flex items-center gap-1.5 ${
                  summary.anySpotPaused
                    ? 'text-[#8A8F99]'
                    : summary.totalPnlDisplay >= 0
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                }`}
              >
                {!summary.anySpotPaused &&
                  (summary.totalPnlDisplay >= 0 ? (
                    <TrendingUp className="w-5 h-5" />
                  ) : (
                    <TrendingDown className="w-5 h-5" />
                  ))}
                <span>
                  {summary.anySpotPaused
                    ? '—'
                    : `${summary.totalPnlDisplay >= 0 ? '+' : ''}${fmtMoney(summary.totalPnlDisplay)}`}
                </span>
              </div>
              <div className="text-[11px] font-mono text-[#8A8F99]">
                {summary.anySpotPaused
                  ? '—'
                  : `${summary.totalPnlPct >= 0 ? '+' : ''}${summary.totalPnlPct.toFixed(2)}%`}
              </div>
            </div>

            <div className="rounded-2xl bg-[#0B0B0F] border border-white/10 p-5 space-y-1.5">
              <div className="text-xs text-[#8A8F99] font-bold">
                {isAr ? 'صافي الذهب والفضة (عيار نقي)' : 'Pure Bullion Equivalence'}
              </div>
              <div className="text-base font-black font-mono text-[#F5F6F8]">
                {summary.totalPureGoldGrams.toFixed(2)}g {isAr ? 'ذهب 24K' : '24K Au'}
              </div>
              <div className="text-xs font-mono text-[#B0B5BF]">
                {summary.totalPureSilverGrams.toFixed(2)}g {isAr ? 'فضة 999' : '999 Ag'}
              </div>
            </div>
          </div>

          {/* Historical Performance Chart + Filters */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 rounded-3xl bg-[#0B0B0F] border border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black text-[#F5F6F8]">
                  {isAr ? 'السجل التاريخي لقيمة المحفظة' : 'Portfolio Valuation History'}
                </h2>
                <span className="text-[11px] font-mono text-[#8A8F99]">
                  {snapshots.length} {isAr ? 'يوم' : 'days'}
                </span>
              </div>

              {chartGeometry ? (
                <svg
                  viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
                  className="w-full h-40 overflow-visible"
                  role="img"
                  aria-label={isAr ? 'مخطط أداء المحفظة' : 'Portfolio performance chart'}
                >
                  <defs>
                    <linearGradient id="gpPortFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#C9A24B" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#C9A24B" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  <path d={chartGeometry.areaPath} fill="url(#gpPortFill)" />
                  <path
                    d={chartGeometry.linePath}
                    fill="none"
                    stroke="#C9A24B"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <div className="h-36 rounded-2xl bg-[#111115] border border-white/8 flex items-center justify-center text-xs text-[#8A8F99] px-4 text-center">
                  {isAr
                    ? 'يبدأ الرسم البياني بالظهور تلقائياً بعد تسجيل تقييم المحفظة ليومين مختلفين على الأقل.'
                    : 'Historical chart will render automatically once at least 2 daily snapshots are recorded.'}
                </div>
              )}
            </div>

            {/* Category Distribution Quick Filter */}
            <div className="rounded-3xl bg-[#0B0B0F] border border-white/10 p-5 space-y-3">
              <div className="text-sm font-black text-[#F5F6F8]">
                {isAr ? 'تصفية حسب الفئة (9 فئات)' : 'Filter by Asset Category'}
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-[#8A8F99] absolute top-2.5 start-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isAr ? 'ابحث باسم القطعة...' : 'Search holdings...'}
                  className="w-full ps-9 pe-3 py-2 rounded-xl bg-[#111115] border border-white/10 text-xs text-[#F5F6F8]"
                />
              </div>
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/10 text-xs font-bold text-[#F5F6F8]"
              >
                <option value="all">{isAr ? 'جميع الفئات' : 'All Categories'}</option>
                {PORTFOLIO_CATEGORY_SPECS.map((spec) => (
                  <option key={spec.id} value={spec.id}>
                    {isAr ? spec.nameAr : spec.nameEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Holdings List */}
          <div className="rounded-3xl bg-[#0B0B0F] border border-white/10 p-5 space-y-4">
            <h2 className="text-base font-black text-[#F5F6F8]">
              {isAr ? 'مقتنيات المحفظة' : 'Portfolio Holdings'} ({filteredHoldings.length})
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredHoldings.map((item) => {
                const catMeta = PORTFOLIO_CATEGORY_SPECS.find((c) => c.id === item.category);
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-[#111115] border border-white/10 p-4 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {item.thumbnailDataUrl ? (
                        <img
                          src={item.thumbnailDataUrl}
                          alt={item.title}
                          className="w-12 h-12 rounded-xl object-cover border border-white/15 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-[#17171D] border border-white/10 flex items-center justify-center text-[#C9A24B] shrink-0">
                          <Scale className="w-5 h-5" />
                        </div>
                      )}

                      <div className="min-w-0 space-y-1">
                        <div className="font-black text-sm text-[#F5F6F8] truncate">{item.title}</div>
                        <div className="text-[11px] text-[#8A8F99]">
                          {isAr ? catMeta?.nameAr : catMeta?.nameEn} · {item.karat} ·{' '}
                          <span className="font-mono">
                            {item.weightTotalGrams.toFixed(2)}g ({item.qty}×)
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-mono">
                          <span className="text-[#F5F6F8] font-bold">
                            {item.spotPaused ? '—' : fmtMoney(item.currentValueDisplay)}
                          </span>
                          {item.unrealizedPnlDisplay !== null && (
                            <span
                              className={
                                item.unrealizedPnlDisplay >= 0 ? 'text-emerald-400' : 'text-rose-400'
                              }
                            >
                              {item.unrealizedPnlDisplay >= 0 ? '+' : ''}
                              {fmtMoney(item.unrealizedPnlDisplay)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        aria-label={isAr ? 'تعديل' : 'Edit'}
                        className="p-2 rounded-lg hover:bg-white/10 text-[#B0B5BF] hover:text-[#F5F6F8] cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetId(item.id)}
                        aria-label={isAr ? 'حذف' : 'Delete'}
                        className="p-2 rounded-lg hover:bg-rose-500/15 text-[#B0B5BF] hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Islamic Zakat Calculator Section (85g Gold / 595g Silver, 2.5%, Hawl, Scholarly Note) */}
          <section
            data-testid="portfolio-zakat-section"
            className="rounded-3xl bg-[#0B0B0F] border border-[#C9A24B]/30 p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#141418] border border-[#C9A24B]/40 flex items-center justify-center text-[#C9A24B] shrink-0">
                  <Calculator className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-[#F5F6F8]">
                    {isAr ? 'حاسبة زكاة الذهب والفضة الشرعية (2.5%)' : 'Precious Metals Zakat Calculator (2.5%)'}
                  </h2>
                  <p className="text-xs text-[#8A8F99]">
                    {isAr
                      ? 'وفق نصاب 85 جرام ذهب عيار 24 أو 595 جرام فضة خالصة مع مراعاة الحول الهجري'
                      : 'Based on 85g pure 24K Gold or 595g pure Silver Nisab with Hawl completion tracking'}
                  </p>
                </div>
              </div>

              <span
                className={`px-3 py-1 rounded-full text-xs font-black border self-start sm:self-auto ${
                  zakatSummary.reachesNisab && zakatConfig.hawlCompleted
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                    : zakatSummary.reachesNisab
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      : 'bg-[#111115] border-white/15 text-[#B0B5BF]'
                }`}
              >
                {zakatSummary.reachesNisab && zakatConfig.hawlCompleted
                  ? isAr
                    ? 'بلغت النصاب واكتمل الحول — تجب الزكاة'
                    : 'Nisab + Hawl Met — Zakat Due'
                  : zakatSummary.reachesNisab
                    ? isAr
                      ? 'بلغت النصاب — بانتظار إتمام الحول'
                      : 'Nisab Reached — Pending Hawl'
                    : isAr
                      ? 'دون النصاب الشرعي حالياً'
                      : 'Below Nisab Threshold'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-[#111115] border border-white/10 p-4 space-y-2">
                <label className="text-xs font-bold text-[#D4D7DE] block">
                  {isAr ? 'معيار النصاب المعتمد' : 'Nisab Standard'}
                </label>
                <select
                  value={zakatConfig.nisabStandard}
                  onChange={(e) =>
                    void portfolioService.updateZakatConfig({
                      nisabStandard:
                        e.target.value === 'silver_595g' ? 'silver_595g' : 'gold_85g',
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#050506] border border-white/15 text-xs font-bold text-[#F5F6F8]"
                >
                  <option value="gold_85g">
                    {isAr ? 'نصاب الذهب: 85 جرام عيار 24' : 'Gold Nisab: 85g (24K)'}
                  </option>
                  <option value="silver_595g">
                    {isAr ? 'نصاب الفضة: 595 جرام نقي' : 'Silver Nisab: 595g (999)'}
                  </option>
                </select>
                <div className="text-[11px] font-mono text-[#8A8F99]">
                  {isAr ? 'قيمة النصاب الآن:' : 'Current Nisab:'}{' '}
                  {fmtMoney(zakatSummary.nisabThresholdDisplay)}
                </div>
              </div>

              <div className="rounded-2xl bg-[#111115] border border-white/10 p-4 space-y-2.5">
                <label className="flex items-center gap-2 text-xs font-bold text-[#F5F6F8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={zakatConfig.hawlCompleted}
                    onChange={(e) =>
                      void portfolioService.updateZakatConfig({ hawlCompleted: e.target.checked })
                    }
                    className="rounded border-white/30"
                  />
                  <span>
                    {isAr ? 'مضى حول هجري كامل (سنة قمرية)' : 'Full Lunar Year (Hawl) Completed'}
                  </span>
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-[#D4D7DE] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={zakatConfig.includePersonalJewelry}
                    onChange={(e) =>
                      void portfolioService.updateZakatConfig({
                        includePersonalJewelry: e.target.checked,
                      })
                    }
                    className="rounded border-white/30"
                  />
                  <span>
                    {isAr ? 'شمول الحلي الملبوس للزينة' : 'Include Personal Worn Jewelry'}
                  </span>
                </label>
              </div>

              <div className="rounded-2xl bg-[#111115] border border-[#C9A24B]/35 p-4 flex flex-col justify-center space-y-1">
                <div className="text-xs font-bold text-[#C9A24B]">
                  {zakatConfig.hawlCompleted
                    ? isAr
                      ? 'الزكاة المستحقة (2.5%)'
                      : 'Zakat Payable (2.5%)'
                    : isAr
                      ? 'تقدير الزكاة عند إتمام الحول (2.5%)'
                      : 'Projected Zakat Upon Hawl (2.5%)'}
                </div>
                <div className="text-2xl font-black font-mono text-[#F5F6F8]">
                  {fmtMoney(
                    zakatConfig.hawlCompleted
                      ? zakatSummary.zakatDueDisplay
                      : zakatSummary.projectedZakatDisplay
                  )}
                </div>
                <div className="text-[11px] font-mono text-[#8A8F99]">
                  {isAr ? 'الوعاء الزكوي:' : 'Zakatable Base:'}{' '}
                  {fmtMoney(zakatSummary.eligibleValueDisplay)}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#111115] border border-white/10 p-3.5 text-[11px] text-[#B0B5BF] flex items-start gap-2 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#C9A24B] shrink-0 mt-0.5" />
              <span>
                {isAr
                  ? 'ملاحظة فقهية: لا زكاة على الحلي الذهبي المعد للاستعمال الشخصي المعتاد عند جمهور الفقهاء (المالكية والشافعية والحنابلة)، بينما يرى الحنفية وجوب الزكاة فيه إذا بلغ النصاب. يمكنك التبديل أعلاه حسب مذهبك أو استشارة مفتيك.'
                  : 'Scholarly Note: Under the majority opinion (Maliki, Shafi‘i, Hanbali), personal worn jewelry is exempt from Zakat unless held as savings/investment; the Hanafi school includes it if it meets Nisab.'}
              </span>
            </div>
          </section>
        </>
      )}

      {/* Add / Edit Asset Modal (Mobile-First Bottom Sheet + Desktop Centered Dialog) */}
      {isFormOpen && (
        <div
          role="dialog"
          aria-modal="true"
          data-gp-overlay="true"
          data-testid="portfolio-item-modal"
          className="fixed inset-0 z-[90] bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSubmitting) {
              setIsFormOpen(false);
            }
          }}
        >
          <form
            onSubmit={handleSaveHolding}
            noValidate
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#0B0B0F] border-t sm:border border-white/15 flex flex-col max-h-[92dvh] shadow-2xl overflow-hidden"
          >
            {/* Sticky Modal Header */}
            <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#0B0B0F]">
              <div>
                <h3 className="text-base sm:text-lg font-black text-[#F5F6F8]">
                  {editingId
                    ? isAr
                      ? 'تعديل بيانات القطعة'
                      : 'Edit Gold Item'
                    : isAr
                      ? 'إضافة ذهب / قطعة جديدة'
                      : 'Add Gold / Metal Item'}
                </h3>
                <p className="text-[11px] text-[#8A8F99] mt-0.5">
                  {isAr
                    ? 'اختر نوع القطعة والعيار والوزن لحفظها مباشرة في محفظتك.'
                    : 'Choose product type, karat & weight to save directly to your wallet.'}
                </p>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsFormOpen(false)}
                aria-label={isAr ? 'إغلاق' : 'Close'}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-white/10 text-[#B0B5BF] cursor-pointer touch-manipulation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 space-y-4">
              {formError && (
                <div
                  role="alert"
                  data-testid="portfolio-form-error"
                  className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs font-semibold text-rose-200 flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Quick Touch-Friendly Product Type Selector */}
              <div>
                <label className="text-xs font-bold text-[#D4D7DE] block mb-2">
                  {isAr ? 'نوع القطعة الذهبية / المعدن' : 'Gold / Metal Product Type'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PORTFOLIO_CATEGORY_SPECS.slice(0, 6).map((s) => {
                    const active = formCategory === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        data-testid={`portfolio-cat-${s.id}`}
                        onClick={() => handleCategoryChange(s.id)}
                        className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold border transition text-center cursor-pointer touch-manipulation ${
                          active
                            ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B] shadow'
                            : 'bg-[#111115] text-[#D4D7DE] border-white/15 hover:border-[#C9A24B]/50'
                        }`}
                      >
                        {isAr ? s.shortAr : s.shortEn}
                      </button>
                    );
                  })}
                </div>

                {/* Full Category Dropdown (including 21K/18K Jewelry, Silver, Platinum, Palladium, Custom) */}
                <select
                  value={formCategory}
                  onChange={(e) => handleCategoryChange(e.target.value as PortfolioCategory)}
                  data-testid="portfolio-category-select"
                  aria-label={isAr ? 'جميع الفئات' : 'All categories'}
                  className="mt-2 w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#111115] border border-white/15 text-xs text-[#F5F6F8]"
                >
                  {PORTFOLIO_CATEGORY_SPECS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {isAr ? s.nameAr : s.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              {/* Karat / Fineness Touch Chips */}
              <div>
                <label className="text-xs font-bold text-[#D4D7DE] block mb-1.5">
                  {isAr ? 'العيار / النقاء' : 'Karat / Fineness'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {Object.keys(KARAT_PURITY).map((k) => {
                    const active = formKarat === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        data-testid={`portfolio-karat-${k}`}
                        onClick={() => setFormKarat(k)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-mono font-bold border cursor-pointer touch-manipulation ${
                          active
                            ? 'bg-[#C9A24B]/20 text-[#F3D27A] border-[#C9A24B]'
                            : 'bg-[#111115] text-[#B0B5BF] border-white/10 hover:border-white/25'
                        }`}
                      >
                        {k}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#D4D7DE] block mb-1">
                  {isAr ? 'اسم القطعة / الوصف' : 'Item Name'}
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  data-testid="portfolio-title-input"
                  required
                  placeholder={isAr ? 'مثال: سبيكة BTC 10 جرام أو خاتم عيار 21' : 'e.g. 10g Gold Bar or 21K Ring'}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-sm sm:text-xs text-[#F5F6F8]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#D4D7DE] block mb-1">
                    {isAr ? 'الوزن بالجرام للقطعة' : 'Weight (g)'}
                  </label>
                  <DecimalInput
                    min={0}
                    value={formWeightGrams}
                    onValueChange={(val) => setFormWeightGrams(val)}
                    data-testid="portfolio-weight-input"
                    required
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-sm sm:text-xs gp-num font-mono text-[#F5F6F8]"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-[#D4D7DE] block mb-1">
                    {isAr ? 'الكمية / العدد' : 'Quantity'}
                  </label>
                  <DecimalInput
                    min={1}
                    allowDecimal={false}
                    value={formQtyCount}
                    onValueChange={(val) => setFormQtyCount(val)}
                    data-testid="portfolio-qty-input"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-sm sm:text-xs gp-num font-mono text-[#F5F6F8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#D4D7DE] block mb-1">
                    {isAr ? 'سعر الشراء (للقطعة)' : 'Buy Price (per item)'}
                  </label>
                  <DecimalInput
                    min={0}
                    value={formBuyPrice}
                    onValueChange={(val) => setFormBuyPrice(val)}
                    data-testid="portfolio-buyprice-input"
                    placeholder="0"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-sm sm:text-xs gp-num font-mono text-[#F5F6F8]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#D4D7DE] block mb-1">
                    {isAr ? 'المصنعية (اختياري)' : 'Making Fee'}
                  </label>
                  <DecimalInput
                    min={0}
                    value={formWorkmanshipPaid}
                    onValueChange={(val) => setFormWorkmanshipPaid(val)}
                    data-testid="portfolio-workmanship-input"
                    placeholder="0"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-sm sm:text-xs gp-num font-mono text-[#F5F6F8]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#D4D7DE] block mb-1">
                    {isAr ? 'العملة' : 'Currency'}
                  </label>
                  <select
                    value={formCurrency}
                    onChange={(e) => setFormCurrency(e.target.value)}
                    data-testid="portfolio-currency-select"
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-sm sm:text-xs text-[#F5F6F8]"
                  >
                    {SUPPORTED_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="text-xs font-bold text-[#D4D7DE] block mb-1">
                    <Calendar className="w-3.5 h-3.5 inline me-1" />
                    {isAr ? 'تاريخ الشراء' : 'Purchase Date'}
                  </label>
                  <input
                    type="date"
                    value={formAcquiredAt}
                    onChange={(e) => setFormAcquiredAt(e.target.value)}
                    data-testid="portfolio-date-input"
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-sm sm:text-xs font-mono text-[#F5F6F8]"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-[#D4D7DE] block mb-1">
                    <Camera className="w-3.5 h-3.5 inline me-1" />
                    {isAr ? 'صورة اختيارية للقطعة' : 'Optional Photo Thumbnail'}
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleThumbnailUpload(e)}
                    className="w-full text-[11px] text-[#B0B5BF]"
                  />
                </div>
              </div>

              {formThumbnail && (
                <div className="flex items-center gap-3">
                  <img
                    src={formThumbnail}
                    alt="Preview"
                    className="w-12 h-12 rounded-xl object-cover border border-white/15"
                  />
                  <button
                    type="button"
                    onClick={() => setFormThumbnail(undefined)}
                    className="text-xs text-rose-400 underline cursor-pointer"
                  >
                    {isAr ? 'إزالة الصورة' : 'Remove photo'}
                  </button>
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-[#D4D7DE] block mb-1">
                  {isAr ? 'ملاحظات (اختياري)' : 'Notes (optional)'}
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  data-testid="portfolio-notes-input"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-sm sm:text-xs text-[#F5F6F8]"
                />
              </div>
            </div>

            {/* Sticky Bottom Submit Footer (always reachable on mobile above safe-area) */}
            <div className="shrink-0 flex items-center justify-end gap-2.5 px-5 pt-3 pb-[max(0.95rem,env(safe-area-inset-bottom))] border-t border-white/10 bg-[#0B0B0F]">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsFormOpen(false)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-xs font-bold text-[#D4D7DE] cursor-pointer touch-manipulation disabled:opacity-50"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                data-testid="portfolio-save-btn"
                className="flex-1 sm:flex-none min-h-[44px] px-6 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] active:scale-[0.98] text-[#050506] font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer touch-manipulation disabled:opacity-60"
              >
                {isSubmitting ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>
                  {isSubmitting
                    ? isAr
                      ? 'جاري الحفظ...'
                      : 'Saving...'
                    : editingId
                      ? isAr
                        ? 'حفظ التعديلات'
                        : 'Save Changes'
                      : isAr
                        ? 'حفظ في المحفظة'
                        : 'Save to Wallet'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTargetId && (
        <div
          role="dialog"
          aria-modal="true"
          data-gp-overlay="true"
          className="fixed inset-0 z-[90] bg-black/80 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#0B0B0F] border border-white/15 p-6 space-y-4">
            <h3 className="text-base font-black text-[#F5F6F8]">
              {isAr ? 'تأكيد حذف القطعة؟' : 'Delete Holding?'}
            </h3>
            <p className="text-xs text-[#8A8F99]">
              {isAr
                ? 'سيتم حذف هذه القطعة نهائياً من محفظتك.'
                : 'This holding will be permanently removed from your portfolio.'}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTargetId(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#111115] border border-white/15 text-xs font-bold text-[#D4D7DE] cursor-pointer"
              >
                {isAr ? 'تراجع' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                data-testid="portfolio-confirm-delete-btn"
                onClick={async () => {
                  if (isDeleting || !deleteTargetId) return;
                  const id = deleteTargetId;
                  setIsDeleting(true);
                  try {
                    const res = await portfolioService.removeHolding(id);
                    setDeleteTargetId(null);
                    if (!res.ok) {
                      setStatusBanner({
                        type: 'error',
                        text:
                          res.error ||
                          (isAr ? 'تعذر حذف القطعة من الخادم.' : 'Failed to delete item from server.'),
                      });
                    } else {
                      setStatusBanner({
                        type: 'success',
                        text: isAr ? 'تم حذف القطعة من محفظتك.' : 'Item removed from your wallet.',
                      });
                    }
                  } finally {
                    setIsDeleting(false);
                  }
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs cursor-pointer disabled:opacity-60"
              >
                {isDeleting ? (isAr ? 'جاري الحذف...' : 'Deleting...') : isAr ? 'حذف نهائي' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
};
