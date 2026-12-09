import React, { useState, useEffect, useMemo } from'react';
import {
  Headphones,
  Search,
  Filter,
  Clock,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Send,
  Paperclip,
  User,
  ShieldAlert,
  ArrowUpDown,
  Download,
  Eye,
  MessageSquare,
  ShieldCheck,
  Award,
  RefreshCw,
  FileText,
  Image as ImageIcon,
  Archive,
  Check,
  X,
  Plus
} from'lucide-react';
import { SupportTicket, SupportReply, TicketAttachment, TicketPriority, TicketStatus, TicketDepartment } from'../../../types/support';
import { supportService } from'../../../services/supportService';

interface SupportTicketsAdminViewProps {
  onSuccessToast?: (msg: string) => void;
}

export const SupportTicketsAdminView: React.FC<SupportTicketsAdminViewProps> = ({ onSuccessToast }) => {
  const [tickets, setTickets] = useState<SupportTicket[]>(() => supportService.getTickets());
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  
  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'NEWEST' |'OLDEST' |'PRIORITY' |'LAST_UPDATE'>('NEWEST');

  // Reply form state
  const [staffReplyText, setStaffReplyText] = useState('');
  const [staffAttachments, setStaffAttachments] = useState<TicketAttachment[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Lightbox / Image Preview
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Subscribe to supportService changes and sync live server tickets
  useEffect(() => {
    supportService.syncFromServer().then(() => {
      setTickets([...supportService.getTickets()]);
    }).catch(() => {});
    const unsub = supportService.subscribe(() => {
      setTickets([...supportService.getTickets()]);
    });
    return () => unsub();
  }, []);

  // Selected Ticket object
  const selectedTicket = useMemo(() => {
    if (!selectedTicketId) return null;
    return tickets.find((t) => t.id === selectedTicketId || t.ticketNumber === selectedTicketId) || null;
  }, [tickets, selectedTicketId]);

  // Statistics
  const stats = useMemo(() => {
    const total = tickets.length;
    const open = tickets.filter((t) => t.status ==='Open' || t.status ==='مفتوحة').length;
    const pending = tickets.filter((t) => t.status ==='Pending' || t.status ==='قيد الانتظار').length;
    const answered = tickets.filter((t) => t.status ==='Answered' || t.status ==='تم الرد').length;
    const resolved = tickets.filter((t) => t.status ==='Resolved' || t.status ==='تم الحل').length;
    const closed = tickets.filter((t) => t.status ==='Closed' || t.status ==='مغلقة').length;
    return { total, open, pending, answered, resolved, closed };
  }, [tickets]);

  // Filtered & Sorted Tickets
  const filteredTickets = useMemo(() => {
    let result = [...tickets];

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (t) =>
          t.ticketNumber?.toLowerCase().includes(q) ||
          t.userName.toLowerCase().includes(q) ||
          t.userEmail.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          t.description?.toLowerCase().includes(q)
      );
    }

    // Status filter
    if (statusFilter !=='ALL') {
      result = result.filter((t) => {
        if (statusFilter ==='OPEN') return t.status ==='Open' || t.status ==='مفتوحة';
        if (statusFilter ==='PENDING') return t.status ==='Pending' || t.status ==='قيد الانتظار';
        if (statusFilter ==='ANSWERED') return t.status ==='Answered' || t.status ==='تم الرد';
        if (statusFilter ==='RESOLVED') return t.status ==='Resolved' || t.status ==='تم الحل';
        if (statusFilter ==='CLOSED') return t.status ==='Closed' || t.status ==='مغلقة';
        return true;
      });
    }

    // Priority filter
    if (priorityFilter !=='ALL') {
      result = result.filter((t) => {
        if (priorityFilter ==='VIP') return t.priority.includes('VIP') || t.priority.includes('قصوى') || t.priority ==='VIP Royal';
        if (priorityFilter ==='HIGH') return t.priority.includes('عالية') || t.priority ==='High';
        if (priorityFilter ==='NORMAL') return t.priority.includes('عادية') || t.priority ==='Low' || t.priority ==='Medium';
        return true;
      });
    }

    // Department filter
    if (departmentFilter !=='ALL') {
      result = result.filter((t) => t.department === departmentFilter);
    }

    // Sorting
    result.sort((a, b) => {
      if (sortBy ==='NEWEST') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy ==='OLDEST') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy ==='LAST_UPDATE') {
        return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy ==='PRIORITY') {
        const getPriorityScore = (p: string) => {
          if (p.includes('VIP') || p.includes('قصوى')) return 3;
          if (p.includes('عالية') || p ==='High') return 2;
          return 1;
        };
        return getPriorityScore(b.priority) - getPriorityScore(a.priority);
      }
      return 0;
    });

    return result;
  }, [tickets, searchQuery, statusFilter, priorityFilter, departmentFilter, sortBy]);

  // Handle staff file attachment upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadError(null);
    setIsUploading(true);

    try {
      const newAtts: TicketAttachment[] = [];
      for (let i = 0; i< files.length; i++) {
        const file = files[i];
        const validation = supportService.validateAttachment(file);
        if (!validation.valid) {
          setUploadError(validation.error ||'الملف المرفق غير صالح.');
          setIsUploading(false);
          return;
        }
        const att = await supportService.fileToAttachment(file);
        newAtts.push(att);
      }
      setStaffAttachments((prev) => [...prev, ...newAtts]);
    } catch (err) {
      setUploadError('حدث خطأ أثناء معالجة الملف.');
    } finally {
      setIsUploading(false);
      e.target.value ='';
    }
  };

  const removeAttachment = (id: string) => {
    setStaffAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  // Submit staff reply
  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !staffReplyText.trim()) return;

    supportService.addReply(
      selectedTicket.id,
      staffReplyText,
'عمر - الدعم الفني الملكي VIP',
      true,
      staffAttachments
    );

    setStaffReplyText('');
    setStaffAttachments([]);
    if (onSuccessToast) onSuccessToast(`تم إرسال الرد وإشعار العميل (${selectedTicket.userEmail}) بنجاح`);
  };

  // Status Badge Helper
  const renderStatusBadge = (status: string) => {
    if (status ==='Open' || status ==='مفتوحة') {
      return (
        <span className="px-2.5 py-1 rounded-lg bg-[#111115] text-[#F5F6F8] border border-white/15 text-[11px] font-bold inline-flex items-center gap-1">
          <Clock className="w-3 h-3" />
          <span>مفتوحة</span>
        </span>
      );
    }
    if (status ==='Pending' || status ==='قيد الانتظار') {
      return (
        <span className="px-2.5 py-1 rounded-lg bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-[11px] font-bold inline-flex items-center gap-1">
          <AlertCircle className="w-3 h-3" />
          <span>قيد الانتظار</span>
        </span>
      );
    }
    if (status ==='Answered' || status ==='تم الرد') {
      return (
        <span className="px-2.5 py-1 rounded-lg bg-[#111115] text-[#F5F6F8] border border-white/15 text-[11px] font-bold inline-flex items-center gap-1">
          <MessageSquare className="w-3 h-3" />
          <span>تم الرد</span>
        </span>
      );
    }
    if (status ==='Resolved' || status ==='تم الحل') {
      return (
        <span className="px-2.5 py-1 rounded-lg bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-[11px] font-bold inline-flex items-center gap-1">
          <CheckCircle2 className="w-3 h-3" />
          <span>تم الحل</span>
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-lg bg-gray-500/20 text-gray-400 border border-gray-500/30 text-[11px] font-bold inline-flex items-center gap-1">
        <XCircle className="w-3 h-3" />
        <span>مغلقة</span>
      </span>
    );
  };

  // Priority Badge Helper
  const renderPriorityBadge = (priority: string) => {
    if (priority.includes('VIP') || priority.includes('قصوى') || priority ==='VIP Royal') {
      return (
        <span className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#C9A24B]/20 to-[#C9A24B]/20 text-[#F5F6F8] border border-[#C9A24B]/40 text-[11px] font-black inline-flex items-center gap-1 shadow-sm">
          <Award className="w-3 h-3 text-[#F5F6F8]" />
          <span>أولوية قصوى (VIP)</span>
        </span>
      );
    }
    if (priority.includes('عالية') || priority ==='High') {
      return (
        <span className="px-2.5 py-1 rounded-lg bg-[#111115] text-[#D4D7DE] border border-white/15 text-[11px] font-bold inline-flex items-center gap-1">
          <ShieldAlert className="w-3 h-3" />
          <span>أولوية عالية</span>
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-lg bg-[#0A0A0D] text-[#D4D7DE] border border-white/15 text-[11px] font-bold">
        أولوية عادية
      </span>
    );
  };

  // Membership Badge Helper
  const renderMembershipBadge = (plan: string) => {
    if (plan.includes('Royal') || plan.includes('VIP')) {
      return (
        <span className="px-2 py-0.5 rounded bg-[#C9A24B]/15 text-[#F5F6F8] border border-[#C9A24B]/35 text-[10px] font-bold inline-flex items-center gap-1">
          <Award className="w-3 h-3" />
          <span>عضوية Royal VIP</span>
        </span>
      );
    }
    if (plan.includes('Gold')) {
      return (
        <span className="px-2 py-0.5 rounded bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-[10px] font-bold">
          عضوية Gold
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded bg-[#0A0A0D] text-[#B0B5BF] border border-white/15 text-[10px] font-bold">
        عضوية مجانية
      </span>
    );
  };

  // Quick Canned Responses
  const cannedResponses = [
'أهلاً بك عزيزي العضو الملكي! تم استلام طلبك وجاري معالجته عبر الفريق المختص.',
'تم تفعيل الخدمة المطلوبة بنجاح. يمكنك إعادة تجربة الدخول الآن.',
'يرجى إرفاق إيصال الدفع أو رقم العملية لسرعة التحقق والاستكمال.',
'تم حل المشكلة وإغلاق التذكرة بنجاح. نعدك بتقديم الأفضل دائماً.',
  ];

  return (
    <div className="space-y-6 dir-rtl animate-fadeIn">
      {/* Top Title Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-6 rounded-3xl bg-[#0A0A0D] border border-white/15 shadow-xl">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#C9A24B]/20 to-[#C9A24B]/10 text-[#F5F6F8] border border-[#C9A24B]/35 flex items-center justify-center shadow-inner">
            <Headphones className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-white">إدارة تذاكر الدعم الفني والحسابات</h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#17171D] text-[#F5F6F8] text-xs font-mono font-bold border border-[#C9A24B]/35">
                Live Support Engine
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-1">
              متابعة تذاكر الأعضاء والرد المباشر مع ربط خادم إشعارات البريد الإلكتروني Resend
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            supportService.syncFromServer().then(() => {
              setTickets([...supportService.getTickets()]);
            }).catch(() => {});
          }}
          className="px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-white text-xs font-bold transition flex items-center gap-2 cursor-pointer border border-white/15"
        >
          <RefreshCw className="w-4 h-4 text-[#F5F6F8]" />
          <span>تحديث التذاكر</span>
        </button>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 space-y-1">
          <span className="text-[11px] font-bold text-gray-400 block">إجمالي التذاكر</span>
          <span className="text-2xl font-black text-white font-mono">{stats.total}</span>
        </div>

        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 bg-[#111115] space-y-1">
          <span className="text-[11px] font-bold text-[#F5F6F8] block">المفتوحة</span>
          <span className="text-2xl font-black text-[#F5F6F8] font-mono">{stats.open}</span>
        </div>

        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-[#C9A24B]/35 bg-[#17171D] space-y-1">
          <span className="text-[11px] font-bold text-[#F5F6F8] block">قيد الانتظار</span>
          <span className="text-2xl font-black text-[#F5F6F8] font-mono">{stats.pending}</span>
        </div>

        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 bg-[#111115] space-y-1">
          <span className="text-[11px] font-bold text-[#F5F6F8] block">المجاب عليها</span>
          <span className="text-2xl font-black text-[#F5F6F8] font-mono">{stats.answered}</span>
        </div>

        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-[#C9A24B]/35 bg-[#17171D] space-y-1">
          <span className="text-[11px] font-bold text-[#F5F6F8] block">المحلولة</span>
          <span className="text-2xl font-black text-[#F5F6F8] font-mono">{stats.resolved}</span>
        </div>

        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-gray-700 bg-gray-500/5 space-y-1">
          <span className="text-[11px] font-bold text-gray-400 block">المغلقة</span>
          <span className="text-2xl font-black text-gray-400 font-mono">{stats.closed}</span>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="p-5 rounded-2xl bg-[#0A0A0D] border border-white/15 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Search Box */}
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-gray-400 absolute right-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث برقم التذكرة (GP-000101)، الاسم، البريد، أو الموضوع..."
              className="w-full pl-3 pr-10 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs placeholder-gray-500 focus:border-[#C9A24B] outline-none"
            />
          </div>

          {/* Status Filter */}
          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full py-2.5 px-3 rounded-xl bg-[#050506] border border-white/15 text-white text-xs outline-none cursor-pointer"
            >
              <option value="ALL">جميع الحالات</option>
              <option value="OPEN">مفتوحة</option>
              <option value="PENDING">قيد الانتظار</option>
              <option value="ANSWERED">تم الرد</option>
              <option value="RESOLVED">تم الحل</option>
              <option value="CLOSED">مغلقة</option>
            </select>
          </div>

          {/* Priority Filter */}
          <div className="md:col-span-2">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-full py-2.5 px-3 rounded-xl bg-[#050506] border border-white/15 text-white text-xs outline-none cursor-pointer"
            >
              <option value="ALL">جميع الأولويات</option>
              <option value="VIP">قصوى (VIP)</option>
              <option value="HIGH">عالية</option>
              <option value="NORMAL">عادية</option>
            </select>
          </div>

          {/* Sort By */}
          <div className="md:col-span-3">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full py-2.5 px-3 rounded-xl bg-[#050506] border border-white/15 text-white text-xs outline-none cursor-pointer"
            >
              <option value="NEWEST">الأحدث أولاً</option>
              <option value="OLDEST">الأقدم أولاً</option>
              <option value="PRIORITY">حسب الأولوية (VIP)</option>
              <option value="LAST_UPDATE">حسب أحدث رد</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Table */}
      <div className="rounded-2xl bg-[#0A0A0D] border border-white/15 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-right dir-rtl">
            <thead>
              <tr className="bg-[#111115] border-b border-white/15 text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                <th className="p-4">رقم التذكرة</th>
                <th className="p-4">العميل والبريد</th>
                <th className="p-4">العضوية</th>
                <th className="p-4">العنوان والقسم</th>
                <th className="p-4">الأولوية</th>
                <th className="p-4">الحالة</th>
                <th className="p-4">تاريخ الإنشاء</th>
                <th className="p-4 text-center">إجراءات</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/10/60 text-xs">
              {filteredTickets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-gray-500">
                    <Headphones className="w-10 h-10 text-gray-600 mx-auto mb-3" />
                    <p className="font-bold">لا توجد تذاكر تطابق شروط البحث الحالية</p>
                  </td>
                </tr>
              ) : (
                filteredTickets.map((t) => (
                  <tr
                    key={t.id}
                    className={`hover:bg-[#111115]/60 transition ${
                      selectedTicketId === t.id ?'bg-[#111115] border-r-4 border-r-[#C9A24B]' :''
                    }`}
                  >
                    <td className="p-4 font-mono font-bold text-[#F5F6F8]">
                      #{t.ticketNumber}
                    </td>

                    <td className="p-4">
                      <div className="font-bold text-white">{t.userName}</div>
                      <div className="text-[11px] text-gray-400 font-mono truncate max-w-[160px]">
                        {t.userEmail}
                      </div>
                    </td>

                    <td className="p-4">
                      {renderMembershipBadge(t.membershipPlan)}
                    </td>

                    <td className="p-4 max-w-[220px]">
                      <div className="font-bold text-white truncate">{t.subject}</div>
                      <span className="text-[10px] text-gray-400 block">{t.department}</span>
                    </td>

                    <td className="p-4">
                      {renderPriorityBadge(t.priority)}
                    </td>

                    <td className="p-4">
                      {renderStatusBadge(t.status)}
                    </td>

                    <td className="p-4 text-gray-400 text-[11px] font-mono dir-ltr text-right">
                      {new Date(t.createdAt).toLocaleDateString('ar-SA')}
                    </td>

                    <td className="p-4 text-center">
                      <button
                        onClick={() => setSelectedTicketId(t.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#C9A24B] text-[#050506] font-black text-[11px] hover:brightness-110 transition flex items-center gap-1 mx-auto cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>فتح المحادثة</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ticket Chat & Details Modal Drawer */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl dir-rtl">
            
            {/* Modal Top Header */}
            <div className="p-5 bg-[#111115] border-b border-white/15 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="text-base font-mono font-black text-[#F5F6F8] px-3 py-1 rounded-xl bg-[#111115] border border-[#C9A24B]/35">
                  #{selectedTicket.ticketNumber}
                </span>
                <div>
                  <h2 className="text-base font-black text-white">{selectedTicket.subject}</h2>
                  <div className="flex items-center gap-2 text-xs text-gray-400 mt-0.5">
                    <span>القسم: {selectedTicket.department}</span>
                    <span>•</span>
                    <span>تاريخ الإنشاء: {new Date(selectedTicket.createdAt).toLocaleString('ar-SA')}</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setSelectedTicketId(null)}
                className="w-9 h-9 rounded-xl bg-[#17171D] text-gray-300 hover:text-white flex items-center justify-center hover:bg-gray-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Customer Info & Status Controls Bar */}
            <div className="p-4 bg-[#111115]/70 border-b border-white/15 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs items-center">
              
              {/* User Meta */}
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#F5F6F8]" />
                <div>
                  <span className="font-bold text-white block">{selectedTicket.userName}</span>
                  <span className="text-[11px] text-gray-400 font-mono block">{selectedTicket.userEmail}</span>
                </div>
              </div>

              {/* Membership Plan */}
              <div>
                <span className="text-[10px] text-gray-400 block font-bold mb-1">نوع العضوية:</span>
                {renderMembershipBadge(selectedTicket.membershipPlan)}
              </div>

              {/* Change Status */}
              <div>
                <span className="text-[10px] text-gray-400 block font-bold mb-1">تغيير الحالة:</span>
                <select
                  value={selectedTicket.status}
                  onChange={(e) => {
                    supportService.updateTicketStatus(selectedTicket.id, e.target.value as TicketStatus,'الإدارة');
                    if (onSuccessToast) onSuccessToast(`تم تحديث حالة التذكرة إلى (${e.target.value})`);
                  }}
                  className="w-full p-2 rounded-xl bg-[#050506] border border-white/15 text-white text-xs outline-none cursor-pointer"
                >
                  <option value="Open">مفتوحة (Open)</option>
                  <option value="Pending">قيد الانتظار (Pending)</option>
                  <option value="Answered">تم الرد (Answered)</option>
                  <option value="Resolved">تم الحل (Resolved)</option>
                  <option value="Closed">مغلقة (Closed)</option>
                </select>
              </div>

              {/* Change Priority */}
              <div>
                <span className="text-[10px] text-gray-400 block font-bold mb-1">الأولوية:</span>
                <select
                  value={selectedTicket.priority}
                  onChange={(e) => {
                    supportService.updateTicketPriority(selectedTicket.id, e.target.value as TicketPriority,'الإدارة');
                    if (onSuccessToast) onSuccessToast(`تم تعديل الأولوية إلى (${e.target.value})`);
                  }}
                  className="w-full p-2 rounded-xl bg-[#050506] border border-white/15 text-white text-xs outline-none cursor-pointer"
                >
                  <option value="عاجلة (VIP)">عاجلة (VIP)</option>
                  <option value="عالية">عالية (High)</option>
                  <option value="عادية">عادية (Normal)</option>
                </select>
              </div>

            </div>

            {/* Chat Body */}
            <div className="flex-1 p-6 overflow-y-auto space-y-4 bg-[#050506]/50 min-h-[250px]">
              
              {/* Initial Problem Card */}
              <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 space-y-2">
                <div className="flex justify-between items-center border-b border-white/15 pb-2">
                  <span className="font-bold text-white text-xs flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#F5F6F8]" />
                    <span>{selectedTicket.userName} (صاحب التذكرة)</span>
                  </span>
                  <span className="text-[10px] text-gray-400 font-mono">
                    {new Date(selectedTicket.createdAt).toLocaleString('ar-SA')}
                  </span>
                </div>

                <p className="text-gray-200 text-xs leading-relaxed whitespace-pre-wrap">
                  {selectedTicket.description}
                </p>

                {/* Attachments if any */}
                {selectedTicket.attachments && selectedTicket.attachments.length > 0 && (
                  <div className="pt-3 border-t border-white/15 space-y-2">
                    <span className="text-[11px] font-bold text-gray-400 block">المرفقات الإضافية:</span>
                    <div className="flex flex-wrap gap-2">
                      {selectedTicket.attachments.map((att) => (
                        <div
                          key={att.id}
                          className="p-2 rounded-xl bg-[#050506] border border-white/15 text-xs flex items-center gap-2"
                        >
                          {att.type.includes('image') ? (
                            <button
                              onClick={() => setPreviewImage(att.dataUrl || att.url ||'')}
                              className="text-[#F5F6F8] hover:underline flex items-center gap-1 font-bold cursor-pointer"
                            >
                              <ImageIcon className="w-3.5 h-3.5" />
                              <span>{att.name}</span>
                            </button>
                          ) : (
                            <a
                              href={att.dataUrl || att.url}
                              download={att.name}
                              className="text-[#F5F6F8] hover:underline flex items-center gap-1 font-bold"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>{att.name}</span>
                            </a>
                          )}
                          <span className="text-[10px] text-gray-500 font-mono">
                            ({(att.size / 1024).toFixed(0)} KB)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Thread Replies */}
              {selectedTicket.replies?.slice(1).map((rep) => (
                <div
                  key={rep.id}
                  className={`p-4 rounded-2xl border space-y-2 text-xs transition ${
                    rep.isStaff
                      ?'bg-[#111115] border-[#C9A24B]/35 mr-6 shadow-md'
                      :'bg-[#0A0A0D] border-white/15 ml-6'
                  }`}
                >
                  <div className="flex justify-between items-center border-b border-white/15/60 pb-1.5">
                    <span className={`font-black flex items-center gap-1.5 ${rep.isStaff ?'text-[#F5F6F8]' :'text-white'}`}>
                      {rep.isStaff ?<ShieldCheck className="w-3.5 h-3.5" /> :<User className="w-3.5 h-3.5 text-[#B0B5BF]" />}
                      <span>{rep.senderName}</span>
                      {rep.isStaff &&<span className="text-[10px] text-[#F5F6F8] font-mono">(دعم الإدارة)</span>}
                    </span>

                    <span className="text-[10px] text-gray-400 font-mono">
                      {new Date(rep.createdAt).toLocaleString('ar-SA')}
                    </span>
                  </div>

                  <p className="text-gray-200 leading-relaxed whitespace-pre-wrap">{rep.content}</p>

                  {/* Reply Attachments */}
                  {rep.attachments && rep.attachments.length > 0 && (
                    <div className="pt-2 border-t border-white/15/60 flex flex-wrap gap-2">
                      {rep.attachments.map((att) => (
                        <div key={att.id} className="p-2 rounded-xl bg-[#050506] border border-white/15 text-[11px] flex items-center gap-2">
                          {att.type.includes('image') ? (
                            <button
                              onClick={() => setPreviewImage(att.dataUrl || att.url ||'')}
                              className="text-[#F5F6F8] hover:underline flex items-center gap-1 font-bold cursor-pointer"
                            >
                              <ImageIcon className="w-3.5 h-3.5" />
                              <span>{att.name}</span>
                            </button>
                          ) : (
                            <a
                              href={att.dataUrl || att.url}
                              download={att.name}
                              className="text-[#F5F6F8] hover:underline flex items-center gap-1 font-bold"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>{att.name}</span>
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}

            </div>

            {/* Canned Responses Quick Bar */}
            <div className="p-3 bg-[#0A0A0D] border-t border-white/15 space-y-1.5">
              <span className="text-[10px] font-bold text-gray-400 block">قوالب الردود السريعة:</span>
              <div className="flex flex-wrap gap-2">
                {cannedResponses.map((text, idx) => (
                  <button
                    key={idx}
                    onClick={() => setStaffReplyText(text)}
                    className="px-2.5 py-1 rounded-lg bg-[#17171D] hover:bg-gray-700 text-gray-300 text-[11px] transition text-right truncate max-w-[280px] cursor-pointer"
                  >
                    {text}
                  </button>
                ))}
              </div>
            </div>

            {/* Staff Reply Form */}
            <form onSubmit={handleSendReply} className="p-5 bg-[#111115] border-t border-white/15 space-y-3">
              <div className="relative">
                <textarea
                  rows={3}
                  required
                  value={staffReplyText}
                  onChange={(e) => setStaffReplyText(e.target.value)}
                  placeholder="اكتب رد الدعم الفني الرسمي هنا (سيتم إرساله تلقائياً عبر البريد الإلكتروني للمستخدم)..."
                  className="w-full p-3 rounded-2xl bg-[#050506] border border-white/15 text-white text-xs focus:border-[#C9A24B] outline-none resize-none"
                />
              </div>

              {uploadError && (
                <div className="text-[#D4D7DE] text-xs font-bold bg-[#111115] p-2 rounded-xl border border-white/15">
                  {uploadError}
                </div>
              )}

              {/* Uploaded Attachments Chips */}
              {staffAttachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {staffAttachments.map((att) => (
                    <div key={att.id} className="px-3 py-1.5 rounded-xl bg-[#17171D] text-xs text-white flex items-center gap-2">
                      <Paperclip className="w-3.5 h-3.5 text-[#F5F6F8]" />
                      <span className="font-mono text-[11px]">{att.name}</span>
                      <button
                        type="button"
                        onClick={() => removeAttachment(att.id)}
                        className="text-gray-400 hover:text-[#F5F6F8]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="px-3.5 py-2 rounded-xl bg-[#17171D] hover:bg-gray-700 text-white text-xs font-bold cursor-pointer transition flex items-center gap-2">
                  <Paperclip className="w-4 h-4 text-[#F5F6F8]" />
                  <span>إرفاق ملف (PNG, JPG, PDF, ZIP, TXT)</span>
                  <input
                    type="file"
                    multiple
                    accept=".png,.jpg,.jpeg,.pdf,.zip,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      supportService.updateTicketStatus(selectedTicket.id,'Closed','الإدارة');
                      if (onSuccessToast) onSuccessToast('تم إغلاق التذكرة وإرسال إشعار للعميل');
                    }}
                    className="px-4 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold text-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>إغلاق التذكرة</span>
                  </button>

                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#C9A24B] to-[#C9A24B] text-[#050506] font-black text-xs hover:brightness-110 shadow-lg cursor-pointer flex items-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    <span>إرسال الرد وتحديث التذكرة</span>
                  </button>
                </div>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* Image Lightbox Modal */}
      {previewImage && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
          <div className="relative max-w-4xl max-h-[90vh]">
            <img src={previewImage} alt="Attachment Preview" className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl" />
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute -top-10 left-0 w-8 h-8 rounded-full bg-white/20 text-white flex items-center justify-center hover:bg-white/40 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
