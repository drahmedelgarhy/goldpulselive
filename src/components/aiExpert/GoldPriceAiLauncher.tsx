import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Sparkles,
  X,
  Send,
  Square,
  Plus,
  History,
  Trash2,
  Copy,
  Check,
  RotateCcw,
  ThumbsUp,
  ThumbsDown,
  Lock,
  ShieldCheck,
  Maximize2,
  Minimize2,
  ChevronDown,
  ChevronUp,
  Clock,
  AlertTriangle,
  MessageSquare,
} from 'lucide-react';
import { authService } from '../../services/authService';
import { useAiAssistantEnabled } from '../../services/remoteFeatureFlagsService';
import {
  AI_EXPERT_OPEN_EVENT,
  aiExpertClient,
  type AiChatMessageItem,
  type AiConversationSummary,
  type AiLanguageVariant,
  type AiPublicConfigPayload,
  type AiUserUsageSummary,
  type CitationSourceItem,
  type SuggestedQuestionItem,
  type SuggestionCategory,
} from '../../services/aiExpertClient';
import type { Language } from '../../types';

interface GoldPriceAiLauncherProps {
  language: Language;
  onOpenAuth: (mode: 'login' | 'register') => void;
  currentRoute?: string;
  hidden?: boolean;
}

const CATEGORY_LABELS: Record<SuggestionCategory, { ar: string; en: string }> = {
  today_market: { ar: 'أسئلة اليوم', en: "Today's Market" },
  contextual: { ar: 'حسب صفحتك', en: 'On This Page' },
  popular: { ar: 'الأكثر شيوعاً', en: 'Popular' },
  beginner: { ar: 'للمبتدئين', en: 'Beginner' },
  advanced: { ar: 'تحليل متقدم', en: 'Advanced' },
};

function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={idx} className="h-2" />;
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    const renderedParts = parts.map((part, pIdx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={pIdx} className="font-extrabold text-[#F5F6F8]">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={pIdx}>{part}</React.Fragment>;
    });

    if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
      return (
        <div key={idx} className="flex items-start gap-2 py-0.5 leading-relaxed">
          <span className="text-[#C9A24B] mt-1 shrink-0 text-[10px]">●</span>
          <span className="flex-1">{renderedParts}</span>
        </div>
      );
    }

    return (
      <p key={idx} className="py-0.5 leading-relaxed">
        {renderedParts}
      </p>
    );
  });
}

function getFreshnessBadge(status: CitationSourceItem['freshnessStatus'], isAr: boolean) {
  if (status === 'live') {
    return {
      label: isAr ? 'حي مباشر' : 'Live',
      cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    };
  }
  if (status === 'cached_fresh') {
    return {
      label: isAr ? 'محدث' : 'Fresh',
      cls: 'bg-[#C9A24B]/15 text-[#DFBE6F] border-[#C9A24B]/35',
    };
  }
  if (status === 'stale') {
    return {
      label: isAr ? 'مؤرشف' : 'Stale',
      cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    };
  }
  return {
    label: isAr ? 'غير متاح' : 'Unavailable',
    cls: 'bg-red-500/15 text-red-300 border-red-500/35',
  };
}

const GoldPriceAiLauncherInner: React.FC<GoldPriceAiLauncherProps> = ({
  language,
  onOpenAuth,
  currentRoute = '/',
  hidden = false,
}) => {
  const isAr = language === 'ar';
  const [isOpen, setIsOpen] = useState(false);
  const [isExpandedDesktop, setIsExpandedDesktop] = useState(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);

  const [publicConfig, setPublicConfig] = useState<AiPublicConfigPayload | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    Boolean(authService.isLoggedIn() && authService.getAuthToken())
  );

  const [usage, setUsage] = useState<AiUserUsageSummary | null>(null);
  const [conversations, setConversations] = useState<AiConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiChatMessageItem[]>([]);

  const [suggestionsMap, setSuggestionsMap] = useState<
    Record<SuggestionCategory, SuggestedQuestionItem[]>
  >({
    today_market: [],
    contextual: [],
    popular: [],
    beginner: [],
    advanced: [],
  });
  const [activeCategory, setActiveCategory] = useState<SuggestionCategory>('today_market');
  const [preferEgyptian, setPreferEgyptian] = useState<boolean>(true);

  const [inputText, setInputText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedSourcesMsgId, setExpandedSourcesMsgId] = useState<string | null>(null);
  const [viewportHeightPx, setViewportHeightPx] = useState<number | null>(null);

  const abortCtrlRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lastFailedPromptRef = useRef<string>('');

  // Subscribe to auth state changes
  useEffect(() => {
    const syncAuth = () => {
      setIsAuthenticated(Boolean(authService.isLoggedIn() && authService.getAuthToken()));
    };
    syncAuth();
    const unsub = authService.subscribe ? authService.subscribe(syncAuth) : undefined;
    window.addEventListener('storage', syncAuth);
    return () => {
      unsub?.();
      window.removeEventListener('storage', syncAuth);
    };
  }, []);

  // Abort any in-flight SSE stream if component unmounts (e.g., admin flips Remote Flag OFF)
  useEffect(() => {
    return () => {
      try {
        abortCtrlRef.current?.abort();
      } catch {
        /* ignore */
      }
    };
  }, []);

  // Load public AI config once
  useEffect(() => {
    void aiExpertClient.getPublicConfig().then((cfg) => {
      if (cfg) setPublicConfig(cfg);
    });
  }, []);

  // Listen to global Header trigger (`openGoldPriceAiPanel`)
  useEffect(() => {
    const handleOpen = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      setIsOpen(true);
      if (detail?.prefillPrompt && typeof detail.prefillPrompt === 'string') {
        setInputText(detail.prefillPrompt);
      }
    };
    window.addEventListener(AI_EXPERT_OPEN_EVENT, handleOpen);
    return () => window.removeEventListener(AI_EXPERT_OPEN_EVENT, handleOpen);
  }, []);

  // Keyboard-safe visualViewport height tracking for Mobile Android/iOS
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setViewportHeightPx(Math.round(vv.height));
      } else {
        setViewportHeightPx(null);
      }
    };
    handleResize();
    vv.addEventListener('resize', handleResize);
    return () => vv.removeEventListener('resize', handleResize);
  }, [isOpen]);

  const effectiveLang: AiLanguageVariant = !isAr ? 'en' : preferEgyptian ? 'ar-EG' : 'ar';

  const refreshAuthenticatedWorkspace = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const [usageRes, convsRes, suggRes] = await Promise.all([
        aiExpertClient.getUsage().catch(() => null),
        aiExpertClient.listConversations().catch(() => []),
        aiExpertClient
          .getSuggestions(currentRoute || window.location.pathname, effectiveLang)
          .catch(() => null),
      ]);
      if (usageRes) setUsage(usageRes);
      setConversations(convsRes);
      if (suggRes?.categories) {
        setSuggestionsMap(suggRes.categories);
        if (suggRes.categories.contextual?.length > 0 && currentRoute !== '/') {
          setActiveCategory('contextual');
        }
      }
    } catch {
      /* ignore background refresh failure */
    }
  }, [isAuthenticated, currentRoute, effectiveLang]);

  useEffect(() => {
    if (isOpen && isAuthenticated) {
      void refreshAuthenticatedWorkspace();
    }
  }, [isOpen, isAuthenticated, refreshAuthenticatedWorkspace]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, isStreaming, isOpen]);

  const handleSelectConversation = async (convId: string) => {
    setErrorBanner(null);
    setShowHistoryDrawer(false);
    try {
      const detail = await aiExpertClient.getConversation(convId);
      setActiveConversationId(detail.conversation.id);
      setMessages(detail.messages || []);
    } catch (err: any) {
      setErrorBanner(err?.message || (isAr ? 'تعذر فتح المحادثة' : 'Failed to load conversation'));
    }
  };

  const handleNewConversation = () => {
    if (isStreaming) {
      abortCtrlRef.current?.abort();
    }
    setActiveConversationId(null);
    setMessages([]);
    setErrorBanner(null);
    setShowHistoryDrawer(false);
    setTimeout(() => textareaRef.current?.focus(), 60);
  };

  const handleDeleteConversation = async (convId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await aiExpertClient.deleteConversation(convId);
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConversationId === convId) {
        setActiveConversationId(null);
        setMessages([]);
      }
    } catch (err: any) {
      setErrorBanner(err?.message || (isAr ? 'تعذر حذف المحادثة' : 'Failed to delete'));
    }
  };

  const handleStopGeneration = () => {
    abortCtrlRef.current?.abort();
  };

  const sendPrompt = async (rawText: string) => {
    const cleanPrompt = rawText.trim();
    if (!cleanPrompt || isStreaming || !isAuthenticated) return;

    setErrorBanner(null);
    setInputText('');
    lastFailedPromptRef.current = cleanPrompt;

    const tempUserMsgId = `tmp_u_${Date.now()}`;
    const tempAsstMsgId = `tmp_a_${Date.now()}`;
    const nowIso = new Date().toISOString();

    setMessages((prev) => [
      ...prev,
      {
        id: tempUserMsgId,
        conversationId: activeConversationId || 'pending',
        role: 'user',
        content: cleanPrompt,
        status: 'completed',
        createdAt: nowIso,
      },
      {
        id: tempAsstMsgId,
        conversationId: activeConversationId || 'pending',
        role: 'assistant',
        content: '',
        status: 'streaming',
        sources: [],
        createdAt: nowIso,
      },
    ]);

    const ctrl = new AbortController();
    abortCtrlRef.current = ctrl;
    setIsStreaming(true);

    let resolvedAssistantId = tempAsstMsgId;

    try {
      await aiExpertClient.streamChat({
        prompt: cleanPrompt,
        conversationId: activeConversationId,
        routeContext: currentRoute || window.location.pathname,
        signal: ctrl.signal,
        onMeta: (meta) => {
          resolvedAssistantId = meta.assistantMessageId || tempAsstMsgId;
          setActiveConversationId(meta.conversationId);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAsstMsgId
                ? {
                    ...m,
                    id: resolvedAssistantId,
                    conversationId: meta.conversationId,
                    sources: meta.sources || [],
                  }
                : m.id === tempUserMsgId
                  ? { ...m, id: meta.userMessageId || m.id, conversationId: meta.conversationId }
                  : m
            )
          );
        },
        onDelta: (delta) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === resolvedAssistantId || m.id === tempAsstMsgId
                ? { ...m, content: (m.content || '') + delta }
                : m
            )
          );
        },
        onDone: (done) => {
          lastFailedPromptRef.current = '';
          setActiveConversationId(done.conversationId);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === resolvedAssistantId || m.id === tempAsstMsgId
                ? {
                    ...m,
                    id: done.messageId || resolvedAssistantId,
                    status: 'completed',
                    providerUsed: done.providerUsed,
                    modelUsed: done.modelUsed,
                    cachedHit: done.cachedHit,
                    sources: done.sources || m.sources || [],
                  }
                : m
            )
          );
          setUsage((prev) =>
            prev
              ? {
                  ...prev,
                  remainingMessages: done.remainingMessages,
                  usedMessages: Math.max(0, prev.dailyLimit - done.remainingMessages),
                }
              : prev
          );
          void aiExpertClient.listConversations().then(setConversations).catch(() => {});
        },
      });
    } catch (err: any) {
      if (ctrl.signal.aborted) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === resolvedAssistantId || m.id === tempAsstMsgId
              ? {
                  ...m,
                  status: 'cancelled',
                  content:
                    m.content ||
                    (isAr ? '[تم إيقاف التوليد]' : '[Generation stopped]'),
                }
              : m
          )
        );
      } else {
        setErrorBanner(
          err?.message || (isAr ? 'حدث خطأ أثناء جلب التحليل' : 'Failed to generate response')
        );
        setMessages((prev) =>
          prev.map((m) =>
            m.id === resolvedAssistantId || m.id === tempAsstMsgId
              ? {
                  ...m,
                  status: 'failed',
                  content:
                    err?.message ||
                    (isAr ? 'تعذر إكمال الرد. يمكنك إعادة المحاولة.' : 'Response failed. Please retry.'),
                }
              : m
          )
        );
      }
    } finally {
      setIsStreaming(false);
      abortCtrlRef.current = null;
    }
  };

  const handleCopy = async (msg: AiChatMessageItem) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      /* ignore */
    }
  };

  const handleRate = async (msg: AiChatMessageItem, rating: 1 | -1) => {
    if (msg.id.startsWith('tmp_')) return;
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, userRating: rating } : m))
    );
    try {
      await aiExpertClient.submitFeedback({ messageId: msg.id, rating });
    } catch {
      /* ignore */
    }
  };

  if (hidden || publicConfig?.enabled === false) {
    return null;
  }

  const assistantTitle = isAr
    ? publicConfig?.assistantNameAr || 'خبير نبض الذهب الذكي'
    : publicConfig?.assistantNameEn || 'GoldPulse Live AI Expert';

  const maxChars = publicConfig?.quotas?.maxPromptChars || 2000;
  const activeSuggestions = suggestionsMap[activeCategory] || [];

  return (
    <>
      {/* Persistent Floating Launcher Button (Desktop & Mobile Safe-Area Positioned) */}
      {!isOpen && (
        <button
          type="button"
          data-testid="gp-ai-floating-launcher"
          onClick={() => setIsOpen(true)}
          dir={isAr ? 'rtl' : 'ltr'}
          aria-label={assistantTitle}
          className="fixed z-[62] left-3 lg:left-6 bottom-[calc(var(--gp-bottom-nav-total-height,calc(90px+var(--gp-safe-bottom,0px)))+var(--gp-sticky-ad-height,0px)+0.65rem)] lg:bottom-6 h-11 lg:h-12 px-3.5 lg:px-4 rounded-full bg-gradient-to-r from-[#14151C] via-[#191A23] to-[#12131A] hover:from-[#1B1D27] hover:to-[#181922] border border-[#C9A24B]/65 hover:border-[#DFBE6F] shadow-[0_10px_30px_rgba(0,0,0,0.78),0_0_20px_rgba(201,162,75,0.18)] flex items-center gap-2 text-[#F5F6F8] font-['Cairo',sans-serif] transition-all cursor-pointer group"
        >
          <span className="w-7 h-7 rounded-full bg-[#C9A24B]/20 border border-[#C9A24B]/50 flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-[#DFBE6F] group-hover:scale-110 transition-transform" />
          </span>
          <span className="text-xs lg:text-[13px] font-extrabold whitespace-nowrap">
            {isAr ? 'خبير الذهب الذكي' : 'AI Gold Expert'}
          </span>
          <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[9.5px] font-black text-emerald-300">
            {isAr ? 'مجاناً' : 'FREE'}
          </span>
        </button>
      )}

      {/* Expandable Desktop Panel & Mobile Full-Height Keyboard-Safe View */}
      {isOpen && (
        <div
          data-testid="gp-ai-chat-panel"
          data-gp-overlay="true"
          dir={isAr ? 'rtl' : 'ltr'}
          style={
            viewportHeightPx
              ? { height: `${viewportHeightPx}px` }
              : undefined
          }
          className={`fixed z-[75] font-['Cairo',sans-serif] text-[#F5F6F8] bg-[#090A0E] flex flex-col overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.92)] transition-all ${
            isExpandedDesktop
              ? 'inset-0 lg:inset-auto lg:left-6 lg:bottom-5 lg:w-[680px] lg:h-[min(760px,calc(100vh-48px))] lg:rounded-3xl lg:border lg:border-[#C9A24B]/45'
              : 'inset-0 lg:inset-auto lg:left-6 lg:bottom-5 lg:w-[440px] lg:h-[min(680px,calc(100vh-56px))] lg:rounded-3xl lg:border lg:border-[#C9A24B]/45'
          }`}
        >
          {/* Top Header Bar */}
          <div className="px-4 py-3 bg-gradient-to-b from-[#13141B] to-[#0D0E14] border-b border-white/10 flex items-center justify-between gap-2 shrink-0 pt-safe">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-2xl bg-[#C9A24B]/18 border border-[#C9A24B]/45 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-[#DFBE6F]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-xs sm:text-[13.5px] font-black text-[#F5F6F8] truncate">
                    {assistantTitle}
                  </h2>
                  <span className="px-1.5 py-0.5 rounded-full bg-[#C9A24B]/15 border border-[#C9A24B]/35 text-[9.5px] font-bold text-[#DFBE6F] shrink-0">
                    HYBRID
                  </span>
                </div>
                <p className="text-[10.5px] text-[#9BA1AE] truncate">
                  {isAuthenticated && usage
                    ? isAr
                      ? `متبقي ${usage.remainingMessages}/${usage.dailyLimit} رسالة اليوم • مجاناً`
                      : `${usage.remainingMessages}/${usage.dailyLimit} free messages left today`
                    : isAr
                      ? 'أسعار الذهب والفضة والفوركس والتحليل الكمي الموثق'
                      : 'Verified Gold, Silver, Forex & Quant v2 Intelligence'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {isAuthenticated && (
                <>
                  <button
                    type="button"
                    onClick={handleNewConversation}
                    title={isAr ? 'محادثة جديدة' : 'New Chat'}
                    className="w-8 h-8 rounded-xl bg-[#151720] hover:bg-[#1C1E2A] border border-white/10 text-[#D4D7DE] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    data-testid="gp-ai-history-btn"
                    onClick={() => setShowHistoryDrawer((v) => !v)}
                    title={isAr ? 'سجل المحادثات' : 'Conversations'}
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${
                      showHistoryDrawer
                        ? 'bg-[#C9A24B]/20 border-[#C9A24B]/55 text-[#DFBE6F]'
                        : 'bg-[#151720] hover:bg-[#1C1E2A] border-white/10 text-[#D4D7DE]'
                    }`}
                  >
                    <History className="w-4 h-4" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setIsExpandedDesktop((v) => !v)}
                title={isAr ? 'تكبير / تصغير' : 'Expand / Collapse'}
                className="hidden lg:flex w-8 h-8 rounded-xl bg-[#151720] hover:bg-[#1C1E2A] border border-white/10 text-[#D4D7DE] items-center justify-center cursor-pointer"
              >
                {isExpandedDesktop ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                data-testid="gp-ai-close-btn"
                onClick={() => setIsOpen(false)}
                title={isAr ? 'إغلاق' : 'Close'}
                className="w-8 h-8 rounded-xl bg-[#151720] hover:bg-red-500/20 border border-white/10 hover:border-red-500/40 text-[#D4D7DE] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Unauthenticated Access Gate (Section 5: Registered Authenticated Users Only) */}
          {!isAuthenticated ? (
            <div
              data-testid="gp-ai-auth-gate"
              className="flex-1 p-6 flex flex-col items-center justify-center text-center space-y-4 overflow-y-auto"
            >
              <div className="w-14 h-14 rounded-3xl bg-[#C9A24B]/15 border border-[#C9A24B]/45 flex items-center justify-center shadow-lg">
                <Lock className="w-6 h-6 text-[#DFBE6F]" />
              </div>
              <div className="space-y-1.5 max-w-sm">
                <h3 className="text-base font-black text-[#F5F6F8]">
                  {isAr
                    ? 'متاح مجاناً للأعضاء المسجلين في GoldPulse Live'
                    : 'Free Exclusively for Registered GoldPulse Live Members'}
                </h3>
                <p className="text-xs text-[#AEB4C0] leading-relaxed">
                  {isAr
                    ? 'سجّل دخولك أو أنشئ حساباً مجانياً خلال ثوانٍ للاستفادة من خبير الذهب الذكي: أسعار الصاغة والأعيرة الحية، قراءة مؤشرات RSI وMACD ومحرك goldprice-native-quant-v2، وتأثير قرارات الفيدرالي باللهجة المصرية أو الفصحى.'
                    : 'Sign in or create a free account in seconds to access live karat & bullion pricing, RSI/MACD & goldprice-native-quant-v2 multi-timeframe analysis, and macroeconomic insights.'}
                </p>
              </div>

              <div className="w-full max-w-xs space-y-2.5 pt-1">
                <button
                  type="button"
                  data-testid="gp-ai-login-cta"
                  onClick={() => {
                    setIsOpen(false);
                    onOpenAuth('login');
                  }}
                  className="w-full py-2.5 px-4 rounded-2xl bg-[#C9A24B] hover:brightness-110 text-[#050506] font-black text-xs transition-all cursor-pointer shadow-lg"
                >
                  {isAr ? 'تسجيل الدخول للمتابعة مجاناً' : 'Sign In for Free Access'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onOpenAuth('register');
                  }}
                  className="w-full py-2.5 px-4 rounded-2xl bg-[#14161F] hover:bg-[#1B1E2A] border border-white/12 text-[#F5F6F8] font-bold text-xs transition-all cursor-pointer"
                >
                  {isAr ? 'إنشاء حساب مجاني جديد' : 'Create Free Account'}
                </button>
              </div>

              <div className="flex items-center gap-1.5 text-[10.5px] text-[#8A8F99] pt-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#C9A24B]" />
                <span>
                  {isAr
                    ? 'بيانات موثقة للقراءة فقط • خصوصية تامة للمحادثات'
                    : 'Verified Read-Only Market Data • Private Encrypted Sessions'}
                </span>
              </div>
            </div>
          ) : (
            /* Authenticated Workspace */
            <div className="flex-1 flex flex-col min-h-0 relative">
              {/* Slide-over Conversation History Drawer */}
              {showHistoryDrawer && (
                <div className="absolute inset-0 z-20 bg-[#090A0E]/98 backdrop-blur-md flex flex-col p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                    <span className="text-xs font-black text-[#F5F6F8] flex items-center gap-1.5">
                      <MessageSquare className="w-4 h-4 text-[#C9A24B]" />
                      <span>{isAr ? 'محادثاتك السابقة' : 'Your Conversations'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowHistoryDrawer(false)}
                      className="text-[11px] font-bold text-[#9BA1AE] hover:text-[#F5F6F8] cursor-pointer"
                    >
                      {isAr ? 'رجوع للمحادثة ←' : '← Back'}
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-1.5">
                    {conversations.length === 0 ? (
                      <div className="py-12 text-center text-xs text-[#8A8F99]">
                        {isAr ? 'لا توجد محادثات محفوظة بعد.' : 'No saved conversations yet.'}
                      </div>
                    ) : (
                      conversations.map((conv) => (
                        <div
                          key={conv.id}
                          onClick={() => handleSelectConversation(conv.id)}
                          className={`p-3 rounded-2xl border flex items-center justify-between gap-2 cursor-pointer transition-all ${
                            activeConversationId === conv.id
                              ? 'bg-[#C9A24B]/15 border-[#C9A24B]/45'
                              : 'bg-[#12131A] hover:bg-[#171923] border-white/8'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#F5F6F8] truncate">
                              {conv.title}
                            </p>
                            <p className="text-[10px] text-[#8A8F99] mt-0.5">
                              {new Date(conv.lastMessageAt).toLocaleDateString(
                                isAr ? 'ar-EG' : 'en-US',
                                { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
                              )}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteConversation(conv.id, e)}
                            title={isAr ? 'حذف المحادثة' : 'Delete conversation'}
                            className="p-1.5 rounded-lg text-[#8A8F99] hover:text-red-400 hover:bg-red-500/10 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Messages Stream Area */}
              <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3 min-h-0">
                {messages.length === 0 ? (
                  <div className="space-y-3 py-1">
                    {/* Welcome & Dialect Selector */}
                    <div className="p-3.5 rounded-2xl bg-[#11131B] border border-white/8 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#DFBE6F]">
                          {isAr ? 'اسأل خبير الأسواق المعتمد' : 'Ask Your Verified Market Analyst'}
                        </span>
                        {isAr && publicConfig?.supportEgyptianDialect !== false && (
                          <div className="inline-flex rounded-xl bg-[#090A0E] p-0.5 border border-white/10 text-[10px] font-bold">
                            <button
                              type="button"
                              onClick={() => setPreferEgyptian(true)}
                              className={`px-2 py-0.5 rounded-lg cursor-pointer ${
                                preferEgyptian
                                  ? 'bg-[#C9A24B]/25 text-[#DFBE6F]'
                                  : 'text-[#8A8F99]'
                              }`}
                            >
                              مصري
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreferEgyptian(false)}
                              className={`px-2 py-0.5 rounded-lg cursor-pointer ${
                                !preferEgyptian
                                  ? 'bg-[#C9A24B]/25 text-[#DFBE6F]'
                                  : 'text-[#8A8F99]'
                              }`}
                            >
                              فصحى
                            </button>
                          </div>
                        )}
                      </div>
                      <p className="text-[11.5px] text-[#AEB4C0] leading-relaxed">
                        {isAr
                          ? 'جميع الإجابات مرتبطة لحظياً بمحرك أسعار الذهب والفضة والعملات ومؤشرات goldprice-native-quant-v2 للقراءة فقط دون أي أرقام مخترعة.'
                          : 'Every answer is grounded in live read-only GoldPulse Live spot, FX, historical OHLCV, and goldprice-native-quant-v2 indicators.'}
                      </p>
                    </div>

                    {/* Categorized Suggested Questions */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-1 overflow-x-auto pb-1 no-scrollbar">
                        {(
                          [
                            'today_market',
                            'contextual',
                            'popular',
                            'beginner',
                            'advanced',
                          ] as SuggestionCategory[]
                        ).map((cat) => {
                          const count = suggestionsMap[cat]?.length || 0;
                          if (cat === 'popular' && count === 0) return null; // Never fake popular tab when empty
                          if (cat === 'contextual' && count === 0) return null;
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setActiveCategory(cat)}
                              className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold whitespace-nowrap border cursor-pointer transition-all ${
                                activeCategory === cat
                                  ? 'bg-[#C9A24B]/20 border-[#C9A24B]/55 text-[#DFBE6F]'
                                  : 'bg-[#12131A] border-white/8 text-[#9BA1AE] hover:text-[#F5F6F8]'
                              }`}
                            >
                              {isAr ? CATEGORY_LABELS[cat].ar : CATEGORY_LABELS[cat].en}
                            </button>
                          );
                        })}
                      </div>

                      <div className="space-y-1.5">
                        {activeSuggestions.slice(0, 5).map((sq) => {
                          const label = !isAr
                            ? sq.questionEn
                            : preferEgyptian && sq.questionEg
                              ? sq.questionEg
                              : sq.questionAr;
                          return (
                            <button
                              key={sq.id}
                              type="button"
                              onClick={() => void sendPrompt(label)}
                              className="w-full text-start p-2.5 rounded-2xl bg-[#12141D] hover:bg-[#171A26] border border-white/8 hover:border-[#C9A24B]/40 text-[11.5px] font-semibold text-[#E5E7EC] transition-all cursor-pointer flex items-center justify-between gap-2"
                            >
                              <span className="line-clamp-2">{label}</span>
                              <Send className="w-3.5 h-3.5 text-[#C9A24B] shrink-0" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    const sources = msg.sources || [];
                    const isSourcesExpanded = expandedSourcesMsgId === msg.id;

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs ${
                            isUser
                              ? 'bg-[#C9A24B]/20 border border-[#C9A24B]/45 text-[#F5F6F8]'
                              : 'bg-[#12141D] border border-white/10 text-[#E2E5EC]'
                          }`}
                        >
                          {msg.status === 'streaming' && !msg.content ? (
                            <div className="flex items-center gap-2 py-1 text-[#DFBE6F]">
                              <span className="w-2 h-2 rounded-full bg-[#C9A24B] animate-ping" />
                              <span className="text-[11px] font-bold">
                                {isAr
                                  ? 'جارٍ فحص أسعار السوق والمؤشرات الحية...'
                                  : 'Querying live market & quant feeds...'}
                              </span>
                            </div>
                          ) : (
                            <div className="space-y-0.5">{renderFormattedText(msg.content)}</div>
                          )}

                          {/* Verified Sources & Timestamps Strip */}
                          {!isUser && sources.length > 0 && (
                            <div className="mt-2.5 pt-2 border-t border-white/10">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedSourcesMsgId(isSourcesExpanded ? null : msg.id)
                                }
                                className="w-full flex items-center justify-between text-[10.5px] font-bold text-[#DFBE6F] cursor-pointer"
                              >
                                <span className="flex items-center gap-1.5">
                                  <Clock className="w-3 h-3 text-[#C9A24B]" />
                                  <span>
                                    {isAr
                                      ? `المصادر والطوابع الزمنية الموثقة (${sources.length})`
                                      : `Verified Sources & Timestamps (${sources.length})`}
                                  </span>
                                </span>
                                {isSourcesExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>

                              {isSourcesExpanded && (
                                <div className="mt-2 space-y-1.5">
                                  {sources.map((src) => {
                                    const badge = getFreshnessBadge(src.freshnessStatus, isAr);
                                    return (
                                      <div
                                        key={src.id}
                                        className="p-2 rounded-xl bg-[#0A0B10] border border-white/8 text-[10px] flex flex-wrap items-center justify-between gap-1.5"
                                      >
                                        <div className="min-w-0">
                                          <span className="font-bold text-[#F5F6F8]">
                                            {src.label}
                                          </span>
                                          {typeof src.price === 'number' && (
                                            <span className="mx-1.5 font-mono text-[#DFBE6F]">
                                              {src.price} {src.currency}
                                            </span>
                                          )}
                                          <div className="text-[#8A8F99] truncate">
                                            {src.source} •{' '}
                                            {new Date(src.timestamp).toLocaleTimeString(
                                              isAr ? 'ar-EG' : 'en-US',
                                              { hour: '2-digit', minute: '2-digit', second: '2-digit' }
                                            )}
                                          </div>
                                        </div>
                                        <span
                                          className={`px-1.5 py-0.5 rounded-full border text-[9.5px] font-bold ${badge.cls}`}
                                        >
                                          {badge.label}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Assistant Action Toolbar: Copy, Regenerate, Feedback (+1 / -1) */}
                          {!isUser && msg.status !== 'streaming' && (
                            <div className="mt-2 pt-1.5 border-t border-white/6 flex items-center justify-between gap-2 text-[10.5px] text-[#8A8F99]">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleCopy(msg)}
                                  className="px-2 py-0.5 rounded-lg hover:bg-white/6 text-[#B0B5BF] flex items-center gap-1 cursor-pointer"
                                >
                                  {copiedId === msg.id ? (
                                    <Check className="w-3 h-3 text-emerald-400" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                  <span>{isAr ? 'نسخ' : 'Copy'}</span>
                                </button>

                                {(msg.status === 'failed' || msg.status === 'cancelled') &&
                                  lastFailedPromptRef.current && (
                                    <button
                                      type="button"
                                      onClick={() => void sendPrompt(lastFailedPromptRef.current)}
                                      className="px-2 py-0.5 rounded-lg bg-[#C9A24B]/15 text-[#DFBE6F] flex items-center gap-1 cursor-pointer"
                                    >
                                      <RotateCcw className="w-3 h-3" />
                                      <span>{isAr ? 'إعادة المحاولة' : 'Retry'}</span>
                                    </button>
                                  )}
                              </div>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleRate(msg, 1)}
                                  aria-label="Helpful"
                                  className={`p-1 rounded-lg cursor-pointer ${
                                    msg.userRating === 1
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'hover:bg-white/6 text-[#8A8F99]'
                                  }`}
                                >
                                  <ThumbsUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleRate(msg, -1)}
                                  aria-label="Not helpful"
                                  className={`p-1 rounded-lg cursor-pointer ${
                                    msg.userRating === -1
                                      ? 'bg-red-500/20 text-red-300'
                                      : 'hover:bg-white/6 text-[#8A8F99]'
                                  }`}
                                >
                                  <ThumbsDown className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Error Banner */}
              {errorBanner && (
                <div className="mx-3.5 mb-2 px-3 py-2 rounded-xl bg-amber-500/12 border border-amber-500/35 text-[11px] text-amber-200 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{errorBanner}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setErrorBanner(null)}
                    className="text-amber-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Bottom Composer Input (Keyboard-Safe + Stop Generation) */}
              <div className="p-3 bg-[#0D0E14] border-t border-white/10 shrink-0 pb-safe">
                <div className="flex items-end gap-2 bg-[#141620] border border-white/12 focus-within:border-[#C9A24B]/60 rounded-2xl px-3 py-2">
                  <textarea
                    ref={textareaRef}
                    data-testid="gp-ai-prompt-input"
                    rows={1}
                    maxLength={maxChars}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void sendPrompt(inputText);
                      }
                    }}
                    placeholder={
                      isAr
                        ? 'اسأل عن سعر الذهب عيار 21، الفضة، الفوركس، أو التحليل الفني...'
                        : 'Ask about live gold, silver, forex, or technical indicators...'
                    }
                    className="flex-1 bg-transparent text-xs text-[#F5F6F8] placeholder-[#7D8390] resize-none focus:outline-none max-h-28 leading-relaxed overflow-y-auto no-scrollbar"
                  />

                  {isStreaming ? (
                    <button
                      type="button"
                      data-testid="gp-ai-stop-btn"
                      onClick={handleStopGeneration}
                      title={isAr ? 'إيقاف التوليد' : 'Stop generation'}
                      className="h-8 px-3 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/45 text-red-200 text-[11px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>{isAr ? 'إيقاف' : 'Stop'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="gp-ai-send-btn"
                      disabled={!inputText.trim()}
                      onClick={() => void sendPrompt(inputText)}
                      aria-label={isAr ? 'إرسال' : 'Send'}
                      className="w-8 h-8 rounded-xl bg-[#C9A24B] disabled:opacity-40 hover:brightness-110 text-[#050506] flex items-center justify-center shrink-0 cursor-pointer transition-all"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#7D8390] px-1">
                  <span>
                    {isAr
                      ? 'تحليل تعليمي موثق للقراءة فقط • لا يمثل نصيحة استثمارية ملزمة'
                      : 'Educational read-only market analysis • Not financial advice'}
                  </span>
                  <span className="font-mono">
                    {inputText.length}/{maxChars}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};

export const GoldPriceAiLauncher: React.FC<GoldPriceAiLauncherProps> = (props) => {
  const aiAssistantEnabled = useAiAssistantEnabled();
  if (!aiAssistantEnabled) {
    return null;
  }
  return <GoldPriceAiLauncherInner {...props} />;
};

export default GoldPriceAiLauncher;
