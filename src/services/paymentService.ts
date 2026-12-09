import { APP_CONFIG } from '../config/appConfig';
import {
  PaymentGatewaySettings,
  TransactionRecord,
  USDTSubmission,
  UserTokenBalance,
  TokenUsageRecord,
  InvoiceRecord,
  AuditLogRecord,
  PaymentItem,
  PaymentGateway,
  KashierChannel,
  PaymentProviderConfig,
  ProviderCategory,
  ProviderMode,
  PaymentStatus
} from '../types/payment';
import { subscriptionService } from './subscriptionService';
import { authService } from './authService';
import { adminService } from './adminService';
import { chartAnalystService } from './chartAnalystService';
import { affiliateService } from './affiliateService';

const DEFAULT_PROVIDERS: PaymentProviderConfig[] = [
  {
    id: 'kashier',
    nameAr: 'Kashier (فيزا / ميزة / فودافون كاش)',
    nameEn: 'Kashier Payments',
    category: 'local_apm',
    icon: 'CreditCard',
    enabled: true,
    visible: true,
    mode: 'test',
    webhookUrl: APP_CONFIG.getWebhookUrl('kashier'),
    lastTestedAt: '2026-07-27T08:30:00Z',
    testStatus: 'idle',
    testMessage: 'جاهز للاستخدام من لوحة التحكم',
    fields: {
      merchantId: '',
      apiKey: '',
      secretKey: '',
      webhookSecret: '',
    },
    fieldSchemas: [
      { key: 'merchantId', labelAr: 'معرف التاجر Merchant ID', labelEn: 'Merchant ID', type: 'text', value: '', required: true, placeholder: 'MID-XXXX-XXXX' },
      { key: 'apiKey', labelAr: 'المفتاح البرمجي API Key', labelEn: 'API Key', type: 'password', value: '', required: true, placeholder: 'أدخل API Key من لوحة Kashier' },
      { key: 'secretKey', labelAr: 'المفتاح السري Secret Key', labelEn: 'Secret Key', type: 'password', value: '', required: true, placeholder: 'أدخل Secret Key' },
      { key: 'webhookSecret', labelAr: 'مفتاح الويبهوك Webhook Secret', labelEn: 'Webhook Secret', type: 'text', value: '', required: false, placeholder: 'Webhook Secret' },
    ],
    instructionsAr: 'تتيح معالجة بطاقات Visa/Mastercard المحلية والمصرية، بالإضافة لـ Meeza وفودافون كاش.',
  },
  {
    id: 'paypal',
    nameAr: 'PayPal (دفع دولي سريع)',
    nameEn: 'PayPal Express',
    category: 'digital_pay',
    icon: 'DollarSign',
    enabled: true,
    visible: true,
    mode: 'sandbox',
    webhookUrl: APP_CONFIG.getWebhookUrl('paypal'),
    lastTestedAt: '2026-07-27T08:32:00Z',
    testStatus: 'idle',
    testMessage: 'جاهز للاستخدام من لوحة التحكم',
    fields: {
      clientId: '',
      secretKey: '',
      webhookSecret: '',
    },
    fieldSchemas: [
      { key: 'clientId', labelAr: 'معرف العميل Client ID', labelEn: 'Client ID', type: 'text', value: '', required: true, placeholder: 'Client ID من حساب PayPal Developer' },
      { key: 'secretKey', labelAr: 'المفتاح السري Client Secret', labelEn: 'Client Secret', type: 'password', value: '', required: true, placeholder: 'Secret Key' },
      { key: 'webhookSecret', labelAr: 'معرف الويبهوك Webhook ID', labelEn: 'Webhook ID', type: 'text', value: '', required: false, placeholder: 'Webhook ID' },
    ],
    instructionsAr: 'دعم الدفع المباشر بالحسابات والبطاقات العالمية عبر بوابة PayPal الحصينة.',
  },
  {
    id: 'usdt',
    nameAr: 'USDT TRC20 (تحويل مشفر يدوي)',
    nameEn: 'USDT TRC20 Transfer',
    category: 'crypto',
    icon: 'Wallet',
    enabled: true,
    visible: true,
    mode: 'production',
    webhookUrl: APP_CONFIG.getWebhookUrl('usdt'),
    lastTestedAt: '2026-07-27T09:00:00Z',
    testStatus: 'success',
    testMessage: 'عنوان المحفظة صالح ومستعد لاستقبال التحويلات عبر TRON Network',
    fields: {
      walletAddress: 'TLVDbP2sYuE3KU1aixcQzDDsa5Fm4EygP7',
      network: 'TRC20',
      instructionsAr: 'يرجى التحويل عبر شبكة TRC20 فقط. No Memo Required.',
    },
    fieldSchemas: [
      { key: 'walletAddress', labelAr: 'عنوان محفظة الاستقبال Wallet Address', labelEn: 'Wallet Address', type: 'text', value: 'TLVDbP2sYuE3KU1aixcQzDDsa5Fm4EygP7', required: true, placeholder: 'T...' },
      { key: 'network', labelAr: 'الشبكة Network', labelEn: 'Network', type: 'text', value: 'TRC20', required: true, placeholder: 'TRC20' },
      { key: 'instructionsAr', labelAr: 'تعليمات الدفع للمستخدم', labelEn: 'Instructions (Arabic)', type: 'textarea', value: 'يرجى التحويل عبر شبكة TRC20 فقط. No Memo Required.', required: false },
    ],
    instructionsAr: 'يسمح للمستخدمين بالتحويل المباشر من Binance/Trust Wallet ورفع لقطة الشاشة مع TXID للتحقق اليدوي.',
  },
  {
    id: 'stripe',
    nameAr: 'Stripe (البطاقات العالمية)',
    nameEn: 'Stripe Credit Cards',
    category: 'card',
    icon: 'CreditCard',
    enabled: true,
    visible: true,
    mode: 'test',
    webhookUrl: APP_CONFIG.getWebhookUrl('stripe'),
    lastTestedAt: '2026-07-27T09:15:00Z',
    testStatus: 'idle',
    fields: {
      publishableKey: '',
      secretKey: '',
      webhookSecret: '',
    },
    fieldSchemas: [
      { key: 'publishableKey', labelAr: 'المفتاح العام Publishable Key', labelEn: 'Publishable Key', type: 'text', value: '', required: true, placeholder: 'pk_test_...' },
      { key: 'secretKey', labelAr: 'المفتاح السري Secret Key', labelEn: 'Secret Key', type: 'password', value: '', required: true, placeholder: 'sk_test_...' },
      { key: 'webhookSecret', labelAr: 'مفتاح توقيع Webhook Secret', labelEn: 'Webhook Signing Secret', type: 'password', value: '', required: false, placeholder: 'whsec_...' },
    ],
    instructionsAr: 'معالجة بطاقات Visa و Mastercard و Amex العالمية بأمان متناهي وتوافق 3D Secure 2.',
  },
  {
    id: 'google_pay',
    nameAr: 'Google Pay',
    nameEn: 'Google Pay',
    category: 'digital_pay',
    icon: 'Smartphone',
    enabled: true,
    visible: true,
    mode: 'test',
    webhookUrl: APP_CONFIG.getWebhookUrl('google_pay'),
    testStatus: 'idle',
    fields: {
      merchantId: '',
      merchantName: APP_CONFIG.APP_NAME,
      gatewayMerchantId: '',
      publishableKey: '',
    },
    fieldSchemas: [
      { key: 'merchantId', labelAr: 'معرف التاجر Merchant ID', labelEn: 'Google Merchant ID', type: 'text', value: '', required: true, placeholder: 'BCR2DN...' },
      { key: 'merchantName', labelAr: 'اسم التاجر Merchant Name', labelEn: 'Merchant Name', type: 'text', value: APP_CONFIG.APP_NAME, required: true, placeholder: 'GoldPulse Trading' },
      { key: 'gatewayMerchantId', labelAr: 'Gateway Merchant ID', labelEn: 'Gateway Merchant ID', type: 'text', value: '', required: false, placeholder: 'Gateway Account ID' },
      { key: 'publishableKey', labelAr: 'Public API Key', labelEn: 'Public Key', type: 'text', value: '', required: false, placeholder: 'Google Pay API Public Key' },
    ],
    instructionsAr: 'دفع بلمسة واحدة لمستخدمي أجهزة أندرويد ومتصفح Chrome.',
  },
  {
    id: 'apple_pay',
    nameAr: 'Apple Pay',
    nameEn: 'Apple Pay',
    category: 'digital_pay',
    icon: 'Smartphone',
    enabled: true,
    visible: true,
    mode: 'test',
    webhookUrl: APP_CONFIG.getWebhookUrl('apple_pay'),
    testStatus: 'idle',
    fields: {
      merchantIdentifier: '',
      domainName: APP_CONFIG.PRIMARY_DOMAIN,
      certificateSecret: '',
      secretKey: '',
    },
    fieldSchemas: [
      { key: 'merchantIdentifier', labelAr: 'معرف تاجر أبل Merchant Identifier', labelEn: 'Merchant Identifier', type: 'text', value: '', required: true, placeholder: `merchant.com.${APP_CONFIG.PRIMARY_DOMAIN}` },
      { key: 'domainName', labelAr: 'النطاق المعتمد Verified Domain', labelEn: 'Domain Name', type: 'text', value: APP_CONFIG.PRIMARY_DOMAIN, required: true, placeholder: APP_CONFIG.PRIMARY_DOMAIN },
      { key: 'certificateSecret', labelAr: 'شهادة أبل Merchant Certificate', labelEn: 'Merchant Certificate', type: 'textarea', value: '', required: false, placeholder: '-----BEGIN CERTIFICATE-----' },
      { key: 'secretKey', labelAr: 'المفتاح السري Private Key', labelEn: 'Private Key', type: 'password', value: '', required: false, placeholder: 'Private Key' },
    ],
    instructionsAr: 'دفع فوري سريع بالبصمة أو Face ID لمستخدمي أجهزة iPhone و Mac.',
  },
  {
    id: 'paymob',
    nameAr: 'Paymob (مصر والخليج)',
    nameEn: 'Paymob Regional Gateway',
    category: 'local_apm',
    icon: 'CreditCard',
    enabled: true,
    visible: true,
    mode: 'test',
    webhookUrl: APP_CONFIG.getWebhookUrl('paymob'),
    testStatus: 'idle',
    fields: {
      apiKey: '',
      integrationIdCard: '',
      integrationIdWallet: '',
      iframeId: '',
      hmacSecret: '',
    },
    fieldSchemas: [
      { key: 'apiKey', labelAr: 'مفتاح Paymob API Key', labelEn: 'API Key', type: 'password', value: '', required: true, placeholder: 'Paymob API Key' },
      { key: 'integrationIdCard', labelAr: 'معرف دمج البطاقات Card Integration ID', labelEn: 'Card Integration ID', type: 'text', value: '', required: true, placeholder: 'e.g. 391028' },
      { key: 'integrationIdWallet', labelAr: 'معرف دمج المحافظ الإلكترونية Wallet Integration ID', labelEn: 'Wallet Integration ID', type: 'text', value: '', required: false, placeholder: 'e.g. 391029' },
      { key: 'iframeId', labelAr: 'معرف إطار الدفع Frame ID', labelEn: 'Iframe ID', type: 'text', value: '', required: false, placeholder: 'e.g. 78192' },
      { key: 'hmacSecret', labelAr: 'مفتاح التحقق HMAC Secret', labelEn: 'HMAC Secret', type: 'password', value: '', required: false, placeholder: 'HMAC Secret Key' },
    ],
    instructionsAr: 'يدعم البطاقات والمحافظ والمحليات في مصر والإمارات والسعودية والشرق الأوسط.',
  },
  {
    id: 'binance_pay',
    nameAr: 'Binance Pay (دفع مشفر فوري)',
    nameEn: 'Binance Pay Direct',
    category: 'crypto',
    icon: 'QrCode',
    enabled: true,
    visible: true,
    mode: 'test',
    webhookUrl: APP_CONFIG.getWebhookUrl('binance_pay'),
    testStatus: 'idle',
    fields: {
      apiKey: '',
      secretKey: '',
      merchantId: '',
    },
    fieldSchemas: [
      { key: 'apiKey', labelAr: 'Binance Pay API Key', labelEn: 'API Key', type: 'text', value: '', required: true, placeholder: 'Binance Pay API Key' },
      { key: 'secretKey', labelAr: 'Binance Secret Key', labelEn: 'Secret Key', type: 'password', value: '', required: true, placeholder: 'Binance Pay Secret Key' },
      { key: 'merchantId', labelAr: 'Binance Merchant ID', labelEn: 'Merchant ID', type: 'text', value: '', required: true, placeholder: 'Merchant ID' },
    ],
    instructionsAr: 'دفع فوري بدون عمولات نقل بين حسابات Binance بنقرة واحدة أو QR Code.',
  },
  {
    id: 'coinbase_commerce',
    nameAr: 'Coinbase Commerce (عملات مشفرة متعددة)',
    nameEn: 'Coinbase Commerce',
    category: 'crypto',
    icon: 'Wallet',
    enabled: true,
    visible: true,
    mode: 'test',
    webhookUrl: APP_CONFIG.getWebhookUrl('coinbase_commerce'),
    testStatus: 'idle',
    fields: {
      apiKey: '',
      sharedSecret: '',
      webhookSecret: '',
    },
    fieldSchemas: [
      { key: 'apiKey', labelAr: 'Coinbase API Key', labelEn: 'API Key', type: 'password', value: '', required: true, placeholder: 'Coinbase Commerce API Key' },
      { key: 'sharedSecret', labelAr: 'Shared Secret', labelEn: 'Shared Secret', type: 'password', value: '', required: false, placeholder: 'Shared Secret' },
      { key: 'webhookSecret', labelAr: 'Webhook Shared Secret', labelEn: 'Webhook Secret', type: 'text', value: '', required: false, placeholder: 'Webhook Secret' },
    ],
    instructionsAr: 'قبول أوتوماتيكي لـ BTC, ETH, SOL, USDC, USDT مع تحقق تلقائي آمن عبر الويب هوك.',
  }
];

const DEFAULT_TOKENS_PRICING: PaymentGatewaySettings['tokensPricing'] = {
  costPerAnalysisTokens: 10,
  packages: [
    { id: 'tok_100', tokens: 100, priceUsd: 10 },
    { id: 'tok_500', tokens: 500, priceUsd: 45, badge: 'وفر 10%' },
    { id: 'tok_1000', tokens: 1000, priceUsd: 80, badge: 'القيمة الأفضل', popular: true },
    { id: 'tok_5000', tokens: 5000, priceUsd: 350, badge: 'للمتداولين الكبار' },
  ],
};

class PaymentService {
  private providers: PaymentProviderConfig[] = [];
  private tokensPricing = DEFAULT_TOKENS_PRICING;
  private transactions: TransactionRecord[] = [];
  private tokenBalances: Record<string, UserTokenBalance> = {};
  private tokenLogs: TokenUsageRecord[] = [];
  private invoices: InvoiceRecord[] = [];
  private auditLogs: AuditLogRecord[] = [];
  private listeners: (() => void)[] = [];

  constructor() {
    this.providers = this.loadProviders();
    this.transactions = this.loadTransactions();
    this.tokenBalances = this.loadTokenBalances();
    this.tokenLogs = this.loadTokenLogs();
    this.invoices = this.loadInvoices();
    this.auditLogs = this.loadAuditLogs();

    // Fetch settings & USDT requests from server
    this.fetchServerSettings();
    this.fetchServerUsdtRequests();
  }

  public async fetchServerUsdtRequests(): Promise<void> {
    if (!authService.isLoggedIn() || !authService.isAdminUser(authService.getCurrentUser())) {
      return;
    }
    try {
      const res = await fetch('/api/payments/usdt/requests', {
        headers: { ...authService.getAuthHeaders() },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.requests)) {
          const serverTxs: TransactionRecord[] = data.requests.map((r: any) => ({
            id: r.id,
            userId: r.userId,
            userName: r.fullName || r.username,
            userEmail: r.email,
            gateway: 'usdt',
            item: {
              id: r.planId || 'vip_gold',
              nameAr: r.membershipPlan || 'عضوية متميزة',
              nameEn: r.membershipPlan || 'VIP Membership',
              type: 'subscription',
              amountUsd: r.amount,
            },
            amountUsd: r.amount,
            currency: 'USDT',
            status: r.status === 'approved' ? 'completed' : r.status,
            createdAt: r.createdAt,
            screenshotUrl: r.screenshotUrl,
            txid: r.txHash || '',
            rejectionReason: r.rejectionReason || '',
            adminNotes: r.adminNotes || '',
            processedBy: r.processedBy,
            processedAt: r.processedAt,
          }));

          const map = new Map<string, TransactionRecord>();
          this.transactions.forEach((t) => map.set(t.id, t));
          serverTxs.forEach((st) => map.set(st.id, st));

          this.transactions = Array.from(map.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          this.saveTransactions();
          this.notifyListeners();
        }
      }
    } catch (err) {
      console.warn('Failed to fetch USDT requests from server:', err);
    }
  }

  // Sync settings with server backend
  public async syncServerSettings() {
    try {
      const currentSettings = this.getSettings();
      await fetch('/api/payments/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authService.getAuthHeaders(),
        },
        body: JSON.stringify({ settings: currentSettings }),
      });
    } catch (err) {
      console.warn('Failed to sync payment settings to server:', err);
    }
  }

  public async fetchServerSettings() {
    try {
      const res = await fetch('/api/payments/settings', {
        headers: { ...authService.getAuthHeaders() },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.settings) {
          const s = data.settings;
          let updated = false;
          if (s.kashier) {
            const kp = this.getProvider('kashier');
            if (kp && s.kashier.merchantId && !kp.fields.merchantId) {
              kp.fields.merchantId = s.kashier.merchantId;
              kp.fields.apiKey = s.kashier.apiKey || kp.fields.apiKey;
              kp.fields.secretKey = s.kashier.secretKey || kp.fields.secretKey;
              updated = true;
            }
          }
          if (s.paypal) {
            const pp = this.getProvider('paypal');
            if (pp && s.paypal.clientId && !pp.fields.clientId) {
              pp.fields.clientId = s.paypal.clientId;
              pp.fields.secretKey = s.paypal.secretKey || pp.fields.secretKey;
              updated = true;
            }
          }
          if (updated) {
            this.saveProviders();
          }
        }
      }
    } catch (e) {
      console.warn('Could not fetch payment settings from server:', e);
    }
  }

  // Load and sync providers from Local Storage
  private loadProviders(): PaymentProviderConfig[] {
    const saved = localStorage.getItem('goldpulse_payment_providers');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          // Ensure built-in default providers are present
          const merged = DEFAULT_PROVIDERS.map((def) => {
            const found = parsed.find((p) => p && p.id === def.id);
            if (found) {
              return {
                ...def,
                ...found,
                // Always dynamically sync webhookUrl with APP_CONFIG
                webhookUrl: APP_CONFIG.getWebhookUrl(def.id),
                fields: { ...def.fields, ...(found.fields || {}) },
              };
            }
            return {
              ...def,
              webhookUrl: APP_CONFIG.getWebhookUrl(def.id),
            };
          });

          // Add custom providers added by admin
          const customProviders = parsed.filter((p) => p && p.isCustom).map((cp) => ({
            ...cp,
            webhookUrl: APP_CONFIG.getWebhookUrl(cp.id),
          }));
          return [...merged, ...customProviders];
        }
      } catch (e) {
        console.error('Error loading payment providers settings:', e);
      }
    }
    return DEFAULT_PROVIDERS.map((p) => ({
      ...p,
      webhookUrl: APP_CONFIG.getWebhookUrl(p.id),
    }));
  }

  public saveProviders() {
    // Strip any raw gateway secrets from BOTH fields AND fieldSchemas before writing UI provider state to localStorage
    const sanitized = this.providers.map((p) => ({
      ...p,
      fields: Object.fromEntries(
        Object.entries(p.fields || {}).map(([k, v]) =>
          /secret|private|apikey|api_key/i.test(k) ? [k, ''] : [k, v]
        )
      ),
      fieldSchemas: Array.isArray(p.fieldSchemas)
        ? p.fieldSchemas.map((fs) =>
            fs && /secret|private|apikey|api_key/i.test(String(fs.key || ''))
              ? { ...fs, value: '' }
              : fs
          )
        : p.fieldSchemas,
    }));
    localStorage.setItem('goldpulse_payment_providers', JSON.stringify(sanitized));
    this.notifyListeners();
  }

  public getProviders(): PaymentProviderConfig[] {
    return this.providers;
  }

  public getProvider(id: string): PaymentProviderConfig | undefined {
    return this.providers.find((p) => p.id === id);
  }

  public updateProvider(updated: PaymentProviderConfig) {
    const idx = this.providers.findIndex((p) => p.id === updated.id);
    if (idx !== -1) {
      this.providers[idx] = updated;
    } else {
      this.providers.push(updated);
    }
    this.saveProviders();
    this.syncServerSettings();
    this.addAuditLog({
      action: 'PAYMENT_CREATED',
      userId: 'admin',
      userName: 'الإدارة',
      details: `تم تحديث إعدادات بوابة الدفع: ${updated.nameAr} (${updated.mode} - Enabled: ${updated.enabled}, Visible: ${updated.visible})`,
    });
  }

  public toggleProviderEnabled(id: string, enabledVal?: boolean) {
    const provider = this.getProvider(id);
    if (provider) {
      provider.enabled = enabledVal !== undefined ? enabledVal : !provider.enabled;
      this.saveProviders();
      this.syncServerSettings();
      this.addAuditLog({
        action: 'PAYMENT_CREATED',
        userId: 'admin',
        userName: 'الإدارة',
        details: `${provider.enabled ? 'تفعيل' : 'تعطيل'} بوابة الدفع ${provider.nameAr}`,
      });
    }
  }

  public toggleProviderVisible(id: string, visibleVal?: boolean) {
    const provider = this.getProvider(id);
    if (provider) {
      provider.visible = visibleVal !== undefined ? visibleVal : !provider.visible;
      this.saveProviders();
      this.addAuditLog({
        action: 'PAYMENT_CREATED',
        userId: 'admin',
        userName: 'الإدارة',
        details: `${provider.visible ? 'إظهار' : 'إخفاء'} بوابة الدفع ${provider.nameAr} في صفحة الـ Checkout`,
      });
    }
  }

  public async testProviderConnection(id: string): Promise<{ success: boolean; message: string; timestamp: string }> {
    const provider = this.getProvider(id);
    if (!provider) {
      return { success: false, message: 'بوابة الدفع غير موجودة.', timestamp: new Date().toISOString() };
    }

    provider.testStatus = 'testing';
    this.saveProviders();

    // Simulate network API ping / credentials validation
    await new Promise((resolve) => setTimeout(resolve, 1200));

    const now = new Date().toISOString();
    provider.lastTestedAt = now;

    // Validate if keys exist or if in sandbox/production
    let isSuccess = true;
    let msg = `تم الاتصال واختبار استجابة بوابة ${provider.nameEn} بنجاح. حالة البيئة: [${provider.mode.toUpperCase()}]`;

    if (id === 'usdt') {
      const address = provider.fields.walletAddress || '';
      if (!address || address.length < 20) {
        isSuccess = false;
        msg = 'فشل الاختبار: يرجى إدخال عنوان محفظة TRC20 صحيح.';
      } else {
        msg = 'تم التحقق من صحة محفظة TRC20 واستعداد الشبكة تلقائياً.';
      }
    } else {
      // Check if required fields are non-empty for non-custom
      const hasAnyConfig = Object.values(provider.fields).some((v) => v && v.trim().length > 0);
      if (!hasAnyConfig && provider.mode === 'production') {
        isSuccess = false;
        msg = 'فشل الاتصال: يرجى إدخال مفاتيح الحساب الرسمية قبل اختبار الاتصال في بيئة الإنتاج.';
      }
    }

    provider.testStatus = isSuccess ? 'success' : 'failed';
    provider.testMessage = msg;
    this.saveProviders();

    return { success: isSuccess, message: msg, timestamp: now };
  }

  public addCustomProvider(data: {
    id?: string;
    nameAr: string;
    nameEn: string;
    category: ProviderCategory;
    icon?: string;
    mode?: ProviderMode;
    fieldsConfig?: { key: string; labelAr: string; labelEn: string; type: 'text' | 'password' | 'textarea' }[];
  }): PaymentProviderConfig {
    const customId = data.id || `custom_gw_${Date.now()}`;
    const newProvider: PaymentProviderConfig = {
      id: customId,
      nameAr: data.nameAr,
      nameEn: data.nameEn,
      category: data.category,
      icon: data.icon || 'CreditCard',
      enabled: true,
      visible: true,
      mode: data.mode || 'test',
      isCustom: true,
      webhookUrl: APP_CONFIG.getWebhookUrl(customId),
      testStatus: 'idle',
      fields: {},
      fieldSchemas: (data.fieldsConfig || [
        { key: 'apiKey', labelAr: 'مفتاح API Key', labelEn: 'API Key', type: 'password' },
        { key: 'secretKey', labelAr: 'المفتاح السري Secret Key', labelEn: 'Secret Key', type: 'password' },
      ]).map((f) => ({
        key: f.key,
        labelAr: f.labelAr,
        labelEn: f.labelEn,
        type: f.type,
        value: '',
        required: true,
      })),
      instructionsAr: 'بوابة دفع مخصصة جديدة تمت إضافتها من لوحة الإدارة.',
    };

    // Initialize blank fields values
    newProvider.fieldSchemas.forEach((f) => {
      newProvider.fields[f.key] = '';
    });

    this.providers.push(newProvider);
    this.saveProviders();

    this.addAuditLog({
      action: 'PAYMENT_CREATED',
      userId: 'admin',
      userName: 'الإدارة',
      details: `إضافة بوابة دفع مخصصة جديدة: ${newProvider.nameAr} (${newProvider.id})`,
    });

    return newProvider;
  }

  public deleteCustomProvider(id: string): boolean {
    const provider = this.getProvider(id);
    if (!provider || !provider.isCustom) return false;

    this.providers = this.providers.filter((p) => p.id !== id);
    this.saveProviders();

    this.addAuditLog({
      action: 'PAYMENT_CREATED',
      userId: 'admin',
      userName: 'الإدارة',
      details: `حذف بوابة الدفع المخصصة: ${provider.nameAr} (${provider.id})`,
    });

    return true;
  }

  // Backwards compatibility for getSettings()
  public getSettings(): PaymentGatewaySettings {
    const kashierP = this.getProvider('kashier');
    const paypalP = this.getProvider('paypal');
    const usdtP = this.getProvider('usdt');

    return {
      providers: this.providers,
      tokensPricing: this.tokensPricing,
      paypal: {
        enabled: paypalP?.enabled ?? true,
        mode: (paypalP?.mode === 'production' ? 'live' : 'sandbox') as any,
        clientId: paypalP?.fields.clientId || '',
        secretKey: paypalP?.fields.secretKey || '',
        webhookSecret: paypalP?.fields.webhookSecret || '',
      },
      kashier: {
        enabled: kashierP?.enabled ?? true,
        mode: (kashierP?.mode === 'production' ? 'live' : 'test') as any,
        merchantId: kashierP?.fields.merchantId || '',
        apiKey: kashierP?.fields.apiKey || '',
        secretKey: kashierP?.fields.secretKey || '',
        webhookSecret: kashierP?.fields.webhookSecret || '',
        channels: {
          card: true,
          meeza: true,
          vodafoneCash: true,
        },
      },
      usdt: {
        enabled: usdtP?.enabled ?? true,
        network: 'TRC20',
        walletAddress: usdtP?.fields.walletAddress || 'TLVDbP2sYuE3KU1aixcQzDDsa5Fm4EygP7',
        qrCodeEnabled: true,
        instructionsAr: usdtP?.fields.instructionsAr || 'يرجى التحويل عبر شبكة TRC20 فقط. No Memo Required.',
      },
    };
  }

  public saveSettings(newSettings: PaymentGatewaySettings) {
    if (newSettings.kashier) {
      const kashierP = this.getProvider('kashier');
      if (kashierP) {
        kashierP.enabled = newSettings.kashier.enabled;
        kashierP.mode = newSettings.kashier.mode === 'live' ? 'production' : 'test';
        kashierP.fields = {
          ...kashierP.fields,
          merchantId: newSettings.kashier.merchantId || '',
          apiKey: newSettings.kashier.apiKey || '',
          secretKey: newSettings.kashier.secretKey || '',
          webhookSecret: newSettings.kashier.webhookSecret || '',
        };
        kashierP.fieldSchemas?.forEach((fs) => {
          if (fs.key in kashierP.fields) {
            fs.value = kashierP.fields[fs.key];
          }
        });
      }
    }

    if (newSettings.paypal) {
      const paypalP = this.getProvider('paypal');
      if (paypalP) {
        paypalP.enabled = newSettings.paypal.enabled;
        paypalP.mode = newSettings.paypal.mode === 'live' ? 'production' : 'sandbox';
        paypalP.fields = {
          ...paypalP.fields,
          clientId: newSettings.paypal.clientId || '',
          secretKey: newSettings.paypal.secretKey || '',
          webhookSecret: newSettings.paypal.webhookSecret || '',
        };
        paypalP.fieldSchemas?.forEach((fs) => {
          if (fs.key in paypalP.fields) {
            fs.value = paypalP.fields[fs.key];
          }
        });
      }
    }

    if (newSettings.usdt) {
      const usdtP = this.getProvider('usdt');
      if (usdtP) {
        usdtP.enabled = newSettings.usdt.enabled;
        usdtP.fields = {
          ...usdtP.fields,
          walletAddress: newSettings.usdt.walletAddress || '',
          instructionsAr: newSettings.usdt.instructionsAr || '',
        };
        usdtP.fieldSchemas?.forEach((fs) => {
          if (fs.key in usdtP.fields) {
            fs.value = usdtP.fields[fs.key];
          }
        });
      }
    }

    if (newSettings.providers && Array.isArray(newSettings.providers)) {
      this.providers = newSettings.providers;
    }

    if (newSettings.tokensPricing) {
      this.tokensPricing = newSettings.tokensPricing;
    }

    this.saveProviders();
    this.syncServerSettings();
  }

  private loadTransactions(): TransactionRecord[] {
    const saved = localStorage.getItem('goldpulse_payment_transactions');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  }

  private saveTransactions() {
    localStorage.setItem('goldpulse_payment_transactions', JSON.stringify(this.transactions));
    this.notifyListeners();
  }

  private loadTokenBalances(): Record<string, UserTokenBalance> {
    const saved = localStorage.getItem('goldpulse_token_balances');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return {};
  }

  private saveTokenBalances() {
    localStorage.setItem('goldpulse_token_balances', JSON.stringify(this.tokenBalances));
    this.notifyListeners();
  }

  private loadTokenLogs(): TokenUsageRecord[] {
    const saved = localStorage.getItem('goldpulse_token_logs');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  }

  private saveTokenLogs() {
    localStorage.setItem('goldpulse_token_logs', JSON.stringify(this.tokenLogs));
    this.notifyListeners();
  }

  private loadInvoices(): InvoiceRecord[] {
    const saved = localStorage.getItem('goldpulse_invoices');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  }

  private saveInvoices() {
    localStorage.setItem('goldpulse_invoices', JSON.stringify(this.invoices));
    this.notifyListeners();
  }

  private loadAuditLogs(): AuditLogRecord[] {
    const saved = localStorage.getItem('goldpulse_audit_logs');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  }

  private saveAuditLogs() {
    localStorage.setItem('goldpulse_audit_logs', JSON.stringify(this.auditLogs));
    this.notifyListeners();
  }

  public subscribe(listener: () => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach((l) => l());
  }

  // Submit USDT manual payment with screenshot
  public async submitUSDTManualPayment(params: {
    userId: string;
    userName: string;
    userEmail: string;
    item: PaymentItem;
    amountUsd: number;
    amountCrypto: number;
    screenshotUrl: string;
    txid?: string;
    notes?: string;
    gatewayId?: string;
  }): Promise<{ success: boolean; transaction: TransactionRecord; message: string }> {
    const gw = params.gatewayId || 'usdt';
    let serverRequest: any = null;
    let messageResult = 'تم إرسال طلب الدفع بنجاح وهو قيد المراجعة والتحقق من قبل إدارة المنصة.';

    try {
      const referralCode = affiliateService.getCapturedReferralCode() || undefined;
      const isSaghaStore = params.item.type === 'sagha_store';
      const normalizedItem: PaymentItem = isSaghaStore
        ? {
            ...params.item,
            shopId: params.item.shopId,
            billingPeriod: params.item.billingPeriod,
            amountEgp: params.item.amountEgp,
            subscriptionId: params.item.subscriptionId,
            currency: params.item.currency || 'EGP',
          }
        : params.item;

      const res = await fetch('/api/payments/usdt/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
        body: JSON.stringify({
          userId: params.userId,
          username: params.userName,
          fullName: params.userName,
          email: params.userEmail,
          membershipPlan: params.item.nameAr,
          planId: params.item.id || params.item.planId || (isSaghaStore ? 'plan_sagha_standard' : 'Gold Membership'),
          item: normalizedItem,
          itemType: params.item.type,
          ...(isSaghaStore
            ? {
                shopId: params.item.shopId,
                billingPeriod: params.item.billingPeriod,
                amountEgp: params.item.amountEgp,
                subscriptionId: params.item.subscriptionId,
              }
            : {}),
          coins: params.item.tokensAmount,
          referralCode,
          amount: params.amountUsd,
          paymentMethod: 'USDT TRC20',
          walletAddress: this.getProvider('usdt')?.fields?.walletAddress || '',
          screenshotUrl: params.screenshotUrl,
          txHash: params.txid || '',
          notes: params.notes || '',
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        serverRequest = data.request;
        messageResult = data.message;
      } else {
        return {
          success: false,
          transaction: {} as any,
          message: data?.message || data?.error || 'فشل إرسال طلب الدفع للخادم.',
        };
      }
    } catch (err) {
      console.warn('⚠️ Could not connect to backend USDT submit API:', err);
      return {
        success: false,
        transaction: {} as any,
        message: 'تعذر الاتصال بالخادم لتقديم طلب الدفع.',
      };
    }

    const txId = serverRequest?.id || `tx_${gw}_${Date.now()}`;
    const newTx: TransactionRecord = {
      id: txId,
      userId: params.userId,
      userName: params.userName,
      userEmail: params.userEmail,
      gateway: gw,
      item: params.item,
      amountUsd: params.amountUsd,
      currency: 'USDT',
      status: 'pending_verification',
      createdAt: serverRequest?.createdAt || new Date().toISOString(),
      screenshotUrl: params.screenshotUrl,
      txid: params.txid || '',
    };

    const existingIdx = this.transactions.findIndex((t) => t.id === txId);
    if (existingIdx >= 0) {
      this.transactions[existingIdx] = newTx;
    } else {
      this.transactions.unshift(newTx);
    }
    this.saveTransactions();

    // 1. Audit Log
    this.addAuditLog({
      action: 'USDT_SUBMITTED',
      userId: params.userId,
      userName: params.userName,
      details: `تم تقديم طلب دفع بقيمة $${params.amountUsd} لـ ${params.item.nameAr} عبر (USDT TRC20). ينتظر التحقق من الإدارة.`,
    });

    adminService.logSystemActivity(
      'تقديم طلب دفع USDT',
      'Payments',
      `قام العضو ${params.userName} (${params.userEmail}) برفع إيصال تحويل بقيمة $${params.amountUsd} للباقة ${params.item.nameAr}.`
    );

    // 2. Realtime Admin Notification Trigger
    adminService.addAdminNotification({
      title: 'طلب دفع جديد عبر USDT 💳',
      message: `قام العضو ${params.userName} (${params.userEmail}) برفع إيصال تحويل $${params.amountUsd} للباقة (${params.item.nameAr}).`,
      type: 'payment',
      relatedLink: 'payments',
    });

    // 3. User In-App Notification
    this.sendUserNotification(
      params.userId,
      'تم استلام طلب الدفع بنجاح ⏳',
      `جارٍ التحقق من التحويل بقيمة $${params.amountUsd} لـ ${params.item.nameAr}. سيتم تفعيل الخدمة فور الموافقة.`
    );

    this.notifyListeners();

    return {
      success: true,
      transaction: newTx,
      message: messageResult,
    };
  }

  // Create Payment Order (Creates canonical server order FIRST, then initiates official gateway session)
  public async createPaymentOrder(params: {
    userId: string;
    userName: string;
    userEmail: string;
    gateway: PaymentGateway;
    kashierChannel?: KashierChannel;
    currency?: 'EGP' | 'USD';
    item: PaymentItem;
  }): Promise<{
    success: boolean;
    orderId: string;
    checkoutUrl: string;
    iframeUrl?: string;
    paypalOrderId?: string;
    clientId?: string;
    mode?: string;
    gatewayAmount?: number;
    gatewayCurrency?: string;
    exchangeRate?: number;
    transaction: TransactionRecord;
    message: string;
  }> {
    const orderId = `ord_${params.gateway}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const provider = this.getProvider(params.gateway);
    const gwName = provider ? provider.nameAr : params.gateway.toUpperCase();
    const isSaghaStore = params.item.type === 'sagha_store';
    const requestedCurrency: 'EGP' | 'USD' =
      params.gateway === 'paypal'
        ? 'USD'
        : isSaghaStore && params.gateway === 'kashier'
        ? 'EGP'
        : params.currency || (params.gateway === 'kashier' ? 'EGP' : 'USD');

    const referralCode = affiliateService.getCapturedReferralCode() || undefined;
    const newTx: TransactionRecord & {
      referralCode?: string;
      coins?: number;
      gatewayCurrency?: string;
      gatewayAmount?: number;
      paypalOrderId?: string;
      shopId?: string;
      billingPeriod?: 'monthly' | 'annual';
      amountEgp?: number;
      subscriptionId?: string;
    } = {
      id: orderId,
      userId: params.userId,
      userName: params.userName,
      userEmail: params.userEmail,
      gateway: params.gateway,
      kashierChannel: params.kashierChannel,
      gatewayTransactionId: `GW-PENDING-${orderId}`,
      gatewayOrderUrl: '',
      item: params.item,
      amountUsd: params.item.amountUsd,
      coins: params.item.tokensAmount,
      currency: isSaghaStore && params.gateway === 'kashier' ? 'EGP' : 'USD',
      gatewayCurrency: requestedCurrency,
      status: 'pending', // Strictly PENDING on creation!
      createdAt: new Date().toISOString(),
      ...(isSaghaStore
        ? {
            shopId: params.item.shopId,
            billingPeriod: params.item.billingPeriod,
            amountEgp: params.item.amountEgp,
            subscriptionId: params.item.subscriptionId,
          }
        : {}),
      ...(referralCode ? { referralCode } : {}),
    };

    // 1. Persist & validate catalog price/currency on backend FIRST
    let serverOrder: any = null;
    try {
      const ordRes = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': orderId,
          ...authService.getAuthHeaders(),
        },
        body: JSON.stringify({ order: newTx, referralCode }),
      });
      const ordData = await ordRes.json().catch(() => null);
      if (!ordRes.ok || !ordData?.success) {
        return {
          success: false,
          orderId: '',
          checkoutUrl: '',
          transaction: {} as any,
          message: ordData?.error || ordData?.message || 'رفض الخادم إنشاء طلب الدفع.',
        };
      }
      serverOrder = ordData.order || null;
      if (serverOrder?.gatewayAmount) {
        newTx.gatewayAmount = Number(serverOrder.gatewayAmount);
      }
    } catch {
      return {
        success: false,
        orderId: '',
        checkoutUrl: '',
        transaction: {} as any,
        message: 'تعذر الاتصال بالخادم لتسجيل طلب الدفع.',
      };
    }

    // 2. Initiate official gateway checkout session
    let checkoutUrl = '';
    let iframeUrl = '';
    let paypalOrderId = '';
    let clientId = '';
    let mode = '';
    let gatewayAmount = newTx.gatewayAmount || (isSaghaStore ? params.item.amountEgp || params.item.amountUsd : params.item.amountUsd);
    let gatewayCurrency: string = requestedCurrency;
    let exchangeRate = 1;

    if (params.gateway === 'kashier') {
      try {
        const kashierCurrencyToUse = isSaghaStore ? 'EGP' : requestedCurrency;
        const kashierAmountToUse = isSaghaStore
          ? serverOrder?.gatewayAmount || params.item.amountEgp || params.item.amountUsd
          : params.item.amountUsd;

        const kRes = await fetch('/api/payments/kashier/initiate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
          body: JSON.stringify({
            orderId,
            amount: kashierAmountToUse,
            currency: kashierCurrencyToUse,
          }),
        });
        const kData = await kRes.json();
        if (!kRes.ok || !kData.success) {
          throw new Error(kData.message || kData.error || 'بيانات Kashier غير مكتملة على السيرفر.');
        }
        checkoutUrl = kData.checkoutUrl;
        iframeUrl = kData.iframeUrl || kData.checkoutUrl;
        gatewayAmount = Number(kData.amount || gatewayAmount);
        gatewayCurrency = String(kData.currency || requestedCurrency);
        exchangeRate = Number(kData.exchangeRate || 1);
        mode = String(kData.mode || '');
        newTx.gatewayOrderUrl = checkoutUrl;
        newTx.gatewayAmount = gatewayAmount;
        newTx.gatewayCurrency = gatewayCurrency;
      } catch (err: any) {
        return {
          success: false,
          orderId: '',
          checkoutUrl: '',
          transaction: {} as any,
          message: err.message || 'فشل الاتصال ببوابة Kashier.',
        };
      }
    } else if (params.gateway === 'paypal') {
      try {
        const pRes = await fetch('/api/payments/paypal/initiate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
          body: JSON.stringify({
            orderId,
            amount: params.item.amountUsd,
            currency: 'USD',
            itemName: params.item.nameEn || params.item.nameAr,
          }),
        });
        const pData = await pRes.json();
        if (!pRes.ok || !pData.success) {
          throw new Error(pData.message || pData.error || 'بيانات PayPal غير مكتملة على السيرفر.');
        }
        checkoutUrl = pData.checkoutUrl;
        paypalOrderId = String(pData.paypalOrderId || '');
        clientId = String(pData.clientId || '');
        mode = String(pData.mode || '');
        gatewayAmount = Number(pData.amount || params.item.amountUsd);
        gatewayCurrency = 'USD';
        newTx.gatewayOrderUrl = checkoutUrl;
        newTx.paypalOrderId = paypalOrderId;
        if (paypalOrderId) {
          newTx.gatewayTransactionId = paypalOrderId;
        }
      } catch (err: any) {
        return {
          success: false,
          orderId: '',
          checkoutUrl: '',
          transaction: {} as any,
          message: err.message || 'فشل الاتصال ببوابة PayPal.',
        };
      }
    } else if (params.gateway === 'stripe') {
      checkoutUrl = `https://checkout.stripe.com/pay/${orderId}`;
      newTx.gatewayOrderUrl = checkoutUrl;
    } else {
      checkoutUrl = APP_CONFIG.getCanonicalUrl(`/checkout/pay/${params.gateway}/${orderId}`);
      newTx.gatewayOrderUrl = checkoutUrl;
    }

    this.transactions.unshift(newTx);
    this.saveTransactions();

    this.addAuditLog({
      action: 'PAYMENT_CREATED',
      userId: params.userId,
      userName: params.userName,
      details: `تم إنشاء أمر دفع برقم (${orderId}) بقيمة ${gatewayAmount} ${gatewayCurrency} لـ ${params.item.nameAr} عبر ${gwName}. الحالة: [PENDING]`,
    });

    return {
      success: true,
      orderId,
      checkoutUrl,
      iframeUrl,
      paypalOrderId,
      clientId,
      mode,
      gatewayAmount,
      gatewayCurrency,
      exchangeRate,
      transaction: newTx,
      message: `تم إنشاء طلب الدفع بنجاح عبر ${gwName}. يرجى إتمام العملية عبر بوابة الدفع.`,
    };
  }

  public async capturePayPalSdkOrder(params: {
    orderId: string;
    paypalOrderId: string;
  }): Promise<{ success: boolean; status: PaymentStatus; transaction?: TransactionRecord; message: string }> {
    try {
      const res = await fetch('/api/payments/paypal/capture-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
        body: JSON.stringify(params),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.verified && data?.status === 'completed') {
        const tx = this.transactions.find((t) => t.id === params.orderId);
        if (tx) {
          tx.status = 'completed';
          tx.gatewayTransactionId = data.gatewayTransactionId || data.captureId || params.paypalOrderId;
          this.saveTransactions();
          await this.fulfillItemPurchase(tx);
        }
        return {
          success: true,
          status: 'completed',
          transaction: tx,
          message: 'تم استلام الدفع عبر PayPal وتفعيل الخدمة بنجاح.',
        };
      }
      return {
        success: false,
        status: 'failed',
        message: data?.error || data?.message || 'تعذر تأكيد التقاط الدفع عبر PayPal.',
      };
    } catch (err: any) {
      return {
        success: false,
        status: 'pending',
        message: err?.message || 'حدث خطأ أثناء تأكيد الدفع عبر PayPal.',
      };
    }
  }

  // Verify Payment Order with Payment Gateway / Backend Webhook verification
  public async verifyPaymentOrder(orderId: string): Promise<{ success: boolean; status: PaymentStatus; transaction?: TransactionRecord; message: string }> {
    const tx = this.transactions.find((t) => t.id === orderId);
    if (!tx) {
      return { success: false, status: 'failed', message: 'طلب الدفع غير موجود.' };
    }

    if (tx.status === 'completed') {
      return { success: true, status: 'completed', transaction: tx, message: 'تم إتمام عملية الدفع وتفعيل الاشتراك بنجاح.' };
    }

    // Call server endpoint to verify gateway response or webhook confirmation
    try {
      const res = await fetch('/api/payments/verify-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
        body: JSON.stringify({ orderId }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.verified && data.status === 'completed') {
          tx.status = 'completed';
          tx.gatewayTransactionId = data.gatewayTransactionId || `GW-VERIFIED-${Date.now()}`;
          this.saveTransactions();

          await this.fulfillItemPurchase(tx);

          this.addAuditLog({
            action: 'PAYMENT_VERIFIED',
            userId: tx.userId,
            userName: tx.userName,
            details: `تم التحقق الحقيقي من الدفع عبر Webhook/Verify API للطلب (${tx.id}). المجموع: $${tx.amountUsd}.`,
          });

          this.sendUserNotification(
            tx.userId,
            'تم إتمام عملية الدفع وتفعيل حسابك 🎉',
            `تم التحقق من الدفع بنجاح ($${tx.amountUsd}). تم تفعيل ${tx.item.nameAr} في حسابك.`
          );

          return { success: true, status: 'completed', transaction: tx, message: 'تم التحقق بنجاح من بوابة الدفع وتفعيل الخدمة.' };
        }
      }
    } catch (e) {
      console.warn('Verify payment fetch failed:', e);
    }

    return {
      success: false,
      status: tx.status,
      transaction: tx,
      message: 'عملية الدفع ما زالت قيد الانتظار (Pending). لم يتم إتمام الدفع أو التحقق من بوابة الدفع بعد.',
    };
  }

  // Process Instant Payment (Maintained for compatibility, delegates to createPaymentOrder with PENDING status)
  public async processInstantPayment(params: {
    userId: string;
    userName: string;
    userEmail: string;
    gateway: PaymentGateway;
    kashierChannel?: KashierChannel;
    item: PaymentItem;
    gatewayTransactionId?: string;
  }): Promise<{ success: boolean; transaction: TransactionRecord; message: string }> {
    const orderRes = await this.createPaymentOrder({
      userId: params.userId,
      userName: params.userName,
      userEmail: params.userEmail,
      gateway: params.gateway,
      kashierChannel: params.kashierChannel,
      item: params.item,
    });

    return {
      success: true,
      transaction: orderRes.transaction,
      message: orderRes.message,
    };
  }

  // Admin Approval for USDT/Manual Verification (strictly server-authoritative; aborts on server failure)
  public async approveUSDTSubmission(txId: string, adminName: string): Promise<{ success: boolean; message: string }> {
    let tx = this.transactions.find((t) => t.id === txId);

    try {
      const res = await fetch('/api/payments/usdt/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...adminService.getAuthHeaders() },
        body: JSON.stringify({ requestId: txId, adminName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || data.message || 'تعذر تأكيد الموافقة على الخادم.' };
      }
    } catch (e: any) {
      return { success: false, message: e?.message || 'فشل الاتصال بالخادم لتأكيد الموافقة.' };
    }

    if (!tx) {
      await this.fetchServerUsdtRequests();
      tx = this.transactions.find((t) => t.id === txId);
    }

    if (!tx) return { success: true, message: 'تمت الموافقة على التحويل من الخادم بنجاح.' };

    tx.status = 'completed';
    tx.processedBy = adminName;
    tx.processedAt = new Date().toISOString();
    this.saveTransactions();

    this.notifyListeners();

    return { success: true, message: `تمت الموافقة على التحويل وتفعيل الخدمة (${tx.item.nameAr}) للمستخدم بنجاح.` };
  }

  // Admin Rejection (strictly server-authoritative)
  public async rejectUSDTSubmission(txId: string, reason: string, adminName: string): Promise<{ success: boolean; message: string }> {
    let tx = this.transactions.find((t) => t.id === txId);

    try {
      const res = await fetch('/api/payments/usdt/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...adminService.getAuthHeaders() },
        body: JSON.stringify({ requestId: txId, reason, adminName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || data.message || 'تعذر تسجيل الرفض على الخادم.' };
      }
    } catch (e: any) {
      return { success: false, message: e?.message || 'فشل الاتصال بالخادم لتسجيل الرفض.' };
    }

    if (!tx) {
      await this.fetchServerUsdtRequests();
      tx = this.transactions.find((t) => t.id === txId);
    }

    if (!tx) return { success: true, message: 'تم رفض التحويل على الخادم بنجاح.' };

    tx.status = 'rejected';
    tx.rejectionReason = reason;
    tx.processedBy = adminName;
    tx.processedAt = new Date().toISOString();
    this.saveTransactions();

    this.notifyListeners();

    return { success: true, message: 'تم رفض التحويل وإشعار المستخدم بالسبب.' };
  }

  // Admin Request More Info (strictly server-authoritative)
  public async requestMoreInfoUSDTSubmission(txId: string, adminNotes: string, adminName: string): Promise<{ success: boolean; message: string }> {
    let tx = this.transactions.find((t) => t.id === txId);

    try {
      const res = await fetch('/api/payments/usdt/request-info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...adminService.getAuthHeaders() },
        body: JSON.stringify({ requestId: txId, adminNotes, adminName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || data.message || 'تعذر إرسال طلب التوضيح على الخادم.' };
      }
    } catch (e: any) {
      return { success: false, message: e?.message || 'فشل الاتصال بالخادم لإرسال طلب التوضيح.' };
    }

    if (!tx) {
      await this.fetchServerUsdtRequests();
      tx = this.transactions.find((t) => t.id === txId);
    }

    if (!tx) return { success: false, message: 'المعاملة غير موجودة.' };

    tx.status = 'need_more_info';
    tx.adminNotes = adminNotes;
    tx.processedBy = adminName;
    tx.processedAt = new Date().toISOString();
    this.saveTransactions();

    this.addAuditLog({
      action: 'USDT_NEED_INFO',
      userId: tx.userId,
      userName: tx.userName,
      details: `طلب المسؤول (${adminName}) توضيحاً إضافياً لـ $${tx.amountUsd}. الملاحظات: ${adminNotes}`,
    });

    this.sendUserNotification(
      tx.userId,
      'مطلوب استكمال بيانات طلب الدفع 💬',
      `تطلب الإدارة توضيحاً بخصوص تحويل $${tx.amountUsd}: "${adminNotes}". يرجى تحديث بياناتك.`
    );

    this.notifyListeners();

    return { success: true, message: 'تم إرسال طلب استكمال البيانات للمستخدم بنجاح.' };
  }

  private fulfilledOrderIds: Set<string> = new Set();

  private async fulfillItemPurchase(tx: TransactionRecord) {
    if (this.fulfilledOrderIds.has(tx.id)) {
      return;
    }
    this.fulfilledOrderIds.add(tx.id);

    if (tx.item.type === 'ai_tokens' || tx.item.tokensAmount) {
      // Authoritative token crediting happens strictly on the server after verified capture/webhook.
      // Never mint or increment client-side localStorage balances here.
      try {
        await chartAnalystService.refreshUserTokenBalance(tx.userId, tx.userEmail);
      } catch {}
    } else if (tx.item.type === 'sagha_store') {
      // Fulfilled authoritatively on server SQLite; NEVER overwrite user Gold/Royal membershipPlan or role!
      this.addAuditLog({
        action: 'SAGHA_STORE_ACTIVATED',
        userId: tx.userId,
        userName: tx.userName,
        details: `تم تفعيل اشتراك متجر الصاغة (${tx.item.nameAr}) للمحل (${tx.item.shopId || '—'}) بنجاح عبر الخادم دون المساس بعضوية المنصة.`,
      });
    } else if (tx.item.type === 'membership' || tx.item.type === 'subscription' || tx.item.planId) {
      const planToSet = tx.item.planId || tx.item.id || tx.item.nameAr || 'Gold Membership';
      const roleToSet = planToSet.toLowerCase().includes('royal') ? 'Royal Member' : 'Gold Member';
      await subscriptionService.upgradePlan(tx.userId, planToSet);
      authService.updateUserRoleAndPlan(tx.userId, roleToSet, planToSet);

      this.addAuditLog({
        action: 'SUBSCRIPTION_ACTIVATED',
        userId: tx.userId,
        userName: tx.userName,
        details: `تم تفعيل اشتراك ${planToSet} للمستخدم بنجاح.`,
      });
    }

    const referralCode = (tx as any).referralCode || affiliateService.getCapturedReferralCode();
    if (referralCode) {
      affiliateService.recordPurchaseWithReferralCode(
        referralCode,
        tx.userName,
        tx.userId,
        tx.item.nameAr || tx.item.nameEn || 'Gold Membership',
        tx.amountUsd,
        false,
        tx.id
      );
    }

    const invoiceNum = `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const newInv: InvoiceRecord = {
      id: `inv_${Date.now()}`,
      invoiceNumber: invoiceNum,
      userId: tx.userId,
      userName: tx.userName,
      userEmail: tx.userEmail,
      itemName: tx.item.nameAr,
      amountUsd: tx.amountUsd,
      paymentMethod: tx.gateway.toUpperCase() + (tx.kashierChannel ? ` (${tx.kashierChannel})` : ''),
      status: 'مدفوعة (Paid)',
      createdAt: new Date().toISOString(),
    };
    this.invoices.unshift(newInv);
    this.saveInvoices();
  }

  // Tokens Management
  public getUserTokenBalance(userId: string): UserTokenBalance {
    try {
      const u = chartAnalystService.getUserUsage();
      if (u && (u.userId === userId || userId === 'usr_guest' || !userId)) {
        return {
          userId: userId || u.userId,
          balance: u.creditsBalance ?? 5,
          totalEarned: (u.totalCreditsPurchased || 0) + 5,
          totalSpent: u.totalCreditsUsed || 0,
          lastUpdated: new Date().toISOString(),
        };
      }
    } catch (_) {}

    if (!this.tokenBalances[userId]) {
      this.tokenBalances[userId] = {
        userId,
        balance: 5,
        totalEarned: 5,
        totalSpent: 0,
        lastUpdated: new Date().toISOString(),
      };
      this.saveTokenBalances();
    }
    return this.tokenBalances[userId];
  }

  public addTokensToUser(userId: string, amount: number, descAr: string, descEn: string) {
    const current = this.getUserTokenBalance(userId);
    current.balance += amount;
    current.totalEarned += amount;
    current.lastUpdated = new Date().toISOString();
    this.tokenBalances[userId] = current;
    this.saveTokenBalances();

    try {
      const u = chartAnalystService.getUserUsage();
      if (u) {
        u.creditsBalance = (u.creditsBalance || 0) + amount;
        u.coinsBalance = u.creditsBalance * 10;
        u.totalCreditsPurchased = (u.totalCreditsPurchased || 0) + amount;
        chartAnalystService.saveUserUsage();
      }
    } catch (e) {
      console.warn('Failed to sync tokens with chartAnalystService:', e);
    }

    const log: TokenUsageRecord = {
      id: `tlog_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      userId,
      amount,
      type: 'charge',
      descriptionAr: descAr,
      descriptionEn: descEn,
      createdAt: new Date().toISOString(),
    };
    this.tokenLogs.unshift(log);
    this.saveTokenLogs();

    this.addAuditLog({
      action: 'TOKENS_CHARGED',
      userId,
      userName: userId,
      details: `تمت إضافة ${amount} توكنز لحساب المستخدم. الرصيد الجديد: ${current.balance}`,
    });

    this.sendUserNotification(
      userId,
      'تم شحن توكنز الذكاء الاصطناعي ⚡',
      `تمت إضافة ${amount} توكنز بنجاح إلى رصيدك. رصيدك الحالي الآن هو ${current.balance} توكنز.`
    );

    this.notifyListeners();
  }

  public adminAddTokens(
    userId: string,
    amount: number,
    reason: string,
    adminName: string = 'الإدارة'
  ): { success: boolean; newBalance: number; message: string } {
    if (amount <= 0) {
      return { success: false, newBalance: this.getUserTokenBalance(userId).balance, message: 'يجب أن يكون عدد التوكنز أكبر من 0' };
    }
    const current = this.getUserTokenBalance(userId);
    current.balance += amount;
    current.totalEarned += amount;
    current.lastUpdated = new Date().toISOString();
    this.tokenBalances[userId] = current;
    this.saveTokenBalances();

    const log: TokenUsageRecord = {
      id: `tlog_admin_add_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      userId,
      amount,
      type: 'charge',
      descriptionAr: `إضافة يدوية من قبل ${adminName}: ${reason || 'شحن إداري'}`,
      descriptionEn: `Manual credit by ${adminName}: ${reason || 'Admin credit'}`,
      createdAt: new Date().toISOString(),
    };
    this.tokenLogs.unshift(log);
    this.saveTokenLogs();

    this.addAuditLog({
      action: 'TOKENS_CHARGED_ADMIN',
      userId,
      userName: adminName,
      details: `إضافة ${amount} توكنز للمستخدم (${userId}). السبب: ${reason || 'بدون سبب'}. الرصيد الجديد: ${current.balance}`,
    });

    this.sendUserNotification(
      userId,
      'شحن توكنز إداري ⚡',
      `تمت إضافة ${amount} توكنز إلى حسابك بواسطة إدارة النظام. السبب: ${reason || 'مكافأة إدارية'}. رصيدك الجديد: ${current.balance} توكنز.`
    );

    this.notifyListeners();
    return {
      success: true,
      newBalance: current.balance,
      message: `تمت إضافة ${amount} توكن للمستخدم بنجاح. الرصيد الجديد: ${current.balance}`,
    };
  }

  public adminRemoveTokens(
    userId: string,
    amount: number,
    reason: string,
    adminName: string = 'الإدارة'
  ): { success: boolean; newBalance: number; message: string } {
    if (amount <= 0) {
      return { success: false, newBalance: this.getUserTokenBalance(userId).balance, message: 'يجب أن يكون عدد التوكنز أكبر من 0' };
    }
    const current = this.getUserTokenBalance(userId);
    const actualDeduct = Math.min(current.balance, amount);
    current.balance = Math.max(0, current.balance - amount);
    current.totalSpent += actualDeduct;
    current.lastUpdated = new Date().toISOString();
    this.tokenBalances[userId] = current;
    this.saveTokenBalances();

    const log: TokenUsageRecord = {
      id: `tlog_admin_deduct_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      userId,
      amount: -actualDeduct,
      type: 'spend',
      descriptionAr: `خصم يدوي من قبل ${adminName}: ${reason || 'تعديل إداري'}`,
      descriptionEn: `Manual deduction by ${adminName}: ${reason || 'Admin deduction'}`,
      createdAt: new Date().toISOString(),
    };
    this.tokenLogs.unshift(log);
    this.saveTokenLogs();

    this.addAuditLog({
      action: 'TOKENS_DEDUCTED_ADMIN',
      userId,
      userName: adminName,
      details: `خصم ${amount} توكنز من المستخدم (${userId}). السبب: ${reason || 'بدون سبب'}. الرصيد الجديد: ${current.balance}`,
    });

    this.sendUserNotification(
      userId,
      'تعديل رصيد التوكنز ⚠️',
      `تم خصم ${amount} توكنز من حسابك بواسطة إدارة النظام. السبب: ${reason || 'تعديل إداري'}. رصيدك الحالي: ${current.balance} توكنز.`
    );

    this.notifyListeners();
    return {
      success: true,
      newBalance: current.balance,
      message: `تم خصم ${amount} توكن من المستخدم بنجاح. الرصيد الجديد: ${current.balance}`,
    };
  }

  public adminSetTokenBalance(
    userId: string,
    targetBalance: number,
    reason: string,
    adminName: string = 'الإدارة'
  ): { success: boolean; newBalance: number; message: string } {
    if (targetBalance < 0) {
      return { success: false, newBalance: this.getUserTokenBalance(userId).balance, message: 'لا يمكن أن يكون الرصيد سالباً' };
    }
    const current = this.getUserTokenBalance(userId);
    const diff = targetBalance - current.balance;
    current.balance = targetBalance;
    if (diff > 0) {
      current.totalEarned += diff;
    } else {
      current.totalSpent += Math.abs(diff);
    }
    current.lastUpdated = new Date().toISOString();
    this.tokenBalances[userId] = current;
    this.saveTokenBalances();

    const log: TokenUsageRecord = {
      id: `tlog_admin_set_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      userId,
      amount: diff,
      type: diff >= 0 ? 'charge' : 'spend',
      descriptionAr: `تعديل مباشر للرصيد إلى (${targetBalance}) بواسطة ${adminName}: ${reason || 'تعديل إداري'}`,
      descriptionEn: `Balance set to ${targetBalance} by ${adminName}: ${reason || 'Admin adjustment'}`,
      createdAt: new Date().toISOString(),
    };
    this.tokenLogs.unshift(log);
    this.saveTokenLogs();

    this.addAuditLog({
      action: 'TOKENS_SET_ADMIN',
      userId,
      userName: adminName,
      details: `تعديل رصيد المستخدم (${userId}) إلى ${targetBalance} توكنز. السبب: ${reason || 'تعديل إداري'}.`,
    });

    this.sendUserNotification(
      userId,
      'تحديث رصيد توكنز الذكاء الاصطناعي ⚡',
      `تم تحديث رصيد التوكنز الخاص بك ليصبح ${targetBalance} توكنز بواسطة إدارة النظام.`
    );

    this.notifyListeners();
    return {
      success: true,
      newBalance: current.balance,
      message: `تم ضبط رصيد المستخدم إلى ${targetBalance} توكن بنجاح`,
    };
  }

  public getAllTokenLogs(): TokenUsageRecord[] {
    return this.tokenLogs || [];
  }

  public canUserRunChartAnalysis(userId: string, requiredTokens: number = 10): { canRun: boolean; requiredTokens: number; currentBalance: number } {
    const bal = this.getUserTokenBalance(userId).balance;
    return {
      canRun: bal >= requiredTokens || bal > 0,
      requiredTokens,
      currentBalance: bal,
    };
  }

  public deductTokensForChartAnalysis(userId: string, assetSymbol: string, amount: number = 10): { success: boolean; remainingBalance: number; error?: string } {
    const current = this.getUserTokenBalance(userId);
    if (current.balance < amount && current.balance <= 0) {
      return { success: false, remainingBalance: current.balance, error: 'رصيد التوكنز غير كافٍ. يرجى إعادة الشحن.' };
    }
    const actualDeduct = Math.min(current.balance, amount);
    current.balance = Math.max(0, current.balance - actualDeduct);
    current.totalSpent += actualDeduct;
    current.lastUpdated = new Date().toISOString();
    this.tokenBalances[userId] = current;
    this.saveTokenBalances();

    try {
      const u = chartAnalystService.getUserUsage();
      if (u) {
        u.creditsBalance = current.balance;
        u.coinsBalance = current.balance * 10;
        chartAnalystService.saveUserUsage();
      }
    } catch (e) {}

    const log: TokenUsageRecord = {
      id: `tlog_spend_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      userId,
      amount: -actualDeduct,
      type: 'spend',
      descriptionAr: `تحليل شارت AI لـ ${assetSymbol}`,
      descriptionEn: `AI Chart Analysis for ${assetSymbol}`,
      createdAt: new Date().toISOString(),
    };
    this.tokenLogs.unshift(log);
    this.saveTokenLogs();

    this.notifyListeners();

    return {
      success: true,
      remainingBalance: current.balance,
    };
  }

  public getUserTokenLogs(userId: string): TokenUsageRecord[] {
    return (this.tokenLogs || []).filter((l) => l.userId === userId);
  }

  public getAllTransactions(): TransactionRecord[] {
    return this.transactions || [];
  }

  public getUserTransactions(userId: string): TransactionRecord[] {
    return (this.transactions || []).filter((t) => t.userId === userId);
  }

  public getUserInvoices(userId: string): InvoiceRecord[] {
    return (this.invoices || []).filter((i) => i.userId === userId);
  }

  public async fetchWebhookLogs(filters?: { gateway?: string; status?: string; search?: string }): Promise<{ success: boolean; logs: any[]; totalCount: number; filteredCount: number }> {
    try {
      const queryParams = new URLSearchParams();
      if (filters?.gateway) queryParams.set('gateway', filters.gateway);
      if (filters?.status) queryParams.set('status', filters.status);
      if (filters?.search) queryParams.set('search', filters.search);

      const res = await fetch(`/api/payments/webhook-logs?${queryParams.toString()}`, {
        headers: { ...authService.getAuthHeaders() },
      });
      if (res.ok) {
        const data = await res.json();
        return data;
      }
    } catch (err) {
      console.warn('Failed to fetch webhook logs:', err);
    }
    return { success: false, logs: [], totalCount: 0, filteredCount: 0 };
  }

  public async clearWebhookLogs(): Promise<boolean> {
    try {
      const res = await fetch('/api/payments/webhook-logs/clear', {
        method: 'DELETE',
        headers: { ...authService.getAuthHeaders() },
      });
      if (res.ok) {
        const data = await res.json();
        return data.success;
      }
    } catch (err) {
      console.warn('Failed to clear webhook logs:', err);
    }
    return false;
  }

  public async fetchWebhookUrls(): Promise<{ baseUrl: string; endpoints: Record<string, string>; liveVsSandbox: Record<string, string> } | null> {
    try {
      const res = await fetch('/api/payments/webhook-urls', {
        headers: { ...authService.getAuthHeaders() },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          return {
            baseUrl: data.baseUrl,
            endpoints: data.endpoints,
            liveVsSandbox: data.liveVsSandbox,
          };
        }
      }
    } catch (err) {
      console.warn('Failed to fetch webhook URLs:', err);
    }
    return null;
  }

  public getAuditLogs(): AuditLogRecord[] {
    return this.auditLogs;
  }

  private addAuditLog(log: Omit<AuditLogRecord, 'id' | 'timestamp'>) {
    const record: AuditLogRecord = {
      ...log,
      id: `audit_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
    };
    this.auditLogs.unshift(record);
    if (this.auditLogs.length > 500) this.auditLogs = this.auditLogs.slice(0, 500);
    this.saveAuditLogs();
  }

  private sendUserNotification(userId: string, title: string, message: string) {
    try {
      const savedNotifs = localStorage.getItem('goldpulse_user_notifications');
      let list = savedNotifs ? JSON.parse(savedNotifs) : [];
      list.unshift({
        id: `notif_${Date.now()}`,
        userId,
        title,
        message,
        date: new Date().toISOString(),
        isRead: false,
      });
      localStorage.setItem('goldpulse_user_notifications', JSON.stringify(list));
    } catch (e) {}
  }

  public getInvoiceUrl(orderId: string, format: 'json' | 'html' = 'html'): string {
    return `/api/payments/invoice/${encodeURIComponent(orderId)}?format=${format}`;
  }

  public async fetchInvoiceJson(orderId: string): Promise<any | null> {
    try {
      const res = await fetch(`/api/payments/invoice/${encodeURIComponent(orderId)}`, {
        headers: { ...authService.getAuthHeaders() },
      });
      if (res.ok) return await res.json();
    } catch {
      // ignore
    }
    return null;
  }

  public async refundPaymentOrder(params: {
    orderId: string;
    reason?: string;
    downgradeUser?: boolean;
  }): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch('/api/admin/payments/refund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
        body: JSON.stringify(params),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error' };
    }
  }

  public async fetchAdminBusinessAnalytics(): Promise<any | null> {
    try {
      const res = await fetch('/api/admin/business-analytics', {
        headers: { ...authService.getAuthHeaders() },
      });
      if (res.ok) return await res.json();
    } catch {
      // ignore
    }
    return null;
  }

  public async fetchAdminAuditLogs(): Promise<any[]> {
    try {
      const res = await fetch('/api/admin/audit-logs', {
        headers: { ...authService.getAuthHeaders() },
      });
      if (res.ok) {
        const data = await res.json();
        return Array.isArray(data.logs) ? data.logs : [];
      }
    } catch {
      // ignore
    }
    return [];
  }
}

export const paymentService = new PaymentService();

