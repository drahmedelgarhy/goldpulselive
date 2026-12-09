import { Resend } from 'resend';

// Sender email addresses according to GoldPulse domain setup (goldpulselive.com)
export const EMAIL_SENDERS = {
  NO_REPLY: 'GoldPulse <no-reply@goldpulselive.com>',
  PAYMENT: 'GoldPulse Payments <payment@goldpulselive.com>',
  SUPPORT: 'GoldPulse Support <support@goldpulselive.com>',
  HELLO: 'GoldPulse <hello@goldpulselive.com>',
};

function getResendClient(): Resend | null {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey || apiKey === '' || apiKey.includes('YOUR_RESEND_API_KEY')) {
    console.error('❌ [Resend Email Service Error]: process.env.RESEND_API_KEY is not configured or empty.');
    return null;
  }
  return new Resend(apiKey);
}

/**
 * Base HTML wrapper for GoldPulse emails with luxury gold theme
 */
function renderBaseTemplate(title: string, bodyContent: string, footerNote?: string): string {
  return `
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
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #E2E8F0;
      direction: rtl;
      text-align: right;
    }
    .wrapper {
      width: 100%;
      background-color: #0B0F14;
      padding: 40px 10px;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      background-color: #151B23;
      border: 1px solid #D4AF37;
      border-radius: 20px;
      overflow: hidden;
      box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    }
    .header {
      background: linear-gradient(135deg, #0B0F14 0%, #1A222C 100%);
      padding: 30px 20px;
      text-align: center;
      border-bottom: 2px solid #D4AF37;
    }
    .brand-logo {
      display: inline-block;
      width: 50px;
      height: 50px;
      background: linear-gradient(135deg, #D4AF37, #AA7C11);
      color: #0B0F14;
      border-radius: 12px;
      line-height: 50px;
      font-weight: 900;
      font-size: 22px;
      margin-bottom: 10px;
    }
    .brand-title {
      color: #FFFFFF;
      font-size: 22px;
      font-weight: 800;
      margin: 0;
      letter-spacing: 1px;
    }
    .brand-subtitle {
      color: #D4AF37;
      font-size: 12px;
      font-weight: 600;
      margin-top: 4px;
    }
    .content {
      padding: 35px 30px;
    }
    .heading {
      color: #FFFFFF;
      font-size: 20px;
      font-weight: 700;
      margin-top: 0;
      margin-bottom: 15px;
    }
    .paragraph {
      color: #94A3B8;
      font-size: 14px;
      line-height: 1.7;
      margin-bottom: 20px;
    }
    .otp-box {
      background-color: #0B0F14;
      border: 2px dashed #D4AF37;
      border-radius: 16px;
      padding: 20px;
      text-align: center;
      margin: 25px 0;
    }
    .otp-code {
      font-family: 'Courier New', Courier, monospace;
      font-size: 36px;
      font-weight: 900;
      color: #D4AF37;
      letter-spacing: 10px;
      margin: 10px 0;
    }
    .btn {
      display: inline-block;
      background: linear-gradient(135deg, #D4AF37, #AA7C11);
      color: #0B0F14 !important;
      font-weight: 800;
      font-size: 14px;
      padding: 14px 32px;
      border-radius: 12px;
      text-decoration: none;
      margin: 20px 0;
      text-align: center;
      box-shadow: 0 4px 15px rgba(212, 175, 55, 0.3);
    }
    .info-table {
      width: 100%;
      border-collapse: collapse;
      margin: 20px 0;
      background-color: #0B0F14;
      border-radius: 12px;
      overflow: hidden;
    }
    .info-table td {
      padding: 12px 16px;
      border-bottom: 1px solid #232B36;
      font-size: 13px;
    }
    .info-table td.label {
      color: #94A3B8;
      width: 40%;
    }
    .info-table td.value {
      color: #FFFFFF;
      font-weight: 700;
      width: 60%;
    }
    .footer {
      background-color: #0B0F14;
      padding: 25px 20px;
      text-align: center;
      border-top: 1px solid #232B36;
      font-size: 11px;
      color: #64748B;
    }
    .footer a {
      color: #D4AF37;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        <div class="brand-logo">GP</div>
        <div class="brand-title">GoldPulse Live</div>
        <div class="brand-subtitle">منصة تحليلات وإشارات أسواق الذهب والمعادن العالمية</div>
      </div>
      <div class="content">
        ${bodyContent}
      </div>
      <div class="footer">
        <p>هذه الرسالة مرسلة تلقائياً من منصة <strong>GoldPulse Live</strong></p>
        <p style="margin-top: 5px;">
          <a href="https://goldpulselive.com" target="_blank">موقعنا الإلكتروني</a> | 
          <a href="mailto:support@goldpulselive.com">الدعم الفني</a>
        </p>
        ${footerNote ? `<p style="margin-top: 10px; color: #475569;">${footerNote}</p>` : ''}
        <p style="margin-top: 15px; font-size: 10px;">&copy; ${new Date().getFullYear()} GoldPulse Live. جميع الحقوق محفوظة.</p>
      </div>
    </div>
  </div>
</body>
</html>
  `;
}

export const emailTemplates = {
  // 1. Welcome Email (hello@goldpulselive.com)
  welcomeEmail(name: string): { subject: string; html: string } {
    const subject = `مرحباً بك في GoldPulse Live - رحلتك في التداول الاستثماري تبدأ الآن! 🚀`;
    const body = `
      <h2 class="heading">أهلاً بك، ${name}! 👋</h2>
      <p class="paragraph">
        يسعدنا انضمامك إلى منصة <strong>GoldPulse Live</strong>، المنصة الرائدة في تحليلات وإشارات الذهب والأسواق المالية العالمية المعتمدة على الذكاء الاصطناعي.
      </p>
      <p class="paragraph">
        حسابك الآن نشط ومفعل بالكامل. يمكنك البدء فوراً في استكشاف أسعار الذهب المباشرة، تحليلات الشارتات الذكية، وإشارات التداول.
      </p>
      <div style="text-align: center;">
        <a href="https://goldpulselive.com" class="btn">الانتقال للوحة التحكم والأسواق</a>
      </div>
      <p class="paragraph" style="margin-top: 25px;">
        إذا كانت لديك أي استفسارات أو احتجت للمساعدة، يمكنك التواصل مباشرة مع فريق الدعم الفني عبر <a href="mailto:support@goldpulselive.com" style="color: #D4AF37;">support@goldpulselive.com</a>.
      </p>
    `;
    return { subject, html: renderBaseTemplate('مرحباً بك في GoldPulse Live', body) };
  },

  // 2. Email Verification (no-reply@goldpulselive.com)
  emailVerification(name: string, verificationUrl: string): { subject: string; html: string } {
    const subject = `تأكيد البريد الإلكتروني - GoldPulse Live`;
    const body = `
      <h2 class="heading">مرحباً ${name}</h2>
      <p class="paragraph">
        شكراً لتسجيلك في منصة GoldPulse Live. يرجى الضغط على الزر أدناه لتأكيد ملكية بريدك الإلكتروني وتفعيل جميع ميزات حسابك:
      </p>
      <div style="text-align: center;">
        <a href="${verificationUrl}" class="btn">تأكيد البريد الإلكتروني الآن</a>
      </div>
      <p class="paragraph" style="font-size: 12px; color: #64748B;">
        إذا لم تقم بإنشاء حساب في GoldPulse، يمكنك تجاهل هذه الرسالة بأمان.
      </p>
    `;
    return { subject, html: renderBaseTemplate('تأكيد البريد الإلكتروني', body) };
  },

  // 3. OTP Verification (no-reply@goldpulselive.com)
  otpVerification(name: string, otpCode: string): { subject: string; html: string } {
    const subject = `رمز التحقق الخاص بك (OTP): ${otpCode} - GoldPulse Live`;
    const body = `
      <h2 class="heading">تأكيد الحساب عبر رمز OTP 🔐</h2>
      <p class="paragraph">
        أهلاً ${name}، يرجى استخدام رمز التحقق المؤقت التالي لتأكيد وتفعيل حسابك في GoldPulse Live:
      </p>
      <div class="otp-box">
        <div style="font-size: 12px; color: #94A3B8; font-weight: bold;">رمز التحقق الخاص بك هو:</div>
        <div class="otp-code">${otpCode}</div>
        <div style="font-size: 11px; color: #E2E8F0; margin-top: 5px;">ينتهي رمز OTP خلال 10 دقائق</div>
      </div>
      <p class="paragraph" style="font-size: 12px; color: #64748B; text-align: center;">
        ⚠️ تنبيه أمني: لا تشارك هذا الرمز مع أي شخص. فريق GoldPulse لن يطلب منك هذا الرمز أبداً.
      </p>
    `;
    return { subject, html: renderBaseTemplate('رمز التحقق OTP', body) };
  },

  // 4. Password Reset (no-reply@goldpulselive.com)
  passwordReset(name: string, resetUrl: string): { subject: string; html: string } {
    const subject = `طلب إعادة تعيين كلمة المرور - GoldPulse Live`;
    const body = `
      <h2 class="heading">استعادة كلمة المرور 🔑</h2>
      <p class="paragraph">
        أهلاً ${name}، لقد تلقينا طلباً لإعادة تعيين كلمة المرور الخاصة بحسابك. يمكنك تعيين كلمة مرور جديدة من خلال الضغط على الزر التالي:
      </p>
      <div style="text-align: center;">
        <a href="${resetUrl}" class="btn">إعادة تعيين كلمة المرور</a>
      </div>
      <p class="paragraph" style="font-size: 12px; color: #64748B;">
        هذا الرابط صالحة للاستخدام لمدة 60 دقيقة فقط. إذا لم تطلب إعادة تعيين كلمة المرور، يرجى تجاهل هذه الرسالة وحسابك سيكون آمناً.
      </p>
    `;
    return { subject, html: renderBaseTemplate('إعادة تعيين كلمة المرور', body) };
  },

  // 5. Payment Success (payment@goldpulselive.com)
  paymentSuccess(params: { name: string; amount: string; currency: string; planName: string; orderId: string; paymentMethod: string }): { subject: string; html: string } {
    const subject = `تأكيد نجاح عملية الدفع - طلب #${params.orderId}`;
    const body = `
      <h2 class="heading">تمت عملية الدفع بنجاح! 🎉</h2>
      <p class="paragraph">
        عزيزي/تكي ${params.name}، نشكرك على الاشتراك في GoldPulse Live. تم استلام مبلغ الدفع بنجاح وتفعيل ميزات عضويتك.
      </p>
      <table class="info-table">
        <tr>
          <td class="label">رقم الطلب:</td>
          <td class="value">${params.orderId}</td>
        </tr>
        <tr>
          <td class="label">الباقة المشترك بها:</td>
          <td class="value">${params.planName}</td>
        </tr>
        <tr>
          <td class="label">المبلغ المدفوع:</td>
          <td class="value" style="color: #D4AF37;">${params.amount} ${params.currency}</td>
        </tr>
        <tr>
          <td class="label">طريقة الدفع:</td>
          <td class="value">${params.paymentMethod}</td>
        </tr>
        <tr>
          <td class="label">تاريخ العملية:</td>
          <td class="value">${new Date().toLocaleString('ar-SA')}</td>
        </tr>
      </table>
      <div style="text-align: center;">
        <a href="https://goldpulselive.com" class="btn">الانتقال لتصفح التوصيات والتحليلات</a>
      </div>
    `;
    return { subject, html: renderBaseTemplate('تأكيد نجاح الدفع', body) };
  },

  // 6. Membership Activated (payment@goldpulselive.com)
  membershipActivated(name: string, planName: string, expiresAt: string): { subject: string; html: string } {
    const subject = `تم تفعيل عضوية ${planName} بنجاح! 💎`;
    const body = `
      <h2 class="heading">مبروك! عضويتك المتميزة مفعّلة الآن 👑</h2>
      <p class="paragraph">
        أهلاً ${name}، تم ترقية حسابك رسمياً إلى <strong>${planName}</strong>. يمكنك الآن الاستفادة الكاملة من إشارات التداول الحصرية، التنبيهات الفورية، وتحليلات الشارت بالذكاء الاصطناعي.
      </p>
      <table class="info-table">
        <tr>
          <td class="label">نوع العضوية:</td>
          <td class="value" style="color: #D4AF37;">${planName}</td>
        </tr>
        <tr>
          <td class="label">تاريخ الصلاحية:</td>
          <td class="value">${expiresAt}</td>
        </tr>
        <tr>
          <td class="label">حالة الحساب:</td>
          <td class="value" style="color: #10B981;">نشط ومفعّل ✓</td>
        </tr>
      </table>
      <div style="text-align: center;">
        <a href="https://goldpulselive.com" class="btn">استكشاف الميزات والخدمات الحصرية</a>
      </div>
    `;
    return { subject, html: renderBaseTemplate('تفعيل العضوية', body) };
  },

  // 7. Membership Expiring Soon (payment@goldpulselive.com)
  membershipExpiringSoon(name: string, planName: string, daysLeft: number): { subject: string; html: string } {
    const subject = `تنبيه: عضويتك في ${planName} تنتهي خلال ${daysLeft} أيام!`;
    const body = `
      <h2 class="heading">تنبيه بقرب انتهاء الاشتراك ⚠️</h2>
      <p class="paragraph">
        أهلاً ${name}، نود إعلامك بأن اشتراكك في <strong>${planName}</strong> سينتهي خلال <strong>${daysLeft} أيام</strong>.
      </p>
      <p class="paragraph">
        لتجنب انقطاع إشارات التداول وتنبيهات الأسعار الحية، يرجى تجديد اشتراكك قبل انتهاء الموعد.
      </p>
      <div style="text-align: center;">
        <a href="https://goldpulselive.com" class="btn">تجديد الاشتراك الآن</a>
      </div>
    `;
    return { subject, html: renderBaseTemplate('تجديد الاشتراك', body) };
  },

  // 8. Invoice (payment@goldpulselive.com)
  invoiceEmail(params: { name: string; invoiceNumber: string; amount: string; currency: string; itemsDescription: string; date: string }): { subject: string; html: string } {
    const subject = `فاتورة ضريبية #${params.invoiceNumber} - GoldPulse Live`;
    const body = `
      <h2 class="heading">فاتورة الشراء الضريبية 📄</h2>
      <p class="paragraph">
        عزيزي/تكي ${params.name}، مرفق تفاصيل فاتورة الشراء الخاصة بك في GoldPulse Live:
      </p>
      <table class="info-table">
        <tr>
          <td class="label">رقم الفاتورة:</td>
          <td class="value">${params.invoiceNumber}</td>
        </tr>
        <tr>
          <td class="label">التاريخ:</td>
          <td class="value">${params.date}</td>
        </tr>
        <tr>
          <td class="label">الخدمة / البيان:</td>
          <td class="value">${params.itemsDescription}</td>
        </tr>
        <tr>
          <td class="label">الإجمالي الإجمالي:</td>
          <td class="value" style="color: #D4AF37; font-size: 16px;">${params.amount} ${params.currency}</td>
        </tr>
      </table>
      <p class="paragraph" style="font-size: 12px; color: #94A3B8;">
        تم حفظ هذه الفاتورة في سجل حسابك في لوحة التحكم.
      </p>
    `;
    return { subject, html: renderBaseTemplate('فاتورة الشراء', body) };
  },

  // 9. Contact Support (support@goldpulselive.com)
  contactSupportAck(name: string, ticketId: string, subjectText: string): { subject: string; html: string } {
    const subject = `تم استلام تذكرتك #${ticketId}: ${subjectText}`;
    const body = `
      <h2 class="heading">تم استلام طلب الدعم الفني 🎧</h2>
      <p class="paragraph">
        أهلاً ${name}، لقد استلم فريق الدعم الفني في GoldPulse طلبك برقم تذكرة <strong>#${ticketId}</strong>.
      </p>
      <p class="paragraph">
        يقوم فريقنا بمراجعة استفسارك وسيتم الرد عليك في أقرب وقت ممكن خلال ساعات العمل الرسمية.
      </p>
      <table class="info-table">
        <tr>
          <td class="label">رقم التذكرة:</td>
          <td class="value">#${ticketId}</td>
        </tr>
        <tr>
          <td class="label">موضوع الطلب:</td>
          <td class="value">${subjectText}</td>
        </tr>
        <tr>
          <td class="label">حالة التذكرة:</td>
          <td class="value" style="color: #3B82F6;">قيد المراجعة والتحليل</td>
        </tr>
      </table>
    `;
    return { subject, html: renderBaseTemplate('الدعم الفني GoldPulse', body) };
  },

  // 10. New Support Ticket Admin Notification (support@goldpulselive.com)
  ticketCreatedAdminNotif(params: {
    ticketNumber: string;
    userName: string;
    userEmail: string;
    membershipPlan: string;
    subject: string;
    priority: string;
    department: string;
    description: string;
  }): { subject: string; html: string } {
    const subject = `🚨 [تذكرة دعم جديدة #${params.ticketNumber}] - ${params.subject}`;
    const body = `
      <h2 class="heading" style="color: #D4AF37;">تذكرة دعم فني جديدة وردت للمنصة 🎧</h2>
      <p class="paragraph">
        قام العضو <strong>${params.userName}</strong> (${params.userEmail}) بإنشاء تذكرة دعم جديدة عبر منصة GoldPulse.
      </p>
      <table class="info-table">
        <tr>
          <td class="label">رقم التذكرة:</td>
          <td class="value" style="font-family: monospace; font-weight: bold; color: #D4AF37;">#${params.ticketNumber}</td>
        </tr>
        <tr>
          <td class="label">اسم العميل:</td>
          <td class="value">${params.userName}</td>
        </tr>
        <tr>
          <td class="label">البريد الإلكتروني:</td>
          <td class="value">${params.userEmail}</td>
        </tr>
        <tr>
          <td class="label">نوع العضوية:</td>
          <td class="value" style="font-weight: bold; color: #10B981;">${params.membershipPlan}</td>
        </tr>
        <tr>
          <td class="label">القسم المعني:</td>
          <td class="value">${params.department}</td>
        </tr>
        <tr>
          <td class="label">مستوى الأولوية:</td>
          <td class="value" style="color: #EF4444; font-weight: bold;">${params.priority}</td>
        </tr>
        <tr>
          <td class="label">عنوان الاستفسار:</td>
          <td class="value">${params.subject}</td>
        </tr>
      </table>
      <div style="background-color: #0B0F14; border: 1px solid #232B36; border-radius: 12px; padding: 15px; margin: 20px 0;">
        <span style="font-size: 11px; color: #64748B; display: block; margin-bottom: 5px; font-weight: bold;">تفاصيل المشكلة / الوصف:</span>
        <p style="color: #E2E8F0; font-size: 13px; line-height: 1.6; margin: 0; white-space: pre-wrap;">${params.description}</p>
      </div>
      <div style="text-align: center; margin-top: 25px;">
        <a href="https://goldpulselive.com/#admin-support?id=${params.ticketNumber}" style="display: inline-block; background: linear-gradient(135deg, #D4AF37, #AA7C11); color: #0B0F14; font-weight: 800; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-size: 14px;">
          فتح التذكرة في لوحة الإدارة ➔
        </a>
      </div>
    `;
    return { subject, html: renderBaseTemplate('GoldPulse Admin Notification', body) };
  },

  // 11. Support Ticket Admin Reply User Notification
  ticketReplyUserNotif(params: {
    ticketNumber: string;
    userName: string;
    adminName: string;
    replyContent: string;
  }): { subject: string; html: string } {
    const subject = `تم الرد على تذكرتك #${params.ticketNumber} - GoldPulse Support`;
    const body = `
      <h2 class="heading">تم الرد على تذكرتك برقم #${params.ticketNumber} 💬</h2>
      <p class="paragraph">
        أهلاً ${params.userName}، قام مهندس الدعم الفني (${params.adminName}) بإضافة رد جديد على استفسارك.
      </p>
      <div style="background-color: #0B0F14; border-right: 4px solid #D4AF37; border-radius: 10px; padding: 18px; margin: 20px 0;">
        <span style="font-size: 11px; color: #D4AF37; display: block; margin-bottom: 6px; font-weight: bold;">نص رد الدعم الفني:</span>
        <p style="color: #F8FAFC; font-size: 14px; line-height: 1.7; margin: 0; white-space: pre-wrap;">${params.replyContent}</p>
      </div>
      <p class="paragraph">
        يمكنك الاطلاع على المحادثة الكاملة أو متابعة الرد عبر دخولك لحسابك الشخصي.
      </p>
      <div style="text-align: center; margin-top: 25px;">
        <a href="https://goldpulselive.com/#support-tickets?id=${params.ticketNumber}" style="display: inline-block; background: linear-gradient(135deg, #3B82F6, #1D4ED8); color: #FFFFFF; font-weight: 800; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-size: 14px;">
          متابعة التذكرة في حسابك ➔
        </a>
      </div>
    `;
    return { subject, html: renderBaseTemplate('تحديث الدعم الفني GoldPulse', body) };
  },

  // 12. Support Ticket Closed User Notification
  ticketClosedUserNotif(params: {
    ticketNumber: string;
    userName: string;
  }): { subject: string; html: string } {
    const subject = `تم معالجة وإغلاق التذكرة رقم #${params.ticketNumber} - GoldPulse Support`;
    const body = `
      <h2 class="heading">تم إغلاق التذكرة رقم #${params.ticketNumber} ✅</h2>
      <p class="paragraph">
        أهلاً ${params.userName}، نود إعلامك بأنه تم معالجة طلبك وإغلاق التذكرة برقم <strong>#${params.ticketNumber}</strong>.
      </p>
      <p class="paragraph">
        يسعدنا دائماً تقديم أعلى مستويات الخدمة لك. في حال كان لديك أي استفسار آخر، يسعدنا فتح تذكرة جديدة في أي وقت.
      </p>
      <div style="text-align: center; margin-top: 25px;">
        <a href="https://goldpulselive.com/#support-tickets?id=${params.ticketNumber}" style="display: inline-block; background: #232B36; color: #E2E8F0; font-weight: 700; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-size: 14px;">
          عرض أرشيف التذكرة ➔
        </a>
      </div>
    `;
    return { subject, html: renderBaseTemplate('إغلاق تذكرة الدعم الفني', body) };
  },

  // 13. Payment Rejected (payment@goldpulselive.com)
  paymentRejected(params: { name: string; planName: string; amount: string; reason: string }): { subject: string; html: string } {
    const subject = `تحديث بخصوص طلب الاشتراك - تعذر قبول الدفع عبر USDT`;
    const body = `
      <h2 class="heading" style="color: #EF4444;">تعذر تأكيد عملية الدفع ⚠️</h2>
      <p class="paragraph">
        عزيزي/تكي ${params.name}، يؤسفنا إعلامك بأنه تعذر قبول وإتمام طلب الدفع الخاص باشتراكك في <strong>${params.planName}</strong> بمبلغ <strong>$${params.amount} USDT</strong>.
      </p>
      <div style="background-color: #0B0F14; border-right: 4px solid #EF4444; border-radius: 10px; padding: 18px; margin: 20px 0;">
        <span style="font-size: 11px; color: #EF4444; display: block; margin-bottom: 6px; font-weight: bold;">سبب عدم قبول الطلب من قِبل الإدارة:</span>
        <p style="color: #F8FAFC; font-size: 14px; line-height: 1.7; margin: 0; white-space: pre-wrap;">${params.reason}</p>
      </div>
      <p class="paragraph">
        يرجى التأكد من بيانات التحويل وإعادة المحاولة بتقديم إيصال تحويل صحيح أو التواصل مع فريق الدعم الفني للمساعدة.
      </p>
      <div style="text-align: center; margin-top: 25px;">
        <a href="https://goldpulselive.com" class="btn">العودة للمنصة وإعادة المحاولة</a>
      </div>
    `;
    return { subject, html: renderBaseTemplate('تحديث طلب الدفع', body) };
  },

  // 14. Payment Need Info (payment@goldpulselive.com)
  paymentNeedInfo(params: { name: string; planName: string; notes: string }): { subject: string; html: string } {
    const subject = `مطلوب استكمال بيانات طلب الدفع - GoldPulse Live`;
    const body = `
      <h2 class="heading" style="color: #3B82F6;">مطلوب توضيح إضافي لطلب الدفع 💬</h2>
      <p class="paragraph">
        عزيزي/تكي ${params.name}، قامت إدارة المنصة بمراجعة طلب الدفع الخاص بك للباقة <strong>${params.planName}</strong> ونحتاج إلى توضيح إضافي لتفعيل حسابك.
      </p>
      <div style="background-color: #0B0F14; border-right: 4px solid #3B82F6; border-radius: 10px; padding: 18px; margin: 20px 0;">
        <span style="font-size: 11px; color: #3B82F6; display: block; margin-bottom: 6px; font-weight: bold;">ملاحظات فريق المراجعة:</span>
        <p style="color: #F8FAFC; font-size: 14px; line-height: 1.7; margin: 0; white-space: pre-wrap;">${params.notes}</p>
      </div>
      <p class="paragraph">
        يرجى زيارة لوحة التحكم بحسابك وإعادة رفع إيصال التحويل الواضح أو إدخال رقم الـ TXID الصحيح لتسريع عملية التفعيل.
      </p>
      <div style="text-align: center; margin-top: 25px;">
        <a href="https://goldpulselive.com" class="btn">الانتقال لتحديث بيانات الطلب</a>
      </div>
    `;
    return { subject, html: renderBaseTemplate('استكمال بيانات الدفع', body) };
  },
};

/**
 * Dispatcher function to send emails via Resend
 */
export async function sendEmailViaResend(params: {
  from: string;
  to: string;
  subject: string;
  html: string;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const safeLogSubject = String(params.subject || '').replace(/\b\d{4,8}\b/g, '[REDACTED_CODE]');
  console.log(`📧 [Resend Email Dispatcher]: Attempting to send email to "${params.to}" | Subject: "${safeLogSubject}" | From: "${params.from}"`);
  
  const resend = getResendClient();

  if (!resend) {
    const errorMsg = 'RESEND_API_KEY environment variable is missing or empty on VPS server.';
    console.error(`❌ [Resend Email Dispatcher Failed]: ${errorMsg}`);
    return {
      success: false,
      error: errorMsg,
    };
  }

  try {
    const data = await resend.emails.send({
      from: params.from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
    });

    if (data.error) {
      console.error(`❌ [Resend API Error]: Code=${data.error.name}, Message=${data.error.message}`);
      return { success: false, error: data.error.message };
    }

    console.log(`✅ [Resend Email Delivered Successfully]: ID=${data.data?.id}, To=${params.to}, From=${params.from}`);
    return { success: true, id: data.data?.id };
  } catch (err: any) {
    console.error(`❌ [Resend Exception Caught]:`, err);
    return { success: false, error: err.message || 'Exception occurred while sending email via Resend' };
  }
}
