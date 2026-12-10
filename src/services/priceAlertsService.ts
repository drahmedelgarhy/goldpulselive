import { MarketsCmsService, PriceAlert } from './marketsCms';
import { getFirebaseAuth } from './firebaseClient';
import { pushNotificationService } from './pushNotificationService';
import { authService } from './authService';
import { resolveApiUrl } from './capacitorRuntimeBridge';

export interface SmartPriceAlert extends PriceAlert {
  assetName?: string;
  countrySlug?: string;
  karat?: string;
  currency?: string;
  conditionType?: 'above' | 'below' | 'pct_change';
  percentDelta?: number;
  baselinePrice?: number;
  cooldownMinutes?: number;
  lastTriggeredAt?: number;
  channels?: ('in_app' | 'web_push' | 'email')[];
  triggeredCount?: number;
}

const SMART_META_KEY = 'goldprice_smart_alert_meta_v1';
const TRIGGER_HISTORY_KEY = 'goldprice_alert_trigger_history_v1';

interface AlertMetaMap {
  [id: string]: Omit<SmartPriceAlert, keyof PriceAlert>;
}

export interface AlertTriggerEvent {
  id: string;
  alertId: string;
  symbol: string;
  title: string;
  message: string;
  price: number;
  currency: string;
  triggeredAt: string;
}

class PriceAlertsService {
  private listeners = new Set<() => void>();

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify() {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore listener failure
      }
    });
  }

  private getMetaMap(): AlertMetaMap {
    if (typeof window === 'undefined') return {};
    try {
      const raw = localStorage.getItem(SMART_META_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  private saveMetaMap(map: AlertMetaMap) {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(SMART_META_KEY, JSON.stringify(map));
    } catch {
      // ignore storage quota errors
    }
  }

  public getAlerts(): SmartPriceAlert[] {
    const base = MarketsCmsService.getPriceAlerts();
    const meta = this.getMetaMap();
    return base.map((item) => ({
      ...item,
      ...(meta[item.id] || {}),
      conditionType: meta[item.id]?.conditionType || item.condition,
      currency: meta[item.id]?.currency || 'USD',
      cooldownMinutes: meta[item.id]?.cooldownMinutes ?? 60,
      channels: meta[item.id]?.channels || ['in_app', 'web_push'],
    }));
  }

  public getTriggerHistory(): AlertTriggerEvent[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(TRIGGER_HISTORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  public async createAlert(input: {
    assetId: string;
    symbol: string;
    assetName?: string;
    targetPrice: number;
    condition: 'above' | 'below' | 'pct_change';
    percentDelta?: number;
    baselinePrice?: number;
    countrySlug?: string;
    karat?: string;
    currency?: string;
    cooldownMinutes?: number;
    channels?: ('in_app' | 'web_push' | 'email')[];
    note?: string;
  }): Promise<SmartPriceAlert> {
    const baseCondition: 'above' | 'below' = input.condition === 'below' ? 'below' : 'above';
    const list = MarketsCmsService.addPriceAlert({
      assetId: input.assetId,
      symbol: input.symbol,
      targetPrice: input.targetPrice,
      condition: baseCondition,
      note: input.note,
    });
    const created = list[0];

    const meta = this.getMetaMap();
    meta[created.id] = {
      assetName: input.assetName,
      countrySlug: input.countrySlug,
      karat: input.karat,
      currency: input.currency || 'USD',
      conditionType: input.condition,
      percentDelta: input.percentDelta,
      baselinePrice: input.baselinePrice,
      cooldownMinutes: input.cooldownMinutes ?? 60,
      channels: input.channels || ['in_app', 'web_push'],
      triggeredCount: 0,
    };
    this.saveMetaMap(meta);

    // Sync to server SQLite WAL when authenticated
    if (authService.isLoggedIn() && authService.getAuthToken()) {
      try {
        await fetch(resolveApiUrl('/api/user/alerts'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
          body: JSON.stringify({
            ...created,
            ...meta[created.id],
            assetId: created.symbol,
            isActive: true,
            isTriggered: false,
          }),
        });
      } catch {
        // graceful offline fallback
      }
    }

    // Sync to Firestore when Firebase Auth user is signed in
    const fbUid = getFirebaseAuth()?.currentUser?.uid;
    if (fbUid) {
      try {
        const { firestoreDataService } = await import('./firestoreDataService');
        await firestoreDataService.upsertPriceAlert({
          id: created.id,
          symbol: created.symbol,
          assetName: input.assetName || created.symbol,
          countrySlug: input.countrySlug,
          karat: input.karat,
          condition: baseCondition,
          targetPrice: created.targetPrice,
          currency: input.currency || 'USD',
          channels: input.channels || ['in_app', 'web_push'],
          active: true,
          triggered: false,
          triggeredAt: null,
          lastNotifiedAt: null,
        });
      } catch {
        // Keep graceful local persistence if Firestore API is disabled
      }
    }

    this.notify();
    return { ...created, ...meta[created.id] };
  }

  public async deleteAlert(id: string): Promise<void> {
    MarketsCmsService.deletePriceAlert(id);
    const meta = this.getMetaMap();
    delete meta[id];
    this.saveMetaMap(meta);

    if (authService.isLoggedIn() && authService.getAuthToken()) {
      try {
        await fetch(resolveApiUrl(`/api/user/alerts/${encodeURIComponent(id)}`), {
          method: 'DELETE',
          headers: { ...authService.getAuthHeaders() },
        });
      } catch {
        // graceful offline fallback
      }
    }

    const fbUid = getFirebaseAuth()?.currentUser?.uid;
    if (fbUid) {
      try {
        const { firestoreDataService } = await import('./firestoreDataService');
        await firestoreDataService.deleteOwnedDoc('priceAlerts', id, 'goldpulse_price_alerts');
      } catch {
        // ignore Firestore API disabled
      }
    }
    this.notify();
  }

  public clearLocalCacheOnLogout(): void {
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem(SMART_META_KEY);
        localStorage.removeItem(TRIGGER_HISTORY_KEY);
        localStorage.removeItem('goldpulse_price_alerts');
        localStorage.removeItem('goldprice_cms_alerts');
      }
    } catch {
      // ignore
    }
    this.notify();
  }

  /**
   * Strictly evaluates active price alerts ONLY against verified live ticks (`dataStatus === 'live'`).
   * Never triggers alerts from cached or stale fallback values, and enforces cooldown deduplication.
   */
  public async evaluateLivePrices(quotes: {
    symbol: string;
    price: number;
    dataStatus?: 'live' | 'delayed' | 'stale' | 'cached';
    currency?: string;
    countrySlug?: string;
    karat?: string;
  }[]): Promise<AlertTriggerEvent[]> {
    const alerts = this.getAlerts().filter((a) => a.active);
    if (!alerts.length) return [];

    const nowMs = Date.now();
    const meta = this.getMetaMap();
    const fired: AlertTriggerEvent[] = [];

    for (const alert of alerts) {
      const match = quotes.find((q) => {
        if (q.symbol !== alert.symbol) return false;
        if (alert.countrySlug && q.countrySlug !== alert.countrySlug) return false;
        if (alert.karat && q.karat !== alert.karat) return false;
        return true;
      });

      // Strict live-data gate: never trigger alerts on cached/stale feeds
      if (
        !match ||
        match.dataStatus !== 'live' ||
        !Number.isFinite(match.price) ||
        (match.symbol !== 'SAGHA-FAIR-GAP-EGP' && match.price <= 0)
      ) {
        continue;
      }

      const cooldownMs = Math.max(5, alert.cooldownMinutes ?? 60) * 60 * 1000;
      if (alert.lastTriggeredAt && nowMs - alert.lastTriggeredAt < cooldownMs) {
        continue;
      }

      let triggered = false;
      if (alert.conditionType === 'pct_change' && alert.baselinePrice && alert.percentDelta) {
        const pctMove = Math.abs(((match.price - alert.baselinePrice) / alert.baselinePrice) * 100);
        triggered = pctMove >= Math.abs(alert.percentDelta);
      } else if (alert.condition === 'above') {
        triggered = match.price >= alert.targetPrice;
      } else if (alert.condition === 'below') {
        triggered = match.price <= alert.targetPrice;
      }

      if (!triggered) continue;

      meta[alert.id] = {
        ...(meta[alert.id] || {}),
        lastTriggeredAt: nowMs,
        triggeredCount: (meta[alert.id]?.triggeredCount || 0) + 1,
      };

      const title = `تنبيه سعر مباشر: ${alert.assetName || alert.symbol}`;
      const message =
        alert.conditionType === 'pct_change'
          ? `تحرك السعر بنسبة ${alert.percentDelta}% ليصل إلى ${match.price.toFixed(2)} ${alert.currency || 'USD'}`
          : `وصل ${alert.symbol} إلى ${match.price.toFixed(2)} ${alert.currency || 'USD'} (${alert.condition === 'above' ? 'تجاوز الهدف ↑' : 'هبط دون الهدف ↓'})`;

      const event: AlertTriggerEvent = {
        id: `trig_${nowMs}_${alert.id}`,
        alertId: alert.id,
        symbol: alert.symbol,
        title,
        message,
        price: match.price,
        currency: alert.currency || 'USD',
        triggeredAt: new Date(nowMs).toISOString(),
      };
      fired.push(event);

      // Browser Web Push when granted
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(title, { body: message, icon: '/icon-192.png' });
        } catch {
          // ignore
        }
      }

      // Notify server notification log & push endpoint (best-effort)
      try {
        void fetch('/api/alerts/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(event),
        });
      } catch {
        // ignore network errors
      }

      const fbUid = getFirebaseAuth()?.currentUser?.uid;
      if (fbUid) {
        try {
          const { firestoreDataService } = await import('./firestoreDataService');
          await firestoreDataService.createNotification({
            id: event.id,
            type: 'price_alert',
            title,
            message,
            read: false,
            symbol: alert.symbol,
            countrySlug: alert.countrySlug,
          });
        } catch {
          // ignore Firestore API disabled
        }
      }
    }

    if (fired.length > 0) {
      this.saveMetaMap(meta);
      const history = [...fired, ...this.getTriggerHistory()].slice(0, 50);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(TRIGGER_HISTORY_KEY, JSON.stringify(history));
        } catch {
          // ignore
        }
      }
      this.notify();
    }

    return fired;
  }

  public async ensureWebPushPermission(): Promise<boolean> {
    return pushNotificationService.requestWebNotificationPermission();
  }
}

export const priceAlertsService = new PriceAlertsService();
