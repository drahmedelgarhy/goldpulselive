import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  Flag,
  FileText,
  History,
  Database,
  RefreshCw,
  EyeOff,
  Eye,
  Trash2,
  Ban,
  CheckCircle2,
  XCircle,
  Search,
  HardDrive,
  Loader2,
  AlertTriangle,
  ExternalLink,
  BadgeCheck,
  Crown,
  Mail,
} from 'lucide-react';
import {
  communityApi,
  type CommunityAdminMember,
  type CommunityDmReport,
  type CommunityPost,
} from '../../../services/communityService';

interface CommunityAdminViewProps {
  onSuccessToast?: (msg: string) => void;
}

type AdminTab = 'reports' | 'dm_reports' | 'posts' | 'members' | 'logs' | 'health';

export const CommunityAdminView: React.FC<CommunityAdminViewProps> = ({ onSuccessToast }) => {
  const [tab, setTab] = useState<AdminTab>('reports');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reports
  const [reportFilter, setReportFilter] = useState<'' | 'open' | 'reviewed' | 'dismissed'>('open');
  const [reports, setReports] = useState<any[]>([]);
  const [reportsTotal, setReportsTotal] = useState(0);

  // DM Reports
  const [dmReportFilter, setDmReportFilter] = useState<'' | 'open' | 'reviewed' | 'dismissed'>('open');
  const [dmReports, setDmReports] = useState<CommunityDmReport[]>([]);
  const [dmReportsTotal, setDmReportsTotal] = useState(0);

  // Posts
  const [postFilter, setPostFilter] = useState<'' | 'active' | 'hidden'>('');
  const [postQuery, setPostQuery] = useState('');
  const [posts, setPosts] = useState<Array<CommunityPost & { authorSuspended?: boolean; reportsCount?: number }>>([]);
  const [postsTotal, setPostsTotal] = useState(0);

  // Audit Logs
  const [logs, setLogs] = useState<any[]>([]);
  const [logsTotal, setLogsTotal] = useState(0);

  // Members & Blue Verified Badge Management
  const [memberFilter, setMemberFilter] = useState<'' | 'verified' | 'unverified' | 'suspended'>('');
  const [memberQuery, setMemberQuery] = useState('');
  const [members, setMembers] = useState<CommunityAdminMember[]>([]);
  const [membersTotal, setMembersTotal] = useState(0);

  // Health & Backups
  const [health, setHealth] = useState<any | null>(null);
  const [backups, setBackups] = useState<any[]>([]);
  const [backupBusy, setBackupBusy] = useState(false);

  // Inline confirmation modal
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    description: string;
    action: Parameters<typeof communityApi.adminModerate>[0]['action'];
    targetId: string;
    alsoResolveReportId?: string;
  } | null>(null);
  const [actionReason, setActionReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      if (tab === 'reports') {
        const res = await communityApi.adminGetReports(reportFilter, 50, 0);
        setReports(res.items || []);
        setReportsTotal(Number(res.total || 0));
      } else if (tab === 'dm_reports') {
        const res = await communityApi.adminGetDmReports(dmReportFilter, 50, 0);
        setDmReports(res.items || []);
        setDmReportsTotal(Number(res.total || 0));
      } else if (tab === 'posts') {
        const res = await communityApi.adminGetPosts({ status: postFilter, q: postQuery, limit: 40, offset: 0 });
        setPosts(res.items || []);
        setPostsTotal(Number(res.total || 0));
      } else if (tab === 'members') {
        const res = await communityApi.adminGetMembers({
          filter: memberFilter,
          q: memberQuery,
          limit: 50,
          offset: 0,
        });
        setMembers(res.items || []);
        setMembersTotal(Number(res.total || 0));
      } else if (tab === 'logs') {
        const res = await communityApi.adminGetAuditLogs(60, 0);
        setLogs(res.items || []);
        setLogsTotal(Number(res.total || 0));
      } else if (tab === 'health') {
        const [hRes, bRes] = await Promise.all([
          communityApi.adminGetHealth(),
          communityApi.adminListBackups(),
        ]);
        setHealth(hRes.health || null);
        setBackups(bRes.backups || []);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل بيانات إدارة المجتمع.');
    } finally {
      setLoading(false);
    }
  }, [tab, reportFilter, dmReportFilter, postFilter, postQuery, memberFilter, memberQuery]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const executeModeration = async (
    action: Parameters<typeof communityApi.adminModerate>[0]['action'],
    targetId: string,
    reason?: string,
    alsoResolveReportId?: string
  ) => {
    setBusyId(`${action}:${targetId}`);
    setErrorMsg(null);
    try {
      await communityApi.adminModerate({ action, targetId, reason: reason?.trim() || undefined });
      if (alsoResolveReportId) {
        await communityApi.adminModerate({
          action: 'review_report',
          targetId: alsoResolveReportId,
          reason: `Resolved via ${action}`,
        }).catch(() => {});
      }
      onSuccessToast?.('تم تنفيذ إجراء الإشراف بنجاح وتوثيقه في سجل التدقيق.');
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'فشل تنفيذ الإجراء الإداري.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateBackup = async () => {
    setBackupBusy(true);
    setErrorMsg(null);
    try {
      await communityApi.adminCreateBackup();
      onSuccessToast?.('تم إنشاء نسخة احتياطية ساخنة (VACUUM INTO) لقاعدة المجتمع والتحقق من سلامتها.');
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر إنشاء النسخة الاحتياطية.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleToggleMemberVerification = async (member: CommunityAdminMember) => {
    const nextVerified = !member.isVerifiedByAdmin;
    setBusyId(`verify:${member.userId}`);
    setErrorMsg(null);
    try {
      await communityApi.adminSetMemberVerification(
        member.userId,
        nextVerified,
        nextVerified ? 'Admin blue badge grant' : 'Admin blue badge revoke'
      );
      onSuccessToast?.(
        nextVerified
          ? `تم منح علامة التوثيق الزرقاء لـ ${member.displayName} بنجاح.`
          : `تم سحب التوثيق الإداري من ${member.displayName}.`
      );
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحديث حالة التوثيق الأزرق.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveDmReport = async (
    reportId: string,
    resolution: 'reviewed' | 'dismissed',
    suspendReportedUser = false
  ) => {
    setBusyId(`dmrep:${reportId}`);
    setErrorMsg(null);
    try {
      await communityApi.adminResolveDmReport(reportId, {
        resolution,
        suspendReportedUser,
        reason: suspendReportedUser ? 'Suspended via DM abuse report' : `DM report ${resolution}`,
      });
      onSuccessToast?.(
        suspendReportedUser
          ? 'تم اعتماد بلاغ الرسائل الخاصة وإيقاف الحساب المخالف بنجاح.'
          : resolution === 'reviewed'
            ? 'تم اعتماد مراجعة بلاغ الرسائل الخاصة.'
            : 'تم رفض بلاغ الرسائل الخاصة.'
      );
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحديث حالة بلاغ الرسائل الخاصة.');
    } finally {
      setBusyId(null);
    }
  };

  const formatActionLabel = (act: string) => {
    const map: Record<string, string> = {
      hide_post: 'إخفاء منشور',
      restore_post: 'استعادة منشور',
      delete_post: 'حذف منشور',
      hide_comment: 'إخفاء تعليق',
      delete_comment: 'حذف تعليق',
      suspend_user: 'إيقاف عضو',
      unsuspend_user: 'فك إيقاف عضو',
      verify_user: 'منح التوثيق الأزرق',
      unverify_user: 'سحب التوثيق الإداري',
      review_report: 'اعتماد مراجعة بلاغ',
      dismiss_report: 'رفض بلاغ',
      dm_report_reviewed: 'اعتماد بلاغ رسائل خاصة',
      dm_report_dismissed: 'رفض بلاغ رسائل خاصة',
      dm_report_suspend_user: 'إيقاف عضو عبر بلاغ رسائل خاصة',
      admin_edit_post: 'تعديل إداري لمنشور',
    };
    return map[act] || act;
  };

  return (
    <div data-testid="community-admin-view" className="space-y-5 text-right dir-rtl">
      {/* Header */}
      <div className="rounded-3xl bg-[#0A0A0D] border border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#C9A24B]/15 border border-[#C9A24B]/40 flex items-center justify-center text-[#DFBE6F]">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-black text-[#F5F6F8]">إدارة وإشراف مجتمع نبض الذهب مباشر</h1>
            <p className="text-xs text-[#8A8F99]">
              مراجعة البلاغات، إخفاء أو حذف المحتوى المخالف، إدارة إيقاف الحسابات، وسجل التدقيق والنسخ الاحتياطي (RBAC Server-Side).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl bg-[#111115] border border-white/15 hover:border-[#C9A24B]/45 text-xs font-bold text-[#F5F6F8] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#C9A24B]' : ''}`} />
          <span>تحديث</span>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-[#0A0A0D] border border-white/10 rounded-2xl p-1.5">
        {(
          [
            { id: 'reports', label: 'البلاغات والمراجعة', icon: Flag },
            { id: 'dm_reports', label: 'بلاغات الرسائل الخاصة', icon: Mail },
            { id: 'posts', label: 'منشورات المجتمع', icon: FileText },
            { id: 'members', label: 'الأعضاء والتوثيق الأزرق', icon: BadgeCheck },
            { id: 'logs', label: 'سجل إجراءات الإدارة', icon: History },
            { id: 'health', label: 'صحة القاعدة والنسخ الاحتياطي', icon: Database },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`comm-admin-tab-${t.id}`}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                active
                  ? 'bg-[#C9A24B] text-[#050506]'
                  : 'text-[#B0B5BF] hover:bg-[#111115] hover:text-[#F5F6F8]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* TAB 1: REPORTS QUEUE */}
      {tab === 'dm_reports' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'open', label: 'معلّقة' },
                  { id: 'reviewed', label: 'تمت مراجعتها' },
                  { id: 'dismissed', label: 'مرفوضة' },
                  { id: '', label: 'الكل' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id || 'all'}
                  type="button"
                  onClick={() => setDmReportFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    dmReportFilter === f.id
                      ? 'bg-[#C9A24B]/18 border-[#C9A24B]/50 text-[#DFBE6F]'
                      : 'bg-[#0A0A0D] border-white/10 text-[#9EA4B0] hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-[#8A8F99]">
              إجمالي بلاغات الرسائل: <strong className="text-white gp-num">{dmReportsTotal}</strong>
            </span>
          </div>

          {loading ? (
            <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-10 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#C9A24B]" />
            </div>
          ) : dmReports.length === 0 ? (
            <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-10 text-center text-xs text-[#8A8F99]">
              لا توجد بلاغات رسائل خاصة ضمن هذا التصنيف حاليًا.
            </div>
          ) : (
            <div className="space-y-3">
              {dmReports.map((rep) => (
                <div
                  key={rep.id}
                  className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/35 text-sky-300 font-bold">
                        رسالة خاصة
                      </span>
                      <span className="text-[#D4D7DE] font-bold">
                        المُبلّغ عنه: {rep.reportedDisplayName || rep.reportedUserId}{' '}
                        {rep.reportedUsername ? <span dir="ltr" className="text-[#8A8F99]">@{rep.reportedUsername}</span> : null}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          rep.status === 'open'
                            ? 'bg-rose-500/15 text-rose-300'
                            : rep.status === 'reviewed'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-white/10 text-[#9EA4B0]'
                        }`}
                      >
                        {rep.status === 'open' ? 'معلّق' : rep.status === 'reviewed' ? 'تمت المراجعة' : 'مرفوض'}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#8A8F99]">
                      المُبلّغ: <span dir="ltr" className="text-[#D4D7DE]">@{rep.reporterUsername || rep.reporterId}</span> •{' '}
                      {new Date(rep.createdAt).toLocaleString('ar-EG-u-nu-latn')}
                    </span>
                  </div>

                  <div className="rounded-xl bg-[#111115] border border-white/10 p-3 space-y-1.5 text-xs">
                    <div className="text-amber-300 font-bold">سبب البلاغ: {rep.reason}</div>
                    {rep.messagePreview && (
                      <div className="text-[#D4D7DE] leading-relaxed border-t border-white/10 pt-2">
                        <span className="text-[#8A8F99] text-[11px] block mb-0.5">مقتطف الرسالة المُبلّغ عنها:</span>
                        {rep.messagePreview}
                      </div>
                    )}
                  </div>

                  {rep.status === 'open' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyId !== null}
                        onClick={() => void handleResolveDmReport(rep.id, 'reviewed', false)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>اعتماد المراجعة</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId !== null}
                        onClick={() => void handleResolveDmReport(rep.id, 'reviewed', true)}
                        className="px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>إيقاف العضو واعتماد البلاغ</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId !== null}
                        onClick={() => void handleResolveDmReport(rep.id, 'dismissed', false)}
                        className="px-3 py-1.5 rounded-xl border border-white/15 text-[#9EA4B0] hover:text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>رفض البلاغ</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'open', label: 'معلّقة' },
                  { id: 'reviewed', label: 'تمت مراجعتها' },
                  { id: 'dismissed', label: 'مرفوضة' },
                  { id: '', label: 'الكل' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id || 'all'}
                  type="button"
                  onClick={() => setReportFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    reportFilter === f.id
                      ? 'bg-[#C9A24B]/18 border-[#C9A24B]/50 text-[#DFBE6F]'
                      : 'bg-[#0A0A0D] border-white/10 text-[#9EA4B0] hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-[#8A8F99]">إجمالي البلاغات: <strong className="text-white gp-num">{reportsTotal}</strong></span>
          </div>

          {loading ? (
            <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-10 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#C9A24B]" />
            </div>
          ) : reports.length === 0 ? (
            <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-10 text-center text-xs text-[#8A8F99]">
              لا توجد بلاغات ضمن هذا التصنيف حاليًا.
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  data-testid={`admin-report-card-${rep.id}`}
                  className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-300 font-bold">
                        {rep.targetType === 'post' ? 'منشور' : rep.targetType === 'comment' ? 'تعليق' : 'ملف عضو'}
                      </span>
                      <span className="font-mono text-[11px] text-[#8A8F99]">{rep.targetId}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          rep.status === 'open'
                            ? 'bg-rose-500/15 text-rose-300'
                            : rep.status === 'reviewed'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-white/10 text-[#9EA4B0]'
                        }`}
                      >
                        {rep.status === 'open' ? 'معلّق' : rep.status === 'reviewed' ? 'تمت المراجعة' : 'مرفوض'}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#8A8F99]">
                      المُبلّغ: <span dir="ltr" className="text-[#D4D7DE]">@{rep.reporterUsername || rep.reporterId}</span> •{' '}
                      {new Date(rep.createdAt).toLocaleString('ar-EG-u-nu-latn')}
                    </span>
                  </div>

                  <div className="rounded-xl bg-[#111115] border border-white/10 p-3 space-y-1.5 text-xs">
                    <div className="text-amber-300 font-bold">سبب البلاغ: {rep.reason}</div>
                    {rep.targetPreview && (
                      <div className="text-[#D4D7DE] leading-relaxed border-t border-white/10 pt-2">
                        <span className="text-[#8A8F99] text-[11px] block mb-0.5">
                          المحتوى المُبلّغ عنه {rep.targetAuthorDisplayName ? `(${rep.targetAuthorDisplayName} @${rep.targetAuthorUsername || ''})` : ''}:
                        </span>
                        {rep.targetPreview}
                      </div>
                    )}
                    {rep.targetSlug && (
                      <a
                        href={`/community/post/${encodeURIComponent(rep.targetSlug)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-[#DFBE6F] hover:underline pt-1"
                      >
                        <span>فتح المنشور في تبويب جديد</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {rep.targetType === 'post' && (
                      <>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() =>
                            setConfirmAction({
                              title: 'إخفاء المنشور المخالف',
                              description: 'سيتم إخفاء المنشور من الخلاصة ومحركات البحث مع إمكانية استعادته لاحقًا.',
                              action: 'hide_post',
                              targetId: rep.targetId,
                              alsoResolveReportId: rep.id,
                            })
                          }
                          className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>إخفاء المنشور</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() =>
                            setConfirmAction({
                              title: 'حذف المنشور المخالف',
                              description: 'سيتم حذف المنشور وإزالته من المجتمع بشكل نهائي.',
                              action: 'delete_post',
                              targetId: rep.targetId,
                              alsoResolveReportId: rep.id,
                            })
                          }
                          className="px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف المنشور</span>
                        </button>
                      </>
                    )}
                    {rep.targetType === 'comment' && (
                      <>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() =>
                            setConfirmAction({
                              title: 'إخفاء التعليق المخالف',
                              description: 'سيتم إخفاء التعليق من المنشور.',
                              action: 'hide_comment',
                              targetId: rep.targetId,
                              alsoResolveReportId: rep.id,
                            })
                          }
                          className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>إخفاء التعليق</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() =>
                            setConfirmAction({
                              title: 'حذف التعليق المخالف',
                              description: 'سيتم حذف التعليق نهائيًا.',
                              action: 'delete_comment',
                              targetId: rep.targetId,
                              alsoResolveReportId: rep.id,
                            })
                          }
                          className="px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف التعليق</span>
                        </button>
                      </>
                    )}
                    {rep.targetAuthorId && (
                      <button
                        type="button"
                        disabled={busyId !== null}
                        onClick={() =>
                          setConfirmAction({
                            title: rep.targetAuthorSuspended ? 'فك إيقاف العضو' : 'إيقاف العضو في المجتمع',
                            description: rep.targetAuthorSuspended
                              ? 'سيستعيد العضو صلاحية النشر والتفاعل داخل المجتمع.'
                              : 'سيتم إيقاف حساب العضو داخل مجتمع نبض الذهب مباشر ومنعه من النشر.',
                            action: rep.targetAuthorSuspended ? 'unsuspend_user' : 'suspend_user',
                            targetId: rep.targetAuthorId,
                          })
                        }
                        className="px-3 py-1.5 rounded-xl border border-white/15 bg-[#111115] text-xs font-bold text-[#F5F6F8] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5 text-rose-400" />
                        <span>{rep.targetAuthorSuspended ? 'فك إيقاف العضو' : 'إيقاف العضو'}</span>
                      </button>
                    )}
                    {rep.status === 'open' && (
                      <>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() => void executeModeration('review_report', rep.id, 'Reviewed by admin')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تمت المراجعة</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() => void executeModeration('dismiss_report', rep.id, 'Dismissed by admin')}
                          className="px-3 py-1.5 rounded-xl border border-white/15 text-[#9EA4B0] hover:text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>رفض البلاغ</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: POSTS MODERATION */}
      {tab === 'posts' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8A8F99] absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  value={postQuery}
                  onChange={(e) => setPostQuery(e.target.value)}
                  placeholder="بحث في المنشورات أو اسم العضو..."
                  className="rounded-xl bg-[#0A0A0D] border border-white/10 pr-8 pl-3 py-2 text-xs text-white w-64"
                />
              </div>
              {(['', 'active', 'hidden'] as const).map((st) => (
                <button
                  key={st || 'all'}
                  type="button"
                  onClick={() => setPostFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    postFilter === st
                      ? 'bg-[#C9A24B]/18 border-[#C9A24B]/50 text-[#DFBE6F]'
                      : 'bg-[#0A0A0D] border-white/10 text-[#9EA4B0]'
                  }`}
                >
                  {st === '' ? 'الكل' : st === 'active' ? 'نشط' : 'مخفي'}
                </button>
              ))}
            </div>
            <span className="text-xs text-[#8A8F99]">إجمالي المنشورات: <strong className="text-white gp-num">{postsTotal}</strong></span>
          </div>

          {loading ? (
            <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-10 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#C9A24B]" />
            </div>
          ) : posts.length === 0 ? (
            <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-10 text-center text-xs text-[#8A8F99]">
              لا توجد منشورات مطابقة حاليًا.
            </div>
          ) : (
            <div className="space-y-3">
              {posts.map((p) => (
                <div
                  key={p.id}
                  data-testid={`admin-post-row-${p.id}`}
                  className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <strong className="text-[#F5F6F8]">{p.author.displayName}</strong>
                      <span dir="ltr" className="text-[#8A8F99]">@{p.author.username}</span>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${p.status === 'active' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                        {p.status === 'active' ? 'نشط' : 'مخفي'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-white/5 text-[#9EA4B0] text-[10px]">{p.visibility}</span>
                      {Number(p.reportsCount || 0) > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300 text-[10px] font-bold">
                          بلاغات: {p.reportsCount}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#8A8F99]">{new Date(p.createdAt).toLocaleString('ar-EG-u-nu-latn')}</span>
                  </div>

                  <p dir="auto" className="text-xs text-[#D4D7DE] leading-relaxed whitespace-pre-wrap">
                    {p.content || '(منشور بصور فقط)'}
                  </p>

                  {p.images.length > 0 && (
                    <div className="flex items-center gap-2 overflow-x-auto">
                      {p.images.map((im, i) => (
                        <img
                          key={im.id || i}
                          src={im.thumbUrl || im.url}
                          alt="post"
                          className="w-16 h-16 rounded-lg object-cover border border-white/10"
                        />
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                    <div className="text-[11px] text-[#8A8F99] flex items-center gap-3 gp-num">
                      <span>إعجاب: {p.likesCount}</span>
                      <span>تعليقات: {p.commentsCount}</span>
                      <span>مشاركات: {p.sharesCount}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {p.status === 'active' ? (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              title: 'إخفاء المنشور',
                              description: 'سيُخفى المنشور عن الأعضاء ومحركات البحث فورًا.',
                              action: 'hide_post',
                              targetId: p.id,
                            })
                          }
                          className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>إخفاء</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void executeModeration('restore_post', p.id, 'Restored by admin')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>استعادة</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            title: 'حذف المنشور نهائيًا',
                            description: 'لا يمكن التراجع عن حذف المنشور بعد التأكيد.',
                            action: 'delete_post',
                            targetId: p.id,
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            title: p.authorSuspended ? 'فك إيقاف العضو' : 'إيقاف العضو في المجتمع',
                            description: p.authorSuspended
                              ? 'إعادة تفعيل حساب العضو داخل مجتمع نبض الذهب مباشر.'
                              : 'منع العضو من النشر والتفاعل داخل مجتمع نبض الذهب مباشر.',
                            action: p.authorSuspended ? 'unsuspend_user' : 'suspend_user',
                            targetId: p.author.userId,
                          })
                        }
                        className="px-3 py-1.5 rounded-xl border border-white/15 bg-[#111115] text-xs font-bold text-[#F5F6F8] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5 text-rose-400" />
                        <span>{p.authorSuspended ? 'فك الإيقاف' : 'إيقاف العضو'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: AUDIT LOGS */}
      {tab === 'logs' && (
        <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between text-xs">
            <span className="font-bold text-[#F5F6F8]">سجل إجراءات الإشراف الإداري</span>
            <span className="text-[#8A8F99]">الإجمالي: <strong className="text-white gp-num">{logsTotal}</strong></span>
          </div>
          {loading ? (
            <div className="p-10 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#C9A24B]" />
            </div>
          ) : logs.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#8A8F99]">لا توجد إجراءات إشراف مسجلة بعد.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead className="bg-[#111115] text-[#9EA4B0] border-b border-white/10">
                  <tr>
                    <th className="py-2.5 px-3">الإجراء</th>
                    <th className="py-2.5 px-3">المشرف</th>
                    <th className="py-2.5 px-3">الهدف</th>
                    <th className="py-2.5 px-3">السبب</th>
                    <th className="py-2.5 px-3">التاريخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {logs.map((l) => (
                    <tr key={l.id} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 px-3 font-bold text-[#DFBE6F]">{formatActionLabel(l.action)}</td>
                      <td className="py-2.5 px-3 text-[#D4D7DE]" dir="ltr">@{l.actorUsername || l.actorUserId}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#9EA4B0]">{l.targetType}: {l.targetId}</td>
                      <td className="py-2.5 px-3 text-[#D4D7DE]">{l.reason || '—'}</td>
                      <td className="py-2.5 px-3 text-[#8A8F99]">{new Date(l.createdAt).toLocaleString('ar-EG-u-nu-latn')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: DB HEALTH & HOT BACKUPS */}
      {tab === 'health' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-black text-[#F5F6F8]">حالة قاعدة بيانات المجتمع (SQLite WAL المستقلة)</h2>
                <p className="text-[11px] text-[#8A8F99]">مسار التخزين الدائم والنسخ الاحتياطي الساخن عبر VACUUM INTO</p>
              </div>
              <button
                type="button"
                disabled={backupBusy}
                onClick={() => void handleCreateBackup()}
                className="px-4 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {backupBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <HardDrive className="w-3.5 h-3.5" />}
                <span>إنشاء نسخة احتياطية ساخنة الآن</span>
              </button>
            </div>

            {health && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#111115] border border-white/10">
                  <div className="text-[#8A8F99] text-[11px]">وضع اليومية</div>
                  <div className="font-mono font-bold text-emerald-400 mt-1 uppercase">{health.journalMode}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#111115] border border-white/10">
                  <div className="text-[#8A8F99] text-[11px]">إصدار المخطط</div>
                  <div className="font-mono font-bold text-[#F5F6F8] mt-1">v{health.schemaVersion}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#111115] border border-white/10">
                  <div className="text-[#8A8F99] text-[11px]">الملفات / المنشورات</div>
                  <div className="font-mono font-bold text-[#DFBE6F] mt-1">
                    {health.counts?.profiles ?? 0} / {health.counts?.posts ?? 0}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#111115] border border-white/10">
                  <div className="text-[#8A8F99] text-[11px]">حجم القاعدة</div>
                  <div className="font-mono font-bold text-[#F5F6F8] mt-1">
                    {Math.round(Number(health.dbSizeBytes || 0) / 1024)} KB
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-4 space-y-2.5">
            <h3 className="text-xs font-bold text-[#F5F6F8]">النسخ الاحتياطية المتوفرة ({backups.length})</h3>
            {backups.length === 0 ? (
              <p className="text-xs text-[#8A8F99]">لم يتم إنشاء نسخ احتياطية يدوية بعد في هذا المسار.</p>
            ) : (
              <div className="space-y-2">
                {backups.map((b, i) => (
                  <div key={b.fileName || i} className="p-3 rounded-xl bg-[#111115] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-[#DFBE6F]">{b.fileName}</span>
                    <span className="text-[#8A8F99] gp-num">{Math.round(Number(b.sizeBytes || 0) / 1024)} KB</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: MEMBERS & BLUE VERIFICATION */}
      {tab === 'members' && (
        <div className="space-y-3" data-testid="admin-members-verification-panel">
          <div className="rounded-2xl bg-[#0A0A0D] border border-[#0095F6]/30 p-3.5 text-xs text-[#D4D7DE] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BadgeCheck className="w-4 h-4 text-[#0095F6] shrink-0" />
              <span>
                تُمنح علامة التوثيق الزرقاء (<strong className="text-[#0095F6]">#0095F6</strong>) تلقائيًا لأصحاب{' '}
                <strong className="text-[#DFBE6F]">عضوية Premium النشطة (Google Play)</strong> أو يدويًا من هنا.
              </span>
            </div>
            <span className="text-[#8A8F99]">إجمالي الأعضاء: <strong className="text-white gp-num">{membersTotal}</strong></span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: '', label: 'الكل' },
                  { id: 'verified', label: 'الموثّقون إداريًا' },
                  { id: 'unverified', label: 'غير موثّقين' },
                  { id: 'suspended', label: 'الموقوفون' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id || 'all'}
                  type="button"
                  onClick={() => setMemberFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    memberFilter === f.id
                      ? 'bg-[#0095F6]/20 border-[#0095F6]/50 text-[#60B8FF]'
                      : 'bg-[#0A0A0D] border-white/10 text-[#9EA4B0] hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="relative min-w-[220px] flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-[#8A8F99] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={memberQuery}
                onChange={(e) => setMemberQuery(e.target.value)}
                placeholder="ابحث بالاسم أو @username..."
                className="w-full rounded-xl bg-[#0A0A0D] border border-white/15 pr-8 pl-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#0095F6]/60"
              />
            </div>
          </div>

          {loading ? (
            <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-10 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#0095F6]" />
            </div>
          ) : members.length === 0 ? (
            <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-10 text-center text-xs text-[#8A8F99]">
              لا يوجد أعضاء مطابقون لخيارات البحث الحالية.
            </div>
          ) : (
            <div className="space-y-2.5">
              {members.map((m) => (
                <div
                  key={m.userId}
                  data-testid={`admin-member-row-${m.userId}`}
                  className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full overflow-hidden bg-[#171820] border border-white/10 flex items-center justify-center shrink-0 text-xs font-bold text-[#D4D7DE]">
                      {m.avatarUrl ? (
                        <img src={m.avatarUrl} alt={m.displayName} className="w-full h-full object-cover" />
                      ) : (
                        m.displayName.slice(0, 2)
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-[#F5F6F8] truncate">{m.displayName}</span>
                        {m.isVerified && (
                          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-label="حساب موثّق">
                            <path fill="#0095F6" d="M12 1.75 14.48 3.6l3.08-.13.86 2.96 2.57 1.72-.9 2.95.9 2.95-2.57 1.72-.86 2.96-3.08-.13L12 22.25 9.52 20.4l-3.08.13-.86-2.96-2.57-1.72.9-2.95-.9-2.95 2.57-1.72.86-2.96 3.08.13L12 1.75Z" />
                            <path fill="#FFFFFF" d="M10.45 15.65 7.2 12.4l1.4-1.4 1.85 1.85 4.95-4.95 1.4 1.4-6.35 6.35Z" />
                          </svg>
                        )}
                        <span dir="ltr" className="text-xs text-[#8A8F99]">@{m.username}</span>
                        {m.isVerifiedByAdmin && (
                          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#0095F6]/15 text-[#60B8FF] border border-[#0095F6]/35">
                            توثيق الإدارة
                          </span>
                        )}
                        {m.hasActivePremium && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#C9A24B]/18 text-[#DFBE6F] border border-[#C9A24B]/40">
                            <Crown className="w-3 h-3" />
                            <span>Premium نشط</span>
                          </span>
                        )}
                        {m.isSuspended && (
                          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/35">
                            موقوف
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#8A8F99] mt-0.5 flex flex-wrap items-center gap-2">
                        <span>{m.postsCount} منشور</span>
                        <span>·</span>
                        <span>{m.followersCount} متابِع</span>
                        <span>·</span>
                        <span>{m.friendsCount} صديق</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId !== null}
                      data-testid={`btn-toggle-verify-${m.userId}`}
                      onClick={() => void handleToggleMemberVerification(m)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 ${
                        m.isVerifiedByAdmin
                          ? 'bg-white/5 border border-white/15 text-[#D4D7DE] hover:border-rose-500/40 hover:text-rose-300'
                          : 'bg-[#0095F6] hover:bg-[#1AA3FF] text-white'
                      }`}
                    >
                      <BadgeCheck className="w-3.5 h-3.5" />
                      <span>{m.isVerifiedByAdmin ? 'سحب التوثيق الإداري' : 'منح التوثيق الأزرق'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* In-App Confirmation Modal for Admin Moderation Actions */}
      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#0A0A0D] border border-[#C9A24B]/40 p-5 space-y-3.5 shadow-2xl">
            <h3 className="text-sm font-black text-[#F5F6F8]">{confirmAction.title}</h3>
            <p className="text-xs text-[#9EA4B0] leading-relaxed">{confirmAction.description}</p>
            <div>
              <label className="text-[11px] font-bold text-[#D4D7DE] block mb-1">سبب الإجراء (اختياري — يُسجل في سجل التدقيق)</label>
              <input
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value.slice(0, 220))}
                placeholder="مثال: محتوى مخالف لشروط المجتمع..."
                className="w-full rounded-xl bg-[#111115] border border-white/15 px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setConfirmAction(null);
                  setActionReason('');
                }}
                className="px-3.5 py-2 rounded-xl border border-white/15 text-xs font-bold text-[#D4D7DE] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  const act = confirmAction;
                  const reason = actionReason;
                  setConfirmAction(null);
                  setActionReason('');
                  void executeModeration(act.action, act.targetId, reason, act.alsoResolveReportId);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                تأكيد التنفيذ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CommunityAdminView;
