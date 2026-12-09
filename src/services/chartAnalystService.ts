import {
  AIAnalysisResult,
  AIAnalystSettings,
  AnalysisMode,
  AdminAnalystStats,
  AdminAnalystTelemetryMetrics,
  CoinPackage,
  AICreditPackage,
  CouponCode,
  CreditTransactionRecord,
  PerformanceTrackerSummary,
  UserAnalystUsage,
  AssetCategory,
  CoinTransaction,
  UserAchievement,
  UserNotification,
  UserAnalyticsStats,
  SystemLogEntry,
  DetectedSourcePlatform,
  GoldPulseRatingCategory,
  RiskLevelCategory,
  VerificationStatusType,
  DebugPipelineConsoleData,
} from '../types/chartAnalyst';
import { ChartAnnotator } from '../components/analyst/ChartAnnotator';
import {
  extractChartFocusLevels,
  renderNativeCandlesToDataUrl,
  type LocalVisionClientMeta,
} from '../utils/localChartVision';
import { indexedDbService } from './indexedDbService';
import { safeSetLocalStorage, safeGetLocalStorage, cleanupLegacyLocalStorageKeys } from '../utils/safeStorage';
import { adminService } from './adminService';
import { authService } from './authService';

const SETTINGS_STORAGE_KEY = 'goldpulse_ai_analyst_settings_v2';
const USAGE_STORAGE_KEY = 'goldpulse_ai_analyst_usage_v2';
const ADMIN_STATS_KEY = 'goldpulse_ai_analyst_admin_stats_v2';
const TRANSACTIONS_KEY = 'goldpulse_ai_analyst_transactions_v2';
const ACHIEVEMENTS_KEY = 'goldpulse_ai_analyst_achievements_v2';
const NOTIFICATIONS_KEY = 'goldpulse_ai_analyst_notifications_v2';
const SYSTEM_LOGS_KEY = 'goldpulse_ai_analyst_system_logs_v2';

// Default Packages (GoldPulse AI Tokens)
const DEFAULT_PACKAGES: AICreditPackage[] = [
  {
    id: 'starter',
    nameEn: 'Starter',
    nameAr: 'باقة المبتدئ Starter',
    credits: 20,
    bonusCredits: 0,
    priceUsd: 4.99,
    priceEgp: 250,
    color: '#8A8F99',
    descriptionEn: '20 AI Tokens for chart analysis.',
    descriptionAr: '20 توكن تحليل شارت بالذكاء الاصطناعي',
    isEnabled: true,
    order: 1,
  },
  {
    id: 'basic',
    nameEn: 'Basic',
    nameAr: 'الباقة الأساسية Basic',
    credits: 60,
    bonusCredits: 0,
    priceUsd: 9.99,
    priceEgp: 500,
    badgeEn: 'Recommended',
    badgeAr: 'موصى به',
    color: '#B0B5BF',
    descriptionEn: '60 AI Tokens for active traders.',
    descriptionAr: '60 توكن تحليل شارت للمتداولين النشطين',
    isEnabled: true,
    order: 2,
  },
  {
    id: 'gold',
    nameEn: 'Gold',
    nameAr: 'الباقة الذهبية Gold',
    credits: 150,
    bonusCredits: 0,
    priceUsd: 19.99,
    priceEgp: 1000,
    badgeEn: '⭐ Most Popular',
    badgeAr: '⭐ الأكثر شعبية',
    color: '#C9A24B',
    descriptionEn: '150 AI Tokens - Best Value.',
    descriptionAr: '150 توكن تحليل - القيمة الأفضل',
    isEnabled: true,
    order: 3,
  },
  {
    id: 'vip',
    nameEn: 'VIP',
    nameAr: 'باقة VIP',
    credits: 500,
    bonusCredits: 0,
    priceUsd: 49.99,
    priceEgp: 2500,
    badgeEn: 'Professional',
    badgeAr: 'محترف',
    color: '#D4D7DE',
    descriptionEn: '500 AI Tokens for pro traders.',
    descriptionAr: '500 توكن تحليل للمتداولين المحترفين',
    isEnabled: true,
    order: 4,
  },
  {
    id: 'royal',
    nameEn: 'Royal',
    nameAr: 'الباقة الملكية Royal',
    credits: 4000,
    bonusCredits: 0,
    priceUsd: 299.99,
    priceEgp: 15000,
    badgeEn: 'Enterprise',
    badgeAr: 'مؤسسات',
    color: '#E5E7EC',
    descriptionEn: '4000 AI Tokens for heavy users.',
    descriptionAr: '4000 توكن تحليل للمؤسسات والفرق',
    isEnabled: true,
    order: 5,
  },
];

const DEFAULT_COUPONS: CouponCode[] = [
  {
    id: 'coup_welcome10',
    code: 'WELCOME10',
    discountType: 'PERCENTAGE',
    discountValue: 10,
    expiresAt: '2027-12-31T23:59:59Z',
    maxUses: 1000,
    currentUses: 0,
    perUserLimit: 1,
    isEnabled: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'coup_vip50',
    code: 'VIP50',
    discountType: 'PERCENTAGE',
    discountValue: 50,
    expiresAt: '2027-12-31T23:59:59Z',
    maxUses: 500,
    currentUses: 0,
    perUserLimit: 1,
    isEnabled: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'coup_summer25',
    code: 'SUMMER25',
    discountType: 'PERCENTAGE',
    discountValue: 25,
    expiresAt: '2027-12-31T23:59:59Z',
    maxUses: 500,
    currentUses: 0,
    perUserLimit: 1,
    isEnabled: true,
    createdAt: new Date().toISOString(),
  },
];

const DEFAULT_SETTINGS: AIAnalystSettings = {
  isServiceEnabled: true,
  provider: 'native',
  apiKey: '',
  modelName: 'goldprice-native-quant-v2',
  welcomeGiftCredits: 5,
  creditsPerAnalysis: 1,
  maxImageSizeMb: 10,
  allowedFormats: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'],
  bannerNoticeAr: 'كل 1 Token = تحليل شارت واحد متكامل. في حال فشل التحليل أو عدم وضوح الشارت لا يتم خصم أي توكنز.',
  
  showConfidenceScore: true,
  showGoldPulseScore: true,
  showRiskMeter: true,
  enableVerifyLater: true,
  enableFeedback: true,
  enableShareLinks: true,
  enableBookmarks: true,
  enableAchievements: true,
  enableNotifications: true,

  isDevModeEnabled: false,

  packages: DEFAULT_PACKAGES,
  coupons: DEFAULT_COUPONS,

  coinsPerAnalysis: 1,
};

const DEFAULT_ACHIEVEMENTS: UserAchievement[] = [
  {
    id: 'ach_1',
    code: 'first_analysis',
    titleAr: 'أول تحليل صاعد 🚀',
    titleEn: 'First AI Analysis',
    descriptionAr: 'قم برفع أول شارت وتوليد تحليل ذكاء اصطناعي بنجاح',
    iconName: 'BarChart2',
    isUnlocked: false,
    currentProgress: 0,
    maxProgress: 1,
    badgeColor: 'from-[#C9A24B] to-[#8C6A22]',
  },
  {
    id: 'ach_2',
    code: 'analyses_10',
    titleAr: 'محلل نشط 📊',
    titleEn: '10 Analyses',
    descriptionAr: 'أكمل 10 تحليلات شارت مؤسسية',
    iconName: 'BarChart2',
    isUnlocked: false,
    currentProgress: 3,
    maxProgress: 10,
    badgeColor: 'from-[#D4D7DE] to-[#8A8F99]',
  },
  {
    id: 'ach_3',
    code: 'analyses_50',
    titleAr: 'خبير الشارتات 🧠',
    titleEn: '50 Analyses Master',
    descriptionAr: 'أكمل 50 تحليل شارت ناجح عبر المنصة',
    iconName: 'Cpu',
    isUnlocked: false,
    currentProgress: 3,
    maxProgress: 50,
    badgeColor: 'from-[#B0B5BF] to-[#8A8F99]',
  },
  {
    id: 'ach_4',
    code: 'first_win',
    titleAr: 'الصفقة الذهبية الاولى 🎯',
    titleEn: 'First Win',
    descriptionAr: 'تابع نتيجة تحليل وحقق أول صفقة رابحة هدف TP1',
    iconName: 'Target',
    isUnlocked: false,
    currentProgress: 0,
    maxProgress: 1,
    badgeColor: 'from-[#C9A24B] to-[#8C6A22]',
  },
  {
    id: 'ach_5',
    code: 'coin_buyer',
    titleAr: 'شحن الوقود 🪙',
    titleEn: 'First Recharge',
    descriptionAr: 'قم بشراء أول باقة كوينز لدعم التحليلات اللامحدودة',
    iconName: 'Coins',
    isUnlocked: false,
    currentProgress: 0,
    maxProgress: 1,
    badgeColor: 'from-[#DFBE6F] to-[#C9A24B]',
  },
];

class ChartAnalystService {
  private settings: AIAnalystSettings;
  private userUsage: UserAnalystUsage;
  private analysisHistory: AIAnalysisResult[];
  private adminStats: AdminAnalystStats;
  private transactions: CoinTransaction[];
  private achievements: UserAchievement[];
  private notifications: UserNotification[];
  private systemLogs: SystemLogEntry[];
  private listeners: Set<() => void> = new Set();

  constructor() {
    // Purge any legacy heavy keys from localStorage to instantly clear quota
    cleanupLegacyLocalStorageKeys();

    this.settings = this.loadSettings();
    this.userUsage = this.loadUserUsage();
    this.analysisHistory = this.getInitialSampleAnalyses();
    this.adminStats = this.loadAdminStats();
    this.transactions = this.loadTransactions();
    this.achievements = this.loadAchievements();
    this.notifications = this.loadNotifications();
    this.systemLogs = this.loadSystemLogs();

    // Load full history asynchronously from IndexedDB and server database
    this.initAsyncHistory();

    // Keep Chart Analyst history strictly isolated per authenticated user on login/logout/switch
    let lastUserId = authService.getCurrentUser()?.id || '';
    authService.subscribe(() => {
      const nextUserId = authService.getCurrentUser()?.id || '';
      if (nextUserId !== lastUserId) {
        lastUserId = nextUserId;
        if (!nextUserId || nextUserId === 'usr_guest') {
          this.clearLocalAccountCache();
        } else {
          this.analysisHistory = [];
          void indexedDbService.clearAllAnalyses().then(() => this.initAsyncHistory());
        }
      }
    });
  }

  public clearLocalAccountCache(): void {
    this.analysisHistory = [];
    void indexedDbService.clearAllAnalyses().catch(() => {});
    this.notify();
  }

  private async initAsyncHistory() {
    try {
      const currentUser = authService.getCurrentUser();
      const activeUid = currentUser?.id && currentUser.id !== 'usr_guest' ? currentUser.id : '';
      const activeEmail = String(currentUser?.email || '').toLowerCase();

      // 1. Try reading from IndexedDB — strictly filtered to active user so another user's records never leak!
      const dbAnalyses = await indexedDbService.getAllAnalyses();
      if (dbAnalyses && dbAnalyses.length > 0 && activeUid) {
        const owned = dbAnalyses.filter((item: any) => {
          if (!item) return false;
          if (item.userId && item.userId === activeUid) return true;
          if (item.userEmail && activeEmail && String(item.userEmail).toLowerCase() === activeEmail) return true;
          return false;
        });
        this.analysisHistory = owned;
      }

      // 2. Sync with server API in background if authenticated
      try {
        const headers = authService.getAuthHeaders();
        const url = headers.Authorization ? '/api/chart-analyst/history' : '/api/chart-analyst/history?showcase=1';
        const res = await fetch(url, { headers });
        if (res.ok) {
          const json = await res.json();
          if (json.success && Array.isArray(json.history) && headers.Authorization) {
            const map = new Map<string, AIAnalysisResult>();
            for (const item of json.history) map.set(item.id, item);
            for (const item of this.analysisHistory) {
              if (!map.has(item.id)) map.set(item.id, item);
            }
            this.analysisHistory = Array.from(map.values()).sort(
              (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
            );
            await indexedDbService.clearAllAnalyses();
            await indexedDbService.saveAllAnalyses(this.analysisHistory);
          }
        }
      } catch (_) {
        // Offline / guest fallback
      }

      // 3. Hydrate non-secret engine settings & user server token balance cleanly
      try {
        const cfgRes = await fetch('/api/ai/config', { headers: authService.getAuthHeaders() });
        if (cfgRes.ok) {
          const cfg = await cfgRes.json();
          const mappedProvider =
            cfg.activeProvider === 'openai' || cfg.activeProvider === 'custom_proxy'
              ? cfg.activeProvider
              : 'native';
          this.settings = {
            ...this.settings,
            provider: mappedProvider,
            modelName: cfg.model || 'goldprice-native-quant-v2',
            isServiceEnabled: cfg.isServiceEnabled !== false,
            maxImageSizeMb: Number(cfg.maxImageSizeMb || this.settings.maxImageSizeMb || 10),
            isDevModeEnabled: Boolean(cfg.isDevModeEnabled ?? this.settings.isDevModeEnabled),
            apiKey: '',
          };
          this.saveSettings();
        }
      } catch (_) {}

      if (authService.getCurrentUser()) {
        await this.refreshUserTokenBalance();
      }

      this.notify();
    } catch (err) {
      console.warn('Error loading analysis history from IndexedDB:', err);
    }
  }

  public subscribe(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private notify() {
    this.listeners.forEach((cb) => cb());
  }

  // --- SETTINGS MANAGEMENT ---
  private loadSettings(): AIAnalystSettings {
    try {
      const saved = safeGetLocalStorage(SETTINGS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const merged = { ...DEFAULT_SETTINGS, ...parsed };
        if (!parsed.provider || parsed.provider === 'gemini') {
          merged.provider = 'native';
        }
        if (!parsed.modelName || String(parsed.modelName).startsWith('gemini-')) {
          merged.modelName = 'goldprice-native-quant-v2';
        }
        if (!Array.isArray(merged.packages) || merged.packages.length === 0) {
          merged.packages = DEFAULT_PACKAGES;
        }
        if (!Array.isArray(merged.coupons) || merged.coupons.length === 0) {
          merged.coupons = DEFAULT_COUPONS;
        }
        return merged;
      }
    } catch (e) {
      console.error(e);
    }
    return {
      ...DEFAULT_SETTINGS,
      packages: DEFAULT_PACKAGES,
      coupons: DEFAULT_COUPONS,
    };
  }

  public getSettings(): AIAnalystSettings {
    return {
      ...this.settings,
      packages: Array.isArray(this.settings?.packages) ? this.settings.packages : DEFAULT_PACKAGES,
      coupons: Array.isArray(this.settings?.coupons) ? this.settings.coupons : DEFAULT_COUPONS,
    };
  }

  public updateSettings(newSettings: Partial<AIAnalystSettings>): AIAnalystSettings {
    const incomingApiKey = typeof newSettings.apiKey === 'string' ? newSettings.apiKey.trim() : '';
    const { apiKey: _stripped, ...restSafe } = newSettings;
    this.settings = { ...this.settings, ...restSafe, apiKey: '' };
    this.saveSettings();

    // Sync AI / service settings securely to backend if caller is authorized admin
    const headers = authService.getAuthHeaders();
    if (headers.Authorization) {
      const serverPatch: Record<string, any> = {};
      if (newSettings.provider !== undefined) {
        serverPatch.activeProvider = newSettings.provider === 'gemini' ? 'google_gemini' : newSettings.provider;
      }
      if (newSettings.modelName !== undefined) serverPatch.model = newSettings.modelName;
      if (newSettings.isServiceEnabled !== undefined) serverPatch.isServiceEnabled = newSettings.isServiceEnabled;
      if (newSettings.maxImageSizeMb !== undefined) serverPatch.maxImageSizeMb = newSettings.maxImageSizeMb;
      if (newSettings.isDevModeEnabled !== undefined) serverPatch.isDevModeEnabled = newSettings.isDevModeEnabled;
      if (incomingApiKey && !incomingApiKey.startsWith('••••') && incomingApiKey !== 'CONNECTED_FROM_SERVER_ENV') {
        serverPatch.apiKey = incomingApiKey;
      }
      if (Object.keys(serverPatch).length > 0) {
        fetch('/api/ai/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify(serverPatch),
        }).catch(() => {});
      }
    }

    this.logSystemAction('API', 'تحديث إعدادات الخدمة', 'تم تحديث خيارات وشروط الذكاء الاصطناعي');
    this.notify();
    return this.getSettings();
  }

  private saveSettings() {
    // Never persist API keys or secrets inside browser localStorage
    const { apiKey: _ignored, ...safeToPersist } = this.settings;
    safeSetLocalStorage(SETTINGS_STORAGE_KEY, JSON.stringify({ ...safeToPersist, apiKey: '' }));
  }

  public async syncServerAiSettings(): Promise<AIAnalystSettings> {
    try {
      const headers = authService.getAuthHeaders();
      const res = await fetch('/api/ai/config', {
        headers: headers.Authorization ? { Authorization: headers.Authorization } : {},
      });
      if (res.ok) {
        const cfg = await res.json();
        this.settings = {
          ...this.settings,
          provider: 'native',
          modelName: 'goldprice-native-quant-v2',
          apiKey: '',
          hasApiKey: false,
          isServiceEnabled: cfg.isServiceEnabled !== false,
          isDevModeEnabled: Boolean(cfg.isDevModeEnabled),
          ...(typeof cfg.maxImageSizeMb === 'number' ? { maxImageSizeMb: cfg.maxImageSizeMb } : {}),
        };
        this.saveSettings();
        this.notify();
      }
    } catch (e) {
      console.warn('Failed to sync AI config from server:', e);
    }
    return this.getSettings();
  }

  // --- USER USAGE ENGINE ---
  private loadUserUsage(): UserAnalystUsage {
    try {
      const saved = safeGetLocalStorage(USAGE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.creditsBalance === undefined) {
          parsed.creditsBalance = parsed.coinsBalance ? Math.max(0, Number(parsed.coinsBalance)) : 0;
        }
        if (parsed.hasReceivedWelcomeGift === undefined) {
          parsed.hasReceivedWelcomeGift = true;
          parsed.welcomeCreditsGiven = 5;
        }
        parsed.coinsBalance = parsed.creditsBalance;
        return parsed;
      }
    } catch (e) {
      console.error(e);
    }
    return {
      userId: 'usr_goldpulse_pending',
      creditsBalance: 0,
      welcomeCreditsGiven: 5,
      hasReceivedWelcomeGift: false,
      totalCreditsPurchased: 0,
      totalCreditsUsed: 0,
      totalAnalysesCompleted: 0,
      savedAnalyses: [],
      coinsBalance: 0,
      freeCoinsBalance: 0,
      paidCoinsBalance: 0,
    };
  }

  public getUserUsage(): UserAnalystUsage {
    const user = authService.getCurrentUser();
    if (!user) {
      // Unauthenticated Guest: STRICTLY ZERO BALANCE
      return {
        userId: 'guest',
        creditsBalance: 0,
        coinsBalance: 0,
        freeCoinsBalance: 0,
        paidCoinsBalance: 0,
        welcomeCreditsGiven: 0,
        hasReceivedWelcomeGift: false,
        totalCreditsPurchased: 0,
        totalCreditsUsed: 0,
        totalAnalysesCompleted: 0,
        savedAnalyses: [],
        hasUnlimitedCoins: false,
      };
    }

    const usage = { ...this.userUsage };
    usage.userId = user.id;
    // Unified 1 Token = 1 Analysis (no misleading 10x coin multiplier)
    usage.coinsBalance = usage.creditsBalance || 0;
    return usage;
  }

  public async refreshUserTokenBalance(userId?: string, userEmail?: string): Promise<UserAnalystUsage> {
    try {
      const currentUser = authService.getCurrentUser();
      const headers = authService.getAuthHeaders();
      if (!currentUser || !headers.Authorization) {
        return this.getUserUsage();
      }
      const uid = userId || currentUser.id || this.userUsage.userId;
      const email = userEmail || currentUser.email || '';
      const res = await fetch(
        `/api/tokens/balance?userId=${encodeURIComponent(uid)}&email=${encodeURIComponent(email)}`,
        { headers }
      );
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.tokenData) {
          this.userUsage.creditsBalance = Number(json.tokenData.balance ?? 0);
          this.userUsage.coinsBalance = this.userUsage.creditsBalance;
          this.userUsage.hasUnlimitedCoins = Boolean(json.tokenData.hasUnlimited);
          this.userUsage.totalCreditsPurchased = Number(json.tokenData.totalPurchased ?? 0);
          this.userUsage.totalCreditsUsed = Number(json.tokenData.totalUsed ?? 0);
          this.saveUserUsage();

          if (Array.isArray(json.logs)) {
            this.transactions = json.logs.map((l: any) => ({
              id: l.id,
              userId: l.userId,
              userEmail: l.userEmail,
              membershipTier: currentUser.membershipPlan || 'Free',
              creditsBefore: Number(l.balanceBefore ?? 0),
              creditsAdded: Number(l.amount) > 0 ? Number(l.amount) : 0,
              creditsUsed: Number(l.amount) < 0 ? Math.abs(Number(l.amount)) : 0,
              creditsRemaining: Number(l.balanceAfter ?? 0),
              reason:
                l.type === 'charge'
                  ? String(l.descriptionAr || '').includes('ترحيب')
                    ? 'WELCOME_GIFT'
                    : 'PURCHASE'
                  : l.type === 'spend'
                  ? 'ANALYSIS'
                  : 'ADMIN_ACTION',
              timestamp: l.createdAt || new Date().toISOString(),
              descriptionAr: l.descriptionAr || '',
              type: l.type === 'charge' ? 'BUY' : l.type === 'spend' ? 'CONSUMPTION' : 'BONUS',
              coins: Number(l.amount ?? 0),
            }));
            this.saveTransactions();
          }

          this.notify();
        }
      }
    } catch (e) {
      console.warn('Failed to fetch user token balance from server:', e);
    }
    return this.getUserUsage();
  }

  public getRemainingCooldownMs(): number {
    return 0; // Legacy method compatibility
  }

  public canPerformFreeAnalysis(): boolean {
    return false; // Free daily analysis disabled. Replaced with 5 lifetime welcome credits.
  }

  // --- DEVELOPER & ADMIN TEST MODE EXEMPTION ENGINE ---
  public isDevModeActive(): boolean {
    if (this.settings.isDevModeEnabled === true && typeof window !== 'undefined' && (window as any).DEV_MODE === true) {
      return true;
    }
    return false;
  }

  public isUserAdminOrDevExempt(userEmail?: string): boolean {
    const user = authService.getCurrentUser();
    if (user && authService.isAdminUser(user)) {
      return true;
    }
    return Boolean(this.userUsage.hasUnlimitedCoins);
  }

  public isExemptFromCoinDeduction(userEmail?: string): boolean {
    if (this.userUsage.hasUnlimitedCoins) return true;
    if (this.settings.isDevModeEnabled && this.isUserAdminOrDevExempt(userEmail)) return true;
    return false;
  }

  public async toggleDevMode(
    enabled?: boolean
  ): Promise<{ success: boolean; isDevModeEnabled: boolean; message: string }> {
    const currentUser = authService.getCurrentUser();
    const headers = authService.getAuthHeaders();
    if (!currentUser || !headers.Authorization || !authService.isAdminUser(currentUser)) {
      return {
        success: false,
        isDevModeEnabled: Boolean(this.settings.isDevModeEnabled),
        message: 'غير مصرح بتغيير وضع المطورين (تتطلب صلاحيات مسؤول موثقة).',
      };
    }

    const prevState = Boolean(this.settings.isDevModeEnabled);
    const nextState = enabled !== undefined ? Boolean(enabled) : !prevState;
    try {
      const res = await fetch('/api/ai/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ isDevModeEnabled: nextState }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        return {
          success: false,
          isDevModeEnabled: prevState,
          message: json.error || 'تعذر حفظ حالة DEV_MODE على الخادم.',
        };
      }

      this.settings = { ...this.settings, isDevModeEnabled: nextState };
      this.saveSettings();
      this.logSystemAction(
        'API',
        'تحديث وضع DEV_MODE',
        `تم ${nextState ? 'تفعيل' : 'تعطيل'} وضع المطورين والإدارة DEV_MODE على الخادم`
      );
      this.notify();
      return {
        success: true,
        isDevModeEnabled: nextState,
        message: nextState
          ? 'تم تفعيل وضع DEV_MODE وحفظه على الخادم! تم تجاوز خصم التوكنز للمسؤولين.'
          : 'تم تعطيل وضع DEV_MODE وحفظه على الخادم (العودة للخصم القياسي 1 توكن لكل تحليل).',
      };
    } catch (err: any) {
      return {
        success: false,
        isDevModeEnabled: prevState,
        message: err?.message || 'حدث خطأ أثناء الاتصال بالخادم لتحديث DEV_MODE.',
      };
    }
  }

  public async grantUnlimitedCoins(
    hasUnlimited: boolean = true,
    target?: { userId?: string; email?: string }
  ): Promise<{ success: boolean; message: string; tokenData?: any }> {
    const currentUser = authService.getCurrentUser();
    const headers = authService.getAuthHeaders();
    if (!currentUser || !headers.Authorization || !authService.isAdminUser(currentUser)) {
      return {
        success: false,
        message: 'غير مصرح بتنفيذ هذه العملية الإدارية (تتطلب صلاحيات مسؤول موثقة).',
      };
    }

    const targetUserId = (target?.userId || currentUser.id).trim();
    const targetEmail = (target?.email || (targetUserId === currentUser.id ? currentUser.email : '')).trim();
    const reason = 'تحديث صلاحية الكوينز اللانهائية (∞) من لوحة إدارة محلل الشارت';

    try {
      const res = await fetch('/api/tokens/admin-adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          userId: targetUserId,
          email: targetEmail || undefined,
          actionType: 'toggle_unlimited',
          hasUnlimited,
          reason,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success || !json.tokenData) {
        return {
          success: false,
          message: json.error || `تعذر تحديث صلاحية الكوينز اللانهائية (HTTP ${res.status}).`,
        };
      }

      const persistedUnlimited = Boolean(json.tokenData.hasUnlimited);
      const isSelfTarget =
        targetUserId === currentUser.id ||
        (targetEmail && currentUser.email && targetEmail.toLowerCase() === currentUser.email.toLowerCase());
      if (isSelfTarget) {
        this.userUsage.hasUnlimitedCoins = persistedUnlimited;
        this.userUsage.creditsBalance = Number(json.tokenData.balance ?? this.userUsage.creditsBalance ?? 0);
        this.userUsage.coinsBalance = this.userUsage.creditsBalance;
        this.saveUserUsage();
        await this.refreshUserTokenBalance(currentUser.id, currentUser.email);
      }

      this.logSystemAction(
        'COINS',
        'تحديث الكوينز اللانهائية إدارياً',
        `تم ${persistedUnlimited ? 'تفعيل' : 'إلغاء'} الكوينز اللانهائية للحساب ${json.tokenData.email || targetUserId} على الخادم`
      );
      this.notify();
      return {
        success: true,
        tokenData: json.tokenData,
        message: persistedUnlimited
          ? 'تم تفعيل وحفظ الكوينز اللانهائية (∞ Unlimited) على الخادم بنجاح!'
          : 'تم إلغاء الكوينز اللانهائية وحفظ الحالة القياسية على الخادم.',
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'حدث خطأ في الاتصال بالخادم أثناء تحديث الصلاحية.',
      };
    }
  }

  public async addCustomCoins(
    amount: number,
    target?: { userId?: string; email?: string; reason?: string }
  ): Promise<{ success: boolean; message: string; tokenData?: any }> {
    const currentUser = authService.getCurrentUser();
    const headers = authService.getAuthHeaders();
    if (!currentUser || !headers.Authorization || !authService.isAdminUser(currentUser)) {
      return {
        success: false,
        message: 'غير مصرح بتنفيذ هذه العملية الإدارية (تتطلب صلاحيات مسؤول موثقة).',
      };
    }

    const tokensAdded = Math.max(1, Math.floor(Number(amount) || 0));
    const targetUserId = (target?.userId || currentUser.id).trim();
    const targetEmail = (target?.email || (targetUserId === currentUser.id ? currentUser.email : '')).trim();
    const reason = target?.reason || `إضافة رصيد إداري (+${tokensAdded} توكن) من لوحة إدارة محلل الشارت`;

    try {
      const res = await fetch('/api/tokens/admin-adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          userId: targetUserId,
          email: targetEmail || undefined,
          actionType: 'add',
          amount: tokensAdded,
          reason,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success || !json.tokenData) {
        return {
          success: false,
          message: json.error || `تعذر إضافة التوكنز على الخادم (HTTP ${res.status}).`,
        };
      }

      const isSelfTarget =
        targetUserId === currentUser.id ||
        (targetEmail && currentUser.email && targetEmail.toLowerCase() === currentUser.email.toLowerCase());
      if (isSelfTarget) {
        this.userUsage.creditsBalance = Number(json.tokenData.balance ?? 0);
        this.userUsage.coinsBalance = this.userUsage.creditsBalance;
        this.userUsage.hasUnlimitedCoins = Boolean(json.tokenData.hasUnlimited);
        this.userUsage.totalCreditsPurchased = Number(json.tokenData.totalPurchased ?? this.userUsage.totalCreditsPurchased ?? 0);
        this.saveUserUsage();
        await this.refreshUserTokenBalance(currentUser.id, currentUser.email);
      }

      this.logSystemAction(
        'COINS',
        'إضافة توكن إداري',
        `تمت إضافة +${tokensAdded} توكن على الخادم للحساب ${json.tokenData.email || targetUserId} (الرصيد الجديد: ${json.tokenData.balance})`
      );
      this.notify();
      return {
        success: true,
        tokenData: json.tokenData,
        message: `تمت إضافة +${tokensAdded} توكن وحفظ الرصيد الجديد (${json.tokenData.balance}) على الخادم بنجاح!`,
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'حدث خطأ في الاتصال بالخادم أثناء إضافة التوكنز.',
      };
    }
  }

  public canPerformAnalysisWithCoins(userEmail?: string): boolean {
    if (!this.settings.isServiceEnabled) return false;
    return true;
  }

  public applyCoupon(code: string, packagePriceUsd: number): {
    isValid: boolean;
    discountAmount: number;
    finalPriceUsd: number;
    coupon?: CouponCode;
    message: string;
  } {
    if (!code || !code.trim()) {
      return { isValid: false, discountAmount: 0, finalPriceUsd: packagePriceUsd, message: 'كود الخصم غير مدخل' };
    }
    const cleanCode = code.trim().toUpperCase();
    const coupons = this.settings.coupons || DEFAULT_COUPONS;
    const coupon = coupons.find((c) => c.code.toUpperCase() === cleanCode && c.isEnabled);

    if (!coupon) {
      return { isValid: false, discountAmount: 0, finalPriceUsd: packagePriceUsd, message: 'كود الخصم غير صالح أو منتهي الصلاحية' };
    }

    if (coupon.currentUses >= coupon.maxUses) {
      return { isValid: false, discountAmount: 0, finalPriceUsd: packagePriceUsd, message: 'تم استنفاد الحد الأقصى لاستخدام كود الخصم' };
    }

    let discount = 0;
    if (coupon.discountType === 'PERCENTAGE') {
      discount = Number(((packagePriceUsd * coupon.discountValue) / 100).toFixed(2));
    } else {
      discount = Math.min(packagePriceUsd, coupon.discountValue);
    }

    const finalPrice = Math.max(0, Number((packagePriceUsd - discount).toFixed(2)));
    return {
      isValid: true,
      discountAmount: discount,
      finalPriceUsd: finalPrice,
      coupon,
      message: `تم تطبيق كود الخصم بنجاح! الخصم: $${discount}`,
    };
  }

  public purchaseCreditPackage(
    _packageId: string,
    _couponCode?: string,
    _paymentMethod: string = 'Kashier (Visa/Mastercard)'
  ): { success: boolean; creditsAdded: number; message: string; transaction?: CreditTransactionRecord } {
    // SECURITY: Client-side token crediting is disabled. All AI Token purchases must be
    // fulfilled strictly server-side after verified PayPal capture or signed Kashier webhook.
    return {
      success: false,
      creditsAdded: 0,
      message: 'لا يمكن شحن التوكنز من المتصفح مباشرة. يجب إتمام الدفع عبر بوابة الدفع الرسمية للتحقق من الخادم.',
    };
  }

  // Legacy Alias (Fail-Closed)
  public purchaseCoinPackage(packageId: string) {
    const res = this.purchaseCreditPackage(packageId);
    return {
      success: res.success,
      coinsAdded: res.creditsAdded,
      message: res.message,
    };
  }

  public saveUserUsage() {
    safeSetLocalStorage(USAGE_STORAGE_KEY, JSON.stringify(this.userUsage));
  }

  // --- HISTORY & BOOKMARKS ---
  private saveAnalysisHistory(itemToSync?: AIAnalysisResult) {
    indexedDbService.saveAllAnalyses(this.analysisHistory).catch((err) => {
      console.warn('IndexedDB save failed:', err);
    });

    const targetItem = itemToSync || this.analysisHistory[0];
    if (targetItem && !targetItem.isAbortedResult) {
      fetch('/api/chart-analyst/history', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authService.getAuthHeaders(),
        },
        body: JSON.stringify({ analysis: targetItem }),
      }).catch(() => {});
    }
  }

  public getAnalysisHistory(): AIAnalysisResult[] {
    return [...this.analysisHistory];
  }

  public toggleBookmark(id: string): boolean {
    const item = this.analysisHistory.find((a) => a.id === id);
    if (item) {
      item.isBookmarked = !item.isBookmarked;
      indexedDbService.saveAnalysis(item).catch(() => {});
      this.saveAnalysisHistory(item);
      this.logSystemAction('ANALYSIS', 'تبديل المفضلة', `تمت إضافة/إزالة التحليل ${id} إلى المفضلة`);
      this.notify();
      return !!item.isBookmarked;
    }
    return false;
  }

  public deleteAnalysis(id: string): boolean {
    this.analysisHistory = this.analysisHistory.filter((a) => a.id !== id);
    indexedDbService.deleteAnalysis(id).catch(() => {});
    fetch(`/api/chart-analyst/history/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { ...authService.getAuthHeaders() },
    }).catch(() => {});
    indexedDbService.saveAllAnalyses(this.analysisHistory).catch(() => {});
    this.logSystemAction('ANALYSIS', 'حذف تحليل', `تم حذف التحليل رقم ${id}`);
    this.notify();
    return true;
  }

  public addFeedback(id: string, rating: number, comment: string) {
    const item = this.analysisHistory.find((a) => a.id === id);
    if (item) {
      item.userRating = rating;
      item.userFeedbackComment = comment;
      item.feedbackAt = new Date().toISOString();
      indexedDbService.saveAnalysis(item).catch(() => {});
      this.saveAnalysisHistory(item);
      this.logSystemAction('FEEDBACK', 'تقييم تحليل', `المستخدم قيّم التحليل ${id} بـ ${rating} نجوم`);
      this.notify();
    }
  }

  public updateVerificationStatus(
    id: string,
    status: VerificationStatusType,
    notesAr?: string,
    realizedProfitPips?: number
  ) {
    const item = this.analysisHistory.find((a) => a.id === id);
    if (item) {
      item.verificationStatus = status;
      item.verificationNotesAr = notesAr || item.verificationNotesAr;
      item.verifiedAt = new Date().toISOString();
      item.realizedProfitPips = realizedProfitPips;
      indexedDbService.saveAnalysis(item).catch(() => {});
      this.saveAnalysisHistory(item);

      this.trackOrVerifyOutcome(id, {
        status,
        notesAr,
        realizedProfitPips,
      }).catch(() => {});

      if (['TP1_HIT', 'TP2_HIT', 'TP3_HIT', 'WIN'].includes(status)) {
        this.unlockAchievement('first_win');
        this.addNotification(
          'تم تحقيق الهدف في الصفقة',
          `تحليلك على ${item.pairSymbol} تم تحديثه إلى: ${status}`,
          'TARGET_HIT'
        );
      } else if (status === 'SL_HIT') {
        this.addNotification(
          'تم تفعيل وقف الخسارة',
          `تحليلك على ${item.pairSymbol} وصل إلى مستوى وقف الخسارة للتأمين`,
          'STOP_LOSS_HIT'
        );
      }

      this.logSystemAction('ANALYSIS', 'تحديث نتائج المتابعة', `تحديث صفقة ${item.pairSymbol} إلى ${status}`);
      this.notify();
    }
  }

  public getShareableAnalysis(shareTokenOrId: string): AIAnalysisResult | null {
    return (
      this.analysisHistory.find((a) => a.id === shareTokenOrId || a.shareToken === shareTokenOrId) || null
    );
  }

  // --- TRANSACTIONS ---
  private loadTransactions(): CoinTransaction[] {
    try {
      const saved = safeGetLocalStorage(TRANSACTIONS_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }
    return [];
  }

  private saveTransactions() {
    safeSetLocalStorage(TRANSACTIONS_KEY, JSON.stringify(this.transactions));
  }

  public getWalletTransactions(): CoinTransaction[] {
    return [...this.transactions];
  }

  // --- ACHIEVEMENTS ---
  private loadAchievements(): UserAchievement[] {
    try {
      const saved = safeGetLocalStorage(ACHIEVEMENTS_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }
    return DEFAULT_ACHIEVEMENTS;
  }

  private saveAchievements() {
    safeSetLocalStorage(ACHIEVEMENTS_KEY, JSON.stringify(this.achievements));
  }

  public getUserAchievements(): UserAchievement[] {
    return [...this.achievements];
  }

  public unlockAchievement(code: string) {
    const ach = this.achievements.find((a) => a.code === code);
    if (ach && !ach.isUnlocked) {
      ach.isUnlocked = true;
      ach.unlockedAt = new Date().toISOString();
      ach.currentProgress = ach.maxProgress;
      this.saveAchievements();
      this.addNotification('وسام جديد مفتوح 🏆', `تهانينا! حصلت على وسام "${ach.titleAr}"`, 'ANALYSIS_COMPLETE');
      this.notify();
    }
  }

  // --- NOTIFICATIONS ---
  private loadNotifications(): UserNotification[] {
    try {
      const saved = safeGetLocalStorage(NOTIFICATIONS_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }
    return [];
  }

  private saveNotifications() {
    safeSetLocalStorage(NOTIFICATIONS_KEY, JSON.stringify(this.notifications.slice(0, 50)));
  }

  public getUserNotifications(): UserNotification[] {
    // Return empty list by default - only admin notifications via systemNotificationService are permitted
    return [];
  }

  public addNotification(titleAr: string, bodyAr: string, type: UserNotification['type']) {
    // No-op: Auto-generated notifications are strictly prohibited.
    // All notifications must originate exclusively from the Admin Panel Notification Center.
  }

  public markNotificationRead(id: string) {
    const item = this.notifications.find((n) => n.id === id);
    if (item) {
      item.isRead = true;
      this.saveNotifications();
      this.notify();
    }
  }

  public markAllNotificationsRead() {
    this.notifications.forEach((n) => (n.isRead = true));
    this.saveNotifications();
    this.notify();
  }

  // --- SYSTEM LOGS ---
  private loadSystemLogs(): SystemLogEntry[] {
    try {
      const saved = safeGetLocalStorage(SYSTEM_LOGS_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }
    return [];
  }

  private saveSystemLogs() {
    safeSetLocalStorage(SYSTEM_LOGS_KEY, JSON.stringify(this.systemLogs.slice(0, 50)));
  }

  public getSystemLogs(): SystemLogEntry[] {
    return [...this.systemLogs];
  }

  public logSystemAction(
    category: SystemLogEntry['category'],
    action: string,
    details: string,
    status: SystemLogEntry['status'] = 'SUCCESS',
    userEmail: string = 'user@goldpulselive.com'
  ) {
    const entry: SystemLogEntry = {
      id: 'log_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      timestamp: new Date().toISOString(),
      category,
      action,
      userEmail,
      details,
      status,
    };
    this.systemLogs.unshift(entry);
    this.saveSystemLogs();
  }

  // --- USER ANALYTICS STATS ---
  public getUserAnalytics(): UserAnalyticsStats {
    const history = (this.analysisHistory || []).filter((a) => a && !a.isAbortedResult);
    const total = history.length;
    const wins = history.filter((a) =>
      ['TP1_HIT', 'TP2_HIT', 'TP3_HIT', 'WIN'].includes(a.verificationStatus || '')
    ).length;
    const losses = history.filter(
      (a) => a.verificationStatus === 'SL_HIT' || a.verificationStatus === 'LOSS'
    ).length;
    const pending = Math.max(0, total - wins - losses);
    const winRate = wins + losses > 0 ? Number(((wins / (wins + losses)) * 100).toFixed(1)) : 0;

    const pairCounts: Record<string, { count: number; wins: number }> = {};
    const tfCounts: Record<string, number> = {};
    const rrValues: number[] = [];

    for (const a of history) {
      if (a.pairSymbol && a.pairSymbol !== 'UNREADABLE') {
        if (!pairCounts[a.pairSymbol]) pairCounts[a.pairSymbol] = { count: 0, wins: 0 };
        pairCounts[a.pairSymbol].count += 1;
        if (['TP1_HIT', 'TP2_HIT', 'TP3_HIT', 'WIN'].includes(a.verificationStatus || '')) {
          pairCounts[a.pairSymbol].wins += 1;
        }
      }
      if (a.timeframe && a.timeframe !== 'UNREADABLE') {
        tfCounts[a.timeframe] = (tfCounts[a.timeframe] || 0) + 1;
      }
      const rrNum =
        a.tradeSetup?.riskRewardRatioNumber ??
        (a.riskRewardRatio ? Number(String(a.riskRewardRatio).replace('1:', '')) : 0);
      if (Number.isFinite(rrNum) && rrNum > 0) rrValues.push(rrNum);
    }

    const mostUsedPair =
      Object.entries(pairCounts).sort((a, b) => b[1].count - a[1].count)[0]?.[0] || 'لا يوجد';
    const bestPair =
      Object.entries(pairCounts).sort((a, b) => b[1].wins - a[1].wins)[0]?.[0] || mostUsedPair;
    const mostUsedTimeframe =
      Object.entries(tfCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
    const avgRr =
      rrValues.length > 0
        ? `1:${(rrValues.reduce((s, v) => s + v, 0) / rrValues.length).toFixed(2)}`
        : '0:0';

    return {
      totalAnalyses: total,
      successfulAnalyses: wins,
      failedAnalyses: losses,
      pendingAnalyses: pending,
      winRatePercentage: winRate,
      accuracyPercentage: wins + losses > 0 ? winRate : 0,
      avgRiskRewardRatio: avgRr,
      bestPair,
      mostUsedPair,
      mostUsedTimeframe,
      totalCoinsConsumed: this.userUsage.totalCreditsUsed || 0,
      totalCoinsPurchased: this.userUsage.totalCreditsPurchased || 0,
      totalFreeCoinsGiven: this.userUsage.welcomeCreditsGiven || 5,
      analysesThisMonth: total,
      analysesThisWeek: Math.min(total, history.length),
      lastActivityTimestamp: history[0]?.timestamp || new Date().toISOString(),
      monthlyHistory: total > 0 ? [{ month: 'السجل المتاح', count: total, wins }] : [],
      weeklyHistory: [],
    };
  }

  private loadAdminStats(): AdminAnalystStats {
    return this.calculateRealAdminStats();
  }

  public calculateRealAdminStats(): AdminAnalystStats {
    const txs = this.transactions || [];
    const purchaseTxs = txs.filter((t) => t && t.reason === 'PURCHASE');
    const totalRevenueUsd = purchaseTxs.reduce((sum, t) => sum + (t.amountPaidUsd || 0), 0);
    const creditsUsed = txs
      .filter((t) => t && t.reason === 'ANALYSIS')
      .reduce((sum, t) => sum + (t.creditsUsed || 0), 0);

    const history = this.analysisHistory || [];
    const totalAnalyses = history.length;
    const successfulTechnicalRuns = history.filter((h) => !h.isAbortedResult).length;

    const pairCounts: Record<string, number> = {};
    for (const a of history) {
      if (a.pairSymbol && a.pairSymbol !== 'UNREADABLE') {
        pairCounts[a.pairSymbol] = (pairCounts[a.pairSymbol] || 0) + 1;
      }
    }
    const topPairs = Object.entries(pairCounts)
      .map(([pair, count]) => ({ pair, count }))
      .sort((a, b) => b.count - a.count);

    const tfCounts: Record<string, number> = {};
    for (const a of history) {
      if (a.timeframe && a.timeframe !== 'UNREADABLE') {
        tfCounts[a.timeframe] = (tfCounts[a.timeframe] || 0) + 1;
      }
    }
    const topTimeframes = Object.entries(tfCounts)
      .map(([timeframe, count]) => ({ timeframe, count }))
      .sort((a, b) => b.count - a.count);

    return {
      totalAnalysesCount: totalAnalyses,
      totalCoinsConsumed: creditsUsed,
      totalFreeGiven: this.userUsage.welcomeCreditsGiven || 5,
      estimatedApiCostUsd: Number(
        history
          .reduce(
            (sum, h) =>
              sum + (typeof h.estimatedCostUsd === 'number' ? h.estimatedCostUsd : 0),
            0
          )
          .toFixed(4)
      ),
      totalRevenueUsd: Number(totalRevenueUsd.toFixed(2)),
      successRatePercentage:
        totalAnalyses > 0 ? Number(((successfulTechnicalRuns / totalAnalyses) * 100).toFixed(1)) : 0,
      topPairs,
      topTimeframes,
      topPlatforms: [],
      dailyAnalysesHistory: [],
      errorLogs: [],
    };
  }

  private saveAdminStats() {
    safeSetLocalStorage(ADMIN_STATS_KEY, JSON.stringify(this.calculateRealAdminStats()));
  }

  public getAdminStats(): AdminAnalystStats {
    return this.calculateRealAdminStats();
  }

  // --- PACKAGE & COUPON ADMIN CRUD ---
  public addPackage(newPkg: Omit<AICreditPackage, 'id'>): AICreditPackage {
    const pkg: AICreditPackage = {
      ...newPkg,
      id: 'pkg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 5),
    };
    this.settings.packages.push(pkg);
    this.saveSettings();
    this.notify();
    return pkg;
  }

  public updatePackage(id: string, updates: Partial<AICreditPackage>): boolean {
    const idx = this.settings.packages.findIndex((p) => p.id === id);
    if (idx >= 0) {
      this.settings.packages[idx] = { ...this.settings.packages[idx], ...updates };
      this.saveSettings();
      this.notify();
      return true;
    }
    return false;
  }

  public deletePackage(id: string): boolean {
    const initialLen = this.settings.packages.length;
    this.settings.packages = this.settings.packages.filter((p) => p.id !== id);
    if (this.settings.packages.length !== initialLen) {
      this.saveSettings();
      this.notify();
      return true;
    }
    return false;
  }

  public togglePackage(id: string): boolean {
    const pkg = this.settings.packages.find((p) => p.id === id);
    if (pkg) {
      pkg.isEnabled = !pkg.isEnabled;
      this.saveSettings();
      this.notify();
      return pkg.isEnabled;
    }
    return false;
  }

  public addCoupon(newCoupon: Omit<CouponCode, 'id' | 'currentUses' | 'createdAt'>): CouponCode {
    const coupon: CouponCode = {
      ...newCoupon,
      id: 'coup_' + Date.now() + '_' + Math.random().toString(36).substring(2, 5),
      currentUses: 0,
      createdAt: new Date().toISOString(),
    };
    if (!this.settings.coupons) this.settings.coupons = [];
    this.settings.coupons.push(coupon);
    this.saveSettings();
    this.notify();
    return coupon;
  }

  public updateCoupon(id: string, updates: Partial<CouponCode>): boolean {
    if (!this.settings.coupons) return false;
    const idx = this.settings.coupons.findIndex((c) => c.id === id);
    if (idx >= 0) {
      this.settings.coupons[idx] = { ...this.settings.coupons[idx], ...updates };
      this.saveSettings();
      this.notify();
      return true;
    }
    return false;
  }

  public deleteCoupon(id: string): boolean {
    if (!this.settings.coupons) return false;
    const initialLen = this.settings.coupons.length;
    this.settings.coupons = this.settings.coupons.filter((c) => c.id !== id);
    if (this.settings.coupons.length !== initialLen) {
      this.saveSettings();
      this.notify();
      return true;
    }
    return false;
  }

  public adminAdjustUserCredits(userId: string, creditsAmount: number, reason: string): boolean {
    const creditsBefore = this.userUsage.creditsBalance || 0;
    this.userUsage.creditsBalance = Math.max(0, creditsBefore + creditsAmount);
    this.userUsage.coinsBalance = this.userUsage.creditsBalance;
    this.saveUserUsage();

    const tx: CreditTransactionRecord = {
      id: 'tx_admin_' + Date.now(),
      userId,
      userEmail: authService.getCurrentUser()?.email || 'admin@goldpulselive.com',
      membershipTier: 'Super Admin',
      creditsBefore,
      creditsAdded: creditsAmount > 0 ? creditsAmount : 0,
      creditsUsed: creditsAmount < 0 ? Math.abs(creditsAmount) : 0,
      creditsRemaining: this.userUsage.creditsBalance,
      reason: 'ADMIN_ACTION',
      timestamp: new Date().toISOString(),
      descriptionAr: reason || `تعديل إداري للرصيد (${creditsAmount > 0 ? '+' : ''}${creditsAmount} توكن)`,
    };
    this.transactions.unshift(tx);
    this.saveTransactions();
    this.notify();
    return true;
  }

  public adminResetUserCredits(userId: string): boolean {
    const creditsBefore = this.userUsage.creditsBalance || 0;
    this.userUsage.creditsBalance = 5;
    this.userUsage.coinsBalance = 5;
    this.saveUserUsage();

    const tx: CreditTransactionRecord = {
      id: 'tx_reset_' + Date.now(),
      userId,
      userEmail: authService.getCurrentUser()?.email || 'admin@goldpulselive.com',
      membershipTier: 'Super Admin',
      creditsBefore,
      creditsAdded: 5,
      creditsUsed: 0,
      creditsRemaining: 5,
      reason: 'ADMIN_ACTION',
      timestamp: new Date().toISOString(),
      descriptionAr: 'إعادة ضبط الرصيد الإداري إلى 5 توكنز ترحيبية',
    };
    this.transactions.unshift(tx);
    this.saveTransactions();
    this.notify();
    return true;
  }

  // --- SHARED ANALYSIS, OUTCOME TRACKER & TELEMETRY APIS ---
  public async fetchSharedAnalysis(shareToken: string): Promise<AIAnalysisResult | null> {
    if (!shareToken) return null;
    try {
      const res = await fetch(`/api/chart-analyst/share/${encodeURIComponent(shareToken)}`);
      if (!res.ok) return null;
      const json = await res.json();
      if (json.success && json.analysis) {
        return json.analysis as AIAnalysisResult;
      }
      return null;
    } catch {
      return this.getShareableAnalysis(shareToken);
    }
  }

  public async trackOrVerifyOutcome(
    id: string,
    payload: {
      autoCheckMarket?: boolean;
      status?: VerificationStatusType;
      notesAr?: string;
      realizedProfitPips?: number;
    }
  ): Promise<{
    success: boolean;
    analysis?: AIAnalysisResult;
    marketCheck?: any;
    performance?: PerformanceTrackerSummary;
    error?: string;
  }> {
    try {
      const res = await fetch(`/api/chart-analyst/history/${encodeURIComponent(id)}/outcome`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authService.getAuthHeaders(),
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        return { success: false, error: json.error || 'تعذر تحديث نتيجة التتبع من الخادم' };
      }

      if (json.analysis) {
        const idx = this.analysisHistory.findIndex((a) => a.id === id);
        if (idx >= 0) {
          this.analysisHistory[idx] = { ...this.analysisHistory[idx], ...json.analysis };
        } else {
          this.analysisHistory.unshift(json.analysis);
        }
        indexedDbService.saveAnalysis(json.analysis).catch(() => {});
        this.notify();
      }
      return {
        success: true,
        analysis: json.analysis,
        marketCheck: json.marketCheck,
        performance: json.performance,
      };
    } catch (e: any) {
      return { success: false, error: e?.message || 'خطأ في الاتصال بالخادم' };
    }
  }

  public async fetchPerformanceTracker(scope: 'me' | 'global' = 'me'): Promise<{
    performance: PerformanceTrackerSummary;
    globalCalibration?: PerformanceTrackerSummary;
  } | null> {
    try {
      const res = await fetch(`/api/chart-analyst/performance?scope=${encodeURIComponent(scope)}`, {
        headers: { ...authService.getAuthHeaders() },
      });
      if (!res.ok) return null;
      const json = await res.json();
      if (json.success && json.performance) {
        return {
          performance: json.performance,
          globalCalibration: json.globalCalibration,
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  public async fetchAdminAnalystMetrics(): Promise<AdminAnalystTelemetryMetrics | null> {
    try {
      const res = await fetch('/api/chart-analyst/admin-metrics', {
        headers: { ...authService.getAuthHeaders() },
      });
      if (!res.ok) return null;
      const json = await res.json();
      if (json.success && json.metrics) {
        return json.metrics as AdminAnalystTelemetryMetrics;
      }
      return null;
    } catch {
      return null;
    }
  }

  public async fetchShowcaseAnalyses(): Promise<AIAnalysisResult[]> {
    try {
      const res = await fetch('/api/chart-analyst/history?showcase=1');
      if (!res.ok) return [];
      const json = await res.json();
      if (json.success && Array.isArray(json.history)) {
        return json.history;
      }
      return [];
    } catch {
      return [];
    }
  }

  public async fetchNativeEngineStatus(): Promise<any | null> {
    try {
      const res = await fetch('/api/chart-analyst/engine-status', {
        headers: authService.getAuthHeaders(),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  // --- CORE NATIVE QUANT ANALYSIS ENGINE (9-STAGE PIPELINE, $0 EXTERNAL AI, SERVER ATOMIC TOKEN DEDUCTION) ---
  public async analyzeChartImage(
    base64ImageDataUrl: string | null,
    userEmail?: string,
    clientMeta?: any,
    options?: {
      analysisMode?: AnalysisMode;
      localVisionMeta?: LocalVisionClientMeta;
      userOverrides?: {
        manualMarketType?: string;
        manualSymbol?: string;
        manualTimeframe?: string;
        confirmedByUser?: boolean;
      };
      idempotencyKey?: string;
    }
  ): Promise<AIAnalysisResult & { needsConfirmation?: boolean; detectedPartial?: any }> {
    if (!this.settings.isServiceEnabled) {
      throw new Error('خدمة تحليل الشارت متوقفة حالياً للصيانة من لوحة التحكم.');
    }

    const currentUser = authService.getCurrentUser();
    if (!currentUser || !authService.isLoggedIn()) {
      throw new Error('يرجى تسجيل الدخول أولاً لاستخدام محلل الشارت الكمي.');
    }

    const effectiveEmail = userEmail || currentUser.email;
    const isExempt = this.isExemptFromCoinDeduction(effectiveEmail);
    if (!isExempt && (this.userUsage.creditsBalance || 0) <= 0) {
      throw new Error('عفواً، رصيدك الحالي 0 توكن. يرجى شراء باقة توكنز للمتابعة (1 توكن = 1 تحليل ناجح).');
    }

    const mode: AnalysisMode =
      options?.analysisMode || (base64ImageDataUrl ? 'image_and_market' : 'live_market');
    const idempotencyKey =
      options?.idempotencyKey || `idem_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

    const originalUploadedImage = base64ImageDataUrl || '';
    let baseChartImage = originalUploadedImage;
    let calibratedCanvasUrl = '';
    let result: AIAnalysisResult & { needsConfirmation?: boolean; detectedPartial?: any };

    try {
      const response = await fetch('/api/ai/analyze-chart', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authService.getAuthHeaders(),
        },
        body: JSON.stringify({
          analysisMode: mode,
          imageDataUrl: baseChartImage,
          userEmail: effectiveEmail,
          clientMeta,
          localVisionMeta: options?.localVisionMeta,
          userOverrides: options?.userOverrides,
          idempotencyKey,
        }),
      });

      const json = await response.json().catch(() => ({}));

      if (json.needsConfirmation) {
        const pendingRes: AIAnalysisResult & { needsConfirmation?: boolean; detectedPartial?: any } = {
          ...this.generateAbortedAnalysisResult(
            baseChartImage,
            true,
            effectiveEmail,
            json.error || 'يرجى تأكيد الأداة المالية والإطار الزمني قبل المتابعة بدون خصم أي توكن.',
            {
              errorType: 'LOW_CLARITY_NEEDS_CONFIRMATION',
              httpStatus: response.status,
              realRootCause: json.error,
            }
          ),
          needsConfirmation: true,
          detectedPartial: json.detectedPartial,
          pipelineStages: json.pipelineStages,
          coinsSpent: 0,
        };
        return pendingRes;
      }

      if (response.ok && json.success && json.analysis) {
        const serverAnalysis = json.analysis as AIAnalysisResult;
        const isExtractable = serverAnalysis.isDataExtractable !== false;

        if (Array.isArray(serverAnalysis.ohlcvCandles) && serverAnalysis.ohlcvCandles.length >= 2) {
          const generatedChart = renderNativeCandlesToDataUrl(serverAnalysis.ohlcvCandles, {
            symbol: serverAnalysis.pairSymbol || serverAnalysis.symbol || 'XAU/USD',
            timeframe: serverAnalysis.timeframe || 'H1',
            currentPrice: serverAnalysis.currentPrice,
            tradeType: serverAnalysis.tradeType,
            sourceName:
              serverAnalysis.dataFreshness?.sourceName || serverAnalysis.mtfAnalysis?.sourceLabel,
            focusLevels: extractChartFocusLevels(serverAnalysis),
          });
          if (generatedChart) {
            calibratedCanvasUrl = generatedChart;
            if (mode === 'live_market' || !originalUploadedImage) {
              baseChartImage = generatedChart;
            }
          }
        }

        const displayRawUrl =
          mode === 'image_and_market' && originalUploadedImage
            ? originalUploadedImage
            : baseChartImage;

        result = {
          ...serverAnalysis,
          analysisMode: serverAnalysis.analysisMode || mode,
          id: serverAnalysis.id || 'ana_' + Date.now(),
          timestamp: serverAnalysis.timestamp || new Date().toISOString(),
          rawImageUrl: displayRawUrl,
          userId: currentUser.id,
          userEmail: effectiveEmail,
          coinsSpent: json.tokenDeducted ? 1 : 0,
          isFreeAnalysis: !json.tokenDeducted,
          shareToken: serverAnalysis.shareToken || 'st_' + Math.random().toString(36).substring(2, 12),
          isTrackingActive: isExtractable,
          verificationStatus: serverAnalysis.verificationStatus || 'PENDING',
          pipelineStages: json.pipelineStages || serverAnalysis.pipelineStages,
          estimatedCostUsd: serverAnalysis.estimatedCostUsd ?? json.estimatedCostUsd ?? 0,
          latencyMs: serverAnalysis.latencyMs ?? json.latencyMs,
        };

        if (typeof json.tokenBalance === 'number') {
          this.userUsage.creditsBalance = json.tokenBalance;
          this.userUsage.coinsBalance = json.tokenBalance;
        }
        if (json.tokenDeducted) {
          this.userUsage.totalCreditsUsed = (this.userUsage.totalCreditsUsed || 0) + 1;
        }
        this.userUsage.totalAnalysesCompleted += 1;
        this.saveUserUsage();
      } else {
        if (typeof json.tokenBalance === 'number') {
          this.userUsage.creditsBalance = json.tokenBalance;
          this.userUsage.coinsBalance = json.tokenBalance;
          this.saveUserUsage();
        }
        const errObj = new Error(json.error || json.realRootCause || `HTTP ${response.status}: تعذر إتمام التحليل`);
        (errObj as any).errorType = json.errorType || 'API_ERROR';
        (errObj as any).modelUsed = json.modelUsed || this.settings.modelName || 'goldprice-native-quant-v2';
        (errObj as any).endpointCalled = json.endpointCalled || 'nativeQuantPipeline';
        (errObj as any).httpStatus = json.httpStatus || response.status || 500;
        (errObj as any).rawResponseBody = json.rawResponseBody || json.error;
        (errObj as any).realRootCause = json.realRootCause || json.error;
        (errObj as any).pipelineStages = json.pipelineStages;
        throw errObj;
      }
    } catch (err: any) {
      const errType = err.errorType || 'API_ERROR';
      const modelUsed = err.modelUsed || this.settings.modelName || 'goldprice-native-quant-v2';
      const endpointCalled = err.endpointCalled || 'nativeQuantPipeline';
      const httpStatus = err.httpStatus || 500;
      const rawBody = err.rawResponseBody || err.message || '';
      const realRootCause = err.realRootCause || err.message || 'Unknown Failure';

      const reasonAr =
        errType === 'VALIDATION_FAILED' || errType === 'INSUFFICIENT_MARKET_DATA'
          ? realRootCause
          : `تعذر إتمام التحليل (HTTP ${httpStatus}) — لم يتم خصم أي توكن.\n${realRootCause}`;

      const aborted = this.generateAbortedAnalysisResult(
        baseChartImage,
        true,
        effectiveEmail,
        reasonAr,
        {
          errorType: errType,
          modelUsed,
          endpointCalled,
          httpStatus,
          rawResponseBodyText: rawBody,
          realRootCause,
        }
      );
      aborted.pipelineStages = err.pipelineStages;
      return aborted;
    }

    // Generate Non-Destructive Annotated PNG using calibrated candle canvas while preserving original rawImageUrl
    const annotationBaseUrl = calibratedCanvasUrl || result.rawImageUrl || baseChartImage;
    if (annotationBaseUrl) {
      try {
        const annotatedUrl = await ChartAnnotator.generateAnnotatedImage(annotationBaseUrl, result);
        result.annotatedImageUrl = annotatedUrl;
      } catch {
        result.annotatedImageUrl = annotationBaseUrl;
      }
    }

    // Persist in client IndexedDB + sync annotated copy to server history
    this.analysisHistory.unshift(result);
    this.saveAnalysisHistory(result);
    this.refreshUserTokenBalance(currentUser.id, effectiveEmail).catch(() => {});

    const confRaw = result.evaluationMetrics?.analysisConfidence as any;
    const confVal =
      typeof confRaw === 'number'
        ? confRaw
        : typeof confRaw?.score === 'number'
        ? confRaw.score
        : Number(result.confidenceScore ?? 0);

    this.addNotification(
      'اكتمل التحليل الكمي للشارت',
      `تم إصدار تقرير ${result.pairSymbol} (${result.timeframe}) بنجاح — ثقة القراءة ${confVal}%`,
      'ANALYSIS_COMPLETE'
    );

    if (this.analysisHistory.length >= 10) this.unlockAchievement('analyses_10');
    if (this.analysisHistory.length >= 50) this.unlockAchievement('analyses_50');

    this.logSystemAction(
      'ANALYSIS',
      'تحليل شارت كمي ناجح',
      `تحليل ${result.pairSymbol} (${result.timeframe}) عبر المحرك الأصلي ($0.00 AI)`
    );

    this.notify();
    return result;
  }

  // Zero Hallucination Aborted Analysis Generator
  private generateAbortedAnalysisResult(
    base64ImageDataUrl: string,
    isFree: boolean,
    userEmail?: string,
    reasonAr: string = 'تعذر إتمام التحليل',
    apiDebugData?: {
      errorType?: DebugPipelineConsoleData['errorType'];
      modelUsed?: string;
      endpointCalled?: string;
      httpStatus?: number;
      rawResponseBodyText?: string;
      realRootCause?: string;
    }
  ): AIAnalysisResult {
    return {
      id: 'ana_' + Date.now(),
      timestamp: new Date().toISOString(),
      isAbortedResult: true,
      assetType: 'gold_metal',
      assetLabelAr: 'غير محدد',
      pairSymbol: 'UNREADABLE',
      timeframe: 'UNREADABLE',
      trend: 'sideways',
      trendStrengthAr: 'غير معروف',
      confidenceScore: 0,
      setupGrade: 'C',
      tradeType: 'WAIT',
      detectedSource: 'Unknown',
      brokerName: 'N/A',
      goldPulseScore: 0,
      goldPulseRating: 'Weak',
      goldPulseScoreRationaleAr: reasonAr,
      riskLevel: 'High Risk',
      riskColor: '#D4D7DE',
      isDataExtractable: false,
      unreadableReasonAr: reasonAr,
      missingDataFields: ['pairSymbol', 'timeframe', 'priceScale', 'currentPrice'],
      optimalEntry: null,
      stopLoss: null,
      takeProfit1: null,
      takeProfit2: null,
      takeProfit3: null,
      supportLevels: [],
      resistanceLevels: [],
      orderBlocks: [],
      fairValueGaps: [],
      liquidityZones: [],
      markers: [],
      rationaleAr: reasonAr,
      entryConditionsAr: '',
      alternativeScenarioAr: '',
      invalidationDetailsAr: '',
      rawImageUrl: base64ImageDataUrl,
      userEmail: userEmail || 'زائر',
      coinsSpent: 0,
      isFreeAnalysis: isFree,
      shareToken: 'st_' + Math.random().toString(36).substring(2, 12),
      isTrackingActive: false,
      verificationStatus: 'PENDING',
      debugPipeline: {
        platformDetected: 'Unknown',
        brokerName: 'N/A',
        symbolExtracted: 'UNREADABLE',
        timeframeExtracted: 'UNREADABLE',
        currentPriceExtracted: null,
        priceScaleDetected: false,
        ocrConfidence: 0,
        visionConfidence: 0,
        imageQuality: 'Unreadable',
        validationResult: 'FAILED',
        analysisAllowed: false,
        missingFields: ['pairSymbol', 'timeframe', 'priceScale', 'currentPrice'],
        abortReasonAr: reasonAr,
        errorType: apiDebugData?.errorType || 'API_ERROR',
        modelUsed: apiDebugData?.modelUsed || 'goldprice-native-quant-v2',
        endpointCalled: apiDebugData?.endpointCalled || 'nativeQuantPipeline',
        httpStatus: apiDebugData?.httpStatus || 500,
        rawResponseBodyText: apiDebugData?.rawResponseBodyText || reasonAr,
        realRootCause: apiDebugData?.realRootCause || reasonAr,
        logs: [
          { stageName: 'Image Validation', input: 'Client Image Base64', output: '0 Tokens Deducted', success: false, reason: apiDebugData?.realRootCause || reasonAr },
        ],
      },
    };
  }

  private getInitialSampleAnalyses(): AIAnalysisResult[] {
    return [];
  }
}

export const chartAnalystService = new ChartAnalystService();
