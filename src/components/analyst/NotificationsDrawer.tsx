import React, { useState, useEffect } from 'react';
import { systemNotificationService, AppNotification } from '../../services/systemNotificationService';
import { notificationHubApi } from '../../services/signalsService';
import {
  Bell,
  CheckCheck,
  Target,
  ShieldAlert,
  Coins,
  Layers,
  X,
  Clock,
  Users,
  UserPlus,
  Heart,
  MessageCircle,
} from 'lucide-react';

interface NotificationsDrawerProps {
  onClose: () => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  onClose,
}) => {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const refreshNotifs = async () => {
    const [data, hub] = await Promise.all([
      systemNotificationService.fetchAdminNotifications('active'),
      notificationHubApi.inbox(),
    ]);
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
    setNotifications([...hubItems, ...(data.notifications || [])].sort((a: any, b: any) => Date.parse(b.createdAt) - Date.parse(a.createdAt)) as any);
  };

  useEffect(() => {
    refreshNotifs();
  }, []);

  const handleMarkRead = async (id: string) => {
    if (id.startsWith('hn_')) await notificationHubApi.markInboxRead([id]);
    else await systemNotificationService.markNotificationRead(id);
    refreshNotifs();
  };

  const handleMarkAllRead = async () => {
    await systemNotificationService.markAllNotificationsRead();
    await notificationHubApi.markInboxRead();
    refreshNotifs();
  };

  const handleNotificationSelect = async (notif: AppNotification) => {
    await handleMarkRead(notif.id);
    const rawLink = String(notif.link || '').trim();
    if (rawLink) {
      const targetPath = rawLink.startsWith('/') ? rawLink : `/${rawLink}`;
      if (typeof window !== 'undefined') {
        window.history.pushState(null, '', targetPath);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
      onClose();
    }
  };

  const getNotifIcon = (type: string) => {
    switch (type) {
      case 'SIGNAL_TP1':
      case 'SIGNAL_TP2':
      case 'SIGNAL_TP3':
      case 'TARGET_HIT':
        return <Target className="w-4 h-4 text-[#F5F6F8]" />;
      case 'SIGNAL_SL':
      case 'STOP_LOSS_HIT':
        return <ShieldAlert className="w-4 h-4 text-[#B0B5BF]" />;
      case 'COINS_DEDUCTED':
        return <Coins className="w-4 h-4 text-[#D4D7DE]" />;
      case 'COMMUNITY_FRIEND_REQUEST':
      case 'COMMUNITY_FRIEND_ACCEPTED':
        return <UserPlus className="w-4 h-4 text-[#DFBE6F]" />;
      case 'COMMUNITY_NEW_FOLLOWER':
        return <Users className="w-4 h-4 text-[#DFBE6F]" />;
      case 'COMMUNITY_POST_LIKE':
        return <Heart className="w-4 h-4 text-rose-400" />;
      case 'COMMUNITY_POST_COMMENT':
      case 'COMMUNITY_COMMENT_REPLY':
        return <MessageCircle className="w-4 h-4 text-[#DFBE6F]" />;
      default:
        return <Layers className="w-4 h-4 text-[#D4D7DE]" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#050506]/75 backdrop-blur-sm flex justify-end font-['Cairo',sans-serif]">
      <div className="bg-[#0B0B0F] border-r border-white/10 w-full max-w-sm h-full shadow-2xl p-6 flex flex-col justify-between space-y-4 animate-in slide-in-from-right duration-300">
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#D4D7DE]" />
              <h3 className="text-base font-black text-white">التنبيهات والإشعارات</h3>
            </div>
            <button onClick={onClose} className="text-[#8A8F99] hover:text-white p-1">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-[#8A8F99]">
              غير مقروءة: {(notifications || []).filter((n) => n && !n.isRead).length}
            </span>
            <button
              onClick={handleMarkAllRead}
              className="text-[#D4D7DE] font-bold hover:text-white hover:underline flex items-center gap-1"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>تحديد الكل كمقروء</span>
            </button>
          </div>

          <div className="space-y-3 max-h-[calc(100vh-180px)] overflow-y-auto pr-1">
            {notifications.length === 0 ? (
              <p className="text-xs text-[#8A8F99] text-center py-8">لا توجد إشعارات حالياً</p>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => void handleNotificationSelect(notif)}
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    notif.isRead
                      ? 'bg-[#111115]/50 border-white/10 opacity-70'
                      : 'bg-[#111115] border-[#C9A24B]/40 shadow-lg'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div className="p-2 rounded-xl bg-[#17171D] border border-white/10 mt-0.5">
                      {getNotifIcon((notif as any).hubType || notif.type)}
                    </div>
                    <div className="space-y-1 flex-1">
                      <h4 className="text-xs font-black text-white">{notif.title}</h4>
                      <p className="text-[11px] text-[#D4D7DE] leading-relaxed">{notif.body || notif.message}</p>
                      <span className="text-[10px] text-[#8A8F99] block">
                        {new Date(notif.createdAt).toLocaleTimeString('ar-EG', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
