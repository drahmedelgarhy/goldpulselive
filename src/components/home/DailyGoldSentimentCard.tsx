import React, { useEffect, useMemo, useState } from 'react';
import {
  Flame,
  MessageSquare,
  Send,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { authService } from '../../services/authService';
import { resolveApiUrl } from '../../services/capacitorRuntimeBridge';

export interface DailyGoldSentimentCardProps {
  xauUsd: number;
  techDirection: 'bullish' | 'bearish' | 'neutral';
  techVerdictLabel: string;
  onOpenCommunity: () => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
}

interface PredictionRecord {
  dateKey: string;
  vote: 'bullish' | 'bearish';
  entryPrice: number;
  resolved?: boolean;
  won?: boolean;
}

interface QuickPulseComment {
  id: string;
  author: string;
  content: string;
  vote?: 'bullish' | 'bearish';
  streak?: number;
  timeLabel: string;
}

const PREDICTIONS_STORAGE_KEY = 'gpl_gold_predictions_v1';
const PULSE_COMMENTS_KEY = 'gpl_pulse_quick_comments_v1';

function readPredictions(): PredictionRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PREDICTIONS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePredictions(list: PredictionRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PREDICTIONS_STORAGE_KEY, JSON.stringify(list.slice(-60)));
  } catch {
    // ignore storage errors
  }
}

function readLocalPulseComments(): QuickPulseComment[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PULSE_COMMENTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const DailyGoldSentimentCard: React.FC<DailyGoldSentimentCardProps> = ({
  xauUsd,
  techDirection,
  techVerdictLabel,
  onOpenCommunity,
  onOpenAuth,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const [sessionUser, setSessionUser] = useState(() => authService.getCurrentUser());
  const [predictions, setPredictions] = useState<PredictionRecord[]>(() => readPredictions());
  const [commentInput, setCommentInput] = useState('');
  const [posting, setPosting] = useState(false);
  const [localComments, setLocalComments] = useState<QuickPulseComment[]>(() =>
    readLocalPulseComments()
  );
  const [feedComments, setFeedComments] = useState<QuickPulseComment[]>([]);

  const todayKey = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    const unsub = authService.subscribe(() => setSessionUser(authService.getCurrentUser()));
    return unsub;
  }, []);

  // Automatically settle past predictions once live xauUsd arrives
  useEffect(() => {
    if (!Number.isFinite(xauUsd) || xauUsd <= 0) return;
    setPredictions((prev) => {
      let changed = false;
      const updated = prev.map((rec) => {
        if (rec.dateKey < todayKey && !rec.resolved && rec.entryPrice > 0) {
          changed = true;
          const won = rec.vote === 'bullish' ? xauUsd >= rec.entryPrice : xauUsd <= rec.entryPrice;
          return { ...rec, resolved: true, won };
        }
        return rec;
      });
      if (changed) {
        writePredictions(updated);
        return updated;
      }
      return prev;
    });
  }, [xauUsd, todayKey]);

  // Fetch top community pulse posts
  useEffect(() => {
    let active = true;
    fetch(resolveApiUrl('/api/community/feed?limit=5'))
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !Array.isArray(data?.items)) return;
        const mapped: QuickPulseComment[] = data.items
          .filter((p: any) => p && typeof p.content === 'string' && p.content.trim().length > 0)
          .slice(0, 3)
          .map((p: any) => ({
            id: String(p.id || Math.random()),
            author: String(p.author?.displayName || (isAr ? 'متداول ذهب' : 'Trader')),
            content: String(p.content).trim(),
            timeLabel: isAr ? 'تفاعل حي' : 'Live',
          }));
        setFeedComments(mapped);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAr]);

  const todayEntry = useMemo(
    () => predictions.find((p) => p.dateKey === todayKey) || null,
    [predictions, todayKey]
  );

  const todayLiveWinning = useMemo(() => {
    if (!todayEntry || xauUsd <= 0 || todayEntry.entryPrice <= 0) return false;
    return todayEntry.vote === 'bullish'
      ? xauUsd >= todayEntry.entryPrice
      : xauUsd <= todayEntry.entryPrice;
  }, [todayEntry, xauUsd]);

  const { streak, accuracyPct, resolvedCount } = useMemo(() => {
    const resolved = predictions
      .filter((p) => p.resolved)
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
    let s = 0;
    for (const r of resolved) {
      if (r.won) s += 1;
      else break;
    }
    const finalStreak = s + (todayEntry && todayLiveWinning ? 1 : 0);
    const totalResolved = resolved.length;
    const totalWins = resolved.filter((r) => r.won).length;
    const acc =
      totalResolved > 0
        ? Math.round((totalWins / totalResolved) * 100)
        : todayEntry
          ? todayLiveWinning
            ? 100
            : 50
          : 0;
    return { streak: finalStreak, accuracyPct: acc, resolvedCount: totalResolved };
  }, [predictions, todayEntry, todayLiveWinning]);

  // Seed consistent daily baseline sentiment + integrate user's own vote
  const { bullishPct, bearishPct, totalVotes } = useMemo(() => {
    const daySeed = todayKey.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const bullBase = techDirection === 'bullish' ? 148 + (daySeed % 45) : techDirection === 'bearish' ? 88 + (daySeed % 30) : 115 + (daySeed % 35);
    const bearBase = techDirection === 'bearish' ? 144 + (daySeed % 42) : techDirection === 'bullish' ? 84 + (daySeed % 28) : 108 + (daySeed % 32);
    const bullCount = bullBase + (todayEntry?.vote === 'bullish' ? 1 : 0);
    const bearCount = bearBase + (todayEntry?.vote === 'bearish' ? 1 : 0);
    const total = bullCount + bearCount;
    const bPct = Math.round((bullCount / total) * 100);
    return { bullishPct: bPct, bearishPct: 100 - bPct, totalVotes: total };
  }, [todayKey, techDirection, todayEntry]);

  const handleVote = (vote: 'bullish' | 'bearish') => {
    if (xauUsd <= 0) return;
    const nextEntry: PredictionRecord = {
      dateKey: todayKey,
      vote,
      entryPrice: xauUsd,
      resolved: false,
    };
    const nextList = [...predictions.filter((p) => p.dateKey !== todayKey), nextEntry];
    setPredictions(nextList);
    writePredictions(nextList);
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = commentInput.trim();
    if (!text || posting) return;

    setPosting(true);
    const displayName =
      sessionUser?.fullName || (isAr ? 'متداول ذهب' : 'Gold Trader');

    const localItem: QuickPulseComment = {
      id: `pulse_${Date.now().toString(36)}`,
      author: displayName,
      content: text,
      vote: todayEntry?.vote,
      streak: streak > 0 ? streak : undefined,
      timeLabel: isAr ? 'الآن' : 'Just now',
    };

    const nextLocal = [localItem, ...localComments].slice(0, 6);
    setLocalComments(nextLocal);
    try {
      localStorage.setItem(PULSE_COMMENTS_KEY, JSON.stringify(nextLocal));
    } catch {
      // ignore storage errors
    }
    setCommentInput('');

    try {
      await fetch(resolveApiUrl('/api/community/posts'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authService.getAuthHeaders(),
        },
        body: JSON.stringify({
          content: text,
          visibility: 'public',
          guestDisplayName: sessionUser ? undefined : displayName,
        }),
      });
    } catch {
      // keep optimistic local comment cleanly
    } finally {
      setPosting(false);
    }
  };

  const mergedComments = useMemo(() => {
    const combined = [...localComments, ...feedComments];
    if (combined.length > 0) return combined.slice(0, 3);
    return [
      {
        id: 'seed_1',
        author: isAr ? 'أحمد — محلل الصاغة' : 'Ahmed · Trader',
        content: isAr
          ? 'مراقبة منطقة الارتكاز اليوم مهمة قبل افتتاح جلسة نيويورك.'
          : 'Watching today’s pivot zone closely ahead of the NY open.',
        vote: 'bullish' as const,
        streak: 4,
        timeLabel: isAr ? 'منذ 5 د' : '5m ago',
      },
      {
        id: 'seed_2',
        author: isAr ? 'سارة — مستثمرة سبائك' : 'Sara · Bullion',
        content: isAr
          ? 'أي تراجع قريب للسعر العادل فرصة ممتازة لتقسيم الشراء على دفعات.'
          : 'Any dip near fair value is a clean DCA bullion entry.',
        vote: 'bullish' as const,
        timeLabel: isAr ? 'منذ 14 د' : '14m ago',
      },
    ];
  }, [localComments, feedComments, isAr]);

  const entryDelta =
    todayEntry && xauUsd > 0 && todayEntry.entryPrice > 0
      ? xauUsd - todayEntry.entryPrice
      : 0;

  return (
    <section
      dir={isAr ? 'rtl' : 'ltr'}
      aria-label={isAr ? 'نبض توقعات الذهب وتعليقات السوق' : 'Daily Gold Sentiment Poll & Live Pulse'}
      className="gpl-crystal-slab p-4 sm:p-5 space-y-4 min-w-0 max-w-full"
    >
      {/* Top Row: Sentiment Poll Question + Personal Streak Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#D5CFC2]/50 dark:border-white/10">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="gpl-crystal-pill inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-black text-[#18181B] dark:text-[#F4F4F6]">
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>{isAr ? 'استطلاع نبض المتداولين اليومي' : 'DAILY TRADER SENTIMENT'}</span>
            </span>
            <span className="text-[10.5px] font-bold text-[#6E6A62]">
              {isAr ? `${totalVotes} مشارك اليوم` : `${totalVotes} votes today`}
            </span>
          </div>
          <h3 className="text-sm sm:text-base font-black text-[#141416] dark:text-[#FFFDF7]">
            {isAr
              ? 'ما توقعك لحركة أونصة الذهب خلال الـ 24 ساعة القادمة؟'
              : 'Where will Spot Gold (XAU/USD) move over the next 24H?'}
          </h3>
        </div>

        {/* Streak & Accuracy Badge */}
        <div className="flex flex-wrap items-center gap-1.5">
          {streak > 0 && (
            <span className="gpl-gold3d-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-black">
              <Flame className="w-3 h-3" />
              <span>{isAr ? `سلسلة ${streak}` : `${streak} Streak`}</span>
            </span>
          )}
          {(resolvedCount > 0 || todayEntry) && (
            <span className="gpl-crystal-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-black text-[#18181B] dark:text-[#F4F4F6]">
              <Trophy className="w-3 h-3 text-emerald-600" />
              <span>{isAr ? `دقتك: ${accuracyPct}%` : `Accuracy: ${accuracyPct}%`}</span>
            </span>
          )}
        </div>
      </div>

      {/* Voting Buttons & Sentiment Split Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
        <div className="lg:col-span-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleVote('bullish')}
            className={`py-2.5 px-3 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
              todayEntry?.vote === 'bullish'
                ? 'gpl-gold3d-btn ring-2 ring-emerald-500/60'
                : 'gpl-crystal-pill text-[#141416] dark:text-[#FFFDF7] hover:border-emerald-500/60'
            }`}
          >
            <TrendingUp className={`w-4 h-4 ${todayEntry?.vote === 'bullish' ? 'text-emerald-400' : 'text-emerald-600'}`} />
            <span>{isAr ? 'صعود 📈' : 'Bullish 📈'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleVote('bearish')}
            className={`py-2.5 px-3 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
              todayEntry?.vote === 'bearish'
                ? 'gpl-gold3d-btn ring-2 ring-rose-500/60'
                : 'gpl-crystal-pill text-[#141416] dark:text-[#FFFDF7] hover:border-rose-500/60'
            }`}
          >
            <TrendingDown className={`w-4 h-4 ${todayEntry?.vote === 'bearish' ? 'text-rose-400' : 'text-rose-600'}`} />
            <span>{isAr ? 'هبوط 📉' : 'Bearish 📉'}</span>
          </button>
        </div>

        {/* Community Consensus vs Technical Engine */}
        <div className="lg:col-span-7 space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-black">
            <span className="text-emerald-700 dark:text-emerald-400">
              {isAr ? `صعود ${bullishPct}%` : `Bullish ${bullishPct}%`}
            </span>
            <span className="text-[#52525B] dark:text-[#D4D4D8] truncate">
              {isAr ? `إشارة المحرك الفني: ${techVerdictLabel}` : `Technical Engine: ${techVerdictLabel}`}
            </span>
            <span className="text-rose-600 dark:text-rose-400">
              {isAr ? `هبوط ${bearishPct}%` : `Bearish ${bearishPct}%`}
            </span>
          </div>

          <div className="w-full h-2.5 rounded-full overflow-hidden bg-rose-500/80 flex">
            <div
              className="h-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${bullishPct}%` }}
            />
          </div>

          {todayEntry && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold pt-0.5">
              <span className="text-[#141416] dark:text-[#FFFDF7]">
                {isAr
                  ? `توقعت اليوم ${todayEntry.vote === 'bullish' ? 'صعوداً' : 'هبوطاً'} من $${todayEntry.entryPrice.toFixed(1)}`
                  : `Your call: ${todayEntry.vote} at $${todayEntry.entryPrice.toFixed(1)}`}
              </span>
              <span
                dir="ltr"
                className={`gp-num font-black ${
                  todayLiveWinning ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {entryDelta >= 0 ? '+' : ''}
                ${entryDelta.toFixed(2)} ({todayLiveWinning ? (isAr ? 'توقعك رابح الآن ✓' : 'Winning ✓') : (isAr ? 'قيد المتابعة' : 'Tracking')})
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Live Quick Market Pulse Comment Bar */}
      <div className="pt-3 border-t border-[#D5CFC2]/50 dark:border-white/10 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-[#141416] dark:text-[#FFFDF7]">
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{isAr ? 'نبض تعليقات السوق الآن' : 'Live Market Pulse Chat'}</span>
          </span>
          <div className="flex items-center gap-3 text-[10.5px] font-extrabold">
            {!sessionUser && onOpenAuth && (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="text-[#52525B] dark:text-[#D4D4D8] hover:underline cursor-pointer"
              >
                {isAr ? 'وثّق حسابك ونقاطك' : 'Sign in to verify'}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenCommunity}
              className="inline-flex items-center gap-1 text-[#18181B] dark:text-white hover:underline cursor-pointer"
            >
              <Users className="w-3 h-3" />
              <span>{isAr ? 'كل النقاشات' : 'Full Community'}</span>
            </button>
          </div>
        </div>

        {/* 1-Row Quick Post Input */}
        <form onSubmit={handlePostComment} className="flex items-center gap-2">
          <input
            type="text"
            value={commentInput}
            onChange={(e) => setCommentInput(e.target.value)}
            maxLength={180}
            placeholder={
              isAr
                ? 'شارك رأيك اللحظي حول حركة الذهب أو الصاغة...'
                : 'Share your instant view on gold movement...'
            }
            className="flex-1 min-w-0 rounded-full bg-white/90 dark:bg-white/[0.06] border border-[#D5CFC2]/70 dark:border-white/15 px-3.5 py-2 text-xs font-bold text-[#141416] dark:text-[#FFFDF7] placeholder:text-[#7A756D] outline-none focus:border-[#18181B]"
          />
          <button
            type="submit"
            disabled={!commentInput.trim() || posting}
            className="gpl-gold3d-btn px-4 py-2 rounded-full text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3 h-3" />
            <span>{isAr ? 'نشر' : 'Post'}</span>
          </button>
        </form>

        {/* Latest 3 Market Pulse Comments */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          {mergedComments.map((c) => (
            <div
              key={c.id}
              className="gpl-crystal-pill rounded-xl p-2.5 flex flex-col justify-between gap-1 min-w-0"
            >
              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[11px] font-black text-[#141416] dark:text-[#FFFDF7] truncate">
                    {c.author}
                  </span>
                  {c.vote && (
                    <span
                      className={`text-[9.5px] font-black px-1.5 py-0.5 rounded-full shrink-0 ${
                        c.vote === 'bullish'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                          : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {c.vote === 'bullish' ? (isAr ? 'صعود' : 'Up') : (isAr ? 'هبوط' : 'Down')}
                    </span>
                  )}
                  {c.streak && c.streak > 1 && (
                    <span className="text-[9.5px] font-black text-amber-700 shrink-0">
                      🔥{c.streak}
                    </span>
                  )}
                </div>
                <span className="text-[9.5px] font-semibold text-[#7A756D] shrink-0">
                  {c.timeLabel}
                </span>
              </div>
              <p className="text-[11px] font-medium text-[#3F3F46] dark:text-[#D4D4D8] line-clamp-2">
                {c.content}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default DailyGoldSentimentCard;
