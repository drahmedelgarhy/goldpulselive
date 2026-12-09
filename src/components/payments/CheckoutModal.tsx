import React, { useState, useEffect } from 'react';
import {
  X,
  CreditCard,
  QrCode,
  Copy,
  Check,
  Upload,
  AlertTriangle,
  ShieldCheck,
  DollarSign,
  Info,
  CheckCircle2,
  Lock,
  Wallet,
  Globe,
  Radio,
  ChevronLeft,
  Zap,
  Percent,
  Shield,
  Send
} from 'lucide-react';
import QRCode from 'qrcode';
import { PaymentItem, PaymentGateway, PaymentProviderConfig } from '../../types/payment';
import { paymentService } from '../../services/paymentService';
import { authService } from '../../services/authService';
import { nativeMobileService } from '../../services/nativeMobileService';
import { googlePlayBillingService } from '../../services/googlePlayBillingService';
import { ga4Service } from '../../services/ga4Service';

// ==========================================
// HIGH QUALITY BRAND LOGOS & TILES
// ==========================================

const KashierLogoSVG = () => (
  <div className="flex items-center gap-1.5 font-sans">
    <div className="w-8 h-8 rounded-lg bg-[#17171D] border border-[#C9A24B]/40 flex items-center justify-center font-black text-white text-base shadow-sm">
      k
    </div>
    <span className="text-xl font-black tracking-tight text-white">kashie<span className="text-[#D4D7DE]">r</span></span>
  </div>
);

const PayPalLogoSVG = () => (
  <div className="flex items-center gap-2">
    <div className="relative w-8 h-8">
      <span className="absolute top-0 right-1 font-black text-2xl text-[#B0B5BF]">P</span>
      <span className="absolute top-1 right-2.5 font-black text-2xl text-[#F5F6F8] opacity-90">P</span>
    </div>
    <span className="text-2xl font-extrabold tracking-tight text-[#F5F6F8]">PayPal</span>
  </div>
);

const USDTLogoSVG = () => (
  <div className="flex items-center gap-2.5">
    <div className="w-9 h-9 rounded-full bg-[#17171D] border border-[#C9A24B]/40 flex items-center justify-center text-white font-black text-lg shadow-md shrink-0">
      ₮
    </div>
    <div className="flex flex-col">
      <span className="text-lg font-black text-white leading-none">USDT</span>
      <span className="text-[10px] font-bold text-[#B0B5BF] font-mono tracking-wider mt-0.5">TRC20</span>
    </div>
  </div>
);

const ApplePayLogoSVG = () => (
  <div className="flex items-center justify-center gap-1 select-none ltr" dir="ltr">
    {/* Silver Official Apple Vector Logo */}
    <svg viewBox="0 0 170 170" className="h-4 w-auto" fill="#D4D7DE" xmlns="http://www.w3.org/2000/svg">
      <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.34.13-9.13-1.9-14.38-6.08-3.37-2.73-7.22-7.39-11.56-13.98-6.41-9.72-11.33-20.19-14.75-31.42-3.42-11.23-5.13-21.84-5.13-31.83 0-14.36 3.6-26.24 10.8-35.63 7.2-9.39 16.27-14.19 27.22-14.4 4.58 0 9.8 1.18 15.65 3.54 5.86 2.36 9.87 3.54 12.05 3.54 1.74 0 5.86-1.25 12.37-3.75 6.51-2.5 11.83-3.64 15.96-3.43 12.18.54 21.65 4.89 28.4 13.06-10.88 6.53-16.2 15.8-15.96 27.8.24 9.47 3.93 17.29 11.07 23.47 7.14 6.18 15.35 9.69 24.63 10.53-2.18 6.64-5.01 13.06-8.49 19.26zM119.22 31.83c0-7.39 2.61-14.28 7.83-20.67 5.22-6.39 11.63-10.15 19.23-11.16.22 1.09.33 2.07.33 2.94 0 7.29-2.68 14.26-8.04 20.91-5.36 6.65-11.8 10.51-19.32 11.58-.03-.87-.03-2.07-.03-3.6z" />
    </svg>
    <span className="font-sans font-black text-white text-xs tracking-tight leading-none pt-[1px]">Pay</span>
  </div>
);

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: PaymentItem;
  onPaymentSuccess?: () => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  item,
  onPaymentSuccess,
}) => {
  const [activeProviders, setActiveProviders] = useState<PaymentProviderConfig[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string>('kashier');
  
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');
  const [copiedAddress, setCopiedAddress] = useState<boolean>(false);

  const isSaghaStore = item.type === 'sagha_store';
  const isAndroidPlayDigital = googlePlayBillingService.isAndroidNativeApp() && !isSaghaStore;
  const [playCycle, setPlayCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [isPlayRestoring, setIsPlayRestoring] = useState<boolean>(false);
  const [, setPlayStorePriceTick] = useState<number>(0);
  const displayEgp = item.amountEgp || 99;

  // USDT Form Fields
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const [transferredAmount, setTransferredAmount] = useState<string>(item.amountUsd.toString());
  const [txid, setTxid] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedSuccess, setSubmittedSuccess] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [pendingOrder, setPendingOrder] = useState<{
    orderId: string;
    checkoutUrl: string;
    iframeUrl?: string;
    paypalOrderId?: string;
    clientId?: string;
    mode?: string;
    gateway: string;
    gatewayName: string;
    amountUsd: number;
    gatewayAmount?: number;
    gatewayCurrency?: string;
  } | null>(null);
  const [kashierCurrency, setKashierCurrency] = useState<'EGP' | 'USD'>('EGP');
  const [showEmbeddedFrame, setShowEmbeddedFrame] = useState<boolean>(true);
  const [paypalSdkError, setPaypalSdkError] = useState<string | null>(null);
  const paypalContainerRef = React.useRef<HTMLDivElement | null>(null);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);

  const currentUser = authService.getCurrentUser();

  useEffect(() => {
    setTransferredAmount(String(item.amountUsd));
    if (item.type === 'sagha_store') {
      setKashierCurrency('EGP');
    }
  }, [item]);

  useEffect(() => {
    if (isOpen) {
      setPendingOrder(null);
      setSubmittedSuccess(false);
      setErrorMessage(null);
      setPaypalSdkError(null);
      setShowEmbeddedFrame(true);
      setTransferredAmount(String(item.amountUsd));
      if (item.type === 'sagha_store') {
        setKashierCurrency('EGP');
      }
      const allProviders = paymentService.getProviders();
      const visible = allProviders.filter((p) => p.enabled && p.visible);
      setActiveProviders(visible);
      if (visible.length > 0) {
        const kashierExists = visible.some((p) => p.id === 'kashier');
        setSelectedProviderId(kashierExists ? 'kashier' : visible[0].id);
      }
      if (isAndroidPlayDigital) {
        ga4Service.trackBeginCheckout(item.id, item.type, 'google_play');
        void googlePlayBillingService
          .fetchCatalogAndStorePrices()
          .then(() => setPlayStorePriceTick((t) => t + 1));
      } else {
        ga4Service.trackBeginCheckout(item.id, item.type, 'web_checkout');
      }
    }
  }, [isOpen, item, isAndroidPlayDigital]);

  // Listen strictly to official Kashier checkout postMessage events when embedded iframe is open
  useEffect(() => {
    if (!pendingOrder || pendingOrder.gateway !== 'kashier' || submittedSuccess) return;

    const handleKashierMessage = async (event: MessageEvent) => {
      if (event.origin !== 'https://checkout.kashier.io' && event.origin !== 'https://payments.kashier.io') return;
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;

      if (msg.message === 'closeIframe') {
        setShowEmbeddedFrame(false);
      } else if (msg.message === 'paymentSuccess') {
        try {
          const check = await paymentService.verifyPaymentOrder(pendingOrder.orderId);
          if (check.success && check.status === 'completed') {
            setSubmittedSuccess(true);
            if (onPaymentSuccess) onPaymentSuccess();
          }
        } catch (err) {
          console.warn('Kashier iframe verification warning:', err);
        }
      } else if (msg.message === 'urlRedirection' && msg.params?.redirectUrl) {
        const rawUrl = String(msg.params.redirectUrl).replace(/&amp;/g, '&');
        try {
          const parsed = new URL(rawUrl, window.location.origin);
          if (parsed.origin === window.location.origin || parsed.hostname.endsWith('kashier.io')) {
            nativeMobileService.openExternalSafe(parsed.toString());
          }
        } catch {
          // Ignore malformed redirect URLs
        }
      }
    };

    window.addEventListener('message', handleKashierMessage);
    return () => window.removeEventListener('message', handleKashierMessage);
  }, [pendingOrder, submittedSuccess, onPaymentSuccess]);

  // Render official PayPal JavaScript SDK Buttons in-modal when pending PayPal order has a clientId
  useEffect(() => {
    if (!pendingOrder || pendingOrder.gateway !== 'paypal' || !pendingOrder.clientId || submittedSuccess) return;
    let cancelled = false;
    setPaypalSdkError(null);

    const mountPayPalButtons = async () => {
      const container = paypalContainerRef.current;
      if (!container) return;
      container.innerHTML = '';

      const scriptId = 'goldprice-paypal-sdk';
      const expectedSrc = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(pendingOrder.clientId!)}&currency=USD&intent=capture`;

      const ensureSdkLoaded = (): Promise<any> =>
        new Promise((resolve, reject) => {
          const win = window as any;
          if (win.paypal && win.paypal.Buttons) {
            resolve(win.paypal);
            return;
          }
          const existing = document.getElementById(scriptId) as HTMLScriptElement | null;
          if (existing && existing.src !== expectedSrc) {
            existing.remove();
          }
          const script = document.createElement('script');
          script.id = scriptId;
          script.src = expectedSrc;
          script.async = true;
          script.onload = () => {
            if ((window as any).paypal?.Buttons) resolve((window as any).paypal);
            else reject(new Error('PayPal SDK loaded without Buttons component'));
          };
          script.onerror = () => reject(new Error('تعذر تحميل PayPal Checkout SDK. يمكنك استخدام زر المتابعة المباشر أدناه.'));
          document.body.appendChild(script);
        });

      try {
        const paypal = await ensureSdkLoaded();
        if (cancelled || !paypalContainerRef.current) return;
        await paypal
          .Buttons({
            style: { layout: 'vertical', color: 'gold', shape: 'rect', label: 'paypal' },
            createOrder: async () => pendingOrder.paypalOrderId || pendingOrder.orderId,
            onApprove: async (data: any) => {
              const cap = await paymentService.capturePayPalSdkOrder({
                orderId: pendingOrder.orderId,
                paypalOrderId: data?.orderID || pendingOrder.paypalOrderId || '',
              });
              if (cap.success && cap.status === 'completed') {
                setSubmittedSuccess(true);
                if (onPaymentSuccess) onPaymentSuccess();
              } else {
                setErrorMessage(cap.message);
              }
            },
            onCancel: () => {
              setErrorMessage('تم إلغاء عملية الدفع عبر PayPal قبل التأكيد.');
            },
            onError: (err: any) => {
              setPaypalSdkError(err?.message || 'حدث خطأ في نافذة PayPal المدمجة.');
            },
          })
          .render(paypalContainerRef.current);
      } catch (err: any) {
        if (!cancelled) {
          setPaypalSdkError(err?.message || 'تعذر تشغيل الدفع المدمج من PayPal.');
        }
      }
    };

    mountPayPalButtons();
    return () => {
      cancelled = true;
    };
  }, [pendingOrder, submittedSuccess, onPaymentSuccess]);

  useEffect(() => {
    if (!pendingOrder || submittedSuccess) return;

    const interval = setInterval(async () => {
      try {
        const check = await paymentService.verifyPaymentOrder(pendingOrder.orderId);
        if (check.success && check.status === 'completed') {
          setSubmittedSuccess(true);
          if (onPaymentSuccess) onPaymentSuccess();
          clearInterval(interval);
        }
      } catch (e) {
        console.warn('Polling error:', e);
      }
    }, 3500);

    return () => clearInterval(interval);
  }, [pendingOrder, submittedSuccess]);

  const selectedProvider = activeProviders.find((p) => p.id === selectedProviderId) || activeProviders[0];

  const usdtWallet = selectedProvider?.fields?.walletAddress || paymentService.getSettings().usdt.walletAddress || 'TLVDbP2sYuE3KU1aixcQzDDsa5Fm4EygP7';

  useEffect(() => {
    if (isOpen && selectedProviderId === 'usdt' && usdtWallet) {
      QRCode.toDataURL(usdtWallet, {
        width: 220,
        margin: 2,
        color: {
          dark: '#050506',
          light: '#FFFFFF',
        },
      })
        .then((url) => setQrCodeDataUrl(url))
        .catch((err) => console.error('QR code generation error:', err));
    }
  }, [isOpen, selectedProviderId, usdtWallet]);

  // Lock body scroll and handle ESC key press for modal close
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting && !isVerifying) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, isSubmitting, isVerifying, onClose]);

  if (!isOpen) return null;

  const handleCopyAddress = () => {
    navigator.clipboard.writeText(usdtWallet);
    setCopiedAddress(true);
    setTimeout(() => setCopiedAddress(false), 2500);
  };

  const handleScreenshotChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        setErrorMessage('حجم الصورة كبير جداً. الحد الأقصى 10 ميجابايت.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setScreenshotPreview(reader.result as string);
        setErrorMessage(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUSDTSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!screenshotPreview) {
      setErrorMessage('يرجى رفع إيصال/لقطة الشاشة (Screenshot) للتحويل لربط الطلب.');
      return;
    }

    if (!transferredAmount || parseFloat(transferredAmount) <= 0) {
      setErrorMessage('يرجى كتابة المبلغ الذي تم تحويله بالظبط.');
      return;
    }

    if (!currentUser) {
      setErrorMessage('يرجى تسجيل الدخول أولاً لإتمام عملية الشراء.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await paymentService.submitUSDTManualPayment({
        userId: currentUser.id,
        userName: currentUser.fullName || currentUser.username,
        userEmail: currentUser.email,
        item,
        amountUsd: item.amountUsd,
        amountCrypto: parseFloat(transferredAmount),
        screenshotUrl: screenshotPreview,
        txid: txid.trim(),
        notes: notes.trim(),
      });

      if (res.success) {
        setSubmittedSuccess(true);
      } else {
        setErrorMessage(res.message);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'حدث خطأ غير متوقع أثناء إرسال الطلب.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInstantCheckout = async (providerId: string) => {
    if (!currentUser) {
      setErrorMessage('يرجى تسجيل الدخول أولاً لإتمام عملية الشراء.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setPaypalSdkError(null);
    setShowEmbeddedFrame(true);

    try {
      const res = await paymentService.createPaymentOrder({
        userId: currentUser.id,
        userName: currentUser.fullName || currentUser.username,
        userEmail: currentUser.email,
        gateway: providerId as PaymentGateway,
        currency: providerId === 'kashier' ? (isSaghaStore ? 'EGP' : kashierCurrency) : 'USD',
        item,
      });

      if (res.success && res.orderId) {
        setPendingOrder({
          orderId: res.orderId,
          checkoutUrl: res.checkoutUrl,
          iframeUrl: res.iframeUrl,
          paypalOrderId: res.paypalOrderId,
          clientId: res.clientId,
          mode: res.mode,
          gateway: providerId,
          gatewayName: selectedProvider?.nameAr || providerId,
          amountUsd: item.amountUsd,
          gatewayAmount: res.gatewayAmount,
          gatewayCurrency: res.gatewayCurrency,
        });
      } else {
        setErrorMessage(res.message);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'حدث خطأ أثناء إنشاء أمر الدفع.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleManualVerify = async () => {
    if (!pendingOrder) return;
    setIsVerifying(true);
    setErrorMessage(null);
    try {
      const check = await paymentService.verifyPaymentOrder(pendingOrder.orderId);
      if (check.success && check.status === 'completed') {
        setSubmittedSuccess(true);
        if (onPaymentSuccess) onPaymentSuccess();
      } else {
        setErrorMessage('لم يتم الدفع بعد من بوابة الدفع أو أن العملية ما زالت قيد المعالجة (Pending).');
      }
    } catch (e: any) {
      setErrorMessage(e.message || 'حدث خطأ أثناء استعلام حالة الدفع.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleGooglePlayCheckout = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);
    const preferEn = typeof document !== 'undefined' && document.documentElement?.lang === 'en';
    try {
      const outcome = await googlePlayBillingService.purchaseFromPaymentItem(item, playCycle);
      if (outcome.ok) {
        setSubmittedSuccess(true);
        if (onPaymentSuccess) onPaymentSuccess();
      } else {
        setErrorMessage(preferEn ? outcome.messageEn : outcome.messageAr);
      }
    } catch (err: any) {
      setErrorMessage(
        err?.message ||
          (preferEn
            ? 'Failed to start Google Play Billing flow.'
            : 'تعذر بدء عملية الشراء عبر Google Play Billing.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGooglePlayRestore = async () => {
    if (isPlayRestoring || isSubmitting) return;
    setIsPlayRestoring(true);
    setErrorMessage(null);
    const preferEn = typeof document !== 'undefined' && document.documentElement?.lang === 'en';
    try {
      const outcome = await googlePlayBillingService.restorePurchases();
      if (outcome.ok) {
        setErrorMessage(preferEn ? outcome.messageEn : outcome.messageAr);
      } else {
        setErrorMessage(preferEn ? outcome.messageEn : outcome.messageAr);
      }
    } finally {
      setIsPlayRestoring(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting && !isVerifying) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-[#050506]/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto font-['Cairo',sans-serif] dir-rtl transition-all duration-300 animate-fadeIn pt-safe pb-safe"
      dir="rtl"
    >
      
      <div 
        onClick={(e) => e.stopPropagation()}
        className="bg-[#0B0B0F] border border-white/10 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl relative my-auto max-h-[92vh] overflow-y-auto animate-scaleIn transition-all text-white"
      >
        
        {/* Header - Matching Reference Image exactly */}
        <div className="p-6 pb-4 border-b border-white/10 flex items-start justify-between gap-4">
          
          {/* Right side: Title & Lock note */}
          <div className="space-y-1">
            <h3 className="text-xl font-extrabold text-white flex items-center gap-2">
              <span>إتمام عملية الدفع</span>
            </h3>
            <p className="text-xs text-[#8A8F99] flex items-center gap-1.5 font-medium">
              <Lock className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>اختر وسيلة الدفع المفضلة لديك</span>
            </p>
          </div>

          {/* Left side: Order Summary Box & Circular Close Button */}
          <div className="flex items-center gap-3">
            <div className="bg-[#111115] border border-white/10 px-4 py-2 rounded-2xl text-left shadow-inner">
              <span className="text-[10px] text-[#8A8F99] font-bold block text-right">المبلغ المستحق</span>
              <div className="text-lg font-extrabold text-white font-mono leading-tight">
                {isSaghaStore ? `${displayEgp} ج.م` : `$${item.amountUsd}`}
              </div>
              <span className="text-[10px] text-[#8A8F99] font-medium block text-right">{item.nameAr || item.nameEn}</span>
            </div>

            <button
              onClick={() => {
                if (!isSubmitting && !isVerifying) onClose();
              }}
              type="button"
              aria-label="إغلاق النافذة"
              title="إغلاق النافذة"
              className="w-9 h-9 rounded-full bg-[#111115] hover:bg-[#17171D] border border-white/10 text-[#D4D7DE] hover:text-white shadow-lg flex items-center justify-center transition cursor-pointer hover:scale-105 active:scale-95 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

        </div>

        {/* Success Confirmation View */}
        {submittedSuccess ? (
          <div className="p-8 text-center space-y-6">
            <div className="w-20 h-20 rounded-full bg-[#111115] border-2 border-[#C9A24B] text-[#D4D7DE] flex items-center justify-center mx-auto shadow-2xl animate-bounce">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div className="space-y-2 max-w-md mx-auto">
              <h4 className="text-2xl font-black text-white">
                {selectedProviderId === 'usdt' ? 'تم استلام طلب الدفع بنجاح! ⏳' : 'تم التأكد من نجاح الدفع وتفعيل الخدمة! 🎉'}
              </h4>
              <p className="text-xs text-[#D4D7DE] leading-relaxed">
                {selectedProviderId === 'usdt' ? (
                  <>
                    طلبك لـ <strong className="text-white">{item.nameAr}</strong> بحالة{' '}
                    <span className="px-2 py-0.5 rounded bg-[#111115] border border-[#C9A24B]/40 text-[#D4D7DE] font-bold">Pending Verification (قيد التحقق)</span>.
                    سيقوم قسم المالية بمراجعة الإيصال وتفعيل حسابك فور الموافقة.
                  </>
                ) : (
                  <>
                    تم التحقق الحقيقي من الدفع من بوابة الدفع وتفعيل <strong className="text-white">{item.nameAr}</strong> مباشرة في حسابك. يمكنك الاستفادة من جميع المميزات الآن.
                  </>
                )}
              </p>
            </div>

            <div className="bg-[#111115] p-4 rounded-2xl border border-white/10 max-w-md mx-auto text-xs text-right space-y-1">
              <div className="flex justify-between text-[#8A8F99]">
                <span>اسم المشتري:</span>
                <span className="text-white font-bold">{currentUser?.fullName || currentUser?.username}</span>
              </div>
              <div className="flex justify-between text-[#8A8F99]">
                <span>المنتج:</span>
                <span className="text-[#D4D7DE] font-bold">{item.nameAr}</span>
              </div>
              <div className="flex justify-between text-[#8A8F99]">
                <span>وسيلة الدفع:</span>
                <span className="text-[#D4D7DE] font-bold">
                  {isAndroidPlayDigital ? 'Google Play Billing' : selectedProvider?.nameAr || selectedProviderId}
                </span>
              </div>
              <div className="flex justify-between text-[#8A8F99]">
                <span>المبلغ المدفوع:</span>
                <span className="text-white font-bold">
                  {isSaghaStore
                    ? selectedProviderId === 'kashier'
                      ? `${pendingOrder?.gatewayAmount || displayEgp} ${pendingOrder?.gatewayCurrency || 'EGP'}`
                      : `$${item.amountUsd} USD`
                    : `$${item.amountUsd} USD`}
                </span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="px-8 py-3.5 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs shadow-xl transition cursor-pointer"
            >
              متابعة واستخدام المنصة
            </button>
          </div>
        ) : pendingOrder ? (
          /* Embedded & Verified Gateway Checkout View */
          <div className="p-6 sm:p-8 space-y-5 text-center dir-rtl">
            <div className="space-y-2 max-w-lg mx-auto">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/40 text-[#D4D7DE] text-xs font-black">
                <Lock className="w-3.5 h-3.5" />
                <span>الدفع الآمن داخل GoldPulse Live — بانتظار التأكيد</span>
              </div>
              <h4 className="text-xl font-black text-white">{pendingOrder.gatewayName}</h4>
              <p className="text-xs text-[#D4D7DE] leading-relaxed">
                أمر الدفع <code className="text-white font-mono">{pendingOrder.orderId}</code>
                {isSaghaStore ? (
                  <>
                    {' '}— القيمة:{' '}
                    <strong className="text-white font-mono">
                      {pendingOrder.gateway === 'kashier'
                        ? `${pendingOrder.gatewayAmount || displayEgp} ${pendingOrder.gatewayCurrency || 'EGP'}`
                        : `$${item.amountUsd} USD`}
                    </strong>
                  </>
                ) : pendingOrder.gatewayAmount && pendingOrder.gatewayCurrency ? (
                  <> — القيمة: <strong className="text-white font-mono">{pendingOrder.gatewayAmount} {pendingOrder.gatewayCurrency}</strong></>
                ) : null}
              </p>
            </div>

            {errorMessage && (
              <div className="p-4 rounded-2xl bg-[#111115] border border-white/20 text-[#D4D7DE] text-xs font-bold flex items-center gap-2 max-w-md mx-auto text-right">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Kashier Embedded Official Iframe Container */}
            {pendingOrder.gateway === 'kashier' && pendingOrder.iframeUrl && showEmbeddedFrame && (
              <div className="w-full rounded-2xl overflow-hidden border border-[#C9A24B]/30 bg-[#050506] shadow-2xl">
                <iframe
                  src={pendingOrder.iframeUrl}
                  title="Kashier Secure Embedded Checkout"
                  className="w-full h-[460px] border-0 bg-[#050506]"
                  allow="payment *"
                />
              </div>
            )}

            {/* PayPal Official JS SDK Buttons Container */}
            {pendingOrder.gateway === 'paypal' && (
              <div className="max-w-md mx-auto space-y-3 bg-[#111115] p-5 rounded-2xl border border-white/10">
                <div ref={paypalContainerRef} className="min-h-[48px]" />
                {paypalSdkError && (
                  <p className="text-[11px] text-[#8A8F99]">{paypalSdkError}</p>
                )}
              </div>
            )}

            <div className="bg-[#111115] p-4 rounded-2xl border border-white/10 max-w-md mx-auto text-xs text-right space-y-2">
              <div className="flex justify-between text-[#8A8F99]">
                <span>رقم أمر الدفع:</span>
                <span className="text-white font-mono font-bold">{pendingOrder.orderId}</span>
              </div>
              <div className="flex justify-between text-[#8A8F99]">
                <span>المبلغ المطلوب:</span>
                <span className="text-white font-mono font-bold">
                  {isSaghaStore
                    ? pendingOrder.gateway === 'kashier'
                      ? `${pendingOrder.gatewayAmount || displayEgp} ${pendingOrder.gatewayCurrency || 'EGP'}`
                      : `$${item.amountUsd} USD`
                    : pendingOrder.gatewayAmount && pendingOrder.gatewayCurrency
                    ? `${pendingOrder.gatewayAmount} ${pendingOrder.gatewayCurrency} ($${pendingOrder.amountUsd})`
                    : `$${pendingOrder.amountUsd} USD`}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 max-w-md mx-auto pt-1">
              {pendingOrder.checkoutUrl && (
                <a
                  href={pendingOrder.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto flex-1 py-3 px-5 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs transition shadow-xl flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Globe className="w-4 h-4" />
                  <span>فتح بوابة الدفع في نافذة مستقلة (3D Secure)</span>
                </a>
              )}

              <button
                type="button"
                onClick={handleManualVerify}
                disabled={isVerifying}
                className="w-full sm:w-auto py-3 px-5 rounded-2xl bg-[#111115] border border-white/15 text-white font-bold text-xs hover:bg-[#17171D] transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isVerifying ? (
                  <span>جاري الاستعلام...</span>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4 text-[#D4D7DE]" />
                    <span>التحقق من حالة الدفع</span>
                  </>
                )}
              </button>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => setPendingOrder(null)}
                className="text-xs text-[#8A8F99] hover:text-white underline cursor-pointer"
              >
                إلغاء واختيار وسيلة دفع أخرى
              </button>
            </div>
          </div>
        ) : isAndroidPlayDigital ? (
          /* Native Android Google Play Billing Exclusive Checkout View */
          <div className="p-6 sm:p-8 space-y-6">
            {errorMessage && (
              <div
                role="alert"
                data-testid="checkout-play-billing-alert"
                className="p-4 rounded-2xl bg-[#111115] border border-rose-500/50 text-[#F5F6F8] text-xs sm:text-sm font-bold flex items-start gap-2.5 leading-relaxed"
              >
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="p-6 rounded-3xl bg-gradient-to-br from-[#17171D] via-[#111115] to-[#050506] border-2 border-[#C9A24B] shadow-[0_0_24px_rgba(201,162,75,0.14)] space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C9A24B] text-[#050506] text-[11px] font-black">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Google Play Billing</span>
                  </span>
                  <h4 className="text-lg font-black text-white pt-1">{item.nameAr || item.nameEn}</h4>
                  <p className="text-xs text-[#8A8F99]">
                    دفع رسمي آمن داخل تطبيق Android عبر حسابك في Google Play
                  </p>
                </div>
                <div className="text-left font-mono shrink-0">
                  {(() => {
                    if (item.type === 'ai_tokens') {
                      const pkgKey = String(item.id || '').replace(/^pkg_/i, '').toLowerCase();
                      const playPrice = googlePlayBillingService.getFormattedPriceForConsumable(pkgKey);
                      return (
                        <div className="text-2xl font-black text-[#F5F6F8]">
                          {playPrice || `$${item.amountUsd}`}
                        </div>
                      );
                    }
                    const resolvedPlan = googlePlayBillingService.resolveSubscriptionPlanFromItem(item);
                    const playSubPrice = googlePlayBillingService.getFormattedPriceForSubscription(
                      resolvedPlan,
                      playCycle
                    );
                    const fallbackUsd =
                      resolvedPlan === 'Royal Membership'
                        ? playCycle === 'yearly'
                          ? 499
                          : 49.99
                        : playCycle === 'yearly'
                          ? 199
                          : 19.99;
                    return (
                      <div className="text-2xl font-black text-[#F5F6F8]">
                        {playSubPrice || `$${fallbackUsd}`}
                        <span className="block text-[10px] text-[#8A8F99] font-sans text-right">
                          {playCycle === 'yearly' ? 'سنوياً' : 'شهرياً'}
                        </span>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {item.type !== 'ai_tokens' && (
                <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#050506] border border-white/10">
                  <button
                    type="button"
                    onClick={() => setPlayCycle('monthly')}
                    className={`py-2.5 rounded-xl text-xs font-black transition cursor-pointer ${
                      playCycle === 'monthly'
                        ? 'bg-[#C9A24B] text-[#050506]'
                        : 'text-[#B0B5BF] hover:text-white'
                    }`}
                  >
                    اشتراك شهري
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlayCycle('yearly')}
                    className={`py-2.5 rounded-xl text-xs font-black transition cursor-pointer ${
                      playCycle === 'yearly'
                        ? 'bg-[#C9A24B] text-[#050506]'
                        : 'text-[#B0B5BF] hover:text-white'
                    }`}
                  >
                    اشتراك سنوي (توفير شهرين)
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleGooglePlayCheckout}
                disabled={isSubmitting}
                data-testid="checkout-google-play-submit-btn"
                className="w-full py-4 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-sm shadow-xl transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Lock className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? 'جاري فتح نافذة Google Play...'
                    : item.type === 'ai_tokens'
                      ? 'متابعة الشراء عبر Google Play'
                      : 'بدء الاشتراك عبر Google Play'}
                </span>
              </button>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
                <span className="text-[#8A8F99]">يتم التفعيل فوراً بعد مصادقة الخادم على إيصال Google Play</span>
                <button
                  type="button"
                  onClick={handleGooglePlayRestore}
                  disabled={isPlayRestoring || isSubmitting}
                  className="text-[#C9A24B] hover:underline font-bold cursor-pointer shrink-0 disabled:opacity-50"
                >
                  {isPlayRestoring ? 'جاري الفحص...' : 'استعادة المشتريات'}
                </button>
              </div>

              <div className="rounded-2xl bg-[#0B0B0F] border border-white/10 p-3.5 text-[11px] text-[#8A8F99] leading-relaxed space-y-1">
                <div className="font-extrabold text-[#D4D7DE] flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#C9A24B] shrink-0" />
                  <span>واجهت مشكلة في الدفع عبر Google Play؟</span>
                </div>
                <p>
                  تأكد من تحديث خدمات Google Play ووجود وسيلة دفع مفعلة في حساب المتجر، أو اضغط{' '}
                  <strong className="text-[#F5F6F8]">استعادة المشتريات</strong> لمزامنة أي عملية معلقة دون إعادة الشراء.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-6">
            
            {/* Section Heading */}
            <div className="text-right">
              <h4 className="text-xs font-bold text-[#8A8F99]">اختر طريقة الدفع المناسبة لك</h4>
            </div>

            {errorMessage && (
              <div className="p-4 rounded-2xl bg-[#111115] border border-white/20 text-[#D4D7DE] text-xs font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* PAYMENT CARDS CONTAINER */}
            <div className="space-y-4">
              
              {/* ======================================= */}
              {/* CARD 1: KASHIER (PRIMARY & LARGEST) */}
              {/* ======================================= */}
              <div
                onClick={() => setSelectedProviderId('kashier')}
                className={`relative p-6 rounded-3xl border-2 transition-all duration-300 cursor-pointer overflow-hidden ${
                  selectedProviderId === 'kashier'
                    ? 'bg-gradient-to-br from-[#17171D] via-[#111115] to-[#050506] border-[#C9A24B] shadow-[0_0_24px_rgba(201,162,75,0.14)] scale-[1.01]'
                    : 'bg-[#111115] border-white/10 hover:border-white/25 hover:bg-[#17171D]'
                }`}
              >
                {/* Selection Checkmark Badge - Top Left as in reference image */}
                {selectedProviderId === 'kashier' ? (
                  <div className="absolute top-5 left-5 w-7 h-7 rounded-full bg-[#C9A24B] text-[#050506] flex items-center justify-center shadow-lg animate-fadeIn">
                    <Check className="w-4 h-4 stroke-[3]" />
                  </div>
                ) : (
                  <div className="absolute top-5 left-5 w-6 h-6 rounded-full border-2 border-white/20" />
                )}

                <div className="space-y-4">
                  
                  {/* Top Header Row with Kashier logo & Title */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-1">
                    
                    <div className="flex items-center gap-3">
                      <KashierLogoSVG />
                    </div>

                    <div className="text-right sm:text-left space-y-0.5">
                      <h4 className="text-lg font-black text-white flex items-center gap-1.5 justify-end sm:justify-start">
                        <span>الدفع عبر Kashier</span>
                        <Shield className="w-4 h-4 text-[#D4D7DE]" />
                      </h4>
                      <p className="text-xs text-[#8A8F99] font-medium">الدفع الآمن داخل مصر عبر بوابة Kashier</p>
                    </div>

                  </div>

                  {/* Feature Badges Row */}
                  <div className="flex items-center gap-2 flex-wrap text-[11px] pt-1">
                    <span className="px-3 py-1 rounded-full font-black bg-[#C9A24B] text-[#050506] shadow-sm">
                      الأفضل في مصر
                    </span>

                    <span className="px-3 py-1 rounded-full font-bold bg-[#17171D] border border-white/10 text-[#D4D7DE] flex items-center gap-1">
                      <Lock className="w-3 h-3 text-[#D4D7DE]" />
                      <span>حماية بياناتك 100%</span>
                    </span>

                    <span className="px-3 py-1 rounded-full font-bold bg-[#17171D] border border-white/10 text-[#D4D7DE] flex items-center gap-1">
                      <Zap className="w-3 h-3 text-[#B0B5BF]" />
                      <span>تحويل فوري وآمن</span>
                    </span>

                    <span className="px-3 py-1 rounded-full font-bold bg-[#17171D] border border-white/10 text-[#D4D7DE] flex items-center gap-1">
                      <span>🇪🇬</span>
                      <span>دعم كامل للجنيه المصري</span>
                    </span>
                  </div>

                  {/* Payment Sub-tiles Grid (Apple Pay, Visa, Mastercard, Meeza, Wallet) */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2">
                    
                    {/* Apple Pay */}
                    <div className="p-3 rounded-2xl bg-[#050506] border border-white/10 flex flex-col items-center justify-center gap-1.5 text-center transition hover:border-white/25">
                      <div className="h-6 flex items-center justify-center">
                        <ApplePayLogoSVG />
                      </div>
                      <span className="text-[10px] font-bold text-[#8A8F99]">Apple Pay</span>
                    </div>

                    {/* Visa */}
                    <div className="p-3 rounded-2xl bg-[#050506] border border-white/10 flex flex-col items-center justify-center gap-1.5 text-center transition hover:border-white/25">
                      <div className="h-6 flex items-center justify-center">
                        <span className="font-black text-[#D4D7DE] text-base font-sans italic tracking-wider">
                          VISA
                        </span>
                      </div>
                      <span className="text-[10px] font-bold text-[#8A8F99]">Visa</span>
                    </div>

                    {/* Mastercard */}
                    <div className="p-3 rounded-2xl bg-[#050506] border border-white/10 flex flex-col items-center justify-center gap-1.5 text-center transition hover:border-white/25">
                      <div className="h-6 flex items-center justify-center gap-0.5">
                        <div className="w-4 h-4 rounded-full bg-[#B0B5BF] inline-block" />
                        <div className="w-4 h-4 rounded-full bg-[#C9A24B] inline-block -mr-2 opacity-90" />
                      </div>
                      <span className="text-[10px] font-bold text-[#8A8F99]">Mastercard</span>
                    </div>

                    {/* Meeza */}
                    <div className="p-3 rounded-2xl bg-[#050506] border border-white/10 flex flex-col items-center justify-center gap-1.5 text-center transition hover:border-white/25">
                      <div className="h-6 flex items-center justify-center">
                        <span className="font-black text-[#D4D7DE] text-xs font-sans">
                          ميزة Meeza
                        </span>
                      </div>
                      <span className="text-[10px] font-bold text-[#8A8F99]">Meeza</span>
                    </div>

                    {/* Cash Wallet */}
                    <div className="relative p-3 rounded-2xl bg-[#050506] border border-white/10 flex flex-col items-center justify-center gap-1.5 text-center transition hover:border-white/25">
                      <span className="absolute -top-1.5 left-2 px-1.5 py-0.2 rounded-full text-[8px] font-black bg-[#C9A24B] text-[#050506]">
                        جديد
                      </span>
                      <div className="h-6 flex items-center justify-center text-[#D4D7DE]">
                        <Wallet className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-bold text-[#8A8F99]">محفظة كاش</span>
                    </div>

                  </div>

                  {/* Currency toggle & embedded checkout note inside Kashier card */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 border-t border-white/10">
                    <p className="text-[11px] text-[#8A8F99] flex items-center gap-1">
                      <Lock className="w-3 h-3 text-[#D4D7DE]" />
                      <span>دفع آمن مدمج داخل GoldPulse Live عبر إطار Kashier الرسمي</span>
                    </p>
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      {isSaghaStore ? (
                        <span className="px-2.5 py-1 rounded-lg text-[10px] font-black bg-[#C9A24B] text-[#050506]">
                          جنيه مصري EGP 1:1 ({displayEgp} ج.م)
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setKashierCurrency('EGP')}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition cursor-pointer ${
                              kashierCurrency === 'EGP'
                                ? 'bg-[#C9A24B] text-[#050506]'
                                : 'bg-[#050506] text-[#8A8F99] border border-white/10'
                            }`}
                          >
                            جنيه مصري EGP
                          </button>
                          <button
                            type="button"
                            onClick={() => setKashierCurrency('USD')}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition cursor-pointer ${
                              kashierCurrency === 'USD'
                                ? 'bg-[#C9A24B] text-[#050506]'
                                : 'bg-[#050506] text-[#8A8F99] border border-white/10'
                            }`}
                          >
                            دولار USD
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                </div>
              </div>

              {/* ======================================= */}
              {/* CARD 2: PAYPAL */}
              {/* ======================================= */}
              <div
                onClick={() => setSelectedProviderId('paypal')}
                className={`relative p-6 rounded-3xl border-2 transition-all duration-300 cursor-pointer overflow-hidden ${
                  selectedProviderId === 'paypal'
                    ? 'bg-gradient-to-br from-[#17171D] via-[#111115] to-[#050506] border-[#C9A24B] shadow-[0_0_24px_rgba(201,162,75,0.14)] scale-[1.01]'
                    : 'bg-[#111115] border-white/10 hover:border-white/25 hover:bg-[#17171D]'
                }`}
              >
                {/* Checkmark Indicator */}
                {selectedProviderId === 'paypal' ? (
                  <div className="absolute top-5 left-5 w-7 h-7 rounded-full bg-[#C9A24B] text-[#050506] flex items-center justify-center shadow-lg animate-fadeIn">
                    <Check className="w-4 h-4 stroke-[3]" />
                  </div>
                ) : (
                  <div className="absolute top-5 left-5 w-6 h-6 rounded-full border-2 border-white/20" />
                )}

                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <PayPalLogoSVG />
                  </div>

                  <div>
                    <h4 className="text-lg font-black text-white">الدفع عبر PayPal</h4>
                    <p className="text-xs text-[#8A8F99] font-medium mt-0.5">
                      ادفع باستخدام حساب PayPal أو البطاقات المرتبطة به.
                    </p>
                  </div>

                  {/* Feature Badges */}
                  <div className="flex items-center gap-2 flex-wrap text-[11px] pt-1">
                    <span className="px-3 py-1 rounded-full font-bold bg-[#17171D] border border-white/10 text-[#D4D7DE] flex items-center gap-1">
                      <Globe className="w-3 h-3 text-[#B0B5BF]" />
                      <span>دعم عالمي</span>
                    </span>

                    <span className="px-3 py-1 rounded-full font-bold bg-[#17171D] border border-white/10 text-[#D4D7DE] flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-[#D4D7DE]" />
                      <span>آمن وسريع</span>
                    </span>

                    <span className="px-3 py-1 rounded-full font-bold bg-[#17171D] border border-white/10 text-[#D4D7DE] flex items-center gap-1">
                      <CreditCard className="w-3 h-3 text-[#B0B5BF]" />
                      <span>قبول البطاقات</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* ======================================= */}
              {/* CARD 3: USDT TRC20 */}
              {/* ======================================= */}
              <div
                onClick={() => setSelectedProviderId('usdt')}
                className={`relative p-6 rounded-3xl border-2 transition-all duration-300 cursor-pointer overflow-hidden ${
                  selectedProviderId === 'usdt'
                    ? 'bg-gradient-to-br from-[#17171D] via-[#111115] to-[#050506] border-[#C9A24B] shadow-[0_0_24px_rgba(201,162,75,0.14)] scale-[1.01]'
                    : 'bg-[#111115] border-white/10 hover:border-white/25 hover:bg-[#17171D]'
                }`}
              >
                {/* Checkmark Indicator */}
                {selectedProviderId === 'usdt' ? (
                  <div className="absolute top-5 left-5 w-7 h-7 rounded-full bg-[#C9A24B] text-[#050506] flex items-center justify-center shadow-lg animate-fadeIn">
                    <Check className="w-4 h-4 stroke-[3]" />
                  </div>
                ) : (
                  <div className="absolute top-5 left-5 w-6 h-6 rounded-full border-2 border-white/20" />
                )}

                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <USDTLogoSVG />
                  </div>

                  <div>
                    <h4 className="text-lg font-black text-white">الدفع باستخدام USDT</h4>
                    <p className="text-xs text-[#8A8F99] font-medium mt-0.5">
                      تحويل مباشر عبر شبكة TRON (TRC20)
                    </p>
                  </div>

                  {/* Feature Badges */}
                  <div className="flex items-center gap-2 flex-wrap text-[11px] pt-1">
                    <span className="px-3 py-1 rounded-full font-bold bg-[#17171D] border border-white/10 text-[#D4D7DE] flex items-center gap-1">
                      <Zap className="w-3 h-3 text-[#D4D7DE]" />
                      <span>تحويل سريع</span>
                    </span>

                    <span className="px-3 py-1 rounded-full font-bold bg-[#17171D] border border-white/10 text-[#D4D7DE] flex items-center gap-1">
                      <Percent className="w-3 h-3 text-[#B0B5BF]" />
                      <span>رسوم منخفضة</span>
                    </span>

                    <span className="px-3 py-1 rounded-full font-bold bg-[#17171D] border border-white/10 text-[#D4D7DE] flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-[#D4D7DE]" />
                      <span>آمن وموثوق</span>
                    </span>
                  </div>
                </div>
              </div>

            </div>

            {/* ======================================= */}
            {/* MAIN DYNAMIC ACTION BUTTON */}
            {/* ======================================= */}
            <div className="pt-2 space-y-3">
              
              {selectedProviderId === 'kashier' && (
                <button
                  type="button"
                  onClick={() => handleInstantCheckout('kashier')}
                  disabled={isSubmitting}
                  className="w-full py-4 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-sm shadow-xl transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Lock className="w-4 h-4" />
                  {isSubmitting ? (
                    <span>جاري التوجيه إلى بوابة Kashier...</span>
                  ) : (
                    <span>
                      {isSaghaStore ? `متابعة إلى بوابة Kashier (${displayEgp} ج.م)` : 'متابعة إلى بوابة Kashier'}
                    </span>
                  )}
                </button>
              )}

              {selectedProviderId === 'paypal' && (
                <button
                  type="button"
                  onClick={() => handleInstantCheckout('paypal')}
                  disabled={isSubmitting}
                  className="w-full py-4 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-sm shadow-xl transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Lock className="w-4 h-4" />
                  {isSubmitting ? (
                    <span>جاري التوجيه إلى PayPal...</span>
                  ) : (
                    <span>متابعة إلى PayPal (${item.amountUsd})</span>
                  )}
                </button>
              )}

              {selectedProviderId === 'usdt' && (
                <div className="space-y-6">
                  
                  {/* Warnings Banner */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-2xl bg-[#111115] border border-[#C9A24B]/40 text-[#D4D7DE] text-xs font-bold flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>يرجى التحويل عبر شبكة TRC20 فقط.</span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#111115] border border-white/10 text-[#D4D7DE] text-xs font-bold flex items-center gap-2">
                      <Info className="w-4 h-4 shrink-0" />
                      <span>No Memo Required (لا يتطلب ميمو)</span>
                    </div>
                  </div>

                  {/* QR Code & Wallet Box */}
                  <div className="bg-[#111115] p-5 rounded-3xl border border-white/10 flex flex-col md:flex-row items-center gap-5">
                    
                    {qrCodeDataUrl ? (
                      <div className="p-2.5 rounded-2xl bg-white border border-white/20 shadow-xl shrink-0">
                        <img src={qrCodeDataUrl} alt="USDT TRC20 QR Code" className="w-32 h-32" />
                      </div>
                    ) : (
                      <div className="w-32 h-32 rounded-2xl bg-[#050506] border border-white/10 flex items-center justify-center text-[#8A8F99] text-xs">
                        جاري إنشاء QR...
                      </div>
                    )}

                    <div className="space-y-3 flex-1 text-center md:text-right w-full">
                      <div>
                        <span className="text-xs font-bold text-[#8A8F99] block">عنوان المحفظة الرسمية لاستقبال المدفوعات:</span>
                        <span className="text-[11px] text-[#D4D7DE] font-mono font-bold block">شبكة TRON - USDT (TRC20)</span>
                      </div>

                      <div className="flex items-center gap-2 bg-[#050506] p-3 rounded-2xl border border-white/10">
                        <code className="text-xs font-mono font-black text-white break-all flex-1 select-all">
                          {usdtWallet}
                        </code>

                        <button
                          type="button"
                          onClick={handleCopyAddress}
                          className={`px-3 py-2 rounded-xl text-xs font-black transition flex items-center gap-1 shrink-0 ${
                            copiedAddress
                              ? 'bg-[#C9A24B] text-[#050506]'
                              : 'bg-[#17171D] text-[#D4D7DE] hover:bg-[#C9A24B] hover:text-[#050506] border border-[#C9A24B]/35'
                          }`}
                        >
                          {copiedAddress ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                          <span>{copiedAddress ? 'تم النسخ' : 'نسخ العنوان'}</span>
                        </button>
                      </div>

                      <p className="text-[11px] text-[#8A8F99] leading-snug">
                        قم بفتح تطبيق المحفظة (Binance, Trust Wallet, OKX) واعمل Scan للرمز أو انسخ العنوان للتحويل.
                      </p>
                    </div>

                  </div>

                  {/* Verification Form */}
                  <form onSubmit={handleUSDTSubmit} className="space-y-4 pt-2 border-t border-white/10">
                    <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                      <Send className="w-4 h-4 text-[#D4D7DE]" />
                      نموذج إثبات التحويل (تأكيد الدفع)
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-[#D4D7DE] block">قيمة المبلغ المحول ($):</label>
                        <input
                          type="number"
                          step="any"
                          value={transferredAmount}
                          onChange={(e) => setTransferredAmount(e.target.value)}
                          required
                          className="w-full px-4 py-2.5 rounded-xl bg-[#050506] border border-white/10 text-white text-xs font-mono font-bold focus:border-[#C9A24B] outline-none"
                          placeholder="مثال: 49.99"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-[#D4D7DE] block">هاش العملية TXID (اختياري):</label>
                        <input
                          type="text"
                          value={txid}
                          onChange={(e) => setTxid(e.target.value)}
                          className="w-full px-4 py-2.5 rounded-xl bg-[#050506] border border-white/10 text-white text-xs font-mono focus:border-[#C9A24B] outline-none"
                          placeholder="رمز التحويل e.g. 0x8a..."
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#D4D7DE] block">رفع صورة لقطة الشاشة (Screenshot) للتحويل:*</label>
                      
                      <div className="border-2 border-dashed border-white/15 hover:border-[#C9A24B]/50 rounded-2xl p-4 text-center bg-[#050506] transition relative group">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleScreenshotChange}
                          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                        />

                        {screenshotPreview ? (
                          <div className="flex items-center justify-center gap-4">
                            <img src={screenshotPreview} alt="Screenshot Preview" className="w-16 h-16 object-cover rounded-xl border border-white/10" />
                            <div className="text-right">
                              <span className="text-xs font-bold text-white flex items-center gap-1">
                                <CheckCircle2 className="w-4 h-4 text-[#D4D7DE]" /> تم رفع الصورة بنجاح
                              </span>
                              <span className="text-[10px] text-[#8A8F99] block mt-1">انقر للتغيير وإعادة الاختيار</span>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2 py-1">
                            <Upload className="w-7 h-7 text-[#D4D7DE] mx-auto group-hover:scale-110 transition" />
                            <p className="text-xs font-bold text-[#D4D7DE]">اختر صورة أو اسحبها هنا</p>
                            <p className="text-[10px] text-[#8A8F99]">يدعم PNG, JPG, WEBP حتى 10 ميجابايت</p>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#D4D7DE] block">ملاحظات إضافية للمالية (اختياري):</label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl bg-[#050506] border border-white/10 text-white text-xs focus:border-[#C9A24B] outline-none"
                        placeholder="أي معلومات تحب توضيحها..."
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-4 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs shadow-xl transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <span>جاري إرسال الإثبات...</span>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>إرسال إثبات التحويل للمراجعة</span>
                        </>
                      )}
                    </button>

                  </form>

                </div>
              )}

              {/* Subtext under button */}
              {selectedProviderId !== 'usdt' && (
                <p className="text-[11px] text-[#8A8F99] text-center flex items-center justify-center gap-1 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#D4D7DE] shrink-0" />
                  <span>
                    سيتم نقلك إلى صفحة الدفع الآمنة الخاصة بـ {selectedProviderId === 'kashier' ? 'Kashier' : 'PayPal'} لإتمام عملية الدفع
                  </span>
                </p>
              )}

            </div>

            {/* ======================================= */}
            {/* TRUST BAR AT BOTTOM */}
            {/* ======================================= */}
            <div className="pt-2 border-t border-white/10">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                
                <div className="px-3 py-2 rounded-xl bg-[#111115] border border-white/10 flex items-center justify-center gap-2 text-[11px] font-bold text-[#D4D7DE]">
                  <Lock className="w-3.5 h-3.5 text-[#D4D7DE]" />
                  <span>تشفير 256-bit SSL</span>
                </div>

                <div className="px-3 py-2 rounded-xl bg-[#111115] border border-white/10 flex items-center justify-center gap-2 text-[11px] font-bold text-[#D4D7DE]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#D4D7DE]" />
                  <span>حماية متقدمة للبيانات</span>
                </div>

                <div className="px-3 py-2 rounded-xl bg-[#111115] border border-white/10 flex items-center justify-center gap-2 text-[11px] font-bold text-[#D4D7DE]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#D4D7DE]" />
                  <span>موافق مع PCI DSS</span>
                </div>

              </div>
            </div>

          </div>
        )}

      </div>

    </div>
  );
};

