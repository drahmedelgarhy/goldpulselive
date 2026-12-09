import { TradingSignal, MembershipTier } from '../types';
import { systemNotificationService } from './systemNotificationService';
import { notificationHubApi } from './signalsService';
import {
  extractDestinationFromNotificationPayload,
  sanitizeNotificationDestination,
} from '../utils/notificationDestinations';
import { capturePendingPushArticleAttribution } from './articleAnalyticsTracker';

export interface PushNotificationPayload {
  title: string;
  body: string;
  type: 'signal' | 'system' | 'membership';
  targetId?: string;
  allowedMemberships?: MembershipTier[];
  data?: Record<string, any>;
  icon?: string;
  badge?: string;
  sound?: string;
}

export interface DeviceTokenRegistration {
  userId: string;
  fcmToken: string;
  platform: 'web' | 'android' | 'ios';
  updatedAt: string;
}

const DEVICE_TOKENS_KEY = 'goldpulse_fcm_device_tokens';
const INSTALLATION_DEVICE_ID_KEY = 'goldprice_installation_device_id';
const LAST_FCM_TOKEN_KEY = 'goldprice_last_fcm_token';

function getOrCreateInstallationDeviceId(): string {
  try {
    const existing = localStorage.getItem(INSTALLATION_DEVICE_ID_KEY);
    if (existing && existing.trim().length >= 8) return existing.trim();
    const created = `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(INSTALLATION_DEVICE_ID_KEY, created);
    return created;
  } catch {
    return `dev_mem_${Date.now()}`;
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

class PushNotificationService {
  private isSupported: boolean;

  constructor() {
    this.isSupported = typeof window !== 'undefined' && 'Notification' in window;
  }

  /**
   * Request Web Push Notification Permission from user's browser
   */
  public async requestWebNotificationPermission(): Promise<boolean> {
    if (!this.isSupported) {
      console.warn('Browser does not support desktop notifications.');
      return false;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        // Automatically attempt W3C Web Push registration with Notification Hub
        await this.subscribeBrowserToWebPush();
        return true;
      }
      return false;
    } catch (e) {
      console.error('Error requesting notification permission:', e);
      return false;
    }
  }

  /**
   * Check if browser notifications are currently granted
   */
  public isPermissionGranted(): boolean {
    return this.isSupported && Notification.permission === 'granted';
  }

  /**
   * Subscribes browser to real RFC 8291 Web Push using server VAPID key
   */
  public async subscribeBrowserToWebPush(): Promise<{ success: boolean; error?: string; subscription?: any }> {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      return { success: false, error: 'push_unsupported' };
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        return { success: false, error: 'permission_denied' };
      }

      const vapidRes = await notificationHubApi.vapidPublicKey();
      if (!vapidRes?.success || !vapidRes.publicKey) {
        return { success: false, error: 'vapid_key_unavailable' };
      }

      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      const applicationServerKey = urlBase64ToUint8Array(vapidRes.publicKey);
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        });
      }

      const subJson = sub.toJSON();
      const syncResult = await notificationHubApi.subscribeWebPush(subJson);
      if (!syncResult?.success) {
        return { success: false, error: syncResult?.error || 'subscription_sync_failed' };
      }

      return { success: true, subscription: subJson };
    } catch (err: any) {
      console.error('[pushNotificationService] Web Push subscription failed:', err);
      return { success: false, error: err?.message || 'subscription_error' };
    }
  }

  /**
   * Silently syncs an already-permitted browser's real W3C Web Push (VAPID) subscription
   * without ever prompting users who haven't granted notification permission.
   */
  public async ensureWebPushSubscriptionIfGranted(): Promise<{ success: boolean; reason?: string }> {
    if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
      return { success: false, reason: 'not_granted' };
    }
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      return { success: false, reason: 'push_unsupported' };
    }
    try {
      const syncedKey = 'gp_web_push_vapid_synced_v1';
      if (sessionStorage.getItem(syncedKey) === '1') {
        return { success: true, reason: 'already_synced_session' };
      }
      const res = await this.subscribeBrowserToWebPush();
      if (res.success) {
        try {
          sessionStorage.setItem(syncedKey, '1');
        } catch {}
      }
      return { success: res.success, reason: res.error };
    } catch (e: any) {
      return { success: false, reason: e?.message || 'sync_error' };
    }
  }

  /**
   * Unsubscribes browser from Web Push and updates server store cleanly
   */
  public async unsubscribeBrowserWebPush(): Promise<{ success: boolean; error?: string }> {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return { success: false, error: 'sw_unsupported' };
    }
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe().catch(() => {});
        await notificationHubApi.unsubscribeWebPush(endpoint);
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'unsubscribe_failed' };
    }
  }

  private nativeListenersAttached = false;
  private activeNativeFcmToken: string | null = null;
  private onTapCallback?: (link: string) => void;
  private pendingTapDestination: string | null = null;
  private pendingRegistrationResolve:
    | ((res: { success: boolean; token?: string; platform?: string; reason?: string }) => void)
    | null = null;

  private static readonly PENDING_TAP_STORAGE_KEY = 'gp_pending_push_tap_dest_v1';

  public normalizeDeepLink(raw: unknown): string {
    return sanitizeNotificationDestination(raw);
  }

  public queuePendingTapDestination(raw: unknown): string {
    const clean = sanitizeNotificationDestination(raw);
    this.pendingTapDestination = clean;
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(PushNotificationService.PENDING_TAP_STORAGE_KEY, clean);
      }
    } catch {}
    return clean;
  }

  public consumePendingTapDestination(): string | null {
    let found = this.pendingTapDestination;
    this.pendingTapDestination = null;

    if (!found && typeof window !== 'undefined') {
      const nativePending = (window as any).__GP_PENDING_PUSH_NAV__;
      if (typeof nativePending === 'string' && nativePending.trim()) {
        found = nativePending;
        try {
          delete (window as any).__GP_PENDING_PUSH_NAV__;
        } catch {
          (window as any).__GP_PENDING_PUSH_NAV__ = null;
        }
      }
    }

    if (!found) {
      try {
        if (typeof sessionStorage !== 'undefined') {
          const stored = sessionStorage.getItem(PushNotificationService.PENDING_TAP_STORAGE_KEY);
          if (stored && stored.trim()) {
            found = stored;
          }
          sessionStorage.removeItem(PushNotificationService.PENDING_TAP_STORAGE_KEY);
        }
      } catch {}
    } else {
      try {
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.removeItem(PushNotificationService.PENDING_TAP_STORAGE_KEY);
        }
      } catch {}
    }

    return found ? sanitizeNotificationDestination(found) : null;
  }

  /**
   * Handles a notification tap payload safely in Foreground, Background, or Terminated cold-start states.
   * Always sanitizes the destination (defaults to '/' App Homepage) and never requires an articleId.
   */
  public handleIncomingNotificationTapPayload(payload: any): string {
    const cleanLink = extractDestinationFromNotificationPayload(payload);
    const campaignId =
      payload?.campaignId ||
      payload?.data?.campaignId ||
      payload?.notification?.data?.campaignId ||
      null;
    if (campaignId) {
      capturePendingPushArticleAttribution(String(campaignId), cleanLink);
    }
    if (this.onTapCallback) {
      this.onTapCallback(cleanLink);
    } else {
      this.queuePendingTapDestination(cleanLink);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', cleanLink);
        window.dispatchEvent(new CustomEvent('gp-native-push-tap', { detail: { link: cleanLink, campaignId } }));
      }
    }
    return cleanLink;
  }

  /**
   * Registers native mobile push notifications via @capacitor/push-notifications on Android/iOS
   * for ALL installed app users (both guests and logged-in accounts), handles FCM token refresh,
   * syncs OS-level permission revocation, and opens GoldPulse Live directly on notification tap.
   */
  public async registerNativeCapacitorPushIfAvailable(
    onNotificationTap?: (link: string) => void
  ): Promise<{ success: boolean; token?: string; platform?: string; reason?: string }> {
    if (onNotificationTap) {
      this.onTapCallback = onNotificationTap;
      const pending = this.consumePendingTapDestination();
      if (pending) {
        onNotificationTap(pending);
      }
    }
    if (typeof window === 'undefined') {
      return { success: false, reason: 'window_undefined' };
    }

    const cap = (window as any).Capacitor;
    const isNative = typeof cap?.isNativePlatform === 'function' ? cap.isNativePlatform() : false;
    if (!isNative) {
      return { success: false, reason: 'not_native_capacitor_environment' };
    }

    let PushNotifications: any = cap?.Plugins?.PushNotifications;
    if (!PushNotifications) {
      try {
        const mod = await import('@capacitor/push-notifications');
        PushNotifications = mod.PushNotifications;
      } catch {
        return { success: false, reason: 'push_plugin_not_available' };
      }
    }

    if (!PushNotifications) {
      return { success: false, reason: 'push_plugin_not_available' };
    }

    const deviceId = getOrCreateInstallationDeviceId();
    const platform: 'android' | 'ios' = cap.getPlatform?.() === 'ios' ? 'ios' : 'android';

    try {
      // Attach listeners FIRST before any async permission/register await so cold-start taps are never missed!
      if (!this.nativeListenersAttached) {
        this.nativeListenersAttached = true;

        await PushNotifications.addListener('pushNotificationReceived', (notification: any) => {
          try {
            const d = notification?.data || {};
            if (d.campaignId || d.notificationId || d.id) {
              void notificationHubApi.trackEvent({
                event: 'delivered',
                campaignId: d.campaignId,
                notificationId: d.notificationId || d.id,
                channel: 'mobile_push',
              });
            }
            const cleanLink = extractDestinationFromNotificationPayload(notification);
            const title = String(notification?.title || d.title || '').trim();
            const body = String(notification?.body || d.body || '').trim();
            if (title) {
              window.dispatchEvent(
                new CustomEvent('gp-foreground-push-received', {
                  detail: {
                    id: String(d.notificationId || d.id || `fg_${Date.now()}`),
                    campaignId: d.campaignId || null,
                    title,
                    body,
                    link: cleanLink,
                    type: String(d.type || 'SYSTEM_ANNOUNCEMENT'),
                  },
                })
              );
            }
            window.dispatchEvent(new CustomEvent('gp-signals-sse-event', { detail: notification }));
          } catch {}
        });

        await PushNotifications.addListener('pushNotificationActionPerformed', (action: any) => {
          const d = action?.notification?.data || {};
          if (d.campaignId || d.notificationId || d.id) {
            void notificationHubApi.trackEvent({
              event: 'opened',
              campaignId: d.campaignId,
              notificationId: d.notificationId || d.id,
              channel: 'mobile_push',
            });
          }
          this.handleIncomingNotificationTapPayload(action?.notification || action);
        });

        // Permanent listener: handles initial token registration AND automatic FCM token refreshes
        await PushNotifications.addListener('registration', async (tokenData: { value: string }) => {
          const tok = String(tokenData?.value || '').trim();
          if (!tok) return;
          this.activeNativeFcmToken = tok;
          try {
            localStorage.setItem(LAST_FCM_TOKEN_KEY, tok);
          } catch {}
          await notificationHubApi.registerFcmToken(tok, platform, deviceId);
          if (this.pendingRegistrationResolve) {
            const fn = this.pendingRegistrationResolve;
            this.pendingRegistrationResolve = null;
            fn({ success: true, token: tok, platform });
          }
        });

        await PushNotifications.addListener('registrationError', (err: any) => {
          if (this.pendingRegistrationResolve) {
            const fn = this.pendingRegistrationResolve;
            this.pendingRegistrationResolve = null;
            fn({ success: false, reason: err?.error || 'capacitor_registration_error' });
          }
        });
      }

      const perm = await PushNotifications.requestPermissions();
      if (perm?.receive !== 'granted') {
        // If user revoked OS notification permission after previously registering, unregister stored FCM token
        try {
          const prevTok = this.activeNativeFcmToken || localStorage.getItem(LAST_FCM_TOKEN_KEY) || '';
          if (prevTok) {
            this.activeNativeFcmToken = null;
            localStorage.removeItem(LAST_FCM_TOKEN_KEY);
            await notificationHubApi.unregisterFcmToken(prevTok, deviceId);
          }
        } catch {}
        return { success: false, reason: 'native_permission_denied' };
      }

      // If token already acquired in this session (e.g., user just logged in), re-sync immediately to link uid + deviceId
      if (this.activeNativeFcmToken) {
        await notificationHubApi.registerFcmToken(this.activeNativeFcmToken, platform, deviceId);
        return { success: true, token: this.activeNativeFcmToken, platform };
      }

      return await new Promise((resolve) => {
        let settled = false;
        let timer: number | undefined;
        const finish = (res: { success: boolean; token?: string; platform?: string; reason?: string }) => {
          if (settled) return;
          settled = true;
          if (timer !== undefined) window.clearTimeout(timer);
          if (this.pendingRegistrationResolve === finish) {
            this.pendingRegistrationResolve = null;
          }
          resolve(res);
        };
        this.pendingRegistrationResolve = finish;

        timer = window.setTimeout(() => {
          finish({ success: false, reason: 'registration_timeout' });
        }, 12000);

        Promise.resolve(PushNotifications.register())
          .then(() => {
            // registration listener resolves and clears timeout on token receipt
          })
          .catch((err: any) => {
            finish({ success: false, reason: err?.message || 'capacitor_register_error' });
          });
      });
    } catch (err: any) {
      return { success: false, reason: err?.message || 'capacitor_error' };
    }
  }

  /**
   * Explicitly disables native FCM push notifications for this device (user opt-out).
   */
  public async disableNativePushNotifications(): Promise<void> {
    const deviceId = getOrCreateInstallationDeviceId();
    const tok =
      this.activeNativeFcmToken ||
      (() => {
        try {
          return localStorage.getItem(LAST_FCM_TOKEN_KEY) || '';
        } catch {
          return '';
        }
      })();
    this.activeNativeFcmToken = null;
    try {
      localStorage.removeItem(LAST_FCM_TOKEN_KEY);
    } catch {}
    if (tok || deviceId) {
      try {
        await notificationHubApi.unregisterFcmToken(tok, deviceId);
      } catch {}
    }
  }

  /**
   * On account logout, call authenticated /api/notifications/fcm/detach-user BEFORE clearing the JWT
   * so this phone cleanly reverts to an anonymous guest device (preventing previous user's private pushes
   * AND preventing 403 device_bound_to_authenticated_account errors on next guest/account login).
   */
  public async unregisterNativePushOnLogout(): Promise<void> {
    const deviceId = getOrCreateInstallationDeviceId();
    const tok =
      this.activeNativeFcmToken ||
      (() => {
        try {
          return localStorage.getItem(LAST_FCM_TOKEN_KEY) || '';
        } catch {
          return '';
        }
      })();
    if (!tok && !deviceId) return;
    try {
      await notificationHubApi.detachFcmUser(tok || undefined, deviceId);
    } catch {}
  }

  /**
   * Register or update FCM Device Token (Production ready for Native Android/iOS integration)
   */
  public registerFcmToken(userId: string, fcmToken: string, platform: 'web' | 'android' | 'ios' = 'web'): void {
    try {
      const saved = localStorage.getItem(DEVICE_TOKENS_KEY);
      let tokens: DeviceTokenRegistration[] = saved ? JSON.parse(saved) : [];
      
      const existingIdx = tokens.findIndex((t) => t.userId === userId && t.platform === platform);
      const entry: DeviceTokenRegistration = {
        userId,
        fcmToken,
        platform,
        updatedAt: new Date().toISOString(),
      };

      if (existingIdx !== -1) {
        tokens[existingIdx] = entry;
      } else {
        tokens.push(entry);
      }

      localStorage.setItem(DEVICE_TOKENS_KEY, JSON.stringify(tokens));
      // Forward token to backend FCM registry
      notificationHubApi.registerFcmToken(fcmToken, platform).catch(() => {});
    } catch (e) {
      console.error('Failed to save FCM device token:', e);
    }
  }

  /**
   * Dispatch a Trading Signal Notification across channels:
   * 1. In-App Notification Center
   * 2. Browser Web Push Notification (if granted)
   */
  public sendSignalNotification(signal: TradingSignal, actionType: 'new' | 'update' = 'new'): { id: string; title: string; message: string } {
    const isBuy = signal.type === 'BUY';
    const actionLabel = isBuy ? 'شراء 📈' : 'بيع 📉';
    const statusLabel = this.getStatusLabelAr(signal.status);

    let title = '';
    let body = '';

    const isWon = ['closed_won', 'tp1_hit', 'tp2_hit', 'tp3_hit', 'tp4_hit', 'tp5_hit', 'tp6_hit'].includes(signal.status);
    const isLost = ['closed_lost', 'sl_hit', 'stopped'].includes(signal.status);

    if (actionType === 'new') {
      title = `تم نشر توصية جديدة على ${signal.asset} ⚡`;
      body = `توصية ${actionLabel} - سعر الدخول: ${signal.entryPrice} | الوقف: ${signal.stopLoss} | درجة الثقة: ${signal.confidenceScore || 90}%`;
    } else if (isWon) {
      title = `🏆 صفقة رابحة! ${signal.asset} (${statusLabel})`;
      body = `تم تحقيق هدف الأرباح بنجاح على توصية ${signal.asset}. تهانينا للمتداولين! 🎉`;
    } else if (isLost) {
      title = `🛑 تحديث صفقة: ${signal.asset} (${statusLabel})`;
      body = `أغلقت التوصية عند مستوى إيقاف الخسارة (${signal.stopLoss}) لحماية رأس المال.`;
    } else {
      title = `🔔 تحديث توصية: ${signal.asset} (${statusLabel})`;
      body = `حالة التوصية الحالية: ${statusLabel} | سعر الدخول: ${signal.entryPrice}`;
    }

    const payload: PushNotificationPayload = {
      title,
      body,
      type: 'signal',
      targetId: signal.id,
      allowedMemberships: signal.allowedMemberships || ['all'],
      data: {
        signalId: signal.id,
        asset: signal.asset,
        type: signal.type,
        entryPrice: signal.entryPrice,
        stopLoss: signal.stopLoss,
        status: signal.status,
        allowedMemberships: signal.allowedMemberships || ['all'],
        url: '/signals',
      },
      icon: '/icon-192.png',
      badge: '/icon-192.png',
    };

    // 1. Trigger Browser Web Push if permitted
    this.triggerBrowserWebPush(payload);

    // 2. Persist notification in Notification Center (Admin broadcast)
    systemNotificationService.sendBroadcastNotification({
      title,
      body,
      type: 'signal',
      icon: 'Zap',
      color: 'amber',
      allowedMemberships: signal.allowedMemberships || ['all'],
      link: '/signals',
      createdBy: 'Admin Panel',
    });

    return { id: signal.id, title, message: body };
  }

  public async broadcastWebPushNotification(title: string, body: string): Promise<void> {
    const payload: PushNotificationPayload = {
      title,
      body,
      type: 'system',
      allowedMemberships: ['all'],
      icon: '/icon-192.png',
    };
    this.triggerBrowserWebPush(payload);
  }

  /**
   * Trigger native browser desktop notification if user allowed
   */
  private triggerBrowserWebPush(payload: PushNotificationPayload): void {
    if (this.isPermissionGranted()) {
      try {
        const notifOptions = {
          body: payload.body,
          icon: payload.icon || '/icon-192.png',
          data: payload.data,
          tag: payload.targetId || 'goldpulse_signal',
        };
        const browserNotif = new Notification(payload.title, notifOptions);
        browserNotif.onclick = () => {
          window.focus();
          if (payload.data?.url) {
            window.location.hash = '#signals';
          }
        };
      } catch (e) {
        console.error('Error displaying browser Web Push:', e);
      }
    }
  }

  private getStatusLabelAr(status: string): string {
    switch (status) {
      case 'published': return 'قيد التنفيذ ⏳';
      case 'active': return 'قيد التنفيذ 🟢';
      case 'closed': return 'مغلقة 🔒';
      case 'closed_won': return 'رابحة ✅';
      case 'closed_lost': return 'خاسرة ❌';
      case 'cancelled': return 'ملغاة ❌';
      case 'sl_hit': return 'ضربت الوقف 🛑';
      case 'tp1_hit': return 'ضرب TP1 🎯';
      case 'tp2_hit': return 'ضرب TP2 🎯🎯';
      case 'tp3_hit': return 'ضرب TP3 🎯🎯🎯';
      default: return 'قيد التنفيذ';
    }
  }
}

export const pushNotificationService = new PushNotificationService();
