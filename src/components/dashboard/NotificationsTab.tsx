import React, { useState, useEffect, useCallback } from 'react';
import {
  Bell,
  Zap,
  CheckCheck,
  Trash2,
  ChevronLeft,
  Check,
  RefreshCw,
  Users,
  UserPlus,
  Heart,
  MessageCircle,
} from 'lucide-react';
import { systemNotificationService, AppNotification } from '../../services/systemNotificationService';
import { UserProfile } from '../../types/dashboard';
import { UserNotificationPreferences } from './UserNotificationPreferences';
import { notificationHubApi } from '../../services/signalsService';
import { authService } from '../../services/authService';

interface NotificationsTabProps {
  user?: UserProfile;
  onNavigateTab?: (tabId: string) => void;
}

export const NotificationsTab: React.FC<NotificationsTabProps> = ({ user, onNavigateTab }) => {
  const userId = user?.id || 'guest_user';
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [filterMode, setFilterMode] = useState<'all' | 'unread'>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [readIds, setReadIds] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem(`goldprice_read_notifs_${userId}`);
      return new Set(saved ? JSON.parse(saved) : []);
    } catch {
      return new Set();
    }
  });

  const persistReadIds = useCallback(
    (next: Set<string>) => {
      try {
        localStorage.setItem(`goldprice_read_notifs_${userId}`, JSON.stringify(Array.from(next)));
      } catch {
        // ignore storage quota
      }
    },
    [userId]
  );

  const loadNotifs = useCallback(async () => {
    setIsLoading(true);
    try {
      const [data, hub, serverNotifs] = await Promise.all([
        systemNotificationService.fetchAdminNotifications('active'),
        notificationHubApi.inbox(),
        fetch('/api/notifications', { headers: authService.getAuthHeaders() })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);
      const incoming = (data?.notifications || []).map((n) => ({
        ...n,
        isRead: Boolean(n.isRead || readIds.has(n.id)),
      }));
      const serverFeed: any[] = (serverNotifs?.notifications || []).map((n: any) => ({
        id: n.id,
        title: n.title,
        message: n.body || n.message || '',
        body: n.body || n.message || '',
        type: n.type || 'system',
        link: n.link || '/technical-analysis',
        createdAt: n.createdAt || new Date().toISOString(),
        isRead: Boolean(n.isRead || readIds.has(n.id)),
      }));
      const hubItems: any[] = (hub?.items || []).map((h: any) => ({
        id: h.id,
        title: h.title,
        message: h.body,
        body: h.body,
        type: String(h.type || '').startsWith('SIGNAL_') ? 'signal' : 'system',
        link: h.link,
        createdAt: h.createdAt,
        isRead: !!h.read,
        hubType: h.type,
      }));
      const dedup = new Map<string, any>();
      for (const item of [...hubItems, ...serverFeed, ...incoming]) {
        if (item?.id && !dedup.has(item.id)) dedup.set(item.id, item);
      }
      setNotifications(
        Array.from(dedup.values()).sort((a: any, b: any) => Date.parse(b.createdAt) - Date.parse(a.createdAt)) as any
      );
    } finally {
      setIsLoading(false);
    }
  }, [readIds]);

  useEffect(() => {
    loadNotifs();
  }, [loadNotifs]);

  const handleMarkSingleRead = async (id: string) => {
    if (id.startsWith('hn_')) {
      await notificationHubApi.markInboxRead([id]);
    } else {
      await systemNotificationService.markNotificationRead(id);
      if (authService.isLoggedIn()) {
        await fetch('/api/notifications/mark-read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
          body: JSON.stringify({ notificationId: id }),
        }).catch(() => {});
      }
    }
    const next = new Set(readIds);
    next.add(id);
    setReadIds(next);
    persistReadIds(next);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const handleMarkAllRead = async () => {
    await systemNotificationService.markAllNotificationsRead();
    await notificationHubApi.markInboxRead();
    if (authService.isLoggedIn()) {
      await fetch('/api/notifications/mark-all-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
        body: JSON.stringify({ userId }),
      }).catch(() => {});
    }
    const next = new Set(readIds);
    notifications.forEach((n) => next.add(n.id));
    setReadIds(next);
    persistReadIds(next);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleClearAll = () => {
    setNotifications([]);
  };

  const handleNotificationClick = async (notif: AppNotification) => {
    if (!notif.isRead) {
      await handleMarkSingleRead(notif.id);
    }
    const rawLink = String(notif.link || '').trim();
    if (!rawLink) return;
    if (rawLink.startsWith('/community') || rawLink === 'community' || rawLink.startsWith('community/')) {
      const targetPath = rawLink.startsWith('/') ? rawLink : `/${rawLink}`;
      if (typeof window !== 'undefined') {
        window.history.pushState(null, '', targetPath);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
      return;
    }
    if (rawLink === 'signals' || rawLink === '/signals') {
      onNavigateTab?.('technical');
    } else if (onNavigateTab) {
      onNavigateTab(rawLink.startsWith('/') ? rawLink : rawLink);
    }
  };

  const unreadCount = notifications.filter((n) => n && !n.isRead).length;
  const visibleNotifications =
    filterMode === 'unread' ? notifications.filter((n) => n && !n.isRead) : notifications;

  return (
    <div className="space-y-6 max-w-4xl mx-auto dir-rtl font-sans">
      {/* Header Bar */}
      <div className="p-6 rounded-3xl bg-[#0A0A0D] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-[#F5F6F8] flex items-center gap-2 flex-wrap">
              <span>مركز الإشعارات والتنبيهات اللحظية</span>
              {unreadCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#C9A24B] text-[#050506] text-xs font-mono font-bold">
                  {unreadCount} غير مقروء
                </span>
              )}
            </h2>
            <p className="text-xs text-[#8A8F99] mt-0.5">
              متابعة فورية لتنبيهات الإشارات، التحديثات المهمة، وتفضيلات الإشعارات لحسابك
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={loadNotifs}
            disabled={isLoading}
            className="px-3 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] border border-white/10 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#D4D7DE] ${isLoading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>

          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="px-3.5 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCheck className="w-4 h-4 text-[#D4D7DE]" />
              <span>تحديد الكل كمقروء</span>
            </button>
          )}

          {notifications.length > 0 && (
            <button
              onClick={handleClearAll}
              className="px-3 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#8A8F99] hover:text-[#F5F6F8] border border-white/10 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>إخفاء من العرض</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setFilterMode('all')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            filterMode === 'all'
              ? 'bg-[#C9A24B] text-[#050506] font-black'
              : 'bg-[#0A0A0D] text-[#8A8F99] border border-white/10 hover:text-[#F5F6F8]'
          }`}
        >
          جميع الإشعارات ({notifications.length})
        </button>
        <button
          onClick={() => setFilterMode('unread')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            filterMode === 'unread'
              ? 'bg-[#C9A24B] text-[#050506] font-black'
              : 'bg-[#0A0A0D] text-[#8A8F99] border border-white/10 hover:text-[#F5F6F8]'
          }`}
        >
          غير المقروءة فقط ({unreadCount})
        </button>
      </div>

      {/* Notifications Feed */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="p-10 text-center bg-[#0A0A0D] rounded-3xl border border-white/10 text-[#8A8F99] text-xs space-y-2">
            <div className="w-6 h-6 border-2 border-[#C9A24B] border-t-transparent rounded-full animate-spin mx-auto" />
            <p>جاري تحميل الإشعارات...</p>
          </div>
        ) : visibleNotifications.length === 0 ? (
          <div className="p-12 text-center bg-[#0A0A0D] rounded-3xl border border-white/10 text-[#8A8F99] text-xs space-y-3 shadow-lg">
            <Bell className="w-10 h-10 mx-auto text-[#8A8F99] opacity-60" />
            <p className="font-bold text-[#F5F6F8] text-sm">
              {filterMode === 'unread' ? 'لا توجد إشعارات غير مقروءة حالياً.' : 'لا توجد إشعارات حالياً.'}
            </p>
            <p className="text-[#8A8F99] text-[11px]">
              عند نشر توصية جديدة أو تنبيه من إدارة GoldPulse Live سيظهر هنا مباشرة.
            </p>
          </div>
        ) : (
          visibleNotifications.map((n) => (
            <div
              key={n.id}
              onClick={() => handleNotificationClick(n)}
              className={`p-5 rounded-2xl border transition flex items-start gap-4 cursor-pointer relative group shadow-md ${
                !n.isRead
                  ? 'bg-[#111115] border-[#C9A24B]/45 hover:border-[#C9A24B]'
                  : 'bg-[#0A0A0D] border-white/10 hover:border-white/25'
              }`}
            >
              <div className="w-10 h-10 rounded-2xl bg-[#050506] border border-white/10 flex items-center justify-center shrink-0">
                {n.type === 'signal' ? (
                  <Zap className="w-4 h-4 text-[#D4D7DE]" />
                ) : (n as any).hubType === 'COMMUNITY_FRIEND_REQUEST' || (n as any).hubType === 'COMMUNITY_FRIEND_ACCEPTED' ? (
                  <UserPlus className="w-4 h-4 text-[#DFBE6F]" />
                ) : (n as any).hubType === 'COMMUNITY_NEW_FOLLOWER' ? (
                  <Users className="w-4 h-4 text-[#DFBE6F]" />
                ) : (n as any).hubType === 'COMMUNITY_POST_LIKE' ? (
                  <Heart className="w-4 h-4 text-rose-400" />
                ) : (n as any).hubType === 'COMMUNITY_POST_COMMENT' || (n as any).hubType === 'COMMUNITY_COMMENT_REPLY' ? (
                  <MessageCircle className="w-4 h-4 text-[#DFBE6F]" />
                ) : (
                  <Bell className="w-4 h-4 text-[#D4D7DE]" />
                )}
              </div>

              <div className="space-y-1.5 flex-1">
                <div className="flex justify-between items-center gap-2">
                  <h4 className="text-xs font-black text-[#F5F6F8] group-hover:text-[#D4D7DE] transition">
                    {n.title}
                  </h4>
                  <span className="text-[10px] font-mono text-[#8A8F99] shrink-0">
                    {new Date(n.createdAt).toLocaleString('ar-EG', {
                      hour: '2-digit',
                      minute: '2-digit',
                      day: '2-digit',
                      month: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-xs text-[#B0B5BF] leading-relaxed">{n.message}</p>
                <div className="flex items-center justify-between pt-1">
                  {n.type === 'signal' ? (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#D4D7DE] group-hover:text-[#F5F6F8] font-bold">
                      <span>عرض التوصية والتفاصيل</span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </span>
                  ) : (
                    <span />
                  )}

                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMarkSingleRead(n.id);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#17171D] hover:bg-[#1E1E26] text-[#F5F6F8] border border-[#C9A24B]/35 text-[10px] font-bold transition cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>تمييز كمقروء</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* User Preferences Section */}
      <div className="pt-4">
        <UserNotificationPreferences user={user} />
      </div>
    </div>
  );
};
