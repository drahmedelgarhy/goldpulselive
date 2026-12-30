import { Router, Request, Response, NextFunction } from 'express';
import { emailCenterService } from './emailCenterService';
import { requireAdmin } from './authRouter';

export const emailCenterRouter = Router();

const emailCenterBuckets = new Map<string, number[]>();
function emailCenterRateLimit(bucket: string, max: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const trustForwarded = process.env.TRUST_PROXY === 'true';
    const forwarded = trustForwarded ? req.headers['x-forwarded-for'] : undefined;
    const rawIp = Array.isArray(forwarded)
      ? forwarded[0]
      : typeof forwarded === 'string'
      ? forwarded.split(',')[0]
      : req.ip || req.socket?.remoteAddress || 'unknown';
    const ip = String(rawIp || 'unknown').trim();
    const key = `${bucket}:${ip}`;
    const recent = (emailCenterBuckets.get(key) || []).filter((ts) => ts > now - windowMs);
    if (recent.length >= max) {
      const retryAfterSec = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        error: 'تم تجاوز الحد المسموح من المحاولات. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.',
        retryAfterSec,
      });
    }
    recent.push(now);
    emailCenterBuckets.set(key, recent);
    if (emailCenterBuckets.size > 4000) {
      for (const [k, arr] of emailCenterBuckets.entries()) {
        if (arr.every((ts) => ts <= now - windowMs)) emailCenterBuckets.delete(k);
      }
    }
    return next();
  };
}

// 1. Get Providers (Admin only, masked secrets)
emailCenterRouter.get('/providers', requireAdmin, (req: Request, res: Response) => {
  const providers = emailCenterService.getProviders();
  const active = emailCenterService.getActiveProvider();
  const sanitized = providers.map((p) => ({
    ...p,
    password: p.password ? '••••••••' : '',
    apiKey: p.apiKey ? '••••••••' : '',
  }));
  res.json({
    success: true,
    providers: sanitized,
    activeProviderId: active?.id,
  });
});

// 2. Save / Edit Provider (Admin only)
emailCenterRouter.post('/providers', requireAdmin, (req: Request, res: Response) => {
  const providerData = req.body || {};
  if (!providerData.name || !providerData.type) {
    return res.status(400).json({ success: false, error: 'اسم المزود ونوعه مطلوبة' });
  }

  const saved = emailCenterService.saveProvider(providerData);
  res.json({
    success: true,
    message: 'تم حفظ بيانات مزود البريد بنجاح',
    provider: {
      ...saved,
      password: saved.password ? '••••••••' : '',
      apiKey: saved.apiKey ? '••••••••' : '',
    },
  });
});

// 3. Set Active Provider (Admin only)
emailCenterRouter.post('/providers/active', requireAdmin, (req: Request, res: Response) => {
  const { providerId } = req.body || {};
  if (!providerId) {
    return res.status(400).json({ success: false, error: 'معرف المزود مطلوب' });
  }

  const ok = emailCenterService.setActiveProvider(providerId);
  if (!ok) {
    return res.status(404).json({ success: false, error: 'لم يتم العثور على هذا المزود' });
  }

  res.json({
    success: true,
    message: 'تم تعيين المزود المختار كمزود افتراضي أساسي بنجاح',
  });
});

// 4. Delete Provider (Admin only)
emailCenterRouter.delete('/providers/:id', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const ok = emailCenterService.deleteProvider(id);
  res.json({
    success: ok,
    message: ok ? 'تم حذف المزود بنجاح' : 'لم يتم العثور على المزود المطلوب',
  });
});

// 5. Test Provider Connection / Send Test Email (Admin only)
emailCenterRouter.post('/providers/test', requireAdmin, async (req: Request, res: Response) => {
  const { providerId, testEmail, recipientName, templateKey } = req.body || {};
  if (!testEmail || !testEmail.includes('@')) {
    return res.status(400).json({ success: false, error: 'بريد الاختبار مطلوب ومجال بريدي صحيح' });
  }

  const result = await emailCenterService.sendEmail({
    templateKey: templateKey || 'otp_verification',
    to: testEmail,
    toName: recipientName || 'مستخدم اختبار',
    variables: {
      otp: '849201',
      user_name: recipientName || 'مستخدم اختبار',
      custom_message: 'هذه رسالة تجريبية للتحقق من سلامة الربط وإعدادات خادم البريد.',
    },
    providerId: providerId,
  });

  res.json(result);
});

// 6. Get Templates (Admin only)
emailCenterRouter.get('/templates', requireAdmin, (req: Request, res: Response) => {
  const templates = emailCenterService.getTemplates();
  res.json({
    success: true,
    templates,
  });
});

// 7. Save / Edit Template (Admin only)
emailCenterRouter.post('/templates', requireAdmin, (req: Request, res: Response) => {
  const templateData = req.body || {};
  if (!templateData.nameAr || !templateData.subject || !templateData.bodyContent) {
    return res.status(400).json({ success: false, error: 'الاسم بالعربية، العنوان، ومحتوى الرسالة مطلوبة' });
  }

  const saved = emailCenterService.saveTemplate(templateData);
  res.json({
    success: true,
    message: 'تم حفظ قالب البريد الإلكتروني بنجاح',
    template: saved,
  });
});

// 8. Toggle Template Status (Admin only)
emailCenterRouter.post('/templates/:id/toggle', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const { enabled } = req.body;
  const ok = emailCenterService.toggleTemplateEnabled(id, Boolean(enabled));
  res.json({
    success: ok,
    message: ok ? `تم ${enabled ? 'تفعيل' : 'تعطيل'} القالب بنجاح` : 'القالب غير موجود',
  });
});

// 9. Clone Template (Admin only)
emailCenterRouter.post('/templates/:id/clone', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const cloned = emailCenterService.cloneTemplate(id);
  if (!cloned) {
    return res.status(404).json({ success: false, error: 'لم يتم العثور على القالب الأصلي' });
  }

  res.json({
    success: true,
    message: 'تم استنساخ القالب بنجاح',
    template: cloned,
  });
});

// 10. Delete Template (Admin only)
emailCenterRouter.delete('/templates/:id', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const ok = emailCenterService.deleteTemplate(id);
  res.json({
    success: ok,
    message: ok ? 'تم حذف القالب المخصص بنجاح' : 'تعذر حذف القالب',
  });
});

// 11. Get Email Logs (Admin only)
emailCenterRouter.get('/logs', requireAdmin, (req: Request, res: Response) => {
  const search = req.query.search as string;
  const status = req.query.status as string;
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 200;

  const logs = emailCenterService.getLogs({ search, status, limit });
  res.json({
    success: true,
    logs,
  });
});

// 12. Clear Email Logs (Admin only)
emailCenterRouter.delete('/logs', requireAdmin, (req: Request, res: Response) => {
  emailCenterService.clearLogs();
  res.json({
    success: true,
    message: 'تم تفريغ سجلات البريد الإلكتروني بنجاح',
  });
});

// 13. Resend Email Log (Admin only)
emailCenterRouter.post('/logs/resend', requireAdmin, async (req: Request, res: Response) => {
  const { recipientEmail, recipientName, templateKey, variables } = req.body || {};
  if (!recipientEmail || !templateKey) {
    return res.status(400).json({ success: false, error: 'بيانات إعادة الإرسال غير مكتملة' });
  }

  const result = await emailCenterService.sendEmail({
    templateKey,
    to: recipientEmail,
    toName: recipientName,
    variables,
  });

  res.json(result);
});

// 14. Get General Email Settings (Admin only)
emailCenterRouter.get('/settings', requireAdmin, (req: Request, res: Response) => {
  const settings = emailCenterService.getSettings();
  res.json({
    success: true,
    settings,
  });
});

// 15. Save General Email Settings (Admin only)
emailCenterRouter.post('/settings', requireAdmin, (req: Request, res: Response) => {
  const newSettings = req.body || {};
  const saved = emailCenterService.saveSettings(newSettings);
  res.json({
    success: true,
    message: 'تم حفظ إعدادات البريد العامة بنجاح',
    settings: saved,
  });
});

// 16. Generic Send API (Admin only)
emailCenterRouter.post('/send', requireAdmin, async (req: Request, res: Response) => {
  const { templateKey, to, name, variables } = req.body || {};
  if (!templateKey || !to) {
    return res.status(400).json({ success: false, error: 'مفتاح القالب والبريد المستهدف مطلوبة' });
  }

  const result = await emailCenterService.sendEmail({
    templateKey,
    to,
    toName: name,
    variables,
  });

  res.json(result);
});

// 17. Send OTP Verification Code (Rate-limited + 60s per-email resend cooldown)
emailCenterRouter.post(
  '/send-otp',
  emailCenterRateLimit('send_otp', 5, 10 * 60_000),
  async (req: Request, res: Response) => {
    const { email, name } = req.body || {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 150) {
      return res.status(400).json({ success: false, error: 'البريد الإلكتروني مطلوب وصحيح' });
    }

    const gen = emailCenterService.generateOtp(cleanEmail);
    if (gen.cooldownActive) {
      res.setHeader('Retry-After', String(gen.retryAfterSec || 60));
      return res.status(429).json({
        success: false,
        error: `يرجى الانتظار ${gen.retryAfterSec || 60} ثانية قبل إعادة إرسال رمز التحقق.`,
        retryAfterSec: gen.retryAfterSec,
      });
    }

    const safeName = String(name || cleanEmail.split('@')[0]).slice(0, 80);
    const result = await emailCenterService.sendEmail({
      templateKey: 'otp_verification',
      to: cleanEmail,
      toName: safeName,
      variables: {
        otp: gen.otpCode,
        user_name: safeName,
      },
    });

    res.json({
      success: result.success,
      message: result.message,
      logId: result.logId,
    });
  }
);

// 18. Verify OTP Code (Rate-limited)
emailCenterRouter.post(
  '/verify-otp',
  emailCenterRateLimit('verify_otp', 10, 10 * 60_000),
  (req: Request, res: Response) => {
    const { email, otpCode } = req.body || {};
    if (typeof email !== 'string' || typeof otpCode !== 'string' || !email.trim() || !otpCode.trim()) {
      return res.status(400).json({ success: false, error: 'البريد الإلكتروني ورمز OTP مطلوبة' });
    }

    const result = emailCenterService.verifyOtp(email, otpCode);
    res.json(result);
  }
);

// 19. Contact Us Form Submission (Rate-limited + no unauthenticated third-party email relay)
emailCenterRouter.post(
  '/contact-us',
  emailCenterRateLimit('contact_us', 5, 10 * 60_000),
  async (req: Request, res: Response) => {
    const { name, email, subject, message } = req.body || {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanName = typeof name === 'string' ? name.trim().slice(0, 100) : '';
    const cleanSubject = typeof subject === 'string' ? subject.trim().slice(0, 150) : 'استفسار من نموذج اتصل بنا';
    const cleanMessage = typeof message === 'string' ? message.trim().slice(0, 2000) : '';
    if (!cleanName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || !cleanMessage) {
      return res.status(400).json({ success: false, error: 'الاسم، البريد الإلكتروني، ونص الرسالة مطلوبة' });
    }

    const settings = emailCenterService.getSettings();
    const recipient = settings.contactFormRecipientEmail || 'support@goldpulselive.com';

    // Dispatch notification email strictly to Admin Support Recipient (prevent third-party spam relay)
    const adminResult = await emailCenterService.sendEmail({
      templateKey: 'contact_form_notif',
      to: recipient,
      toName: 'إدارة GoldPulse Live',
      variables: {
        user_name: cleanName,
        email: cleanEmail,
        subject: cleanSubject,
        custom_message: cleanMessage,
        date: new Date().toLocaleString('ar-EG'),
      },
    });

    res.json({
      success: adminResult.success,
      message: adminResult.success ? 'تم إرسال رسالتك إلى إدارة المنصة بنجاح ✓' : adminResult.message,
    });
  }
);
