import React, { useState, useEffect, useMemo } from 'react';
import {
  Headphones,
  PlusCircle,
  Clock,
  CheckCircle2,
  AlertCircle,
  Send,
  Paperclip,
  ShieldCheck,
  ChevronLeft,
  Search,
  Award,
  FileText,
  Image as ImageIcon,
  X,
  XCircle,
  MessageSquare,
  Upload,
  RefreshCw
} from 'lucide-react';
import { UserProfile, SupportTicket, TicketAttachment, TicketDepartment, TicketStatus } from '../../types/dashboard';
import { supportService } from '../../services/supportService';

interface SupportTabProps {
  user: UserProfile;
}

export const SupportTab: React.FC<SupportTabProps> = ({ user }) => {
  const [tickets, setTickets] = useState<SupportTicket[]>(() =>
    supportService.getUserTickets(user.email || user.id)
  );
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [isCreatingTicket, setIsCreatingTicket] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Form states
  const [newSubject, setNewSubject] = useState('');
  const [newDepartment, setNewDepartment] = useState<TicketDepartment>('الدعم الفني');
  const [newMessage, setNewMessage] = useState('');
  const [newAttachments, setNewAttachments] = useState<TicketAttachment[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Reply state
  const [replyInput, setReplyInput] = useState('');
  const [replyAttachments, setReplyAttachments] = useState<TicketAttachment[]>([]);

  // Lightbox
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  // Subscribe to service + sync server tickets
  useEffect(() => {
    supportService.syncFromServer().then(() => {
      setTickets(supportService.getUserTickets(user.email || user.id));
    });
    const unsub = supportService.subscribe(() => {
      setTickets(supportService.getUserTickets(user.email || user.id));
    });
    return () => unsub();
  }, [user]);

  // Derived priority based on user membership
  const derivedPriority = useMemo(() => {
    return supportService.getPriorityForMembership(user.membershipPlan || 'Free');
  }, [user.membershipPlan]);

  const activeTicket = useMemo(() => {
    if (!activeTicketId) return null;
    return tickets.find((t) => t.id === activeTicketId || t.ticketNumber === activeTicketId) || null;
  }, [tickets, activeTicketId]);

  // Filtered tickets
  const filteredTickets = useMemo(() => {
    let list = [...(tickets || [])];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (t) =>
          t &&
          (t.ticketNumber?.toLowerCase().includes(q) ||
          t.subject?.toLowerCase().includes(q) ||
          t.description?.toLowerCase().includes(q))
      );
    }
    if (statusFilter !== 'ALL') {
      list = list.filter((t) => {
        if (!t) return false;
        if (statusFilter === 'OPEN') return t.status === 'Open' || t.status === 'مفتوحة';
        if (statusFilter === 'ANSWERED') return t.status === 'Answered' || t.status === 'تم الرد';
        if (statusFilter === 'CLOSED') return t.status === 'Closed' || t.status === 'مغلقة' || t.status === 'Resolved';
        return true;
      });
    }
    return list;
  }, [tickets, searchQuery, statusFilter]);

  // Handle file attachment upload
  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'NEW' | 'REPLY'
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadError(null);
    try {
      const parsedList: TicketAttachment[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const validation = supportService.validateAttachment(file);
        if (!validation.valid) {
          setUploadError(validation.error || 'الملف المرفق غير صالح.');
          return;
        }
        const att = await supportService.fileToAttachment(file);
        parsedList.push(att);
      }

      if (target === 'NEW') {
        setNewAttachments((prev) => [...prev, ...parsedList]);
      } else {
        setReplyAttachments((prev) => [...prev, ...parsedList]);
      }
    } catch (err) {
      setUploadError('حدث خطأ أثناء معالجة المرفق.');
    } finally {
      e.target.value = '';
    }
  };

  // Submit new ticket
  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.trim() || !newMessage.trim()) return;

    const ticket = supportService.createTicket({
      userId: user.id,
      userName: user.fullName || user.email.split('@')[0],
      userEmail: user.email,
      membershipPlan: user.membershipPlan || 'Free',
      subject: newSubject,
      department: newDepartment,
      description: newMessage,
      attachments: newAttachments,
    });

    setTickets(supportService.getUserTickets(user.email || user.id));
    setIsCreatingTicket(false);
    setNewSubject('');
    setNewMessage('');
    setNewAttachments([]);
    setActiveTicketId(ticket.id);
    showToast(`تم إنشاء التذكرة بنجاح برقم (#${ticket.ticketNumber}) وتم إرسال إشعار الدعم الفني`);
  };

  // Send reply
  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyInput.trim() || !activeTicketId) return;

    supportService.addReply(
      activeTicketId,
      replyInput,
      user.fullName || user.email.split('@')[0],
      false,
      replyAttachments
    );

    setReplyInput('');
    setReplyAttachments([]);
    setTickets(supportService.getUserTickets(user.email || user.id));
    showToast('تم إرسال ردك بنجاح ونقل التذكرة للمتابعة الفورية');
  };

  // Re-open ticket
  const handleReopenTicket = (ticketId: string) => {
    supportService.updateTicketStatus(ticketId, 'Open', user.fullName);
    setTickets(supportService.getUserTickets(user.email || user.id));
    showToast('تم إعادة فتح التذكرة بنجاح');
  };

  return (
    <div className="space-y-6 dir-rtl animate-fadeIn">
      {/* Toast Banner */}
      {toastMsg && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-[#111115] text-[#F5F6F8] font-black px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-2 text-xs border border-[#C9A24B]/50">
          <CheckCircle2 className="w-4 h-4 text-[#D4D7DE]" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-6 rounded-3xl bg-[#0A0A0D] border border-white/10 shadow-xl">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 flex items-center justify-center">
            <Headphones className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black text-[#F5F6F8]">نظام الدعم الفني وتذاكر المساعدة 24/7</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] text-[10px] font-bold border border-[#C9A24B]/35 flex items-center gap-1">
                <Award className="w-3 h-3" />
                <span>عضوية {user.membershipPlan || 'Free'}</span>
              </span>
            </div>
            <p className="text-xs text-[#8A8F99] mt-1">
              تواصل مباشر مع مهندسي الدعم وفريق التحليل المالي لحل أي استفسارات أو مشاكل
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            setIsCreatingTicket(true);
            setActiveTicketId(null);
          }}
          className="px-5 py-3 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs shadow-xl transition flex items-center gap-2 cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          <span>فتح تذكرة دعم جديدة</span>
        </button>
      </div>

      {/* Main Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Sidebar: Tickets List & Filter */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black text-[#8A8F99] uppercase tracking-wider">
              سجل التذاكر الخاصة بك ({tickets.length})
            </h3>
            <button
              onClick={() => setTickets(supportService.getUserTickets(user.email || user.id))}
              className="text-[11px] text-[#D4D7DE] hover:text-[#F5F6F8] font-bold flex items-center gap-1 hover:underline cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>تحديث</span>
            </button>
          </div>

          {/* Search & Filter */}
          <div className="grid grid-cols-1 gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8A8F99] absolute right-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث برقم التذكرة أو العنوان..."
                className="w-full pr-9 pl-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/10 text-[#F5F6F8] text-xs placeholder-[#8A8F99] focus:border-[#C9A24B] outline-none"
              />
            </div>
          </div>

          {/* Tickets Cards */}
          <div className="space-y-3 max-h-[550px] overflow-y-auto pr-1">
            {filteredTickets.length === 0 ? (
              <div className="p-8 text-center bg-[#0A0A0D] border border-white/10 rounded-2xl text-[#8A8F99] text-xs">
                لا توجد تذاكر مسجلة حالياً. انقر على زر "فتح تذكرة دعم جديدة" للتواصل مع الفريق.
              </div>
            ) : (
              filteredTickets.map((t) => (
                <div
                  key={t.id}
                  onClick={() => {
                    setActiveTicketId(t.id);
                    setIsCreatingTicket(false);
                  }}
                  className={`p-4 rounded-2xl border transition cursor-pointer space-y-2 ${
                    activeTicketId === t.id
                      ? 'bg-[#111115] border-[#C9A24B]/60 shadow-lg'
                      : 'bg-[#0A0A0D] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-[#F5F6F8]">#{t.ticketNumber}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                        t.status === 'Answered' || t.status === 'تم الرد'
                          ? 'bg-[#111115] text-[#F5F6F8] border-[#C9A24B]/35'
                          : t.status === 'Resolved' || t.status === 'تم الحل'
                          ? 'bg-[#111115] text-[#F5F6F8] border-[#C9A24B]/45'
                          : t.status === 'Closed' || t.status === 'مغلقة'
                          ? 'bg-[#141418] text-[#8A8F99] border-white/10'
                          : 'bg-[#111115] text-[#D4D7DE] border-white/15'
                      }`}
                    >
                      {t.status === 'Answered' ? 'تم الرد' : t.status === 'Open' ? 'مفتوحة' : t.status}
                    </span>
                  </div>

                  <div className="text-xs font-black text-[#F5F6F8] truncate">{t.subject}</div>

                  <div className="flex justify-between items-center text-[10px] text-[#8A8F99] pt-2 border-t border-white/10">
                    <span>القسم: {t.department}</span>
                    <span className="font-mono">{new Date(t.createdAt).toLocaleDateString('ar-SA')}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Area: Form or Chat Detail */}
        <div className="lg:col-span-7">
          {isCreatingTicket ? (
            <div className="bg-[#0A0A0D] rounded-3xl p-6 sm:p-8 border border-white/10 space-y-6 shadow-2xl">
              <div className="flex justify-between items-center border-b border-white/10 pb-4">
                <h3 className="text-base font-black text-[#F5F6F8]">إنشاء تذكرة دعم جديدة</h3>
                <button
                  type="button"
                  onClick={() => setIsCreatingTicket(false)}
                  className="text-[#8A8F99] hover:text-[#F5F6F8]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Membership Priority Notice Banner */}
              <div className="p-4 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 flex items-center gap-3">
                <Award className="w-5 h-5 text-[#D4D7DE] shrink-0" />
                <div className="text-xs">
                  <span className="font-bold text-[#F5F6F8] block">أولوية المراجعة التلقائية:</span>
                  <span className="text-[#D4D7DE]">
                    بناءً على عضويتك الحالية (<strong>{user.membershipPlan || 'Free'}</strong>)، سيتم إعطاء تذكرتك مستوي أولوية (
                    <strong className="text-[#F5F6F8]">{derivedPriority}</strong>) لمعالجتها فوراً.
                  </span>
                </div>
              </div>

              <form onSubmit={handleCreateTicket} className="space-y-4 text-xs">
                <div className="space-y-1.5">
                  <label className="text-[#D4D7DE] font-bold block">عنوان الاستفسار / المشكلة:</label>
                  <input
                    type="text"
                    required
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                    placeholder="مثال: مشكلة في استقبال تنبيهات التوصيات أو استفسار عن الفاتورة..."
                    className="w-full p-3 rounded-xl bg-[#050506] border border-white/10 text-[#F5F6F8] focus:border-[#C9A24B] outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[#D4D7DE] font-bold block">القسم المعني:</label>
                    <select
                      value={newDepartment}
                      onChange={(e) => setNewDepartment(e.target.value as any)}
                      className="w-full p-3 rounded-xl bg-[#050506] border border-white/10 text-[#F5F6F8] outline-none cursor-pointer focus:border-[#C9A24B]"
                    >
                      <option value="الدعم الفني">الدعم الفني والتقني</option>
                      <option value="الحسابات والمدفوعات">الحسابات والمدفوعات</option>
                      <option value="التوصيات والإشارات">التوصيات والإشارات</option>
                      <option value="الشراكات والعقود">الشراكات والتسويق</option>
                      <option value="استفسارات عامة">استفسارات عامة</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[#D4D7DE] font-bold block">مستوى الأولوية المخصص:</label>
                    <input
                      type="text"
                      disabled
                      value={derivedPriority}
                      className="w-full p-3 rounded-xl bg-[#111115] border border-white/10 text-[#F5F6F8] font-bold outline-none cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[#D4D7DE] font-bold block">تفاصيل الاستفسار أو الوصف:</label>
                  <textarea
                    required
                    rows={5}
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="اشرح المشكلة بالتفصيل لمساعدتك بأسرع وقت ممكن..."
                    className="w-full p-3 rounded-xl bg-[#050506] border border-white/10 text-[#F5F6F8] focus:border-[#C9A24B] outline-none resize-none"
                  />
                </div>

                {/* File Attachment Upload Box */}
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <span className="text-[#D4D7DE] font-bold block">إرفاق صور أو ملفات توضيحية:</span>
                  <div className="p-4 rounded-xl bg-[#050506] border border-dashed border-white/15 text-center space-y-2">
                    <Upload className="w-6 h-6 text-[#D4D7DE] mx-auto" />
                    <p className="text-[11px] text-[#8A8F99]">
                      الملفات المسموح بها: <strong>PNG, JPG, JPEG, PDF, ZIP, TXT</strong> (الحد الأقصى: 10MB)
                    </p>
                    <label className="inline-block px-4 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-[#F5F6F8] font-bold text-xs cursor-pointer transition">
                      <span>اختيار ملفات للمرفقات</span>
                      <input
                        type="file"
                        multiple
                        accept=".png,.jpg,.jpeg,.pdf,.zip,.txt"
                        onChange={(e) => handleFileUpload(e, 'NEW')}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {uploadError && (
                    <p className="text-[#F5F6F8] text-xs font-bold bg-[#111115] border border-white/25 p-2 rounded-xl">{uploadError}</p>
                  )}

                  {/* Attachment List */}
                  {newAttachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {newAttachments.map((att) => (
                        <div key={att.id} className="px-3 py-1.5 rounded-xl bg-[#111115] border border-white/10 text-xs text-[#F5F6F8] flex items-center gap-2">
                          <Paperclip className="w-3.5 h-3.5 text-[#D4D7DE]" />
                          <span className="font-mono text-[11px]">{att.name}</span>
                          <button
                            type="button"
                            onClick={() => setNewAttachments(prev => prev.filter(a => a.id !== att.id))}
                            className="text-[#8A8F99] hover:text-[#F5F6F8]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    type="submit"
                    className="flex-1 py-3 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs transition cursor-pointer shadow-lg"
                  >
                    إرسال التذكرة فوراً
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCreatingTicket(false)}
                    className="px-5 py-3 rounded-xl bg-[#111115] border border-white/15 text-[#D4D7DE] font-bold text-xs hover:bg-[#17171D] cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            </div>
          ) : activeTicket ? (
            <div className="bg-[#0A0A0D] rounded-3xl p-6 border border-white/10 space-y-6 shadow-xl">
              
              {/* Ticket Top Header */}
              <div className="border-b border-white/10 pb-4 flex flex-wrap justify-between items-center gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-[#F5F6F8]">#{activeTicket.ticketNumber}</span>
                    <span className="text-xs text-[#8A8F99]">• القسم: {activeTicket.department}</span>
                  </div>
                  <h3 className="text-base font-black text-[#F5F6F8] mt-1">{activeTicket.subject}</h3>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`px-3 py-1 rounded-xl text-xs font-bold border ${
                      activeTicket.status === 'Answered' || activeTicket.status === 'تم الرد'
                        ? 'bg-[#111115] text-[#F5F6F8] border-[#C9A24B]/35'
                        : activeTicket.status === 'Resolved' || activeTicket.status === 'تم الحل'
                        ? 'bg-[#111115] text-[#F5F6F8] border-[#C9A24B]/45'
                        : activeTicket.status === 'Closed' || activeTicket.status === 'مغلقة'
                        ? 'bg-[#141418] text-[#8A8F99] border-white/10'
                        : 'bg-[#111115] text-[#D4D7DE] border-white/15'
                    }`}
                  >
                    {activeTicket.status}
                  </span>

                  {(activeTicket.status === 'Closed' || activeTicket.status === 'مغلقة' || activeTicket.status === 'Resolved') && (
                    <button
                      onClick={() => handleReopenTicket(activeTicket.id)}
                      className="px-3 py-1 rounded-xl bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8] text-xs font-bold hover:bg-[#17171D] cursor-pointer"
                    >
                      إعادة فتح التذكرة
                    </button>
                  )}
                </div>
              </div>

              {/* Chat Replies Thread */}
              <div className="space-y-4 max-h-[380px] overflow-y-auto pr-1">
                {activeTicket.replies?.map((rep) => (
                  <div
                    key={rep.id}
                    className={`p-4 rounded-2xl space-y-2 text-xs border ${
                      rep.isStaff
                        ? 'bg-[#111115] border-[#C9A24B]/35 mr-4 shadow-md'
                        : 'bg-[#050506] border-white/10 ml-4'
                    }`}
                  >
                    <div className="flex justify-between items-center border-b border-white/10 pb-1.5">
                      <span className={`font-bold flex items-center gap-1.5 ${rep.isStaff ? 'text-[#F5F6F8]' : 'text-[#F5F6F8]'}`}>
                        {rep.senderName} {rep.isStaff && <span className="text-[10px] text-[#D4D7DE]">(دعم VIP)</span>}
                      </span>
                      <span className="text-[10px] text-[#8A8F99] font-mono">
                        {new Date(rep.createdAt).toLocaleString('ar-SA')}
                      </span>
                    </div>

                    <p className="text-[#D4D7DE] leading-relaxed whitespace-pre-wrap">{rep.content}</p>

                    {/* Attachments if present */}
                    {rep.attachments && rep.attachments.length > 0 && (
                      <div className="pt-2 border-t border-white/10 flex flex-wrap gap-2">
                        {rep.attachments.map((att) => (
                          <div key={att.id} className="p-2 rounded-xl bg-[#050506] border border-white/10 text-[11px] flex items-center gap-2">
                            {att.type.includes('image') ? (
                              <button
                                onClick={() => setPreviewImage(att.dataUrl || att.url || '')}
                                className="text-[#D4D7DE] hover:text-[#F5F6F8] hover:underline flex items-center gap-1 font-bold cursor-pointer"
                              >
                                <ImageIcon className="w-3.5 h-3.5" />
                                <span>{att.name}</span>
                              </button>
                            ) : (
                              <a
                                href={att.dataUrl || att.url}
                                download={att.name}
                                className="text-[#D4D7DE] hover:text-[#F5F6F8] hover:underline flex items-center gap-1 font-bold"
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

              {/* Reply Input Form */}
              <form onSubmit={handleSendReply} className="space-y-3 pt-3 border-t border-white/10">
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={replyInput}
                    onChange={(e) => setReplyInput(e.target.value)}
                    placeholder="اكتب ردك أو استفسارك المباشر هنا..."
                    className="flex-1 p-3 rounded-xl bg-[#050506] border border-white/10 text-[#F5F6F8] text-xs outline-none focus:border-[#C9A24B]"
                  />
                  <button
                    type="submit"
                    className="px-5 py-3 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs transition cursor-pointer flex items-center gap-1.5"
                  >
                    <Send className="w-4 h-4" />
                    <span>إرسال</span>
                  </button>
                </div>

                <div className="flex justify-between items-center">
                  <label className="text-[11px] text-[#8A8F99] hover:text-[#F5F6F8] font-bold cursor-pointer flex items-center gap-1">
                    <Paperclip className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span>إرفاق ملف للرد</span>
                    <input
                      type="file"
                      multiple
                      accept=".png,.jpg,.jpeg,.pdf,.zip,.txt"
                      onChange={(e) => handleFileUpload(e, 'REPLY')}
                      className="hidden"
                    />
                  </label>

                  {replyAttachments.length > 0 && (
                    <span className="text-[11px] text-[#D4D7DE] font-bold">
                      تم تجهيز {replyAttachments.length} مرفق للإرسال
                    </span>
                  )}
                </div>
              </form>

            </div>
          ) : (
            <div className="bg-[#0A0A0D] rounded-3xl p-12 border border-white/10 text-center text-[#8A8F99] space-y-3">
              <Headphones className="w-10 h-10 text-[#8A8F99] mx-auto" />
              <p className="text-xs font-bold">اختر تذكرة من القائمة الجانبية أو انقر على زر "فتح تذكرة دعم جديدة".</p>
            </div>
          )}
        </div>

      </div>

      {/* Image Lightbox */}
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
