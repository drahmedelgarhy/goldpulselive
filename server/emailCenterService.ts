import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { Resend } from 'resend';

function escapeEmailHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function redactOtpFromHtml(html: string): string {
  return String(html || '').replace(/\b\d{6}\b/g, '••••••');
}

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
  bodyContent: string; // Markdown or HTML
  enabled: boolean;
  senderEmail?: string;
  senderName?: string;
  // Visual Customization Overrides
  brandColor?: string; // Header background / accent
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
  otpValidityMinutes: number; // default 10
  otpMaxAttempts: number; // default 5
  otpCooldownSeconds: number; // default 60
  globalHeaderTitle: string;
  globalHeaderSubtitle: string;
  globalLogoUrl: string;
  globalFooterText: string;
  supportEmail: string;
  websiteUrl: string;
}

export interface OtpRecord {
  email: string;
  otpCode: string;
  createdAt: number;
  expiresAt: number;
  attemptsCount: number;
  isUsed: boolean;
}

// Memory & Disk persistence paths
const DATA_DIR = path.join(process.cwd(), 'server', 'data');
const PROVIDERS_FILE = path.join(DATA_DIR, 'email_providers.json');
const TEMPLATES_FILE = path.join(DATA_DIR, 'email_templates.json');
const LOGS_FILE = path.join(DATA_DIR, 'email_logs.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'email_settings.json');

// Ensure directory exists
if (!fs.existsSync(DATA_DIR)) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (e) {
    console.warn('Could not create server/data directory:', e);
  }
}

// In-Memory State
let providers: EmailProviderConfig[] = [];
let templates: EmailTemplate[] = [];
let emailLogs: EmailLogItem[] = [];
let emailSettings: EmailCenterSettings = {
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
};

const otpStore: Map<string, OtpRecord> = new Map();

// Default Providers Initial Seed
const DEFAULT_PROVIDERS: EmailProviderConfig[] = [
  {
    id: 'resend_default',
    name: 'Resend API (المستحسن)',
    type: 'resend',
    apiKey: process.env.RESEND_API_KEY || '',
    encryption: 'TLS',
    fromName: 'GoldPulse Live',
    fromEmail: 'no-reply@goldpulselive.com',
    replyToEmail: 'support@goldpulselive.com',
    isDefault: true,
    status: 'active',
  },
  {
    id: 'google_workspace_smtp',
    name: 'Google Workspace (Gmail SMTP)',
    type: 'google_workspace',
    host: 'smtp.gmail.com',
    port: 465,
    username: 'support@goldpulselive.com',
    password: '',
    encryption: 'SSL',
    fromName: 'GoldPulse Support',
    fromEmail: 'support@goldpulselive.com',
    replyToEmail: 'support@goldpulselive.com',
    isDefault: false,
    status: 'inactive',
  },
  {
    id: 'zoho_smtp',
    name: 'Zoho Mail SMTP',
    type: 'zoho',
    host: 'smtppro.zoho.com',
    port: 465,
    username: 'support@goldpulselive.com',
    password: '',
    encryption: 'SSL',
    fromName: 'GoldPulse Team',
    fromEmail: 'support@goldpulselive.com',
    replyToEmail: 'support@goldpulselive.com',
    isDefault: false,
    status: 'inactive',
  },
  {
    id: 'custom_smtp_provider',
    name: 'سيرفر SMTP خاص',
    type: 'smtp',
    host: 'mail.goldpulselive.com',
    port: 587,
    username: 'info@goldpulselive.com',
    password: '',
    encryption: 'TLS',
    fromName: 'GoldPulse Live',
    fromEmail: 'info@goldpulselive.com',
    replyToEmail: 'support@goldpulselive.com',
    isDefault: false,
    status: 'inactive',
  },
];

// Default Templates Initial Seed
const DEFAULT_TEMPLATES: EmailTemplate[] = [
  {
    id: 'tpl_welcome',
    key: 'welcome',
    nameAr: 'ترحيب بالمستخدم الجديد (Welcome)',
    nameEn: 'Welcome Email',
    category: 'auth',
    enabled: true,
    subject: 'مرحباً بك في GoldPulse Live - رحلتك في التداول الاستثماري تبدأ الآن! 🚀',
    preheader: 'حسابك في GoldPulse أصبح جاهزاً للعمل والمتابعة',
    bodyContent: `<h2 style="color: #FFFFFF; font-size: 20px; font-weight: 800; margin-top: 0;">أهلاً بك، {{user_name}}! 👋</h2>
<p style="color: #94A3B8; font-size: 14px; line-height: 1.8;">
يسعدنا انضمامك إلى منصة <strong>GoldPulse Live</strong>، المنصة الرائدة في تحليلات وإشارات الذهب والأسواق المالية العالمية المعتمدة على الذكاء الاصطناعي.
</p>
<p style="color: #94A3B8; font-size: 14px; line-height: 1.8;">
حسابك الآن نشط ومفعل بالكامل. تم منحك رصيد ترحيبي مجاني قدره <strong>{{tokens}} توكنز</strong> لاستخدامها فوراً في تحليل الشارتات الفنية وإشارات التداول.
</p>
<div style="text-align: center; margin: 30px 0;">
  <a href="{{website}}" style="display: inline-block; background: linear-gradient(135deg, #D4AF37, #AA7C11); color: #0B0F14; font-weight: 800; font-size: 14px; padding: 14px 32px; border-radius: 12px; text-decoration: none; box-shadow: 0 4px 15px rgba(212, 175, 55, 0.3);">الانتقال للوحة التحكم والأسواق ➔</a>
</div>
<p style="color: #64748B; font-size: 12px;">
إذا كانت لديك أي استفسارات أو احتجت للمساعدة، يمكنك التواصل مباشرة مع فريق الدعم الفني عبر <a href="mailto:{{support_email}}" style="color: #D4AF37;">{{support_email}}</a>.
</p>`,
    brandColor: '#151B23',
    goldColor: '#D4AF37',
    buttonBgColor: '#D4AF37',
    buttonTextColor: '#0B0F14',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'tpl_otp',
    key: 'otp_verification',
    nameAr: 'رمز التحقق المؤقت (OTP Verification)',
    nameEn: 'OTP Verification Code',
    category: 'auth',
    enabled: true,
    subject: 'رمز التحقق الخاص بك (OTP): {{otp}} - GoldPulse Live',
    preheader: 'رمز التحقق لتأكيد دخولك وتفعيل حسابك',
    bodyContent: `<h2 style="color: #FFFFFF; font-size: 20px; font-weight: 800; margin-top: 0;">تأكيد الحساب عبر رمز OTP 🔐</h2>
<p style="color: #94A3B8; font-size: 14px; line-height: 1.8;">
أهلاً {{user_name}}، يرجى استخدام رمز التحقق المؤقت التالي لتأكيد وتفعيل حسابك في GoldPulse Live:
</p>
<div style="background-color: #0B0F14; border: 2px dashed #D4AF37; border-radius: 16px; padding: 20px; text-align: center; margin: 25px 0;">
  <div style="font-size: 12px; color: #94A3B8; font-weight: bold;">رمز التحقق الخاص بك هو:</div>
  <div style="font-family: 'Courier New', Courier, monospace; font-size: 38px; font-weight: 900; color: #D4AF37; letter-spacing: 10px; margin: 10px 0;">{{otp}}</div>
  <div style="font-size: 11px; color: #E2E8F0; margin-top: 5px;">ينتهي رمز OTP خلال 10 دقائق</div>
</div>
<p style="font-size: 12px; color: #64748B; text-align: center;">
⚠️ تنبيه أمني: لا تشارك هذا الرمز مع أي شخص. فريق GoldPulse لن يطلب منك هذا الرمز أبداً.
</p>`,
    brandColor: '#151B23',
    goldColor: '#D4AF37',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'tpl_email_verification',
    key: 'email_verification',
    nameAr: 'تأكيد البريد الإلكتروني (Email Verification)',
    nameEn: 'Email Verification',
    category: 'auth',
    enabled: true,
    subject: 'تأكيد ملكية البريد الإلكتروني - GoldPulse Live',
    preheader: 'اضغط لتأكيد بريدك الإلكتروني',
    bodyContent: `<h2 style="color: #FFFFFF; font-size: 20px; font-weight: 800; margin-top: 0;">تأكيد البريد الإلكتروني 📧</h2>
<p style="color: #94A3B8; font-size: 14px; line-height: 1.8;">
مرحباً {{user_name}}، شكراً لتسجيلك في منصة GoldPulse Live. يرجى الضغط على الزر أدناه لتأكيد بريدك الإلكتروني وتفعيل جميع ميزات حسابك:
</p>
<div style="text-align: center; margin: 30px 0;">
  <a href="{{verification_link}}" style="display: inline-block; background: linear-gradient(135deg, #D4AF37, #AA7C11); color: #0B0F14; font-weight: 800; font-size: 14px; padding: 14px 32px; border-radius: 12px; text-decoration: none;">تأكيد البريد الإلكتروني الآن ➔</a>
</div>
<p style="font-size: 12px; color: #64748B;">
إذا لم تقم بإنشاء حساب، يمكنك تجاهل هذه الرسالة بأمان.
</p>`,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'tpl_password_reset',
    key: 'password_reset',
    nameAr: 'إعادة تعيين كلمة المرور (Password Reset)',
    nameEn: 'Password Reset Link',
    category: 'auth',
    enabled: true,
    subject: 'طلب إعادة تعيين كلمة المرور - GoldPulse Live',
    preheader: 'رابط استعادة كلمة المرور الخاصة بحسابك',
    bodyContent: `<h2 style="color: #FFFFFF; font-size: 20px; font-weight: 800; margin-top: 0;">استعادة كلمة المرور 🔑</h2>
<p style="color: #94A3B8; font-size: 14px; line-height: 1.8;">
أهلاً {{user_name}}، تلقينا طلباً لإعادة تعيين كلمة المرور الخاصة بحسابك. يمكنك تعيين كلمة مرور جديدة بالضغط على الزر أدناه:
</p>
<div style="text-align: center; margin: 30px 0;">
  <a href="{{reset_link}}" style="display: inline-block; background: linear-gradient(135deg, #D4AF37, #AA7C11); color: #0B0F14; font-weight: 800; font-size: 14px; padding: 14px 32px; border-radius: 12px; text-decoration: none;">إعادة تعيين كلمة المرور ➔</a>
</div>
<p style="font-size: 12px; color: #64748B;">
هذا الرابط صالحة لمدة 60 دقيقة فقط. إذا لم تطلب إعادة التعيين، حسابك آمن تماماً.
</p>`,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'tpl_password_changed',
    key: 'password_changed',
    nameAr: 'تأكيد تغيير كلمة المرور (Password Changed)',
    nameEn: 'Password Changed Confirmation',
    category: 'auth',
    enabled: true,
    subject: 'تم تغيير كلمة المرور بنجاح - GoldPulse Live',
    preheader: 'إشعار أمني بتغيير كلمة المرور',
    bodyContent: `<h2 style="color: #10B981; font-size: 20px; font-weight: 800; margin-top: 0;">تم تغيير كلمة المرور بنجاح ✅</h2>
<p style="color: #94A3B8; font-size: 14px; line-height: 1.8;">
عزيزي {{user_name}}، نود إعلامك بأنه تم تغيير كلمة المرور الخاصة بحسابك بنجاح بتاريخ {{date}}.
</p>
<p style="color: #94A3B8; font-size: 14px; line-height: 1.8;">
إذا لم تقم بطلب هذا التغيير، يرجى التواصل فوراً مع الدعم الفني لتأمين حسابك عبر <a href="mailto:{{support_email}}" style="color: #D4AF37;">{{support_email}}</a>.
</p>`,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'tpl_login_alert',
    key: 'login_alert',
    nameAr: 'إشعار تسجيل دخول جديد (Login Alert)',
    nameEn: 'New Login Security Alert',
    category: 'auth',
    enabled: true,
    subject: 'تنبيه أمني: تسجيل دخول جديد لحسابك في GoldPulse',
    preheader: 'تم تسجيل الدخول إلى حسابك',
    bodyContent: `<h2 style="color: #FFFFFF; font-size: 20px; font-weight: 800; margin-top: 0;">تنبيه تسجيل دخول جديد 🛡️</h2>
<p style="color: #94A3B8; font-size: 14px; line-height: 1.8;">
أهلاً {{user_name}}، تم تسجيل دخول جديد لحسابك في GoldPulse Live بتاريخ <strong>{{date}}</strong>.
</p>
<table style="width: 100%; border-collapse: collapse; margin: 20px 0; background-color: #0B0F14; border-radius: 12px;">
  <tr><td style="padding: 12px; color: #94A3B8; border-bottom: 1px solid #232B36;">البريد الإلكتروني:</td><td style="padding: 12px; color: #FFFFFF; font-weight: bold; border-bottom: 1px solid #232B36;">{{email}}</td></tr>
  <tr><td style="padding: 12px; color: #94A3B8;">الوقت:</td><td style="padding: 12px; color: #D4AF37; font-weight: bold;">{{date}}</td></tr>
</table>
<p style="font-size: 12px; color: #64748B;">إذا لم تكن أنت من قام بتسجيل الدخول، يرجى تغيير كلمة المرور فوراً.</p>`,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'tpl_payment_success',
    key: 'payment_success',
    nameAr: 'تأكيد نجاح الدفع (Payment Success)',
    nameEn: 'Payment Success Confirmation',
    category: 'payments',
    enabled: true,
    subject: 'تأكيد نجاح عملية الدفع - طلب #{{order_number}}',
    preheader: 'تم استلام المبلغ بنجاح وتفعيل الاشتراك',
    bodyContent: `<h2 style="color: #FFFFFF; font-size: 20px; font-weight: 800; margin-top: 0;">تمت عملية الدفع بنجاح! 🎉</h2>
<p style="color: #94A3B8; font-size: 14px; line-height: 1.8;">
عزيزي/تكي <strong>{{user_name}}</strong>، نشكرك على ثقتك واشتراكك في GoldPulse Live. تم استلام مبلغ الدفع بنجاح وتفعيل ميزات حسابك.
</p>
<table style="width: 100%; border-collapse: collapse; margin: 20px 0; background-color: #0B0F14; border-radius: 12px;">
  <tr><td style="padding: 12px; color: #94A3B8; border-bottom: 1px solid #232B36;">رقم الطلب:</td><td style="padding: 12px; color: #FFFFFF; font-weight: bold; border-bottom: 1px solid #232B36;">#{{order_number}}</td></tr>
  <tr><td style="padding: 12px; color: #94A3B8; border-bottom: 1px solid #232B36;">نوع الاشتراك:</td><td style="padding: 12px; color: #D4AF37; font-weight: bold; border-bottom: 1px solid #232B36;">{{membership}}</td></tr>
  <tr><td style="padding: 12px; color: #94A3B8; border-bottom: 1px solid #232B36;">المبلغ المدفوع:</td><td style="padding: 12px; color: #10B981; font-weight: bold; border-bottom: 1px solid #232B36;">{{payment_amount}}</td></tr>
  <tr><td style="padding: 12px; color: #94A3B8;">تاريخ العملية:</td><td style="padding: 12px; color: #FFFFFF; font-weight: bold;">{{date}}</td></tr>
</table>
<div style="text-align: center; margin: 25px 0;">
  <a href="{{website}}" style="display: inline-block; background: linear-gradient(135deg, #D4AF37, #AA7C11); color: #0B0F14; font-weight: 800; font-size: 14px; padding: 14px 32px; border-radius: 12px; text-decoration: none;">متابعة التوصيات والتحليلات الحية ➔</a>
</div>`,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'tpl_token_purchase',
    key: 'token_purchase',
    nameAr: 'تأكيد شراء التوكنز (Token Purchase)',
    nameEn: 'AI Tokens Purchased',
    category: 'payments',
    enabled: true,
    subject: 'تم إضافة {{tokens}} توكنز لحسابك بنجاح 🪙',
    preheader: 'رصيدك من توكنات الذكاء الاصطناعي أصلح جاهزاً',
    bodyContent: `<h2 style="color: #D4AF37; font-size: 20px; font-weight: 800; margin-top: 0;">رصيد التوكنز متاح الآن 🪙</h2>
<p style="color: #94A3B8; font-size: 14px; line-height: 1.8;">
أهلاً {{user_name}}، تم شحن حسابك بنجاح برصيد قدره <strong>{{tokens}} AI Tokens</strong>.
</p>
<p style="color: #94A3B8; font-size: 14px; line-height: 1.8;">
يمكنك استخدام التوكنز في أي وقت لإجراء تحليلات الشارت بالذكاء الاصطناعي SMC/ICT ولن تنتهي صلاحيتها أبداً.
</p>
<div style="text-align: center; margin: 25px 0;">
  <a href="{{website}}" style="display: inline-block; background: linear-gradient(135deg, #D4AF37, #AA7C11); color: #0B0F14; font-weight: 800; font-size: 14px; padding: 14px 32px; border-radius: 12px; text-decoration: none;">الذهاب لمحلل الشارت بالذكاء الاصطناعي ➔</a>
</div>`,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'tpl_membership_upgrade',
    key: 'membership_upgrade',
    nameAr: 'ترقية وتفعيل العضوية (Membership Upgrade)',
    nameEn: 'Membership Upgrade Notification',
    category: 'memberships',
    enabled: true,
    subject: 'مبروك! تم ترقية حسابك إلى {{membership}} 👑',
    preheader: 'عضويتك الملكية مفعلة الآن بالكامل',
    bodyContent: `<h2 style="color: #D4AF37; font-size: 20px; font-weight: 800; margin-top: 0;">مبروك! تم ترقية عضويتك الملكية 👑</h2>
<p style="color: #94A3B8; font-size: 14px; line-height: 1.8;">
أهلاً {{user_name}}، تم ترقية حسابك رسمياً إلى باقة <strong>{{membership}}</strong>.
</p>
<p style="color: #94A3B8; font-size: 14px; line-height: 1.8;">
يمكنك الآن الاستفادة الكاملة من إشارات التداول الحصرية، التنبيهات الفورية عبر Telegram والواتساب، والتحليلات المتقدمة.
</p>`,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'tpl_contact_form_notif',
    key: 'contact_form_notif',
    nameAr: 'إشعار رسالة من نموذج اتصل بنا (Contact Us Notification)',
    nameEn: 'Contact Us Submission Notification',
    category: 'support',
    enabled: true,
    subject: '📩 رسالة جديدة من نموذج اتصل بنا: {{user_name}}',
    preheader: 'قام أحد الزوار بإرسال رسالة جديدة',
    bodyContent: `<h2 style="color: #D4AF37; font-size: 20px; font-weight: 800; margin-top: 0;">وردت رسالة جديدة عبر نموذج اتصل بنا 📩</h2>
<p style="color: #94A3B8; font-size: 14px; line-height: 1.8;">
قام الزائر/العضو <strong>{{user_name}}</strong> بإرسال الاستفسار التالي:
</p>
<table style="width: 100%; border-collapse: collapse; margin: 20px 0; background-color: #0B0F14; border-radius: 12px;">
  <tr><td style="padding: 12px; color: #94A3B8; border-bottom: 1px solid #232B36;">الاسم:</td><td style="padding: 12px; color: #FFFFFF; font-weight: bold; border-bottom: 1px solid #232B36;">{{user_name}}</td></tr>
  <tr><td style="padding: 12px; color: #94A3B8; border-bottom: 1px solid #232B36;">البريد الإلكتروني:</td><td style="padding: 12px; color: #D4AF37; font-weight: bold; border-bottom: 1px solid #232B36;">{{email}}</td></tr>
  <tr><td style="padding: 12px; color: #94A3B8;">التاريخ:</td><td style="padding: 12px; color: #FFFFFF;">{{date}}</td></tr>
</table>
<div style="background-color: #0B0F14; border-right: 4px solid #D4AF37; border-radius: 10px; padding: 18px; margin: 20px 0;">
  <span style="font-size: 11px; color: #D4AF37; display: block; margin-bottom: 6px; font-weight: bold;">محتوى الرسالة:</span>
  <p style="color: #F8FAFC; font-size: 14px; line-height: 1.7; margin: 0; white-space: pre-wrap;">{{custom_message}}</p>
</div>`,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'tpl_admin_alert',
    key: 'admin_alert',
    nameAr: 'تنبيه نظام الإدارة (Admin System Alert)',
    nameEn: 'Admin System Alert',
    category: 'system',
    enabled: true,
    subject: '🚨 [تنبيه نظام الإدارة] - {{subject}}',
    preheader: 'إشعار هام من منصة GoldPulse Live',
    bodyContent: `<h2 style="color: #EF4444; font-size: 20px; font-weight: 800; margin-top: 0;">تنبيه نظام الإدارة 🚨</h2>
<p style="color: #94A3B8; font-size: 14px; line-height: 1.8;">
تفاصيل التنبيه الوارد من النظام:
</p>
<div style="background-color: #0B0F14; border: 1px solid #232B36; border-radius: 12px; padding: 18px; margin: 20px 0;">
  <p style="color: #F8FAFC; font-size: 14px; line-height: 1.7; margin: 0;">{{custom_message}}</p>
</div>`,
    updatedAt: new Date().toISOString(),
  },
];

// Helper functions for reading/writing JSON files
function loadDataFromFile<T>(filePath: string, defaultVal: T): T {
  try {
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(content);
    }
  } catch (e) {
    console.error(`Error reading file ${filePath}:`, e);
  }
  return defaultVal;
}

function saveDataToFile<T>(filePath: string, data: T) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (e) {
    console.error(`Error writing file ${filePath}:`, e);
  }
}

// Initial Data Loading
function initEmailCenterStore() {
  providers = loadDataFromFile<EmailProviderConfig[]>(PROVIDERS_FILE, DEFAULT_PROVIDERS);
  templates = loadDataFromFile<EmailTemplate[]>(TEMPLATES_FILE, DEFAULT_TEMPLATES);
  emailLogs = loadDataFromFile<EmailLogItem[]>(LOGS_FILE, []);
  emailSettings = loadDataFromFile<EmailCenterSettings>(SETTINGS_FILE, emailSettings);

  // Sync API keys from env if provider exists
  const resendProv = providers.find((p) => p.type === 'resend');
  if (resendProv) {
    const envKey = (process.env.RESEND_API_KEY || '').trim();
    if (envKey) {
      resendProv.apiKey = envKey;
    }
  }
}

initEmailCenterStore();

export const emailCenterService = {
  // --- PROVIDERS MANAGEMENT ---
  getProviders(): EmailProviderConfig[] {
    return providers;
  },

  getActiveProvider(): EmailProviderConfig | undefined {
    return providers.find((p) => p.isDefault) || providers[0];
  },

  saveProvider(provider: Partial<EmailProviderConfig>): EmailProviderConfig {
    let existing = providers.find((p) => p.id === provider.id);
    if (!existing) {
      const newProv: EmailProviderConfig = {
        id: provider.id || `prov_${Date.now()}`,
        name: provider.name || 'جديد SMTP',
        type: provider.type || 'smtp',
        host: provider.host || '',
        port: provider.port || 587,
        username: provider.username || '',
        password: provider.password || '',
        apiKey: provider.apiKey || '',
        encryption: provider.encryption || 'TLS',
        fromName: provider.fromName || 'GoldPulse Live',
        fromEmail: provider.fromEmail || 'no-reply@goldpulselive.com',
        replyToEmail: provider.replyToEmail || 'support@goldpulselive.com',
        isDefault: provider.isDefault || false,
        status: provider.status || 'active',
      };
      if (newProv.isDefault) {
        providers.forEach((p) => (p.isDefault = false));
      }
      providers.push(newProv);
      existing = newProv;
    } else {
      const nextPatch: Partial<EmailProviderConfig> = { ...provider };
      if (typeof nextPatch.password === 'string' && /^[•*]+$/.test(nextPatch.password.trim())) {
        delete nextPatch.password;
      }
      if (typeof nextPatch.apiKey === 'string' && /^[•*]+$/.test(nextPatch.apiKey.trim())) {
        delete nextPatch.apiKey;
      }
      Object.assign(existing, nextPatch);
      if (provider.isDefault) {
        providers.forEach((p) => {
          if (p.id !== existing?.id) p.isDefault = false;
        });
      }
    }
    saveDataToFile(PROVIDERS_FILE, providers);
    return existing;
  },

  setActiveProvider(providerId: string): boolean {
    const prov = providers.find((p) => p.id === providerId);
    if (!prov) return false;
    providers.forEach((p) => (p.isDefault = p.id === providerId));
    saveDataToFile(PROVIDERS_FILE, providers);
    return true;
  },

  deleteProvider(providerId: string): boolean {
    const idx = providers.findIndex((p) => p.id === providerId);
    if (idx === -1) return false;
    if (providers[idx].isDefault && providers.length > 1) {
      const nextActive = providers.find((p) => p.id !== providerId);
      if (nextActive) nextActive.isDefault = true;
    }
    providers.splice(idx, 1);
    saveDataToFile(PROVIDERS_FILE, providers);
    return true;
  },

  // --- TEMPLATES MANAGEMENT ---
  getTemplates(): EmailTemplate[] {
    return templates;
  },

  getTemplateByKey(key: string): EmailTemplate | undefined {
    return templates.find((t) => t.key === key || t.id === key);
  },

  saveTemplate(template: Partial<EmailTemplate>): EmailTemplate {
    let existing = templates.find((t) => t.id === template.id || (template.key && t.key === template.key));
    if (!existing) {
      const newTpl: EmailTemplate = {
        id: template.id || `tpl_${Date.now()}`,
        key: template.key || `custom_${Date.now()}`,
        nameAr: template.nameAr || 'قالب جديد',
        nameEn: template.nameEn || 'New Template',
        category: template.category || 'custom',
        subject: template.subject || 'موضوع الرسالة',
        bodyContent: template.bodyContent || '<p>محتوى الرسالة</p>',
        enabled: template.enabled !== false,
        isCustom: template.isCustom !== false,
        updatedAt: new Date().toISOString(),
        ...template,
      };
      templates.push(newTpl);
      existing = newTpl;
    } else {
      Object.assign(existing, template, { updatedAt: new Date().toISOString() });
    }
    saveDataToFile(TEMPLATES_FILE, templates);
    return existing;
  },

  toggleTemplateEnabled(templateId: string, enabled: boolean): boolean {
    const tpl = templates.find((t) => t.id === templateId || t.key === templateId);
    if (!tpl) return false;
    tpl.enabled = enabled;
    tpl.updatedAt = new Date().toISOString();
    saveDataToFile(TEMPLATES_FILE, templates);
    return true;
  },

  cloneTemplate(templateId: string): EmailTemplate | null {
    const original = templates.find((t) => t.id === templateId || t.key === templateId);
    if (!original) return null;
    const cloned: EmailTemplate = {
      ...original,
      id: `tpl_clone_${Date.now()}`,
      key: `${original.key}_copy_${Math.floor(Math.random() * 1000)}`,
      nameAr: `${original.nameAr} (نسخة)`,
      nameEn: `${original.nameEn} (Copy)`,
      isCustom: true,
      updatedAt: new Date().toISOString(),
    };
    templates.push(cloned);
    saveDataToFile(TEMPLATES_FILE, templates);
    return cloned;
  },

  deleteTemplate(templateId: string): boolean {
    const idx = templates.findIndex((t) => t.id === templateId);
    if (idx === -1) return false;
    templates.splice(idx, 1);
    saveDataToFile(TEMPLATES_FILE, templates);
    return true;
  },

  // --- LOGS MANAGEMENT ---
  getLogs(query?: { search?: string; status?: string; limit?: number }): EmailLogItem[] {
    let result = [...emailLogs];
    if (query?.status && query.status !== 'ALL') {
      result = result.filter((l) => l.status === query.status);
    }
    if (query?.search && query.search.trim()) {
      const q = query.search.toLowerCase().trim();
      result = result.filter(
        (l) =>
          l.recipientEmail.toLowerCase().includes(q) ||
          (l.recipientName && l.recipientName.toLowerCase().includes(q)) ||
          l.subject.toLowerCase().includes(q) ||
          l.templateKey.toLowerCase().includes(q)
      );
    }
    result.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    if (query?.limit) {
      result = result.slice(0, query.limit);
    }
    return result;
  },

  clearLogs(): boolean {
    emailLogs = [];
    saveDataToFile(LOGS_FILE, emailLogs);
    return true;
  },

  addLog(item: Omit<EmailLogItem, 'id' | 'timestamp'>): EmailLogItem {
    const log: EmailLogItem = {
      id: `log_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      ...item,
    };
    emailLogs.unshift(log);
    if (emailLogs.length > 1000) {
      emailLogs = emailLogs.slice(0, 1000);
    }
    saveDataToFile(LOGS_FILE, emailLogs);
    return log;
  },

  // --- SETTINGS MANAGEMENT ---
  getSettings(): EmailCenterSettings {
    return emailSettings;
  },

  saveSettings(newSettings: Partial<EmailCenterSettings>): EmailCenterSettings {
    emailSettings = { ...emailSettings, ...newSettings };
    saveDataToFile(SETTINGS_FILE, emailSettings);
    return emailSettings;
  },

  // --- OTP ENGINE ---
  generateOtp(email: string): { otpCode: string; expiresAt: number; cooldownActive?: boolean; retryAfterSec?: number } {
    const cleanEmail = email.toLowerCase().trim();
    const now = Date.now();

    // Evict expired OTPs & cap memory growth
    if (otpStore.size > 500) {
      for (const [k, rec] of otpStore.entries()) {
        if (rec.expiresAt < now || rec.isUsed) otpStore.delete(k);
      }
      if (otpStore.size > 5000) {
        const firstKey = otpStore.keys().next().value;
        if (firstKey) otpStore.delete(firstKey);
      }
    }

    // Enforce 60s resend cooldown per email so callers cannot spam or reset attempt counters
    const existing = otpStore.get(cleanEmail);
    if (existing && !existing.isUsed && now - existing.createdAt < 60_000) {
      const retryAfterSec = Math.max(1, Math.ceil((60_000 - (now - existing.createdAt)) / 1000));
      return {
        otpCode: '',
        expiresAt: existing.expiresAt,
        cooldownActive: true,
        retryAfterSec,
      };
    }

    // Generate cryptographically secure 6-digit numeric code
    const otpCode = String(crypto.randomInt(100000, 1000000));
    const validityMs = (emailSettings.otpValidityMinutes || 10) * 60 * 1000;
    const expiresAt = now + validityMs;

    otpStore.set(cleanEmail, {
      email: cleanEmail,
      otpCode,
      createdAt: now,
      expiresAt,
      attemptsCount: 0,
      isUsed: false,
    });

    return { otpCode, expiresAt };
  },

  verifyOtp(email: string, inputCode: string): { success: boolean; message: string } {
    const cleanEmail = email.toLowerCase().trim();
    const record = otpStore.get(cleanEmail);

    if (!record) {
      return { success: false, message: 'لم يتم العثور على رمز OTP لهذا البريد. يرجى طلب رمز جديد.' };
    }

    if (record.isUsed) {
      return { success: false, message: 'تم استخدام رمز OTP هذا من قبل. يرجى طلب رمز جديد.' };
    }

    if (Date.now() > record.expiresAt) {
      otpStore.delete(cleanEmail);
      return { success: false, message: 'انتهت صلاحية رمز OTP (المحددة بـ 10 دقائق). يرجى أخذ رمز جديد.' };
    }

    if (record.attemptsCount >= (emailSettings.otpMaxAttempts || 5)) {
      return { success: false, message: 'تجاوزت الحد الأقصى للمحاولات الخاطئة. يرجى انتظار 15 دقيقة وطلب رمز جديد.' };
    }

    const expectedBuf = Buffer.from(record.otpCode.trim(), 'utf8');
    const providedBuf = Buffer.from(String(inputCode || '').trim(), 'utf8');
    const matches =
      expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);

    if (!matches) {
      record.attemptsCount += 1;
      return { success: false, message: `رمز OTP غير صحيح. متبقي لديك (${(emailSettings.otpMaxAttempts || 5) - record.attemptsCount}) محاولات.` };
    }

    // Success! Mark as single-use consumed
    record.isUsed = true;
    return { success: true, message: 'تم تفعيل رمز OTP بنجاح ✓' };
  },

  // --- HTML RENDERING & DYNAMIC VARIABLES REPLACEMENT ---
  renderTemplate(
    template: EmailTemplate,
    variables: Record<string, string | number>
  ): { subject: string; html: string } {
    const safeUrlVar = (raw: unknown, fallback: string) => {
      const s = String(raw || '').trim();
      return /^https?:\/\//i.test(s) ? escapeEmailHtml(s) : escapeEmailHtml(fallback);
    };
    const allVars: Record<string, string> = {
      user_name: escapeEmailHtml(variables.user_name || variables.name || variables.username || 'عميل GoldPulse Live'),
      username: escapeEmailHtml(variables.username || variables.user_name || 'user'),
      email: escapeEmailHtml(variables.email || ''),
      otp: escapeEmailHtml(variables.otp || variables.otpCode || '000000'),
      verification_link: safeUrlVar(variables.verification_link, `${emailSettings.websiteUrl}/#verify-email`),
      reset_link: safeUrlVar(variables.reset_link, `${emailSettings.websiteUrl}/#reset-password`),
      membership: escapeEmailHtml(variables.membership || variables.planName || 'Royal Membership'),
      tokens: escapeEmailHtml(variables.tokens || '50'),
      payment_amount: escapeEmailHtml(variables.payment_amount || variables.amount || '$99'),
      order_number: escapeEmailHtml(variables.order_number || variables.orderId || `ORD-${Date.now()}`),
      date: escapeEmailHtml(variables.date || new Date().toLocaleString('ar-EG')),
      website: safeUrlVar(emailSettings.websiteUrl, 'https://goldpulselive.com'),
      support_email: escapeEmailHtml(emailSettings.supportEmail),
      custom_message: escapeEmailHtml(variables.custom_message || variables.message || ''),
      ...Object.fromEntries(
        Object.entries(variables).map(([k, v]) => [
          k,
          k.endsWith('_link') ? safeUrlVar(v, emailSettings.websiteUrl) : escapeEmailHtml(v),
        ])
      ),
    };

    let subject = template.subject;
    let body = template.bodyContent;

    // Replace all {{var}} placeholders
    Object.keys(allVars).forEach((key) => {
      const reg = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'gi');
      subject = subject.replace(reg, allVars[key]);
      body = body.replace(reg, allVars[key]);
    });

    const title = subject;
    const headerTitle = template.headerTitle || emailSettings.globalHeaderTitle;
    const headerSubtitle = template.headerSubtitle || emailSettings.globalHeaderSubtitle;
    const logoUrl = template.logoUrl || emailSettings.globalLogoUrl;
    const footerText = template.footerText || emailSettings.globalFooterText;

    const fullHtml = `
<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #0B0F14;
      font-family: ${template.fontFamily || "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"};
      color: ${template.textColor || '#E2E8F0'};
      direction: rtl;
      text-align: right;
    }
    .wrapper {
      width: 100%;
      background-color: #0B0F14;
      padding: 30px 10px;
    }
    .container {
      max-width: 620px;
      margin: 0 auto;
      background-color: ${template.brandColor || '#151B23'};
      border: 1px solid ${template.goldColor || '#D4AF37'};
      border-radius: 20px;
      overflow: hidden;
      box-shadow: 0 10px 35px rgba(0,0,0,0.6);
    }
    .header {
      background: linear-gradient(135deg, #0B0F14 0%, #1A222C 100%);
      padding: 25px 20px;
      text-align: center;
      border-bottom: 2px solid ${template.goldColor || '#D4AF37'};
    }
    .brand-logo-img {
      max-height: 48px;
      width: auto;
      margin-bottom: 8px;
    }
    .brand-title {
      color: #FFFFFF;
      font-size: 20px;
      font-weight: 800;
      margin: 0;
    }
    .brand-subtitle {
      color: ${template.goldColor || '#D4AF37'};
      font-size: 11px;
      font-weight: 600;
      margin-top: 4px;
    }
    .content {
      padding: 30px 25px;
    }
    .footer {
      background-color: #0B0F14;
      padding: 20px;
      text-align: center;
      border-top: 1px solid #232B36;
      font-size: 11px;
      color: #64748B;
    }
    .footer a {
      color: ${template.goldColor || '#D4AF37'};
      text-decoration: none;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        ${logoUrl ? `<img src="${logoUrl}" alt="GoldPulse Logo" class="brand-logo-img" />` : ''}
        <div class="brand-title">${headerTitle}</div>
        <div class="brand-subtitle">${headerSubtitle}</div>
      </div>
      <div class="content">
        ${body}
      </div>
      <div class="footer">
        <p>${footerText}</p>
        <p style="margin-top: 5px;">
          <a href="${emailSettings.websiteUrl}" target="_blank">الموقع الرسمي</a> | 
          <a href="mailto:${emailSettings.supportEmail}">الدعم الفني</a>
        </p>
        ${template.signature ? `<p style="margin-top: 10px; color: #D4AF37;">${template.signature}</p>` : ''}
        <p style="margin-top: 12px; font-size: 10px; color: #475569;">&copy; ${new Date().getFullYear()} GoldPulse Live. جميع الحقوق محفوظة.</p>
      </div>
    </div>
  </div>
</body>
</html>`;

    return { subject, html: fullHtml };
  },

  // --- DISPATCH EMAIL ENGINE ---
  async sendEmail(params: {
    templateKey: string;
    to: string;
    toName?: string;
    variables?: Record<string, any>;
    providerId?: string;
  }): Promise<{ success: boolean; message: string; logId?: string; resendId?: string }> {
    const provider = params.providerId ? providers.find((p) => p.id === params.providerId) : this.getActiveProvider();

    if (!provider) {
      const err = 'لم يتم العثور على مزود خدمة بريد إلكتروني نشط (SMTP/Resend).';
      this.addLog({
        recipientEmail: params.to,
        recipientName: params.toName,
        templateKey: params.templateKey,
        subject: 'خطأ إرسال',
        providerName: 'None',
        status: 'FAILED',
        errorDetails: err,
      });
      return { success: false, message: err };
    }

    const tpl = this.getTemplateByKey(params.templateKey);

    if (!tpl) {
      const err = `قالب البريد (${params.templateKey}) غير موجود.`;
      this.addLog({
        recipientEmail: params.to,
        recipientName: params.toName,
        templateKey: params.templateKey,
        subject: 'قالب غير معروف',
        providerName: provider.name,
        status: 'FAILED',
        errorDetails: err,
      });
      return { success: false, message: err };
    }

    if (!tpl.enabled) {
      const msg = `تم تعطيل إرسال هذا القالب (${tpl.nameAr}) من لوحة الإدارة.`;
      this.addLog({
        recipientEmail: params.to,
        recipientName: params.toName,
        templateKey: params.templateKey,
        subject: tpl.subject,
        providerName: provider.name,
        status: 'DISABLED',
        errorDetails: msg,
      });
      return { success: false, message: msg };
    }

    const rendered = this.renderTemplate(tpl, {
      ...params.variables,
      user_name: params.toName || params.variables?.user_name || params.to.split('@')[0],
      email: params.to,
    });

    const fromAddress = `"${provider.fromName}" <${tpl.senderEmail || provider.fromEmail}>`;

    // A. RESEND PROVIDER ENGINE
    if (provider.type === 'resend' || (provider.apiKey && !provider.host)) {
      const apiKey = (provider.apiKey && provider.apiKey.trim().length > 0)
        ? provider.apiKey.trim()
        : (process.env.RESEND_API_KEY ? process.env.RESEND_API_KEY.trim() : '');

      if (!apiKey) {
        const err = 'مفتاح RESEND_API_KEY غير متوفر في إعدادات البيئة (process.env.RESEND_API_KEY).';
        console.error(`❌ [Email Center Error]: ${err}`);
        this.addLog({
          recipientEmail: params.to,
          recipientName: params.toName,
          templateKey: params.templateKey,
          subject: params.templateKey === 'otp_verification' ? 'OTP Verification' : rendered.subject,
          providerName: provider.name,
          status: 'FAILED',
          errorDetails: err,
          renderedHtml: params.templateKey === 'otp_verification' ? redactOtpFromHtml(rendered.html) : rendered.html,
        });
        return { success: false, message: err };
      }

      console.log(`📧 [Email Center Resend Dispatch]: Sending template "${params.templateKey}" to "${params.to}" via Resend from "${fromAddress}"...`);

      try {
        const resend = new Resend(apiKey);
        const data = await resend.emails.send({
          from: fromAddress,
          to: [params.to],
          subject: rendered.subject,
          html: rendered.html,
          replyTo: provider.replyToEmail,
        });

        if (data.error) {
          const err = data.error.message || 'خطأ في Resend API';
          console.error(`❌ [Email Center Resend API Error]: Code=${data.error.name}, Message=${data.error.message}`);
          this.addLog({
            recipientEmail: params.to,
            recipientName: params.toName,
            templateKey: params.templateKey,
            subject: params.templateKey === 'otp_verification' ? 'OTP Verification' : rendered.subject,
            providerName: provider.name,
            status: 'FAILED',
            errorDetails: err,
            renderedHtml: params.templateKey === 'otp_verification' ? redactOtpFromHtml(rendered.html) : rendered.html,
          });
          return { success: false, message: err };
        }

        console.log(`✅ [Email Center Resend Success]: ID=${data.data?.id}, To=${params.to}`);

        const log = this.addLog({
          recipientEmail: params.to,
          recipientName: params.toName,
          templateKey: params.templateKey,
          subject: params.templateKey === 'otp_verification' ? 'OTP Verification' : rendered.subject,
          providerName: provider.name,
          status: 'SUCCESS',
          resendId: data.data?.id,
          renderedHtml: params.templateKey === 'otp_verification' ? redactOtpFromHtml(rendered.html) : rendered.html,
        });

        return {
          success: true,
          message: `تم إرسال البريد الإلكتروني بنجاح عبر Resend إلى (${params.to})`,
          logId: log.id,
          resendId: data.data?.id,
        };
      } catch (e: any) {
        const err = e.message || 'استثناء عند الإرسال عبر Resend';
        console.error(`❌ [Email Center Resend Exception]:`, e);
        this.addLog({
          recipientEmail: params.to,
          recipientName: params.toName,
          templateKey: params.templateKey,
          subject: params.templateKey === 'otp_verification' ? 'OTP Verification' : rendered.subject,
          providerName: provider.name,
          status: 'FAILED',
          errorDetails: err,
          renderedHtml: params.templateKey === 'otp_verification' ? redactOtpFromHtml(rendered.html) : rendered.html,
        });
        return { success: false, message: err };
      }
    }

    // B. SMTP PROVIDER ENGINE (Nodemailer for Gmail, Zoho, Outlook, SES, Custom SMTP)
    try {
      const transporter = nodemailer.createTransport({
        host: provider.host,
        port: provider.port || 587,
        secure: provider.encryption === 'SSL' || provider.port === 465,
        auth:
          provider.username && provider.password
            ? {
                user: provider.username,
                pass: provider.password,
              }
            : undefined,
        tls: {
          rejectUnauthorized: process.env.SMTP_ALLOW_SELF_SIGNED !== 'true',
        },
      });

      const info = await transporter.sendMail({
        from: fromAddress,
        to: params.to,
        subject: rendered.subject,
        html: rendered.html,
        replyTo: provider.replyToEmail,
      });

      const log = this.addLog({
        recipientEmail: params.to,
        recipientName: params.toName,
        templateKey: params.templateKey,
        subject: params.templateKey === 'otp_verification' ? 'OTP Verification' : rendered.subject,
        providerName: provider.name,
        status: 'SUCCESS',
        resendId: info.messageId,
        renderedHtml: params.templateKey === 'otp_verification' ? redactOtpFromHtml(rendered.html) : rendered.html,
      });

      return {
        success: true,
        message: `تم إرسال البريد الإلكتروني بنجاح عبر SMTP (${provider.name}) إلى (${params.to})`,
        logId: log.id,
        resendId: info.messageId,
      };
    } catch (e: any) {
      const err = e.message || 'فشل الاتصال بسيرفر SMTP الإرسال';
      this.addLog({
        recipientEmail: params.to,
        recipientName: params.toName,
        templateKey: params.templateKey,
        subject: params.templateKey === 'otp_verification' ? 'OTP Verification' : rendered.subject,
        providerName: provider.name,
        status: 'FAILED',
        errorDetails: err,
        renderedHtml: params.templateKey === 'otp_verification' ? redactOtpFromHtml(rendered.html) : rendered.html,
      });
      return { success: false, message: err };
    }
  },
};
