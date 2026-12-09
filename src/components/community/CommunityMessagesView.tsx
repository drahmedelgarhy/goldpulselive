import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Ban,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Flag,
  Home,
  Image as ImageIcon,
  Inbox,
  Loader2,
  Lock,
  MoreVertical,
  Search,
  Send,
  Shield,
  SquarePen,
  Trash2,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  communityApi,
  type CommunityBlockedUser,
  type CommunityDmBox,
  type CommunityDmConversation,
  type CommunityDmMessage,
  type CommunityDmPolicy,
  type CommunityDmUnreadSummary,
  type CommunityProfile,
} from '../../services/communityService';
import { SafeAvatar } from './SafeAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import { PhotoLightbox } from './PhotoLightbox';
import { CommunityDmIcon } from './CommunityDmIcon';

interface CommunityMessagesViewProps {
  currentUserId: string | null;
  isAuthenticated: boolean;
  myProfile: CommunityProfile | null;
  language: 'ar' | 'en';
  initialConversationId?: string | null;
  onRequireAuth: () => void;
  onNavigateFeed: () => void;
  onNavigateRequests: () => void;
  onNavigateProfile: (username: string) => void;
  onSelectConversationUrl?: (conversationId: string | null) => void;
  onUnreadSummaryChange?: (summary: CommunityDmUnreadSummary) => void;
  onRefreshMyProfile?: () => void;
}

const PrivateDmImage: React.FC<{
  mediaId: string;
  width?: number | null;
  height?: number | null;
  onOpen: (url: string) => void;
}> = ({ mediaId, width, height, onOpen }) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setFailed(false);
    setBlobUrl(null);

    communityApi
      .fetchDmMediaBlobUrl(mediaId)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setBlobUrl(url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [mediaId]);

  if (failed) {
    return (
      <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-400">
        تعذر تحميل الصورة الخاصة
      </div>
    );
  }

  if (!blobUrl) {
    return (
      <div
        className="rounded-2xl animate-pulse flex items-center justify-center"
        style={{ width: 220, height: 150, background: 'var(--comm-pill)' }}
      >
        <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--comm-muted)' }} />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onOpen(blobUrl)}
      className="block overflow-hidden rounded-2xl cursor-pointer focus:outline-none"
      style={{ border: '1px solid var(--comm-line)' }}
      aria-label="تكبير الصورة"
    >
      <img
        src={blobUrl}
        alt="صورة مرسلة في المحادثة"
        width={width || undefined}
        height={height || undefined}
        className="max-w-[250px] sm:max-w-[290px] max-h-[290px] w-auto h-auto object-cover block"
      />
    </button>
  );
};

function formatDmTime(iso: string | null | undefined, isAr: boolean): string {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return isAr ? 'الآن' : 'now';
  if (diffMin < 60) return isAr ? `${diffMin}د` : `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return isAr ? `${diffHr}س` : `${diffHr}h`;
  return new Date(ts).toLocaleDateString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
    day: 'numeric',
    month: 'short',
  });
}

function formatMessageClock(iso: string, isAr: boolean): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  return new Date(ts).toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.readAsDataURL(file);
  });
}

export const CommunityMessagesView: React.FC<CommunityMessagesViewProps> = ({
  currentUserId,
  isAuthenticated,
  myProfile,
  language,
  initialConversationId,
  onRequireAuth,
  onNavigateFeed,
  onNavigateRequests,
  onNavigateProfile,
  onSelectConversationUrl,
  onUnreadSummaryChange,
  onRefreshMyProfile,
}) => {
  const isAr = language === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;

  const [box, setBox] = useState<CommunityDmBox>('inbox');
  const [searchQuery, setSearchQuery] = useState('');
  const [conversations, setConversations] = useState<CommunityDmConversation[]>([]);
  const [summary, setSummary] = useState<CommunityDmUnreadSummary>({
    inboxUnread: 0,
    requestsCount: 0,
    totalBadge: 0,
  });
  const [loadingList, setLoadingList] = useState(false);

  const [activeConvId, setActiveConvId] = useState<string | null>(initialConversationId || null);
  const [activeConv, setActiveConv] = useState<CommunityDmConversation | null>(null);
  const [messages, setMessages] = useState<CommunityDmMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [olderCursor, setOlderCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const [draftText, setDraftText] = useState('');
  const [pendingMedia, setPendingMedia] = useState<{
    mediaId: string;
    previewUrl: string;
    width: number;
    height: number;
  } | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [sending, setSending] = useState(false);

  const [peerTypingConvId, setPeerTypingConvId] = useState<string | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitRef = useRef<number>(0);

  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [memberSearchQuery, setMemberSearchQuery] = useState('');
  const [memberSearchResults, setMemberSearchResults] = useState<CommunityProfile[]>([]);
  const [memberSearchLoading, setMemberSearchLoading] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dmPolicy, setDmPolicy] = useState<CommunityDmPolicy>(myProfile?.dmPolicy || 'requests');
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState<CommunityBlockedUser[]>([]);
  const [loadingBlocks, setLoadingBlocks] = useState(false);

  const [reportTarget, setReportTarget] = useState<{ conversationId: string; messageId?: string | null } | null>(
    null
  );
  const [reportReason, setReportReason] = useState('');
  const [reportBusy, setReportBusy] = useState(false);

  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeConvIdRef = useRef<string | null>(activeConvId);
  activeConvIdRef.current = activeConvId;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    if (myProfile?.dmPolicy) {
      setDmPolicy(myProfile.dmPolicy);
    }
  }, [myProfile?.dmPolicy]);

  useEffect(() => {
    if (initialConversationId && initialConversationId !== activeConvId) {
      setActiveConvId(initialConversationId);
    }
  }, [initialConversationId]);

  const loadConversations = useCallback(
    async (targetBox: CommunityDmBox = box, q: string = searchQuery, silent = false) => {
      if (!isAuthenticated) return;
      if (!silent) setLoadingList(true);
      try {
        const res = await communityApi.getDmConversations({
          box: targetBox,
          q,
          limit: 35,
          offset: 0,
        });
        setConversations(res.items || []);
        if (res.summary) {
          setSummary(res.summary);
          onUnreadSummaryChange?.(res.summary);
        }
        if (activeConvIdRef.current) {
          const match = (res.items || []).find((c) => c.id === activeConvIdRef.current);
          if (match) setActiveConv(match);
        }
      } catch (err: any) {
        if (!silent) {
          setErrorBanner(err?.message || (isAr ? 'تعذر تحميل قائمة الرسائل.' : 'Failed to load messages.'));
        }
      } finally {
        if (!silent) setLoadingList(false);
      }
    },
    [isAuthenticated, box, searchQuery, onUnreadSummaryChange, isAr]
  );

  const openConversation = useCallback(
    async (convId: string) => {
      setActiveConvId(convId);
      setHeaderMenuOpen(false);
      setErrorBanner(null);
      onSelectConversationUrl?.(convId);
      setLoadingMessages(true);
      try {
        const res = await communityApi.getDmMessages(convId, 40, null);
        setActiveConv(res.conversation);
        setMessages(res.items || []);
        setOlderCursor(res.nextCursor);
        if (res.conversation.myState === 'request_pending') {
          setBox('requests');
        }
        if (res.conversation.unreadCount > 0) {
          await communityApi.markDmRead(convId).catch(() => {});
          setConversations((prev) =>
            prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c))
          );
          const freshSummary = await communityApi.getDmUnreadSummary().catch(() => null);
          if (freshSummary) {
            setSummary(freshSummary);
            onUnreadSummaryChange?.(freshSummary);
          }
        }
        setTimeout(() => {
          messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
        }, 40);
      } catch (err: any) {
        setErrorBanner(err?.message || (isAr ? 'تعذر فتح المحادثة.' : 'Failed to open conversation.'));
      } finally {
        setLoadingMessages(false);
      }
    },
    [onSelectConversationUrl, onUnreadSummaryChange, isAr]
  );

  useEffect(() => {
    if (!isAuthenticated) return;
    const t = setTimeout(() => {
      void loadConversations(box, searchQuery);
    }, searchQuery ? 220 : 0);
    return () => clearTimeout(t);
  }, [isAuthenticated, box, searchQuery, loadConversations]);

  useEffect(() => {
    if (isAuthenticated && initialConversationId) {
      void openConversation(initialConversationId);
    }
  }, [isAuthenticated, initialConversationId, openConversation]);

  // Live SSE real-time stream
  useEffect(() => {
    if (!isAuthenticated) return;
    const unsubscribe = communityApi.subscribeDmStream((ev) => {
      if (ev.event === 'dm:message') {
        const convId = String(ev.data?.conversationId || '');
        const msg = ev.data?.message as CommunityDmMessage | undefined;
        if (convId && msg && activeConvIdRef.current === convId) {
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          setTimeout(() => {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
          }, 30);
          if (!msg.isOwn) {
            void communityApi.markDmRead(convId).catch(() => {});
          }
        }
        void loadConversations(box, searchQuery, true);
      } else if (ev.event === 'dm:read') {
        const convId = String(ev.data?.conversationId || '');
        const lastReadId = ev.data?.lastReadMessageId ? String(ev.data.lastReadMessageId) : null;
        if (convId && lastReadId) {
          setActiveConv((prev) =>
            prev && prev.id === convId ? { ...prev, peerLastReadMessageId: lastReadId } : prev
          );
        }
      } else if (ev.event === 'dm:typing') {
        const convId = String(ev.data?.conversationId || '');
        if (convId && activeConvIdRef.current === convId) {
          setPeerTypingConvId(convId);
          if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
          typingTimeoutRef.current = setTimeout(() => {
            setPeerTypingConvId((curr) => (curr === convId ? null : curr));
          }, 3200);
        }
      } else if (ev.event === 'dm:request_accepted' || ev.event === 'dm:block_changed') {
        const convId = String(ev.data?.conversationId || '');
        void loadConversations(box, searchQuery, true);
        if (convId && activeConvIdRef.current === convId) {
          void openConversation(convId);
        }
      } else if (ev.event === 'dm:message_deleted') {
        const msgId = String(ev.data?.messageId || '');
        if (msgId) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === msgId ? { ...m, status: 'deleted', content: '', media: null } : m
            )
          );
        }
        void loadConversations(box, searchQuery, true);
      }
    });

    return () => {
      unsubscribe();
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [isAuthenticated, box, searchQuery, loadConversations, openConversation]);

  // Member search for New Chat
  useEffect(() => {
    if (!newChatOpen || !isAuthenticated) return;
    let active = true;
    const t = setTimeout(async () => {
      setMemberSearchLoading(true);
      try {
        const res = await communityApi.searchProfiles(memberSearchQuery, 15, 0);
        if (active) {
          setMemberSearchResults((res.items || []).filter((p) => p.userId !== currentUserId));
        }
      } catch {
        // non-blocking
      } finally {
        if (active) setMemberSearchLoading(false);
      }
    }, 180);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [newChatOpen, memberSearchQuery, isAuthenticated, currentUserId]);

  const openSettingsModal = async () => {
    setSettingsOpen(true);
    setLoadingBlocks(true);
    try {
      const res = await communityApi.getBlockedUsers();
      setBlockedUsers(res.items || []);
    } catch {
      // ignore
    } finally {
      setLoadingBlocks(false);
    }
  };

  const handleSaveDmPolicy = async (next: CommunityDmPolicy) => {
    setSavingPolicy(true);
    try {
      const res = await communityApi.updateDmPolicy(next);
      setDmPolicy(res.dmPolicy);
      onRefreshMyProfile?.();
      showToast(isAr ? 'تم حفظ إعدادات خصوصية الرسائل الخاصة.' : 'DM privacy settings saved.');
    } catch (err: any) {
      setErrorBanner(err?.message || (isAr ? 'تعذر حفظ إعدادات الخصوصية.' : 'Failed to save settings.'));
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleStartChatWithUser = async (targetUser: CommunityProfile) => {
    setActionBusy(true);
    setErrorBanner(null);
    try {
      const res = await communityApi.startDmConversation(targetUser.userId);
      setNewChatOpen(false);
      setMemberSearchQuery('');
      setBox('inbox');
      setActiveConv(res.conversation);
      await openConversation(res.conversation.id);
      await loadConversations('inbox', searchQuery, true);
    } catch (err: any) {
      setErrorBanner(err?.message || (isAr ? 'تعذر بدء المحادثة مع هذا المستخدم.' : 'Failed to start chat.'));
    } finally {
      setActionBusy(false);
    }
  };

  const handlePickDmImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.type.startsWith('video/') || file.type.includes('svg')) {
      setErrorBanner(
        isAr
          ? 'يُسمح بالصور الثابتة فقط (JPEG, PNG, WebP, AVIF). الفيديوهات ممنوعة.'
          : 'Static images only (JPEG, PNG, WebP, AVIF). Videos are blocked.'
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorBanner(isAr ? 'الحد الأقصى لحجم الصورة في الرسائل الخاصة هو 5 ميجابايت.' : 'Max image size is 5MB.');
      return;
    }

    setUploadingImage(true);
    setErrorBanner(null);
    try {
      const dataUrl = await fileToDataUrl(file);
      const uploaded = await communityApi.uploadDmImage(dataUrl);
      setPendingMedia({
        mediaId: uploaded.mediaId,
        previewUrl: dataUrl,
        width: uploaded.width,
        height: uploaded.height,
      });
    } catch (err: any) {
      setErrorBanner(err?.message || (isAr ? 'تعذر رفع الصورة الخاصة.' : 'Failed to upload image.'));
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeConv || sending || uploadingImage) return;
    const text = draftText.trim();
    if (!text && !pendingMedia) return;

    setSending(true);
    setErrorBanner(null);
    try {
      const res = await communityApi.sendDmMessage(activeConv.id, {
        content: text || undefined,
        mediaId: pendingMedia?.mediaId || undefined,
      });
      setDraftText('');
      setPendingMedia(null);
      setActiveConv(res.conversation);
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 30);
      await loadConversations(box, searchQuery, true);
    } catch (err: any) {
      setErrorBanner(err?.message || (isAr ? 'تعذر إرسال الرسالة.' : 'Failed to send message.'));
    } finally {
      setSending(false);
    }
  };

  const handleTypingChange = (val: string) => {
    setDraftText(val);
    if (!activeConv || activeConv.myState !== 'accepted') return;
    const now = Date.now();
    if (now - lastTypingEmitRef.current > 2400) {
      lastTypingEmitRef.current = now;
      void communityApi.sendDmTyping(activeConv.id).catch(() => {});
    }
  };

  const handleLoadOlder = async () => {
    if (!activeConv || !olderCursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const res = await communityApi.getDmMessages(activeConv.id, 35, olderCursor);
      setMessages((prev) => {
        const existing = new Set(prev.map((m) => m.id));
        const olderUnique = (res.items || []).filter((m) => !existing.has(m.id));
        return [...olderUnique, ...prev];
      });
      setOlderCursor(res.nextCursor);
    } catch {
      // ignore
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleAcceptRequest = async () => {
    if (!activeConv || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await communityApi.acceptDmRequest(activeConv.id);
      setActiveConv(res.conversation);
      setBox('inbox');
      showToast(isAr ? 'تم قبول طلب المراسلة ونقله إلى الوارد.' : 'Message request accepted.');
      await loadConversations('inbox', searchQuery, true);
    } catch (err: any) {
      setErrorBanner(err?.message || (isAr ? 'تعذر قبول طلب المراسلة.' : 'Failed to accept request.'));
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeclineRequest = async () => {
    if (!activeConv || actionBusy) return;
    setActionBusy(true);
    try {
      await communityApi.declineDmRequest(activeConv.id);
      setActiveConvId(null);
      setActiveConv(null);
      setMessages([]);
      onSelectConversationUrl?.(null);
      showToast(isAr ? 'تم حذف طلب المراسلة.' : 'Message request removed.');
      await loadConversations(box, searchQuery, true);
    } catch (err: any) {
      setErrorBanner(err?.message || (isAr ? 'تعذر حذف طلب المراسلة.' : 'Failed to decline request.'));
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleMute = async () => {
    if (!activeConv || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await communityApi.setDmMute(activeConv.id, !activeConv.isMuted);
      setActiveConv((prev) => (prev ? { ...prev, isMuted: res.isMuted } : prev));
      setConversations((prev) =>
        prev.map((c) => (c.id === activeConv.id ? { ...c, isMuted: res.isMuted } : c))
      );
      showToast(
        res.isMuted
          ? isAr
            ? 'تم كتم إشعارات هذه المحادثة.'
            : 'Conversation muted.'
          : isAr
            ? 'تم تفعيل إشعارات المحادثة.'
            : 'Notifications unmuted.'
      );
    } catch (err: any) {
      setErrorBanner(err?.message || (isAr ? 'تعذر تغيير حالة الكتم.' : 'Failed to update mute state.'));
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleBlock = async (targetUserId: string, currentlyBlocked: boolean) => {
    setActionBusy(true);
    setHeaderMenuOpen(false);
    try {
      if (currentlyBlocked) {
        await communityApi.unblockUser(targetUserId);
        showToast(isAr ? 'تم فك الحظر بنجاح.' : 'User unblocked.');
      } else {
        await communityApi.blockUser(targetUserId);
        showToast(isAr ? 'تم حظر المستخدم ومنعه من مراسلتك.' : 'User blocked.');
      }
      if (activeConv && activeConv.peer.userId === targetUserId) {
        await openConversation(activeConv.id);
      }
      if (settingsOpen) {
        const res = await communityApi.getBlockedUsers();
        setBlockedUsers(res.items || []);
      }
      await loadConversations(box, searchQuery, true);
    } catch (err: any) {
      setErrorBanner(err?.message || (isAr ? 'تعذر تنفيذ إجراء الحظر.' : 'Block action failed.'));
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteMessage = async (msgId: string) => {
    try {
      await communityApi.deleteDmMessage(msgId);
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, status: 'deleted', content: '', media: null } : m))
      );
      showToast(isAr ? 'تم حذف الرسالة.' : 'Message deleted.');
      await loadConversations(box, searchQuery, true);
    } catch (err: any) {
      setErrorBanner(err?.message || (isAr ? 'تعذر حذف الرسالة.' : 'Failed to delete message.'));
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget || reportReason.trim().length < 4 || reportBusy) return;
    setReportBusy(true);
    try {
      await communityApi.submitDmReport({
        conversationId: reportTarget.conversationId,
        messageId: reportTarget.messageId || null,
        reason: reportReason.trim(),
      });
      setReportTarget(null);
      setReportReason('');
      showToast(isAr ? 'تم إرسال البلاغ لفريق الإشراف لمراجعته.' : 'Report submitted for moderation.');
    } catch (err: any) {
      setErrorBanner(err?.message || (isAr ? 'تعذر إرسال البلاغ.' : 'Failed to submit report.'));
    } finally {
      setReportBusy(false);
    }
  };

  const peerReadIndex = useMemo(() => {
    if (!activeConv?.peerLastReadMessageId) return -1;
    return messages.findIndex((m) => m.id === activeConv.peerLastReadMessageId);
  }, [activeConv?.peerLastReadMessageId, messages]);

  if (!isAuthenticated) {
    return (
      <div className="max-w-[580px] mx-auto px-4 py-12 text-center" dir={isAr ? 'rtl' : 'ltr'}>
        <div
          data-testid="community-messages-guest-card"
          className="rounded-[26px] p-8 space-y-4"
          style={{
            background: 'var(--comm-column)',
            border: '1px solid var(--comm-line)',
            boxShadow: 'var(--comm-col-shadow)',
          }}
        >
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto"
            style={{ background: 'var(--comm-blue-soft)', color: 'var(--comm-blue)' }}
          >
            <CommunityDmIcon className="w-7 h-7" strokeWidth={1.85} />
          </div>
          <h1 className="text-xl font-bold" style={{ color: 'var(--comm-ink)' }}>
            {isAr ? 'الرسائل الخاصة في مجتمع نبض الذهب مباشر' : 'GoldPulse Live Direct Messages'}
          </h1>
          <p className="text-sm leading-relaxed max-w-md mx-auto" style={{ color: 'var(--comm-muted)' }}>
            {isAr
              ? 'تواصل بأمان مع الأصدقاء والأعضاء عبر محادثات خاصة مشفّرة، مع فصل كامل لطلبات المراسلة وخيارات الخصوصية والحظر.'
              : 'Chat securely with friends and members via encrypted direct messages, with Message Requests, Mute, and Block controls.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              data-preserve-dark="true"
              onClick={onRequireAuth}
              className="gp-comm-btn-primary px-6 py-2.5 rounded-full text-sm font-bold cursor-pointer"
            >
              {isAr ? 'تسجيل الدخول للرسائل' : 'Sign In for Messages'}
            </button>
            <button
              type="button"
              onClick={onNavigateFeed}
              className="gp-comm-btn-outline px-5 py-2.5 rounded-full text-sm font-semibold cursor-pointer"
            >
              {isAr ? 'العودة للمجتمع' : 'Back to Community'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const showingMobileThread = Boolean(activeConvId);

  return (
    <div data-testid="community-messages-view" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Mobile Flush Sub-Bar (Hidden when inside an active mobile thread for true full-screen chat) */}
      {!showingMobileThread && (
        <div
          className="lg:hidden sticky top-0 z-20 px-4 h-[44px] flex items-center justify-between gap-2"
          style={{
            background: 'var(--comm-glass)',
            backdropFilter: 'blur(16px)',
            borderBottom: '1px solid var(--comm-line)',
          }}
        >
          <div className="flex items-center gap-4 h-full">
            <button
              type="button"
              onClick={onNavigateFeed}
              className="text-[14px] font-semibold cursor-pointer"
              style={{ color: 'var(--comm-muted)' }}
            >
              {isAr ? 'المجتمع' : 'Feed'}
            </button>
            <span
              className="relative h-full flex items-center text-[14.5px] font-bold"
              style={{ color: 'var(--comm-ink)' }}
            >
              {isAr ? 'الرسائل' : 'Messages'}
              <span
                className="absolute bottom-0 inset-x-0 h-[2px] rounded-full"
                style={{ background: 'var(--comm-ink)' }}
              />
            </span>
            <button
              type="button"
              onClick={onNavigateRequests}
              className="text-[14px] font-semibold cursor-pointer"
              style={{ color: 'var(--comm-muted)' }}
            >
              {isAr ? 'الصداقات' : 'Friends'}
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void openSettingsModal()}
              className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              style={{ background: 'var(--comm-elevated)', color: 'var(--comm-ink-2)' }}
              title={isAr ? 'خصوصية الرسائل والحظر' : 'DM Privacy & Blocks'}
              aria-label="DM Privacy"
            >
              <Shield className="w-4 h-4" />
            </button>
            <button
              type="button"
              data-preserve-dark="true"
              onClick={() => setNewChatOpen(true)}
              className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              style={{ background: '#0095F6', color: '#FFFFFF' }}
              title={isAr ? 'رسالة جديدة' : 'New Message'}
              aria-label="New Message"
            >
              <SquarePen className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          data-preserve-dark="true"
          style={{
            bottom: 'calc(var(--gp-bottom-nav-total-height, 86px) + 14px)',
            background: '#111217',
            color: '#FFFFFF',
            border: '1px solid rgba(255,255,255,0.14)',
          }}
          className="fixed lg:!bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full text-xs font-bold shadow-2xl"
        >
          {toast}
        </div>
      )}

      {/* Desktop Rail + Elevated Split-View Shell */}
      <div className="max-w-[1060px] mx-auto lg:px-3 lg:py-2 flex items-start gap-5">
        {/* Desktop Threads Icon Rail */}
        <aside className="hidden lg:flex flex-col items-center gap-2 sticky top-24 pt-2 w-[64px] shrink-0">
          <button
            type="button"
            title={isAr ? 'خلاصة المجتمع' : 'Community Feed'}
            onClick={onNavigateFeed}
            className="w-[52px] h-12 rounded-2xl flex items-center justify-center transition cursor-pointer"
            style={{ color: 'var(--comm-muted)' }}
          >
            <Home className="w-6 h-6" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            title={isAr ? 'الرسائل الخاصة' : 'Direct Messages'}
            className="relative w-[52px] h-12 rounded-2xl flex items-center justify-center"
            style={{
              color: 'var(--comm-ink)',
              background: 'var(--comm-hover)',
              border: '1px solid var(--comm-line)',
            }}
          >
            <CommunityDmIcon className="w-[23px] h-[23px]" filled />
            {summary.totalBadge > 0 && (
              <span
                data-preserve-dark="true"
                className="absolute top-1.5 left-1.5 min-w-[16px] h-[16px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center gp-comm-num"
                style={{ background: '#FF3040', color: '#FFFFFF' }}
              >
                {summary.totalBadge > 99 ? '99+' : summary.totalBadge}
              </span>
            )}
          </button>

          <button
            type="button"
            title={isAr ? 'طلبات الصداقة' : 'Friend Requests'}
            onClick={onNavigateRequests}
            className="w-[52px] h-12 rounded-2xl flex items-center justify-center transition cursor-pointer"
            style={{ color: 'var(--comm-muted)' }}
          >
            <Users className="w-[22px] h-[22px]" strokeWidth={1.8} />
          </button>
        </aside>

        {/* Main Split-View Shell (Desktop: 330px list + fluid chat | Mobile: Full-Screen List OR Thread above Bottom Nav) */}
        <div
          data-mobile-thread={showingMobileThread ? 'true' : 'false'}
          className="gp-comm-dm-shell flex-1 min-w-0 lg:rounded-[26px] overflow-hidden grid grid-cols-1 lg:grid-cols-[330px_minmax(0,1fr)]"
          style={{
            background: 'var(--comm-column)',
            border: '1px solid var(--comm-line)',
            boxShadow: 'var(--comm-col-shadow)',
          }}
        >
          {/* PANEL 1: INBOX & REQUESTS LIST */}
          <section
            data-testid="dm-conversation-list"
            className={`${
              showingMobileThread ? 'hidden lg:flex' : 'flex'
            } flex-col h-full min-h-0`}
            style={{
              background: 'var(--comm-column)',
              borderInlineEnd: '1px solid var(--comm-line)',
            }}
          >
            {/* Header + Search + Tabs */}
            <div
              className="px-4 pt-4 pb-3 space-y-3 shrink-0"
              style={{ borderBottom: '1px solid var(--comm-line)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h1 className="text-[16px] font-bold" style={{ color: 'var(--comm-ink)' }}>
                    {isAr ? 'الرسائل الخاصة' : 'Direct Messages'}
                  </h1>
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold"
                    style={{
                      background: 'var(--comm-pill)',
                      color: 'var(--comm-muted)',
                      border: '1px solid var(--comm-line)',
                    }}
                  >
                    <Lock className="w-2.5 h-2.5" />
                    {isAr ? 'مشفّرة' : 'Encrypted'}
                  </span>
                </div>
                <div className="hidden lg:flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="dm-privacy-btn"
                    onClick={() => void openSettingsModal()}
                    className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition hover:opacity-85"
                    style={{
                      background: 'var(--comm-elevated)',
                      border: '1px solid var(--comm-line)',
                      color: 'var(--comm-ink-2)',
                    }}
                    title={isAr ? 'خصوصية الرسائل والمحظورون' : 'DM Privacy & Blocks'}
                  >
                    <Shield className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    data-testid="dm-new-chat-btn"
                    data-preserve-dark="true"
                    onClick={() => setNewChatOpen(true)}
                    className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition hover:opacity-90"
                    style={{ background: '#0095F6', color: '#FFFFFF' }}
                    title={isAr ? 'رسالة جديدة' : 'New Message'}
                  >
                    <SquarePen className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Search Input */}
              <div className="relative">
                <Search
                  className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--comm-muted)' }}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isAr ? 'بحث في المحادثات...' : 'Search conversations...'}
                  className="w-full rounded-xl ps-9 pe-3 py-2 text-xs outline-none"
                  style={{
                    background: 'var(--comm-elevated)',
                    border: '1px solid var(--comm-line)',
                    color: 'var(--comm-ink)',
                  }}
                />
              </div>

              {/* Inbox vs Message Requests Segmented Switch */}
              <div
                className="grid grid-cols-2 gap-1 p-1 rounded-xl"
                style={{ background: 'var(--comm-elevated)', border: '1px solid var(--comm-line)' }}
              >
                <button
                  type="button"
                  data-testid="dm-tab-inbox"
                  onClick={() => setBox('inbox')}
                  className="py-1.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  style={
                    box === 'inbox'
                      ? {
                          background: 'var(--comm-column)',
                          color: 'var(--comm-ink)',
                          border: '1px solid var(--comm-line-strong)',
                        }
                      : { color: 'var(--comm-muted)' }
                  }
                >
                  <Inbox className="w-3.5 h-3.5" />
                  <span>{isAr ? 'الوارد' : 'Inbox'}</span>
                  {summary.inboxUnread > 0 && (
                    <span
                      data-preserve-dark="true"
                      className="px-1.5 py-0.2 rounded-full text-[10px] font-bold gp-comm-num"
                      style={{ background: '#0095F6', color: '#FFFFFF' }}
                    >
                      {summary.inboxUnread}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  data-testid="dm-tab-requests"
                  onClick={() => setBox('requests')}
                  className="py-1.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  style={
                    box === 'requests'
                      ? {
                          background: 'var(--comm-column)',
                          color: 'var(--comm-ink)',
                          border: '1px solid var(--comm-line-strong)',
                        }
                      : { color: 'var(--comm-muted)' }
                  }
                >
                  <CommunityDmIcon className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>{isAr ? 'الطلبات' : 'Requests'}</span>
                  {summary.requestsCount > 0 && (
                    <span
                      data-preserve-dark="true"
                      className="px-1.5 py-0.2 rounded-full text-[10px] font-bold gp-comm-num"
                      style={{ background: '#D97706', color: '#FFFFFF' }}
                    >
                      {summary.requestsCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Conversation Rows */}
            <div className="flex-1 overflow-y-auto divide-y" style={{ borderColor: 'var(--comm-line)' }}>
              {loadingList ? (
                <div className="p-8 flex justify-center">
                  <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--comm-muted)' }} />
                </div>
              ) : conversations.length === 0 ? (
                <div className="p-8 text-center space-y-2.5">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto"
                    style={{
                      background: 'var(--comm-elevated)',
                      border: '1px solid var(--comm-line)',
                      color: 'var(--comm-muted)',
                    }}
                  >
                    <CommunityDmIcon className="w-5 h-5" strokeWidth={1.8} />
                  </div>
                  <p className="text-xs font-bold" style={{ color: 'var(--comm-ink-2)' }}>
                    {box === 'requests'
                      ? isAr
                        ? 'لا توجد طلبات مراسلة معلّقة'
                        : 'No pending message requests'
                      : isAr
                        ? 'لا توجد محادثات في الوارد بعد'
                        : 'No conversations yet'}
                  </p>
                  <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--comm-muted)' }}>
                    {box === 'requests'
                      ? isAr
                        ? 'رسائل غير الأصدقاء تصل هنا أولًا لتقرر قبولها أو حذفها قبل إظهار حالة القراءة.'
                        : 'Messages from non-friends appear here first without read receipts until you accept.'
                      : isAr
                        ? 'ابدأ محادثة جديدة مع أصدقائك أو أي عضو في مجتمع نبض الذهب مباشر.'
                        : 'Start a private conversation with friends or community members.'}
                  </p>
                  {box === 'inbox' && (
                    <button
                      type="button"
                      data-preserve-dark="true"
                      onClick={() => setNewChatOpen(true)}
                      className="gp-comm-btn-primary px-4 py-1.5 rounded-full text-xs font-bold mt-1 cursor-pointer"
                    >
                      {isAr ? 'بدء محادثة جديدة' : 'Start New Chat'}
                    </button>
                  )}
                </div>
              ) : (
                conversations.map((conv) => {
                  const selected = activeConvId === conv.id;
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      data-testid={`dm-conv-item-${conv.id}`}
                      onClick={() => void openConversation(conv.id)}
                      className="w-full text-start px-4 py-3 flex items-center gap-3 transition cursor-pointer"
                      style={{
                        background: selected ? 'var(--comm-blue-soft)' : 'transparent',
                        borderInlineStart: selected ? '3px solid #0095F6' : '3px solid transparent',
                      }}
                    >
                      <SafeAvatar url={conv.peer.avatarUrl} name={conv.peer.displayName} size="md" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1 min-w-0">
                            <span
                              className="text-[14px] font-bold truncate"
                              style={{ color: 'var(--comm-ink)' }}
                            >
                              {conv.peer.displayName}
                            </span>
                            <VerifiedBadge
                              isVerified={conv.peer.isVerified}
                              verificationSource={conv.peer.verificationSource}
                              displayName={conv.peer.displayName}
                              avatarUrl={conv.peer.avatarUrl}
                              language={language}
                              size={14}
                              interactive={false}
                            />
                            {conv.isMuted && (
                              <BellOff className="w-3 h-3 shrink-0" style={{ color: 'var(--comm-muted)' }} />
                            )}
                          </div>
                          <span
                            className="text-[10.5px] shrink-0 gp-comm-num"
                            style={{ color: 'var(--comm-muted)' }}
                          >
                            {formatDmTime(conv.lastMessageAt || conv.updatedAt, isAr)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p
                            className="text-xs truncate"
                            style={{
                              color: conv.unreadCount > 0 ? 'var(--comm-ink)' : 'var(--comm-muted)',
                              fontWeight: conv.unreadCount > 0 ? 700 : 400,
                            }}
                          >
                            {conv.lastMessageSenderId === currentUserId ? (isAr ? 'أنت: ' : 'You: ') : ''}
                            {conv.lastMessagePreview || (isAr ? 'ابدأ المحادثة الآن...' : 'Start chatting...')}
                          </p>
                          {conv.unreadCount > 0 && (
                            <span
                              data-preserve-dark="true"
                              className="min-w-[18px] h-[18px] px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 gp-comm-num"
                              style={{ background: '#0095F6', color: '#FFFFFF' }}
                            >
                              {conv.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* PANEL 2: ACTIVE CHAT WINDOW */}
          <section
            data-testid="dm-active-thread"
            className={`${showingMobileThread ? 'flex' : 'hidden lg:flex'} flex-col h-full min-h-0`}
            style={{ background: 'var(--comm-surface)' }}
          >
            {errorBanner && (
              <div className="mx-3 mt-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-400 flex items-center justify-between gap-2 shrink-0">
                <span>{errorBanner}</span>
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="text-rose-400 hover:opacity-80 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {!activeConvId ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
                <div
                  className="w-16 h-16 rounded-3xl flex items-center justify-center"
                  style={{
                    background: 'var(--comm-elevated)',
                    border: '1px solid var(--comm-line)',
                    color: 'var(--comm-blue)',
                  }}
                >
                  <CommunityDmIcon className="w-8 h-8" strokeWidth={1.8} />
                </div>
                <h2 className="text-base font-bold" style={{ color: 'var(--comm-ink)' }}>
                  {isAr ? 'محادثاتك الخاصة' : 'Your Direct Messages'}
                </h2>
                <p className="text-xs max-w-xs leading-relaxed" style={{ color: 'var(--comm-muted)' }}>
                  {isAr
                    ? 'اختر محادثة من القائمة أو ابدأ رسالة جديدة مع الأصدقاء والأعضاء. النصوص مشفّرة والصور الثابتة محمية للمشاركين فقط.'
                    : 'Select a conversation or start a new encrypted chat with friends and community members.'}
                </p>
                <button
                  type="button"
                  data-preserve-dark="true"
                  onClick={() => setNewChatOpen(true)}
                  className="gp-comm-btn-primary px-5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <SquarePen className="w-3.5 h-3.5" />
                  <span>{isAr ? 'رسالة جديدة' : 'New Message'}</span>
                </button>
              </div>
            ) : loadingMessages && !activeConv ? (
              <div className="flex-1 flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--comm-muted)' }} />
              </div>
            ) : activeConv ? (
              <>
                {/* Sticky Thread Header */}
                <header
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0"
                  style={{
                    background: 'var(--comm-column)',
                    borderBottom: '1px solid var(--comm-line)',
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      data-testid="dm-mobile-back"
                      onClick={() => {
                        setActiveConvId(null);
                        setActiveConv(null);
                        onSelectConversationUrl?.(null);
                      }}
                      className="lg:hidden w-8 h-8 rounded-full flex items-center justify-center cursor-pointer shrink-0"
                      style={{ color: 'var(--comm-ink)' }}
                      aria-label="Back to conversations"
                    >
                      <BackIcon className="w-4 h-4" />
                    </button>
                    <div className="flex items-center gap-2.5 min-w-0 text-start">
                      <button
                        type="button"
                        onClick={() => onNavigateProfile(activeConv.peer.username)}
                        className="shrink-0 cursor-pointer"
                      >
                        <SafeAvatar url={activeConv.peer.avatarUrl} name={activeConv.peer.displayName} size="sm" />
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 min-w-0">
                          <button
                            type="button"
                            onClick={() => onNavigateProfile(activeConv.peer.username)}
                            className="text-[14px] font-bold truncate hover:underline cursor-pointer"
                            style={{ color: 'var(--comm-ink)' }}
                          >
                            {activeConv.peer.displayName}
                          </button>
                          <VerifiedBadge
                            isVerified={activeConv.peer.isVerified}
                            verificationSource={activeConv.peer.verificationSource}
                            displayName={activeConv.peer.displayName}
                            avatarUrl={activeConv.peer.avatarUrl}
                            language={language}
                            size={14}
                          />
                        </div>
                        <div
                          className="flex items-center gap-1.5 text-[11px]"
                          style={{ color: 'var(--comm-muted)' }}
                        >
                          <span dir="ltr">@{activeConv.peer.username}</span>
                          <span>·</span>
                          {activeConv.isFriend ? (
                            <span className="text-emerald-500 font-bold inline-flex items-center gap-0.5">
                              <UserCheck className="w-3 h-3" /> {isAr ? 'صديق' : 'Friend'}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--comm-blue)' }} className="font-bold">
                              {isAr ? 'طلب مراسلة' : 'Request'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Header Action Controls */}
                  <div className="flex items-center gap-1 relative shrink-0">
                    <button
                      type="button"
                      data-testid="dm-mute-btn"
                      onClick={() => void handleToggleMute()}
                      disabled={actionBusy}
                      className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition hover:opacity-80"
                      style={{ color: activeConv.isMuted ? '#D97706' : 'var(--comm-ink-2)' }}
                      title={
                        activeConv.isMuted
                          ? isAr
                            ? 'إلغاء كتم المحادثة'
                            : 'Unmute'
                          : isAr
                            ? 'كتم إشعارات المحادثة'
                            : 'Mute'
                      }
                    >
                      {activeConv.isMuted ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      data-testid="dm-thread-menu-btn"
                      onClick={() => setHeaderMenuOpen((v) => !v)}
                      className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition hover:opacity-80"
                      style={{ color: 'var(--comm-ink-2)' }}
                      aria-label="Conversation options"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>

                    {headerMenuOpen && (
                      <div
                        className="absolute end-0 top-10 z-40 w-48 rounded-2xl p-1.5 space-y-1 text-xs"
                        style={{
                          background: 'var(--comm-column)',
                          border: '1px solid var(--comm-line-strong)',
                          boxShadow: 'var(--comm-pop-shadow)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setHeaderMenuOpen(false);
                            onNavigateProfile(activeConv.peer.username);
                          }}
                          className="w-full text-start px-3 py-2 rounded-xl font-semibold flex items-center gap-2 cursor-pointer"
                          style={{ color: 'var(--comm-ink)' }}
                        >
                          <User className="w-3.5 h-3.5" />
                          <span>{isAr ? 'عرض الملف الشخصي' : 'View Profile'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setHeaderMenuOpen(false);
                            setReportTarget({ conversationId: activeConv.id, messageId: null });
                          }}
                          className="w-full text-start px-3 py-2 rounded-xl text-amber-500 font-semibold flex items-center gap-2 cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          <span>{isAr ? 'الإبلاغ عن المحادثة' : 'Report Conversation'}</span>
                        </button>
                        <button
                          type="button"
                          data-testid="dm-block-toggle-btn"
                          onClick={() =>
                            void handleToggleBlock(activeConv.peer.userId, activeConv.isBlockedByMe)
                          }
                          className="w-full text-start px-3 py-2 rounded-xl text-rose-500 font-semibold flex items-center gap-2 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>
                            {activeConv.isBlockedByMe
                              ? isAr
                                ? 'فك حظر المستخدم'
                                : 'Unblock User'
                              : isAr
                                ? 'حظر المستخدم'
                                : 'Block User'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </header>

                {/* Incoming Message Request Decision Banner */}
                {activeConv.myState === 'request_pending' && (
                  <div
                    data-testid="dm-incoming-request-banner"
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0"
                    style={{
                      background: 'var(--comm-blue-soft)',
                      borderBottom: '1px solid var(--comm-line)',
                    }}
                  >
                    <div className="space-y-0.5 text-xs">
                      <p className="font-bold" style={{ color: 'var(--comm-ink)' }}>
                        {isAr
                          ? `طلب مراسلة من ${activeConv.peer.displayName} (غير مضاف كصديق)`
                          : `Message request from ${activeConv.peer.displayName}`}
                      </p>
                      <p className="text-[11px]" style={{ color: 'var(--comm-ink-2)' }}>
                        {isAr
                          ? 'لن يرى المرسل إشعار القراءة حتى تضغط «قبول».'
                          : 'Read receipts remain hidden until you accept.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-testid="dm-accept-request-btn"
                        data-preserve-dark="true"
                        disabled={actionBusy}
                        onClick={() => void handleAcceptRequest()}
                        className="px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer"
                        style={{ background: '#0095F6', color: '#FFFFFF' }}
                      >
                        {isAr ? 'قبول' : 'Accept'}
                      </button>
                      <button
                        type="button"
                        data-testid="dm-decline-request-btn"
                        disabled={actionBusy}
                        onClick={() => void handleDeclineRequest()}
                        className="gp-comm-btn-outline px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
                      >
                        {isAr ? 'حذف' : 'Decline'}
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleToggleBlock(activeConv.peer.userId, false)}
                        className="px-3 py-1.5 rounded-full bg-rose-500/15 border border-rose-500/35 text-xs font-bold text-rose-500 cursor-pointer"
                      >
                        {isAr ? 'حظر' : 'Block'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Messages Thread */}
                <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2.5 min-h-0">
                  {olderCursor && (
                    <div className="text-center pb-2">
                      <button
                        type="button"
                        onClick={() => void handleLoadOlder()}
                        disabled={loadingOlder}
                        className="gp-comm-btn-outline px-3.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                      >
                        {loadingOlder
                          ? isAr
                            ? 'جاري التحميل...'
                            : 'Loading...'
                          : isAr
                            ? 'تحميل رسائل أقدم'
                            : 'Load older messages'}
                      </button>
                    </div>
                  )}

                  {messages.length === 0 ? (
                    <div className="py-12 text-center space-y-2">
                      <SafeAvatar
                        url={activeConv.peer.avatarUrl}
                        name={activeConv.peer.displayName}
                        size="lg"
                        className="mx-auto"
                      />
                      <div
                        className="text-sm font-bold flex items-center justify-center gap-1"
                        style={{ color: 'var(--comm-ink)' }}
                      >
                        <span>{activeConv.peer.displayName}</span>
                        <VerifiedBadge
                          isVerified={activeConv.peer.isVerified}
                          verificationSource={activeConv.peer.verificationSource}
                          displayName={activeConv.peer.displayName}
                          avatarUrl={activeConv.peer.avatarUrl}
                          language={language}
                          size={14}
                        />
                      </div>
                      <p className="text-xs max-w-xs mx-auto" style={{ color: 'var(--comm-muted)' }}>
                        {activeConv.isFriend
                          ? isAr
                            ? 'أنتما صديقان — رسائلكما تصل مباشرة إلى الوارد.'
                            : 'You are friends — messages go straight to Inbox.'
                          : isAr
                            ? 'أنتما غير مضافين كأصدقاء — ستصل رسالتك الأولى كطلب مراسلة.'
                            : 'Not friends yet — your first message goes to Message Requests.'}
                      </p>
                    </div>
                  ) : (
                    messages.map((msg, idx) => {
                      const isOwn = msg.isOwn;
                      const isSeen = isOwn && peerReadIndex >= 0 && idx <= peerReadIndex;
                      return (
                        <div
                          key={msg.id}
                          data-testid={`dm-msg-${msg.id}`}
                          className={`group flex items-end gap-2 ${isOwn ? 'justify-start' : 'justify-end'}`}
                        >
                          <div
                            className={`max-w-[82%] sm:max-w-[72%] space-y-1 flex flex-col ${
                              isOwn ? 'items-start' : 'items-end'
                            }`}
                          >
                            {msg.status === 'deleted' ? (
                              <div
                                className="rounded-2xl px-3.5 py-2 text-xs italic"
                                style={{
                                  background: 'var(--comm-column)',
                                  border: '1px solid var(--comm-line)',
                                  color: 'var(--comm-muted)',
                                }}
                              >
                                {isAr ? 'تم حذف هذه الرسالة' : 'This message was deleted'}
                              </div>
                            ) : (
                              <div
                                data-preserve-dark={isOwn ? 'true' : undefined}
                                className={`rounded-[20px] px-3.5 py-2.5 space-y-2 shadow-sm ${
                                  isOwn ? 'rounded-ts-md' : 'rounded-te-md'
                                }`}
                                style={
                                  isOwn
                                    ? { background: '#0095F6', color: '#FFFFFF' }
                                    : {
                                        background: 'var(--comm-column)',
                                        border: '1px solid var(--comm-line)',
                                        color: 'var(--comm-ink)',
                                      }
                                }
                              >
                                {msg.media && (
                                  <PrivateDmImage
                                    mediaId={msg.media.mediaId}
                                    width={msg.media.width}
                                    height={msg.media.height}
                                    onOpen={(url) => setLightboxUrl(url)}
                                  />
                                )}
                                {msg.content && (
                                  <p
                                    className="text-[13.5px] leading-relaxed whitespace-pre-wrap break-words"
                                    style={isOwn ? { color: '#FFFFFF' } : { color: 'var(--comm-ink)' }}
                                  >
                                    {msg.content}
                                  </p>
                                )}
                              </div>
                            )}

                            {/* Message Timestamp, Read Receipt & Quick Action */}
                            <div
                              className="flex items-center gap-2 px-1 text-[10px]"
                              style={{ color: 'var(--comm-muted)' }}
                            >
                              <span className="gp-comm-num">{formatMessageClock(msg.createdAt, isAr)}</span>
                              {isOwn && msg.status === 'active' && activeConv.peerState === 'accepted' && (
                                <span
                                  title={isSeen ? (isAr ? 'تمت القراءة' : 'Seen') : isAr ? 'تم الإرسال' : 'Sent'}
                                  style={{ color: isSeen ? '#0095F6' : 'var(--comm-muted)' }}
                                >
                                  {isSeen ? (
                                    <CheckCheck className="w-3.5 h-3.5" />
                                  ) : (
                                    <Check className="w-3.5 h-3.5" />
                                  )}
                                </span>
                              )}
                              {isOwn && msg.status === 'active' && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteMessage(msg.id)}
                                  className="opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-rose-500 transition cursor-pointer"
                                  title={isAr ? 'حذف الرسالة' : 'Delete message'}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                              {!isOwn && msg.status === 'active' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReportTarget({ conversationId: activeConv.id, messageId: msg.id })
                                  }
                                  className="opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-amber-500 transition cursor-pointer"
                                  title={isAr ? 'الإبلاغ عن هذه الرسالة' : 'Report message'}
                                >
                                  <Flag className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}

                  {peerTypingConvId === activeConv.id && (
                    <div className="flex justify-end">
                      <div
                        className="px-3.5 py-2 rounded-2xl text-xs"
                        style={{
                          background: 'var(--comm-column)',
                          border: '1px solid var(--comm-line)',
                          color: 'var(--comm-muted)',
                        }}
                      >
                        {isAr ? `${activeConv.peer.displayName} يكتب الآن...` : `${activeConv.peer.displayName} is typing...`}
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Bottom Message Composer */}
                <footer
                  className="p-3 shrink-0"
                  style={{
                    background: 'var(--comm-column)',
                    borderTop: '1px solid var(--comm-line)',
                  }}
                >
                  {!activeConv.canSendMessage ? (
                    <div
                      className="rounded-2xl px-4 py-3 text-center space-y-2"
                      style={{
                        background: 'var(--comm-elevated)',
                        border: '1px solid var(--comm-line)',
                      }}
                    >
                      <p className="text-xs font-semibold" style={{ color: 'var(--comm-ink-2)' }}>
                        {activeConv.cannotSendReason}
                      </p>
                      {activeConv.isBlockedByMe && (
                        <button
                          type="button"
                          onClick={() => void handleToggleBlock(activeConv.peer.userId, true)}
                          className="gp-comm-btn-outline px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer"
                        >
                          {isAr ? 'فك الحظر' : 'Unblock'}
                        </button>
                      )}
                    </div>
                  ) : (
                    <form onSubmit={handleSendMessage} className="space-y-2">
                      {pendingMedia && (
                        <div
                          className="flex items-center gap-2 p-2 rounded-xl"
                          style={{
                            background: 'var(--comm-elevated)',
                            border: '1px solid var(--comm-line)',
                          }}
                        >
                          <img
                            src={pendingMedia.previewUrl}
                            alt=""
                            className="w-12 h-12 rounded-lg object-cover"
                            style={{ border: '1px solid var(--comm-line)' }}
                          />
                          <div className="flex-1 min-w-0 text-xs" style={{ color: 'var(--comm-ink-2)' }}>
                            {isAr
                              ? 'صورة ثابتة جاهزة للإرسال (محمية للمشاركين فقط)'
                              : 'Static image ready to send (private to participants)'}
                          </div>
                          <button
                            type="button"
                            onClick={() => setPendingMedia(null)}
                            className="w-7 h-7 rounded-full hover:bg-rose-500/15 text-rose-500 flex items-center justify-center cursor-pointer"
                            aria-label="Remove image"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      <div className="flex items-end gap-2">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          className="hidden"
                          onChange={handlePickDmImage}
                        />
                        <button
                          type="button"
                          data-testid="dm-attach-image-btn"
                          disabled={uploadingImage || sending}
                          onClick={() => fileInputRef.current?.click()}
                          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition hover:opacity-80"
                          style={{
                            background: 'var(--comm-elevated)',
                            border: '1px solid var(--comm-line)',
                            color: 'var(--comm-ink-2)',
                          }}
                          title={isAr ? 'إرفاق صورة ثابتة' : 'Attach static photo'}
                          aria-label="Attach photo"
                        >
                          {uploadingImage ? (
                            <Loader2 className="w-4 h-4 animate-spin" style={{ color: '#0095F6' }} />
                          ) : (
                            <ImageIcon className="w-4 h-4" />
                          )}
                        </button>

                        <textarea
                          data-testid="dm-message-input"
                          rows={1}
                          value={draftText}
                          onChange={(e) => handleTypingChange(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              void handleSendMessage();
                            }
                          }}
                          placeholder={
                            activeConv.peerState === 'request_pending' && !activeConv.isFriend
                              ? isAr
                                ? 'اكتب رسالة طلب المراسلة الأولى...'
                                : 'Write your message request...'
                              : isAr
                                ? 'اكتب رسالتك هنا...'
                                : 'Write a message...'
                          }
                          maxLength={2000}
                          className="flex-1 resize-none rounded-2xl px-3.5 py-2.5 text-sm outline-none max-h-28"
                          style={{
                            background: 'var(--comm-elevated)',
                            border: '1px solid var(--comm-line-strong)',
                            color: 'var(--comm-ink)',
                          }}
                        />

                        <button
                          type="submit"
                          data-testid="dm-send-btn"
                          data-preserve-dark="true"
                          disabled={sending || uploadingImage || (!draftText.trim() && !pendingMedia)}
                          className="w-10 h-10 rounded-full disabled:opacity-45 flex items-center justify-center shrink-0 cursor-pointer"
                          style={{ background: '#0095F6', color: '#FFFFFF' }}
                          aria-label="Send"
                        >
                          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                        </button>
                      </div>
                    </form>
                  )}
                </footer>
              </>
            ) : null}
          </section>
        </div>
      </div>

      {/* NEW CHAT MODAL */}
      {newChatOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(8px)' }}
          onClick={() => setNewChatOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-[24px] p-5 space-y-4"
            style={{
              background: 'var(--comm-column)',
              border: '1px solid var(--comm-line-strong)',
              boxShadow: 'var(--comm-col-shadow)',
              color: 'var(--comm-ink)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">{isAr ? 'محادثة جديدة' : 'New Message'}</h3>
              <button
                type="button"
                onClick={() => setNewChatOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                style={{ color: 'var(--comm-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Search
                className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--comm-muted)' }}
              />
              <input
                type="text"
                autoFocus
                value={memberSearchQuery}
                onChange={(e) => setMemberSearchQuery(e.target.value)}
                placeholder={isAr ? 'ابحث بالاسم أو اسم المستخدم...' : 'Search by name or @username...'}
                className="w-full rounded-xl ps-9 pe-3 py-2.5 text-sm outline-none"
                style={{
                  background: 'var(--comm-elevated)',
                  border: '1px solid var(--comm-line-strong)',
                  color: 'var(--comm-ink)',
                }}
              />
            </div>

            <div
              className="max-h-72 overflow-y-auto divide-y"
              style={{ borderColor: 'var(--comm-line)' }}
            >
              {memberSearchLoading ? (
                <div className="p-6 flex justify-center">
                  <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--comm-muted)' }} />
                </div>
              ) : memberSearchResults.length === 0 ? (
                <div className="p-6 text-center text-xs" style={{ color: 'var(--comm-muted)' }}>
                  {isAr ? 'لا توجد نتائج مطابقة.' : 'No matching members.'}
                </div>
              ) : (
                memberSearchResults.map((member) => {
                  const isFriend = member.relationship?.friendship?.status === 'friends';
                  return (
                    <button
                      key={member.userId}
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleStartChatWithUser(member)}
                      className="w-full py-2.5 px-2 flex items-center justify-between gap-3 rounded-xl transition cursor-pointer text-start"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <SafeAvatar url={member.avatarUrl} name={member.displayName} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="text-sm font-bold truncate" style={{ color: 'var(--comm-ink)' }}>
                              {member.displayName}
                            </span>
                            <VerifiedBadge
                              isVerified={member.isVerified}
                              verificationSource={member.verificationSource}
                              displayName={member.displayName}
                              avatarUrl={member.avatarUrl}
                              language={language}
                              size={13}
                              interactive={false}
                            />
                          </div>
                          <span dir="ltr" className="text-[11px] block" style={{ color: 'var(--comm-muted)' }}>
                            @{member.username}
                          </span>
                        </div>
                      </div>
                      <span
                        className="px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0"
                        style={
                          isFriend
                            ? { background: 'rgba(16, 185, 129, 0.14)', color: '#10B981' }
                            : { background: 'var(--comm-blue-soft)', color: 'var(--comm-blue)' }
                        }
                      >
                        {isFriend ? (isAr ? 'وارد مباشر' : 'Inbox') : isAr ? 'طلب مراسلة' : 'Request'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* PRIVACY & BLOCKED USERS MODAL */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(8px)' }}
          onClick={() => setSettingsOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-[24px] p-5 space-y-5 max-h-[85vh] overflow-y-auto"
            style={{
              background: 'var(--comm-column)',
              border: '1px solid var(--comm-line-strong)',
              boxShadow: 'var(--comm-col-shadow)',
              color: 'var(--comm-ink)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold flex items-center gap-2">
                <Shield className="w-4 h-4" style={{ color: 'var(--comm-blue)' }} />
                <span>{isAr ? 'خصوصية الرسائل والحظر' : 'DM Privacy & Blocked Users'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                style={{ color: 'var(--comm-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold">{isAr ? 'من يستطيع مراسلتك؟' : 'Who can message you?'}</p>
              {(
                [
                  {
                    id: 'requests',
                    title: isAr ? 'الجميع (غير الأصدقاء عبر طلبات المراسلة)' : 'Everyone (Non-friends via Requests)',
                    desc: isAr
                      ? 'الأصدقاء يصلون للوارد مباشرة، وغير الأصدقاء يصلون لطلبات المراسلة بحد رسالة واحدة.'
                      : 'Friends go straight to Inbox; non-friends go to Requests (1-message limit).',
                  },
                  {
                    id: 'friends_only',
                    title: isAr ? 'الأصدقاء فقط' : 'Friends only',
                    desc: isAr
                      ? 'فقط من قبلت صداقتهم يمكنهم إرسال رسائل خاصة إليك.'
                      : 'Only mutual friends can start direct messages with you.',
                  },
                  {
                    id: 'none',
                    title: isAr ? 'إغلاق الرسائل الجديدة' : 'Nobody (Closed)',
                    desc: isAr ? 'منع أي محادثات جديدة معك من الجميع.' : 'Disable new direct message conversations.',
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={savingPolicy}
                  onClick={() => void handleSaveDmPolicy(opt.id)}
                  className="w-full text-start p-3 rounded-2xl transition cursor-pointer"
                  style={
                    dmPolicy === opt.id
                      ? { background: 'var(--comm-blue-soft)', border: '1px solid #0095F6' }
                      : { background: 'var(--comm-elevated)', border: '1px solid var(--comm-line)' }
                  }
                >
                  <div className="text-xs font-bold" style={{ color: 'var(--comm-ink)' }}>
                    {opt.title}
                  </div>
                  <div className="text-[11px] mt-0.5 leading-relaxed" style={{ color: 'var(--comm-muted)' }}>
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>

            <div className="space-y-2 pt-4" style={{ borderTop: '1px solid var(--comm-line)' }}>
              <p className="text-xs font-bold">
                {isAr ? `الحسابات المحظورة (${blockedUsers.length})` : `Blocked Accounts (${blockedUsers.length})`}
              </p>
              {loadingBlocks ? (
                <div className="p-4 flex justify-center">
                  <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--comm-muted)' }} />
                </div>
              ) : blockedUsers.length === 0 ? (
                <p className="text-xs py-2" style={{ color: 'var(--comm-muted)' }}>
                  {isAr ? 'لا توجد حسابات محظورة حاليًا.' : 'No blocked accounts.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {blockedUsers.map((b) => (
                    <div
                      key={b.userId}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl"
                      style={{ background: 'var(--comm-elevated)', border: '1px solid var(--comm-line)' }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <SafeAvatar url={b.avatarUrl} name={b.displayName} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate" style={{ color: 'var(--comm-ink)' }}>
                            {b.displayName}
                          </div>
                          <div dir="ltr" className="text-[10px]" style={{ color: 'var(--comm-muted)' }}>
                            @{b.username}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleToggleBlock(b.userId, true)}
                        className="gp-comm-btn-outline px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer shrink-0"
                      >
                        {isAr ? 'فك الحظر' : 'Unblock'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* DM REPORT MODAL */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(8px)' }}
          onClick={() => setReportTarget(null)}
        >
          <form
            onSubmit={handleSubmitReport}
            className="w-full max-w-md rounded-[24px] p-5 space-y-4"
            style={{
              background: 'var(--comm-column)',
              border: '1px solid var(--comm-line-strong)',
              boxShadow: 'var(--comm-col-shadow)',
              color: 'var(--comm-ink)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold flex items-center gap-2">
                <Flag className="w-4 h-4 text-amber-500" />
                <span>{isAr ? 'الإبلاغ عن رسالة خاصة' : 'Report Direct Message'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                style={{ color: 'var(--comm-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--comm-ink-2)' }}>
              {isAr
                ? 'سيصل البلاغ لفريق الإشراف لمراجعته واتخاذ الإجراء المناسب لحماية مجتمع نبض الذهب مباشر.'
                : 'Your report will be sent to moderation for review.'}
            </p>
            <textarea
              rows={3}
              required
              minLength={4}
              maxLength={400}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder={
                isAr
                  ? 'اكتب سبب البلاغ بوضوح (مثل: إساءة، احتيال، رسائل مزعجة)...'
                  : 'Describe why you are reporting this message...'
              }
              className="w-full rounded-xl p-3 text-sm outline-none"
              style={{
                background: 'var(--comm-elevated)',
                border: '1px solid var(--comm-line-strong)',
                color: 'var(--comm-ink)',
              }}
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="gp-comm-btn-outline px-4 py-2 rounded-full text-xs font-semibold cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                data-preserve-dark="true"
                disabled={reportBusy || reportReason.trim().length < 4}
                className="px-4 py-2 rounded-full text-xs font-bold cursor-pointer disabled:opacity-50"
                style={{ background: '#D97706', color: '#FFFFFF' }}
              >
                {reportBusy ? (isAr ? 'جاري الإرسال...' : 'Sending...') : isAr ? 'إرسال البلاغ' : 'Submit Report'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PRIVATE DM IMAGE LIGHTBOX */}
      {lightboxUrl && (
        <PhotoLightbox
          images={[{ url: lightboxUrl, alt: isAr ? 'صورة مرسلة في المحادثة' : 'Direct message photo' }]}
          index={0}
          onChangeIndex={() => {}}
          onClose={() => setLightboxUrl(null)}
        />
      )}
    </div>
  );
};
