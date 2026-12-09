export interface EmailProviderConfig {
  id: string;
  name: string;
  type: 'smtp' | 'resend' | 'google_workspace' | 'zoho' | 'microsoft_365' | 'amazon_ses' | 'mailgun' | 'postmark';
  host?: string;
  port?: number;
  username?: string;
  password?: string;
  apiKey?: string;
  encryption: 'SSL' | 'TLS' | 'NONE';
  fromName: string;
  fromEmail: string;
  replyToEmail?: string;
  isDefault: boolean;
  status: 'active' | 'inactive' | 'testing';
  lastTestedAt?: string;
}

export interface EmailTemplate {
  id: string;
  key: string;
  nameAr: string;
  nameEn: string;
  category: 'auth' | 'payments' | 'memberships' | 'support' | 'system' | 'custom';
  subject: string;
  preheader?: string;
  bodyContent: string;
  enabled: boolean;
  senderEmail?: string;
  senderName?: string;
  brandColor?: string;
  goldColor?: string;
  cardBgColor?: string;
  textColor?: string;
  buttonBgColor?: string;
  buttonTextColor?: string;
  buttonLabel?: string;
  buttonUrl?: string;
  logoUrl?: string;
  headerTitle?: string;
  headerSubtitle?: string;
  footerText?: string;
  signature?: string;
  fontFamily?: string;
  updatedAt: string;
  isCustom?: boolean;
}

export interface EmailLogItem {
  id: string;
  timestamp: string;
  recipientEmail: string;
  recipientName?: string;
  templateKey: string;
  subject: string;
  providerName: string;
  status: 'SUCCESS' | 'FAILED' | 'DISABLED';
  errorDetails?: string;
  resendId?: string;
  renderedHtml?: string;
}

export interface EmailCenterSettings {
  contactFormRecipientEmail: string;
  adminAlertsEmail: string;
  otpValidityMinutes: number;
  otpMaxAttempts: number;
  otpCooldownSeconds: number;
  globalHeaderTitle: string;
  globalHeaderSubtitle: string;
  globalLogoUrl: string;
  globalFooterText: string;
  supportEmail: string;
  websiteUrl: string;
}

function getAdminAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('goldpulse_admin_token') || localStorage.getItem('goldpulse_auth_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const emailCenterClient = {
  // Providers
  async getProviders(): Promise<{ providers: EmailProviderConfig[]; activeProviderId?: string }> {
    try {
      const res = await fetch('/api/email-center/providers', {
        headers: { ...getAdminAuthHeaders() },
      });
      return await res.json();
    } catch {
      return { providers: [] };
    }
  },

  async saveProvider(data: Partial<EmailProviderConfig>): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch('/api/email-center/providers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify(data),
      });
      return await res.json();
    } catch (e: any) {
      return { success: false, error: e.message || 'فشل الاتصال بالخادم' };
    }
  },

  async setActiveProvider(providerId: string): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch('/api/email-center/providers/active', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({ providerId }),
      });
      return await res.json();
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  async deleteProvider(id: string): Promise<{ success: boolean; message?: string }> {
    try {
      const res = await fetch(`/api/email-center/providers/${id}`, {
        method: 'DELETE',
        headers: { ...getAdminAuthHeaders() },
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  async testProvider(params: { providerId?: string; testEmail: string; recipientName?: string; templateKey?: string }): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch('/api/email-center/providers/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify(params),
      });
      return await res.json();
    } catch (e: any) {
      return { success: false, message: e.message || 'فشل الإرسال الاختباري' };
    }
  },

  // Templates
  async getTemplates(): Promise<{ templates: EmailTemplate[] }> {
    try {
      const res = await fetch('/api/email-center/templates', {
        headers: { ...getAdminAuthHeaders() },
      });
      return await res.json();
    } catch {
      return { templates: [] };
    }
  },

  async saveTemplate(template: Partial<EmailTemplate>): Promise<{ success: boolean; template?: EmailTemplate; error?: string }> {
    try {
      const res = await fetch('/api/email-center/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(template),
      });
      return await res.json();
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  async toggleTemplate(id: string, enabled: boolean): Promise<{ success: boolean; message?: string }> {
    try {
      const res = await fetch(`/api/email-center/templates/${id}/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  async cloneTemplate(id: string): Promise<{ success: boolean; template?: EmailTemplate }> {
    try {
      const res = await fetch(`/api/email-center/templates/${id}/clone`, { method: 'POST' });
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  async deleteTemplate(id: string): Promise<{ success: boolean }> {
    try {
      const res = await fetch(`/api/email-center/templates/${id}`, { method: 'DELETE' });
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  // Logs
  async getLogs(params?: { search?: string; status?: string; limit?: number }): Promise<{ logs: EmailLogItem[] }> {
    try {
      const query = new URLSearchParams();
      if (params?.search) query.append('search', params.search);
      if (params?.status) query.append('status', params.status);
      if (params?.limit) query.append('limit', params.limit.toString());
      const res = await fetch(`/api/email-center/logs?${query.toString()}`);
      return await res.json();
    } catch {
      return { logs: [] };
    }
  },

  async clearLogs(): Promise<{ success: boolean }> {
    try {
      const res = await fetch('/api/email-center/logs', { method: 'DELETE' });
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  async resendLog(item: EmailLogItem): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch('/api/email-center/logs/resend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientEmail: item.recipientEmail,
          recipientName: item.recipientName,
          templateKey: item.templateKey,
        }),
      });
      return await res.json();
    } catch (e: any) {
      return { success: false, message: e.message || 'فشل إعادة الإرسال' };
    }
  },

  // Settings
  async getSettings(): Promise<{ settings: EmailCenterSettings }> {
    try {
      const res = await fetch('/api/email-center/settings');
      return await res.json();
    } catch {
      return {
        settings: {
          contactFormRecipientEmail: 'support@goldpulselive.com',
          adminAlertsEmail: 'admin@goldpulselive.com',
          otpValidityMinutes: 10,
          otpMaxAttempts: 5,
          otpCooldownSeconds: 60,
          globalHeaderTitle: 'GoldPulse Live',
          globalHeaderSubtitle: 'منصة تحليلات وإشارات أسواق الذهب والمعادن العالمية',
          globalLogoUrl: 'https://goldpulselive.com/goldpulse_logo_gold.png',
          globalFooterText: 'هذه الرسالة مرسلة تلقائياً من منصة GoldPulse Live',
          supportEmail: 'support@goldpulselive.com',
          websiteUrl: 'https://goldpulselive.com',
        },
      };
    }
  },

  async saveSettings(settings: Partial<EmailCenterSettings>): Promise<{ success: boolean; settings?: EmailCenterSettings }> {
    try {
      const res = await fetch('/api/email-center/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  // Contact Us Form Dispatch
  async submitContactForm(data: { name: string; email: string; subject?: string; message: string }): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch('/api/email-center/contact-us', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return await res.json();
    } catch (e: any) {
      return { success: false, message: e.message || 'حدث خطأ عند إرسال النموذج' };
    }
  },

  // Send OTP
  async sendOtp(email: string, name?: string): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch('/api/email-center/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name }),
      });
      return await res.json();
    } catch (e: any) {
      return { success: false, message: e.message || 'فشل طلب OTP' };
    }
  },

  // Verify OTP
  async verifyOtp(email: string, otpCode: string): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch('/api/email-center/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otpCode }),
      });
      return await res.json();
    } catch (e: any) {
      return { success: false, message: e.message || 'فشل التحقق من OTP' };
    }
  },
};
