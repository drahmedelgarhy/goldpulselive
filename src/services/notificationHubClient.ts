import { authService } from './authService';

function jsonHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    ...authService.getAuthHeaders(),
  };
}

/**
 * Lightweight Notification Hub API client decoupled from SignalsService
 * so Header.tsx never instantiates SignalsService or opens an unused SSE stream on /.
 */
export const notificationHubClient = {
  async inbox(): Promise<{ items: any[]; unread: number } | null> {
    if (!authService.isLoggedIn() || !authService.getAuthToken()) return null;
    try {
      const res = await fetch('/api/notifications/hub/inbox', {
        headers: authService.getAuthHeaders(),
      });
      if (!res.ok) return null;
      const d = await res.json();
      return d?.success ? d : null;
    } catch {
      return null;
    }
  },
  async markInboxRead(ids?: string[]): Promise<void> {
    if (!authService.isLoggedIn() || !authService.getAuthToken()) return;
    try {
      await fetch('/api/notifications/hub/inbox/read', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ ids }),
      });
    } catch {
      // non-blocking
    }
  },
  async trackEvent(payload: {
    event: 'delivered' | 'opened';
    campaignId?: string;
    notificationId?: string;
    channel?: 'in_app' | 'web_push' | 'mobile_push';
  }): Promise<void> {
    try {
      await fetch('/api/notifications/hub/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      // non-blocking
    }
  },
};
