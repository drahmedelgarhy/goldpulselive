export interface AppNotification {
  id: string;
  title: string;
  body: string;
  message?: string;
  type: string;
  icon: string;
  color: string;
  allowedMemberships: string[];
  link?: string;
  createdBy: string;
  createdAt: string;
  status: 'active' | 'archived' | 'deleted';
  readCount?: number;
  isRead?: boolean;
  isDeleted?: boolean;
  archived?: boolean;
}

const NOTIFICATIONS_STORAGE_KEY = 'goldpulse_system_broadcast_notifications';

class SystemNotificationService {
  private getStorage(): AppNotification[] {
    try {
      const data = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) {
          // Filter out legacy demo items if present
          return parsed.filter((n: any) => n.id && !n.id.startsWith('sys_notif_1'));
        }
      }
    } catch (e) {
      console.error('Error reading notifications:', e);
    }
    return [];
  }

  private saveStorage(list: AppNotification[]) {
    try {
      localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      console.error('Error saving notifications:', e);
    }
  }

  public async fetchAdminNotifications(filter: 'all' | 'active' | 'archived' | 'deleted') {
    const all = this.getStorage();
    const counts = {
      all: all.length,
      active: all.filter((n) => n.status === 'active').length,
      archived: all.filter((n) => n.status === 'archived').length,
      deleted: all.filter((n) => n.status === 'deleted').length,
    };

    let notifications = all;
    if (filter !== 'all') {
      notifications = all.filter((n) => n.status === filter);
    }

    return { notifications, counts };
  }

  public async markNotificationRead(id: string) {
    const list = this.getStorage();
    const item = list.find((n) => n.id === id);
    if (item) {
      item.isRead = true;
      this.saveStorage(list);
    }
    return true;
  }

  public async markAllNotificationsRead() {
    const list = this.getStorage();
    list.forEach((n) => {
      n.isRead = true;
    });
    this.saveStorage(list);
    return true;
  }

  public async sendBroadcastNotification(payload: Omit<AppNotification, 'id' | 'createdAt' | 'status' | 'readCount'>) {
    const list = this.getStorage();
    const newNotif: AppNotification = {
      ...payload,
      id: `sys_notif_${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: 'active',
      readCount: 0,
    };
    list.unshift(newNotif);
    this.saveStorage(list);
    return newNotif;
  }

  public async performAction(
    action: 'soft-delete' | 'archive' | 'unarchive' | 'restore' | 'permanent-delete',
    ids: string[]
  ) {
    let list = this.getStorage();

    if (action === 'permanent-delete') {
      list = list.filter((n) => !ids.includes(n.id));
    } else {
      list = list.map((n) => {
        if (!ids.includes(n.id)) return n;
        let newStatus = n.status;
        if (action === 'soft-delete') newStatus = 'deleted';
        else if (action === 'archive') newStatus = 'archived';
        else if (action === 'unarchive' || action === 'restore') newStatus = 'active';
        return { ...n, status: newStatus };
      });
    }

    this.saveStorage(list);
    return true;
  }
}

export const systemNotificationService = new SystemNotificationService();
