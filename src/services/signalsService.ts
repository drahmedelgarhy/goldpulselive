import { TradingSignal, SignalAssetOption, MembershipTier, SignalStatus, SignalTarget } from '../types';
import { pushNotificationService } from './pushNotificationService';
import { authService } from './authService';

type SignalListener = () => void;

export class SignalsService {
  private listeners: Set<SignalListener> = new Set();
  private signalsCache: TradingSignal[] = [];
  private assetsCache: SignalAssetOption[] = [];
  private dailyQuotaInfo: { policy: string; accessMode?: string; isUnlimitedFree?: boolean; timezone: string; cairoDate: string; dailyQuotaMax: number | null; dailyFreeSignalIds: string[] } | null = null;
  private entitlementInfo: { callerType: string; planId: string; isPaidEntitled: boolean } | null = null;
  private isInitialized = false;
  private eventSource: EventSource | null = null;
  private lastSseSeq = 0;
  private reconnectTimer: any = null;
  private streamConnected = false;

  private initPromise: Promise<void> | null = null;

  constructor() {
    // Lazy initialization: do NOT open SSE or fetch /api/signals until a Signals component subscribes or reads data.
  }

  public subscribe(listener: SignalListener): () => void {
    // Trading Signals are intentionally disabled on GoldPulse Live (نبض الذهب مباشر)
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public isRealTimeConnected(): boolean {
    return this.streamConnected;
  }

  public getDailyQuotaInfo() {
    return this.dailyQuotaInfo;
  }

  public getEntitlementInfo() {
    return this.entitlementInfo;
  }

  private notifyListeners() {
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch (e) {
        console.error('Error in signalsService listener', e);
      }
    });
  }

  private async init() {
    if (this.isInitialized) return;
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      await Promise.all([this.fetchSignals(), this.fetchAssets()]);
      this.isInitialized = true;
      if (typeof window !== 'undefined' && this.listeners.size > 0) {
        void this.connectRealTimeStream();
      }
    })().finally(() => {
      this.initPromise = null;
    });
    return this.initPromise;
  }

  public subscribeToSignalsStream(): void {
    this.connectRealTimeStream();
  }

  public async connectRealTimeStream(): Promise<void> {
    // Trading Signals SSE intentionally disabled on GoldPulse Live
    return;
  }

  private async _disabledConnectRealTimeStream(): Promise<void> {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
    if (this.eventSource && this.eventSource.readyState !== EventSource.CLOSED) return;

    let streamUrl = `/api/signals/stream?sinceSeq=${this.lastSseSeq}`;
    try {
      if (authService.isLoggedIn() && Boolean(authService.getAuthToken())) {
        const tkRes = await fetch('/api/signals/stream-ticket', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
        });
        if (tkRes.ok) {
          const tkData = await tkRes.json();
          if (tkData?.ticket) {
            streamUrl += `&ticket=${encodeURIComponent(tkData.ticket)}`;
          }
        }
      }
    } catch {
      // Proceed with public stream fallback
    }

    try {
      const es = new EventSource(streamUrl);
      this.eventSource = es;

      es.addEventListener('snapshot', (ev: MessageEvent) => {
        try {
          const payload = JSON.parse(ev.data);
          if (typeof payload.seq === 'number') this.lastSseSeq = Math.max(this.lastSseSeq, payload.seq);
          if (Array.isArray(payload.signals)) {
            this.signalsCache = this.sortSignals(payload.signals);
            if (payload.cairoDate) {
              const mode = payload.accessMode || 'free_growth';
              this.dailyQuotaInfo = {
                policy: mode,
                accessMode: mode,
                isUnlimitedFree: mode === 'free_growth',
                timezone: 'Africa/Cairo',
                cairoDate: payload.cairoDate,
                dailyQuotaMax: mode === 'free_growth' ? null : mode === 'paid_only' ? 0 : 10,
                dailyFreeSignalIds: payload.dailyFreeSignalIds || [],
              };
            }
            this.streamConnected = true;
            this.notifyListeners();
          }
        } catch {}
      });

      es.addEventListener('signal_update', (ev: MessageEvent) => {
        try {
          const payload = JSON.parse(ev.data);
          if (typeof payload.seq === 'number') {
            if (payload.seq <= this.lastSseSeq) return; // Deduplicate replayed events
            this.lastSseSeq = payload.seq;
          }
          // Dispatch live window event so UI (Header bell, live notifications, dashboards) refresh immediately
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('gp-signals-sse-event', { detail: payload }));
          }
          if (payload.signal && payload.signal.id) {
            const idx = this.signalsCache.findIndex((s) => s.id === payload.signal.id);
            if (idx >= 0) {
              const next = [...this.signalsCache];
              next[idx] = payload.signal;
              this.signalsCache = this.sortSignals(next);
            } else {
              this.signalsCache = this.sortSignals([payload.signal, ...this.signalsCache]);
            }
            this.notifyListeners();
          }
        } catch {}
      });

      es.onerror = () => {
        this.streamConnected = false;
        try {
          es.close();
        } catch {}
        this.eventSource = null;
        if (!this.reconnectTimer && this.listeners.size > 0) {
          this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            this.connectRealTimeStream();
          }, 5000);
        }
      };
    } catch {
      this.streamConnected = false;
    }
  }

  private resolveUserTier(userRoleOrTier?: string): string {
    // Admin / Super Admin ALWAYS gets 'admin' tier immediately (Unrestricted Access)
    try {
      const user = authService.getCurrentUser();
      if (user && authService.isAdminUser(user)) {
        return 'admin';
      }
    } catch (e) {}

    if (userRoleOrTier && userRoleOrTier.trim()) {
      if (authService.isAdminUser(userRoleOrTier)) {
        return 'admin';
      }
      return userRoleOrTier.trim();
    }

    try {
      const user = authService.getCurrentUser();
      if (user) {
        if (authService.isAdminUser(user)) return 'admin';
        const plan = (user.membershipPlan || '').toLowerCase();
        if (plan.includes('vip') || plan.includes('royal') || plan.includes('ملكية')) return 'vip';
        if (plan.includes('gold') || plan.includes('pro') || plan.includes('ذهبية')) return 'gold';
      }
    } catch (e) {}

    return 'free';
  }

  public async fetchSignals(_userRoleOrTier?: string): Promise<TradingSignal[]> {
    this.isInitialized = true;
    this.signalsCache = [];
    return [];
  }

  public getSignals(_userRoleOrTier?: string): TradingSignal[] {
    return [];
  }

  public async fetchAssets(): Promise<SignalAssetOption[]> {
    this.assetsCache = [];
    return [];
  }

  private async _disabledFetchAssets(): Promise<SignalAssetOption[]> {
    try {
      const res = await fetch('/api/signals/assets');
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.assets)) {
          this.assetsCache = data.assets;
          return this.assetsCache;
        }
      }
    } catch (e) {
      console.warn('Failed to fetch signal assets from API server', e);
    }

    if (this.assetsCache.length === 0) {
      this.assetsCache = [
        { id: 'ast-1', nameAr: 'Gold XAU/USD (الذهب)', symbol: 'XAU/USD', category: 'metals' },
        { id: 'ast-2', nameAr: 'Silver XAG/USD (الفضة)', symbol: 'XAG/USD', category: 'metals' },
        { id: 'ast-3', nameAr: 'BTC/USD (البيتكوين)', symbol: 'BTC/USD', category: 'crypto' },
        { id: 'ast-4', nameAr: 'ETH/USD (إيثريوم)', symbol: 'ETH/USD', category: 'crypto' },
        { id: 'ast-5', nameAr: 'EUR/USD (اليورو/دولار)', symbol: 'EUR/USD', category: 'forex' },
        { id: 'ast-6', nameAr: 'GBP/USD (الباوند/دولار)', symbol: 'GBP/USD', category: 'forex' },
        { id: 'ast-7', nameAr: 'USD/JPY (الدولار/ين)', symbol: 'USD/JPY', category: 'forex' },
        { id: 'ast-13', nameAr: 'EUR/JPY (اليورو/ين)', symbol: 'EUR/JPY', category: 'forex' },
        { id: 'ast-14', nameAr: 'GBP/JPY (الباوند/ين)', symbol: 'GBP/JPY', category: 'forex' },
        { id: 'ast-15', nameAr: 'EUR/GBP (اليورو/باوند)', symbol: 'EUR/GBP', category: 'forex' },
        { id: 'ast-16', nameAr: 'AUD/JPY (الأسترالي/ين)', symbol: 'AUD/JPY', category: 'forex' },
        { id: 'ast-17', nameAr: 'BNB/USD (بينانس)', symbol: 'BNB/USD', category: 'crypto' },
        { id: 'ast-18', nameAr: 'XRP/USD (ريبل)', symbol: 'XRP/USD', category: 'crypto' },
        { id: 'ast-8', nameAr: 'Nasdaq (مؤشر ناسداك)', symbol: 'NAS100', category: 'indices' },
        { id: 'ast-9', nameAr: 'US30 (داو جونز)', symbol: 'US30', category: 'indices' },
        { id: 'ast-10', nameAr: 'SP500 (إس آند بي 500)', symbol: 'SPX500', category: 'indices' },
        { id: 'ast-11', nameAr: 'GER40 (داكس الألماني)', symbol: 'GER40', category: 'indices' },
        { id: 'ast-12', nameAr: 'Oil (النفط الخام)', symbol: 'Oil', category: 'commodities' },
      ];
    }
    return this.assetsCache;
  }

  public getAssets(): SignalAssetOption[] {
    if (this.assetsCache.length === 0) {
      this.fetchAssets();
    }
    return this.assetsCache;
  }

  public async addAsset(nameAr: string, symbol: string, category?: string): Promise<SignalAssetOption> {
    try {
      const res = await fetch('/api/signals/assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
        body: JSON.stringify({ nameAr, symbol, category }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.asset) {
          this.assetsCache.unshift(data.asset);
          this.notifyListeners();
          return data.asset;
        }
      }
    } catch (e) {
      console.error('Error adding new asset', e);
    }

    const newAsset: SignalAssetOption = {
      id: `ast-${Date.now()}`,
      nameAr,
      symbol,
      category: category || 'custom',
    };
    this.assetsCache.unshift(newAsset);
    this.notifyListeners();
    return newAsset;
  }

  public async addSignal(signalData: Omit<TradingSignal, 'id'> | TradingSignal): Promise<TradingSignal> {
    const id = (signalData as any).id || `sig_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
    
    // Ensure targets have labels
    const targets = (signalData.targets || []).map((t, index) => ({
      ...t,
      id: t.id || `tp_${index + 1}_${Date.now()}`,
      label: t.label || `TP${index + 1}`,
    }));

    const formattedSignal: TradingSignal = {
      ...signalData,
      id,
      targets,
      createdAt: signalData.createdAt || new Date().toISOString(),
      notesAr: signalData.notesAr || signalData.reasonAr || '',
      reasonAr: signalData.reasonAr || signalData.notesAr || '',
      allowedMemberships: signalData.allowedMemberships?.length ? signalData.allowedMemberships : ['all'],
      status: signalData.status || 'published',
      viewsCount: 0,
      riskReward: signalData.riskReward || this.calculateRiskReward(signalData.entryPrice, signalData.stopLoss, targets[0]?.price),
    };

    try {
      const res = await fetch('/api/signals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
        body: JSON.stringify(formattedSignal),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.signal) {
          this.signalsCache.unshift(data.signal);
          this.signalsCache = this.sortSignals(this.signalsCache);
          this.notifyListeners();
          return data.signal;
        }
      }
    } catch (e) {
      console.error('Error adding signal via API', e);
    }

    // Fallback sync (offline / local preview only)
    this.signalsCache.unshift(formattedSignal);
    this.signalsCache = this.sortSignals(this.signalsCache);
    this.notifyListeners();
    this.handleNotificationDispatch(formattedSignal, 'new');
    return formattedSignal;
  }

  public async updateSignal(id: string, updates: Partial<TradingSignal>): Promise<TradingSignal | null> {
    const existingIndex = this.signalsCache.findIndex((s) => s.id === id);
    if (existingIndex === -1) return null;

    const oldSignal = this.signalsCache[existingIndex];
    const updatedSignal: TradingSignal = {
      ...oldSignal,
      ...updates,
      id,
      updatedAt: new Date().toISOString(),
    };

    try {
      const res = await fetch(`/api/signals/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
        body: JSON.stringify(updatedSignal),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.signal) {
          this.signalsCache[existingIndex] = data.signal;
          this.signalsCache = this.sortSignals(this.signalsCache);
          this.notifyListeners();
          return data.signal;
        }
      }
    } catch (e) {
      console.error('Error updating signal via API', e);
    }

    // Fallback sync
    this.signalsCache[existingIndex] = updatedSignal;
    this.signalsCache = this.sortSignals(this.signalsCache);
    this.notifyListeners();
    this.handleNotificationDispatch(updatedSignal, 'update', oldSignal);
    return updatedSignal;
  }

  public async deleteSignal(id: string): Promise<boolean> {
    const initialLength = this.signalsCache.length;
    this.signalsCache = this.signalsCache.filter((s) => s.id !== id);
    this.notifyListeners();

    try {
      const res = await fetch(`/api/signals/${id}`, {
        method: 'DELETE',
        headers: { ...authService.getAuthHeaders() },
      });
      if (res.ok) {
        const data = await res.json();
        return data.success;
      }
    } catch (e) {
      console.error('Error deleting signal via API', e);
    }

    return this.signalsCache.length < initialLength;
  }

  // Handle Notifications Dispatch based on allowedMemberships
  private handleNotificationDispatch(signal: TradingSignal, actionType: 'new' | 'update', oldSignal?: TradingSignal) {
    if (!signal.sendNotification && actionType === 'new') return;
    pushNotificationService.sendSignalNotification(signal, actionType);
  }

  public getStatusLabelAr(status: SignalStatus): string {
    switch (status) {
      case 'draft': return 'مسودة';
      case 'published': return 'منشورة';
      case 'active': return 'نشطة';
      case 'closed': return 'مغلقة';
      case 'closed_won': return 'رابحة';
      case 'closed_lost': return 'خاسرة';
      case 'cancelled': return 'ملغاة';
      case 'stopped': return 'وقف الخسارة';
      case 'expired': return 'منتهية';
      case 'tp1_hit': return 'الهدف 1 محقق';
      case 'tp2_hit': return 'الهدف 2 محقق';
      case 'tp3_hit': return 'الهدف 3 محقق';
      case 'tp4_hit': return 'الهدف 4 محقق';
      case 'tp5_hit': return 'الهدف 5 محقق';
      case 'tp6_hit': return 'الهدف 6 محقق';
      case 'sl_hit': return 'وقف الخسارة';
      default: return 'قيد التنفيذ';
    }
  }

  public calculateRiskReward(entry: number, sl: number, tp?: number): string {
    if (!entry || !sl || !tp) return '';
    const risk = Math.abs(entry - sl);
    const reward = Math.abs(tp - entry);
    if (risk === 0) return '';
    const ratio = (reward / risk).toFixed(1);
    return `1:${ratio}`;
  }

  private sortSignals(signals: TradingSignal[]): TradingSignal[] {
    return [...signals].sort((a, b) => {
      // Pinned signals come first
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      // Then newest date first
      const dateA = new Date(a.createdAt).getTime() || 0;
      const dateB = new Date(b.createdAt).getTime() || 0;
      return dateB - dateA;
    });
  }

  public canUserAccessSignal(userRoleOrTier?: string | null, allowedMemberships: (MembershipTier | string)[] = ['all']): boolean {
    // 1. Check logged in user FIRST for Admin / Super Admin (Bypass all membership checks)
    try {
      const user = authService.getCurrentUser();
      if (user && authService.isAdminUser(user)) {
        return true;
      }
    } catch (e) {}

    // 2. Check parameter string for Admin / Super Admin role
    if (userRoleOrTier && authService.isAdminUser(userRoleOrTier)) {
      return true;
    }

    // 3. Unrestricted signals for all memberships
    if (!allowedMemberships || !Array.isArray(allowedMemberships) || allowedMemberships.length === 0) {
      return true;
    }

    const allowed = allowedMemberships.map((m) => String(m).toLowerCase().trim());
    if (allowed.includes('all')) {
      return true;
    }

    // 4. For regular members (Member role only), evaluate membership plan:
    let str = (userRoleOrTier || '').toLowerCase().trim();
    if (!str && typeof window !== 'undefined') {
      try {
        const user = authService.getCurrentUser();
        if (user) {
          if (authService.isAdminUser(user)) return true;
          const plan = (user.membershipPlan || '').toLowerCase();
          if (plan.includes('vip') || plan.includes('royal') || plan.includes('ملكية')) {
            str = 'vip';
          } else if (plan.includes('gold') || plan.includes('pro') || plan.includes('ذهبية')) {
            str = 'gold';
          } else {
            str = 'free';
          }
        }
      } catch (e) {
        str = 'free';
      }
    }

    if (!str) str = 'free';

    const isRoyal = str.includes('royal') || str.includes('ملكية');
    const isVip = str.includes('vip') || isRoyal;
    const isGold = str.includes('gold') || str.includes('pro') || str.includes('ذهبية') || isVip;
    const isFree = true;

    if (allowed.includes('free') && isFree) return true;
    if (allowed.includes('gold') && isGold) return true;
    if (allowed.includes('vip') && isVip) return true;
    if (allowed.includes('royal') && isRoyal) return true;

    return false;
  }
}

// ---------------------------------------------------------------------------
// Lifecycle (10 canonical states + legacy compatibility) & Precision Helpers
// ---------------------------------------------------------------------------
export type LifecycleState =
  | 'WATCHLIST'
  | 'PUBLISHED'
  | 'ENTRY_TRIGGERED'
  | 'TP1_HIT'
  | 'TP2_HIT'
  | 'TP3_HIT'
  | 'STOP_LOSS_HIT'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'CLOSED'
  | 'NEW'
  | 'PENDING_ENTRY'
  | 'ACTIVE'
  | 'STOP_LOSS';

export const LIFECYCLE_STATES: LifecycleState[] = [
  'WATCHLIST',
  'PUBLISHED',
  'ENTRY_TRIGGERED',
  'TP1_HIT',
  'TP2_HIT',
  'TP3_HIT',
  'STOP_LOSS_HIT',
  'EXPIRED',
  'CANCELLED',
  'CLOSED',
];

const LIFECYCLE_META: Record<LifecycleState, { ar: string; en: string; cls: string }> = {
  WATCHLIST: { ar: 'قائمة المراقبة', en: 'Watchlist', cls: 'bg-[#0C0C10] text-[#8A8F99] border-white/10' },
  PUBLISHED: { ar: 'منشورة (بانتظار التفعيل)', en: 'Published', cls: 'bg-[#111115] text-[#D4D7DE] border-dashed border-white/25' },
  ENTRY_TRIGGERED: { ar: 'مفعلة (نشطة)', en: 'Entry Triggered', cls: 'bg-[#111115] text-[#D4D7DE] border-[#C9A24B]/50' },
  TP1_HIT: { ar: 'الهدف 1 محقق', en: 'TP1 Hit', cls: 'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/50' },
  TP2_HIT: { ar: 'الهدف 2 محقق', en: 'TP2 Hit', cls: 'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/50' },
  TP3_HIT: { ar: 'الهدف 3 محقق (مغلقة)', en: 'TP3 Hit', cls: 'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/50' },
  STOP_LOSS_HIT: { ar: 'وقف الخسارة (مغلقة)', en: 'Stop Loss Hit', cls: 'bg-[#111115] text-[#B0B5BF] border-white/15' },
  EXPIRED: { ar: 'منتهية الصلاحية', en: 'Expired', cls: 'bg-[#0C0C10] text-[#8A8F99] border-white/10' },
  CANCELLED: { ar: 'ملغاة', en: 'Cancelled', cls: 'bg-[#0C0C10] text-[#8A8F99] border-white/10' },
  CLOSED: { ar: 'مغلقة', en: 'Closed', cls: 'bg-[#0C0C10] text-[#8A8F99] border-white/10' },
  NEW: { ar: 'جديدة', en: 'New', cls: 'bg-[#0C0C10] text-[#8A8F99] border-white/10' },
  PENDING_ENTRY: { ar: 'بانتظار الدخول', en: 'Pending entry', cls: 'bg-[#111115] text-[#D4D7DE] border-dashed border-white/25' },
  ACTIVE: { ar: 'نشطة', en: 'Active', cls: 'bg-[#111115] text-[#D4D7DE] border-[#C9A24B]/50' },
  STOP_LOSS: { ar: 'وقف الخسارة', en: 'Stop loss', cls: 'bg-[#111115] text-[#B0B5BF] border-white/15' },
};

export function getLifecycleMeta(state?: string | null) {
  const key = String(state || '').toUpperCase() as LifecycleState;
  return LIFECYCLE_META[key] || null;
}

/** Derive lifecycle state for signals across canonical and legacy schemas. */
export function resolveLifecycleState(sig: any): LifecycleState | null {
  if (sig?.lifecycleState && LIFECYCLE_META[sig.lifecycleState as LifecycleState]) return sig.lifecycleState;
  if (sig?.lifecycleStatus && LIFECYCLE_META[sig.lifecycleStatus as LifecycleState]) return sig.lifecycleStatus;
  switch (sig?.status) {
    case 'published': return 'PUBLISHED';
    case 'pending': return 'PENDING_ENTRY';
    case 'active': return 'ENTRY_TRIGGERED';
    case 'tp1_hit': return 'TP1_HIT';
    case 'tp2_hit': return 'TP2_HIT';
    case 'tp3_hit': return 'TP3_HIT';
    case 'sl_hit': case 'stopped': case 'closed_lost': return 'STOP_LOSS_HIT';
    case 'expired': return 'EXPIRED';
    case 'cancelled': return 'CANCELLED';
    case 'closed': case 'closed_won': return 'CLOSED';
    default: return null;
  }
}

export function inferSignalPrecision(sig: any): number {
  if (typeof sig?.pricePrecision === 'number' && sig.pricePrecision >= 0 && sig.pricePrecision <= 6) {
    return sig.pricePrecision;
  }
  const sym = String(sig?.symbol || sig?.asset || '').toUpperCase();
  if (sym.includes('XRP')) return 4;
  if (sym.includes('JPY') || sym.includes('XAG')) return 3;
  if (
    sym.includes('EUR/') ||
    sym.includes('GBP/') ||
    sym.includes('AUD/') ||
    sym.includes('NZD/') ||
    sym.includes('CHF') ||
    sym.includes('CAD') ||
    /^(EURUSD|GBPUSD|AUDUSD|NZDUSD|USDCHF|USDCAD|EURGBP)$/.test(sym.replace(/[^A-Z]/g, ''))
  ) {
    return 5;
  }
  return 2;
}

export function formatSignalPrice(value: any, sig?: any): string {
  if (value === null || value === undefined || value === '' || sig?.isLockedPreview) {
    return '••••••';
  }
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  const prec = inferSignalPrecision(sig);
  return n.toFixed(prec);
}

export interface SignalHistoryStats {
  totalSignals: number;
  open: number;
  closedSignals?: number;
  closedAfterEntry: number;
  noFill: number;
  cancelledSignals?: number;
  expiredSignals?: number;
  wins: number;
  losses: number;
  breakeven?: number;
  unresolved: number;
  winRate: number | null;
  minSampleForWinRate?: number;
  isWinRateReliable?: boolean;
  winRateSampleLabelAr?: string;
  profitFactor: number | null;
  profitFactorNote: string | null;
  totalR: number;
  netTotalRAfterCosts?: number;
  avgCostDragR?: number;
  avgR: number | null;
  avgRewardToRisk?: number | null;
  avgTradeDurationMinutes?: number | null;
  maxDrawdownR?: number;
  tpHits: { tp1: number; tp2: number; tp3: number };
  scalpingCount?: number;
  swingCount?: number;
  byTradingStyle?: Record<string, any>;
  byAsset: Record<string, { total: number; wins: number; losses: number; breakeven?: number; unresolved?: number; r: number; netR?: number; winRate?: number | null }>;
  byStrategy?: Record<string, { total: number; wins: number; losses: number; breakeven?: number; unresolved?: number; r: number; netR?: number; winRate: number | null }>;
  byTimeframe?: Record<string, { total: number; wins: number; losses: number; breakeven?: number; unresolved?: number; r: number; netR?: number; winRate: number | null }>;
  dailyPublishedSeries?: Array<{ date: string; total: number; scalping: number; swing: number }>;
  methodology: string;
}

export interface SignalHistoryResponse {
  success: boolean;
  stats: SignalHistoryStats;
  filteredStats: SignalHistoryStats;
  total: number;
  ledger: any[];
}

const jsonHeaders = () => ({ 'Content-Type': 'application/json', ...authService.getAuthHeaders() });

export const autoSignalsApi = {
  async history(filters: Record<string, string | number | undefined> = {}): Promise<SignalHistoryResponse | null> {
    try {
      const qs = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => { if (v !== undefined && v !== '' && v !== 'all') qs.set(k, String(v)); });
      const res = await fetch(`/api/signals/history?${qs.toString()}`, { headers: authService.getAuthHeaders() });
      if (!res.ok) return null;
      const data = await res.json();
      return data?.success ? data : null;
    } catch { return null; }
  },
  async status(): Promise<any | null> {
    try {
      const res = await fetch('/api/signals/auto-status');
      if (!res.ok) return null;
      const data = await res.json();
      return data?.success ? data : null;
    } catch { return null; }
  },
  async markets(): Promise<any | null> {
    try {
      const res = await fetch('/api/signals/markets');
      if (!res.ok) return null;
      const data = await res.json();
      return data?.success ? data : null;
    } catch { return null; }
  },
  async controlCenter(): Promise<any | null> {
    try {
      const res = await fetch('/api/signals/admin/control-center', { headers: authService.getAuthHeaders() });
      if (!res.ok) return null;
      const data = await res.json();
      return data?.success ? data : null;
    } catch { return null; }
  },
  async scanNow(assets?: string[], styles?: string[]): Promise<any> {
    const res = await fetch('/api/signals/auto-scan', { method: 'POST', headers: jsonHeaders(), body: JSON.stringify({ assets, styles }) });
    return res.json().catch(() => ({ success: false, error: 'invalid_response' }));
  },
  async setConfig(patch: Record<string, any>): Promise<any> {
    const res = await fetch('/api/signals/auto-config', { method: 'POST', headers: jsonHeaders(), body: JSON.stringify(patch) });
    return res.json().catch(() => ({ success: false }));
  },
  async setLifecycle(id: string, state: 'CANCELLED' | 'EXPIRED' | 'CLOSED', reason?: string): Promise<any> {
    const res = await fetch(`/api/signals/${encodeURIComponent(id)}/lifecycle`, {
      method: 'PATCH', headers: jsonHeaders(), body: JSON.stringify({ state, reason }),
    });
    return res.json().catch(() => ({ success: false }));
  },
};

// ---------------------------------------------------------------------------
// Unified Notification Hub API (14 types) - shared by admin, dashboard and drawer
// ---------------------------------------------------------------------------
export interface HubTypeInfo {
  type: string;
  category: 'signals' | 'market' | 'system' | 'account';
  labelAr: string;
  labelEn: string;
  mandatory: boolean;
  defaultOptIn: boolean;
  enabled?: boolean;
  explicit?: boolean;
}

export const notificationHubApi = {
  async preferences(): Promise<{ types: HubTypeInfo[]; channels: { in_app: boolean; web_push: boolean; mobile_push?: boolean }; quietHours?: { enabled: boolean; startHour: number; endHour: number }; readiness: any } | null> {
    try {
      const res = await fetch('/api/notifications/preferences', { headers: authService.getAuthHeaders() });
      if (!res.ok) return null;
      const d = await res.json();
      return d?.success ? d : null;
    } catch { return null; }
  },
  async savePreferences(body: {
    types?: Record<string, boolean>;
    channels?: { in_app?: boolean; web_push?: boolean; mobile_push?: boolean };
    quietHours?: { enabled: boolean; startHour: number; endHour: number };
  }): Promise<any> {
    const res = await fetch('/api/notifications/preferences', { method: 'PUT', headers: jsonHeaders(), body: JSON.stringify(body) });
    return res.json().catch(() => ({ success: false }));
  },
  async vapidPublicKey(): Promise<{ success: boolean; publicKey?: string; keySource?: string } | null> {
    try {
      const res = await fetch('/api/notifications/push/vapid-public-key');
      return res.ok ? await res.json() : null;
    } catch { return null; }
  },
  async subscribeWebPush(subscription: any): Promise<{ success: boolean; subscriber?: any; error?: string }> {
    try {
      const res = await fetch('/api/notifications/push/subscribe', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(subscription),
      });
      return await res.json();
    } catch (e: any) {
      return { success: false, error: e?.message || 'network_error' };
    }
  },
  async unsubscribeWebPush(endpoint: string): Promise<{ success: boolean }> {
    try {
      const res = await fetch('/api/notifications/push/unsubscribe', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ endpoint }),
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },
  async registerFcmToken(
    token: string,
    platform: 'android' | 'ios' | 'web' = 'android',
    deviceId?: string,
    appVersion?: string
  ): Promise<{ success: boolean; device?: any }> {
    try {
      const res = await fetch('/api/notifications/fcm/register', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ token, platform, ...(deviceId ? { deviceId } : {}), ...(appVersion ? { appVersion } : {}) }),
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },
  async unregisterFcmToken(token: string, deviceId?: string): Promise<{ success: boolean }> {
    try {
      const res = await fetch('/api/notifications/fcm/unregister', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ token, ...(deviceId ? { deviceId } : {}) }),
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },
  async detachFcmUser(token?: string, deviceId?: string): Promise<{ success: boolean; detached?: number }> {
    try {
      const res = await fetch('/api/notifications/fcm/detach-user', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ ...(token ? { token } : {}), ...(deviceId ? { deviceId } : {}) }),
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },
  async inbox(): Promise<{ items: any[]; unread: number } | null> {
    try {
      const res = await fetch('/api/notifications/hub/inbox', { headers: authService.getAuthHeaders() });
      if (!res.ok) return null;
      const d = await res.json();
      return d?.success ? d : null;
    } catch { return null; }
  },
  async markInboxRead(ids?: string[]): Promise<void> {
    try {
      await fetch('/api/notifications/hub/inbox/read', { method: 'POST', headers: jsonHeaders(), body: JSON.stringify({ ids }) });
    } catch { /* ignore */ }
  },
  async readiness(): Promise<any | null> {
    try {
      const res = await fetch('/api/push/readiness', { headers: authService.getAuthHeaders() });
      return res.ok ? await res.json() : null;
    } catch { return null; }
  },
  async send(payload: Record<string, any>): Promise<any> {
    const res = await fetch('/api/notifications/hub/send', { method: 'POST', headers: jsonHeaders(), body: JSON.stringify(payload) });
    return res.json().catch(() => ({ success: false, error: 'invalid_response' }));
  },
  async logs(filters: Record<string, string> = {}): Promise<any[]> {
    try {
      const qs = new URLSearchParams(filters).toString();
      const res = await fetch(`/api/notifications/hub/logs?${qs}`, { headers: authService.getAuthHeaders() });
      const d = res.ok ? await res.json() : null;
      return d?.logs || [];
    } catch { return []; }
  },
  async stats(): Promise<any | null> {
    try {
      const res = await fetch('/api/notifications/hub/stats', { headers: authService.getAuthHeaders() });
      return res.ok ? await res.json() : null;
    } catch { return null; }
  },
  async queue(): Promise<any[]> {
    try {
      const res = await fetch('/api/notifications/hub/queue', { headers: authService.getAuthHeaders() });
      const d = res.ok ? await res.json() : null;
      return d?.queue || [];
    } catch { return []; }
  },
  async cancelQueued(id: string): Promise<boolean> {
    try {
      const res = await fetch(`/api/notifications/hub/queue/${encodeURIComponent(id)}`, { method: 'DELETE', headers: authService.getAuthHeaders() });
      return res.ok;
    } catch { return false; }
  },
  async testSelf(payload: { title?: string; body?: string; link?: string } = {}): Promise<any> {
    try {
      const res = await fetch('/api/notifications/hub/test-self', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch {
      return { success: false, error: 'network_error' };
    }
  },
  async devices(): Promise<{ success: boolean; totalActive: number; devices: any[] } | null> {
    try {
      const res = await fetch('/api/notifications/hub/devices', { headers: authService.getAuthHeaders() });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  },
  async testDevice(payload: {
    deviceTokenId?: string;
    token?: string;
    title?: string;
    body?: string;
    image?: string;
    link?: string;
  }): Promise<any> {
    try {
      const res = await fetch('/api/notifications/hub/test-device', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch {
      return { success: false, error: 'network_error' };
    }
  },
  async validateFcm(token?: string): Promise<any> {
    try {
      const res = await fetch('/api/notifications/hub/fcm/validate', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(token ? { token } : {}),
      });
      return await res.json();
    } catch {
      return { success: false, error: 'network_error' };
    }
  },
  async storageHealth(): Promise<any | null> {
    try {
      const res = await fetch('/api/notifications/hub/storage-health', { headers: authService.getAuthHeaders() });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  },
  async storageBackup(): Promise<any> {
    try {
      const res = await fetch('/api/notifications/hub/storage-backup', {
        method: 'POST',
        headers: jsonHeaders(),
      });
      return await res.json();
    } catch {
      return { success: false, error: 'network_error' };
    }
  },
  async subscribers(params: { q?: string; status?: string } = {}): Promise<any | null> {
    try {
      const qs = new URLSearchParams();
      if (params.q) qs.set('q', params.q);
      if (params.status) qs.set('status', params.status);
      const res = await fetch(`/api/notifications/hub/subscribers?${qs.toString()}`, {
        headers: authService.getAuthHeaders(),
      });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  },
  async revokeSubscriber(kind: 'web_push' | 'fcm', id: string): Promise<boolean> {
    try {
      const res = await fetch(`/api/notifications/hub/subscribers/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authService.getAuthHeaders(),
      });
      return res.ok;
    } catch {
      return false;
    }
  },
  async pruneExpiredSubscribers(): Promise<{ success: boolean; removedWebPush?: number; removedFcm?: number }> {
    try {
      const res = await fetch('/api/notifications/hub/subscribers/prune-expired', {
        method: 'POST',
        headers: jsonHeaders(),
      });
      return res.ok ? await res.json() : { success: false };
    } catch {
      return { success: false };
    }
  },
  async searchUsers(q: string = ''): Promise<any[]> {
    try {
      const qs = new URLSearchParams({ q, limit: '25' }).toString();
      const res = await fetch(`/api/notifications/hub/users-search?${qs}`, {
        headers: authService.getAuthHeaders(),
      });
      const d = res.ok ? await res.json() : null;
      return d?.users || [];
    } catch {
      return [];
    }
  },
  async campaigns(filters: { status?: string; type?: string } = {}): Promise<{ total: number; campaigns: any[] } | null> {
    try {
      const qs = new URLSearchParams();
      if (filters.status) qs.set('status', filters.status);
      if (filters.type) qs.set('type', filters.type);
      const res = await fetch(`/api/notifications/hub/campaigns?${qs.toString()}`, {
        headers: authService.getAuthHeaders(),
      });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  },
  async retryFailedCampaign(campaignId: string): Promise<any> {
    try {
      const res = await fetch(`/api/notifications/hub/campaigns/${encodeURIComponent(campaignId)}/retry-failed`, {
        method: 'POST',
        headers: jsonHeaders(),
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },
  async cancelCampaign(campaignId: string): Promise<any> {
    try {
      const res = await fetch(`/api/notifications/hub/campaigns/${encodeURIComponent(campaignId)}/cancel`, {
        method: 'POST',
        headers: jsonHeaders(),
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },
  async goldAlertSchedule(): Promise<any | null> {
    try {
      const res = await fetch('/api/notifications/hub/gold-alert-schedule', {
        headers: authService.getAuthHeaders(),
      });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  },
  async updateGoldAlertSchedule(patch: {
    enabled?: boolean;
    intervalMinutes?: number;
    enabledTypes?: Partial<Record<'GOLD_PRICE_45M_ALERT' | 'SIGNAL_NEW' | 'ARTICLE_PUBLISHED' | 'SYSTEM_ANNOUNCEMENT' | 'SIGNAL_UPDATES', boolean>>;
  }): Promise<any> {
    try {
      const res = await fetch('/api/notifications/hub/gold-alert-schedule', {
        method: 'PUT',
        headers: jsonHeaders(),
        body: JSON.stringify(patch),
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },
  async runGoldAlertNow(): Promise<any> {
    try {
      const res = await fetch('/api/notifications/hub/gold-alert-schedule/run-now', {
        method: 'POST',
        headers: jsonHeaders(),
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },
  async trackEvent(payload: { event: 'delivered' | 'opened'; campaignId?: string; notificationId?: string; channel?: 'in_app' | 'web_push' | 'mobile_push' }): Promise<void> {
    try {
      await fetch('/api/notifications/hub/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch { /* non-blocking */ }
  },
  async adminArticles(): Promise<{ success: boolean; autoArticleNotificationsEnabled?: boolean; articles?: any[] } | null> {
    try {
      const res = await fetch('/api/notifications/hub/admin/articles', {
        headers: authService.getAuthHeaders(),
      });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  },
  async estimateArticlePush(
    articleId: string,
    audienceMode: 'both' | 'app_only' | 'web_only' = 'both'
  ): Promise<{ success: boolean; estimate?: any } | null> {
    try {
      const qs = new URLSearchParams({ audienceMode }).toString();
      const res = await fetch(
        `/api/notifications/hub/admin/articles/${encodeURIComponent(articleId)}/estimate?${qs}`,
        { headers: authService.getAuthHeaders() }
      );
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  },
  async sendArticlePush(payload: {
    articleId?: string;
    slug?: string;
    title: string;
    body: string;
    audienceMode: 'both' | 'app_only' | 'web_only';
    confirmed: true;
  }): Promise<any> {
    try {
      const res = await fetch('/api/notifications/hub/admin/articles/send', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e: any) {
      return { success: false, error: e?.message || 'network_error' };
    }
  },
  async articlePushHistory(): Promise<{ success: boolean; autoArticleNotificationsEnabled?: boolean; history?: any[] } | null> {
    try {
      const res = await fetch('/api/notifications/hub/admin/articles/history', {
        headers: authService.getAuthHeaders(),
      });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  },
  async setAutoArticleNotifications(enabled: boolean): Promise<{ success: boolean; autoArticleNotificationsEnabled?: boolean }> {
    try {
      const res = await fetch('/api/notifications/hub/admin/articles/auto-toggle', {
        method: 'PUT',
        headers: jsonHeaders(),
        body: JSON.stringify({ enabled }),
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },
  async breakingDestinations(): Promise<{
    success: boolean;
    defaultDestination?: string;
    destinations?: any[];
    audiences?: string[];
    readiness?: any;
  } | null> {
    try {
      const res = await fetch('/api/notifications/hub/admin/breaking/destinations', {
        headers: authService.getAuthHeaders(),
      });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  },
  async breakingEstimate(payload: {
    audience: string;
    audienceMode: 'both' | 'app_only' | 'web_only';
    uids?: string[];
    includeInApp?: boolean;
  }): Promise<{ success: boolean; estimate?: any } | null> {
    try {
      const res = await fetch('/api/notifications/hub/admin/breaking/estimate', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(payload),
      });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  },
  async breakingSend(payload: {
    title: string;
    body?: string;
    destination: string;
    audience: string;
    audienceMode: 'both' | 'app_only' | 'web_only';
    uids?: string[];
    includeInApp?: boolean;
    scheduledAt?: string;
    mirrorToGlobalFeed?: boolean;
    confirmed: true;
  }): Promise<any> {
    try {
      const res = await fetch('/api/notifications/hub/admin/breaking/send', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (e: any) {
      return { success: false, deliverySucceeded: false, error: e?.message || 'network_error' };
    }
  },
  async breakingHistory(): Promise<{ success: boolean; totals?: any; history?: any[] } | null> {
    try {
      const res = await fetch('/api/notifications/hub/admin/breaking/history', {
        headers: authService.getAuthHeaders(),
      });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  },
  async breakingCancelScheduled(campaignId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch(
        `/api/notifications/hub/admin/breaking/scheduled/${encodeURIComponent(campaignId)}`,
        {
          method: 'DELETE',
          headers: authService.getAuthHeaders(),
        }
      );
      return await res.json();
    } catch (e: any) {
      return { success: false, error: e?.message || 'network_error' };
    }
  },
};
export const signalsService = new SignalsService();
