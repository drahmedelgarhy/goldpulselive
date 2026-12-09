import { SupportTicket, SupportReply, TicketAttachment, TicketPriority, TicketStatus, TicketDepartment } from '../types/support';
import { adminService } from './adminService';
import { authService } from './authService';

const STORAGE_KEY = 'goldpulse_support_tickets_v3';

// Clean production support tickets list
const SEED_TICKETS: SupportTicket[] = [];

type Listener = () => void;
const listeners: Set<Listener> = new Set();

function getStoredTickets(): SupportTicket[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Error reading support tickets from localStorage:', e);
  }
  return [];
}

function saveTickets(tickets: SupportTicket[]) {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
    } catch (e) {
      console.error('Failed to save tickets to localStorage:', e);
    }
  }
  listeners.forEach((fn) => fn());
}

function normalizeTicketShape(ticket: any): SupportTicket {
  const replies: SupportReply[] = Array.isArray(ticket?.replies) ? ticket.replies : [];
  const messages =
    Array.isArray(ticket?.messages) && ticket.messages.length > 0
      ? ticket.messages
      : replies.map((r) => ({
          id: r.id,
          sender: r.isStaff ? 'support' : 'user',
          senderName: r.senderName,
          content: r.content,
          timestamp: r.createdAt,
          attachments: r.attachments,
        }));

  return {
    ...ticket,
    replies,
    messages,
    replyCount: typeof ticket?.replyCount === 'number' ? ticket.replyCount : replies.length,
    attachments: Array.isArray(ticket?.attachments) ? ticket.attachments : [],
  };
}

export const supportService = {
  subscribe(fn: Listener): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  async syncFromServer(): Promise<SupportTicket[]> {
    try {
      const headers = { ...authService.getAuthHeaders() };
      if (!headers.Authorization) {
        return getStoredTickets();
      }
      const res = await fetch('/api/support/tickets', { headers });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.tickets)) {
          const serverTickets = data.tickets.map(normalizeTicketShape);
          const local = getStoredTickets();
          const byNum = new Map<string, SupportTicket>();
          local.forEach((t) => {
            if (t?.ticketNumber) byNum.set(t.ticketNumber, normalizeTicketShape(t));
          });
          serverTickets.forEach((t: SupportTicket) => {
            if (t?.ticketNumber) byNum.set(t.ticketNumber, t);
          });
          const merged = Array.from(byNum.values()).sort(
            (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
          );
          saveTickets(merged);
          return merged;
        }
      }
    } catch (err) {
      console.warn('Support tickets sync failed:', err);
    }
    return getStoredTickets();
  },

  getTickets(): SupportTicket[] {
    return getStoredTickets();
  },

  getUserTickets(userIdOrEmail: string): SupportTicket[] {
    const all = this.getTickets() || [];
    const query = (userIdOrEmail || '').toLowerCase().trim();
    return all.filter(
      (t) => t && ((t.userId || '').toLowerCase() === query || (t.userEmail || '').toLowerCase() === query)
    );
  },

  getOpenTicketsCount(): number {
    const all = this.getTickets() || [];
    return all.filter((t) => t && (t.status === 'Open' || t.status === 'Pending' || t.status === 'مفتوحة' || t.status === 'قيد الانتظار')).length;
  },

  getPriorityForMembership(membershipPlan: string): TicketPriority {
    const plan = (membershipPlan || '').toLowerCase();
    if (plan.includes('royal') || plan.includes('vip') || plan.includes('ملكية')) {
      return 'عاجلة (VIP)';
    }
    if (plan.includes('gold') || plan.includes('ذهبية')) {
      return 'عالية';
    }
    return 'عادية';
  },

  validateAttachment(file: File): { valid: boolean; error?: string } {
    const allowedTypes = [
      'image/png',
      'image/jpg',
      'image/jpeg',
      'application/pdf',
      'application/zip',
      'application/x-zip-compressed',
      'text/plain',
    ];
    const allowedExts = ['png', 'jpg', 'jpeg', 'pdf', 'zip', 'txt'];
    const ext = file.name.split('.').pop()?.toLowerCase() || '';

    if (!allowedTypes.includes(file.type) && !allowedExts.includes(ext)) {
      return {
        valid: false,
        error: `نوع الملف غير مدعوم (.${ext}). يرجى رفع ملف من الأنوع التالية: PNG, JPG, JPEG, PDF, ZIP, TXT.`,
      };
    }

    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      return {
        valid: false,
        error: `حجم الملف (${(file.size / (1024 * 1024)).toFixed(1)}MB) يتجاوز الحد الأقصى المسموح به (10MB).`,
      };
    }

    return { valid: true };
  },

  async fileToAttachment(file: File): Promise<TicketAttachment> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve({
          id: `att_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          name: file.name,
          size: file.size,
          type: file.type || file.name.split('.').pop() || 'file',
          dataUrl: reader.result as string,
          url: reader.result as string,
        });
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  },

  createTicket(params: {
    userId?: string;
    userName: string;
    userEmail: string;
    membershipPlan?: string;
    subject: string;
    department: TicketDepartment | string;
    description: string;
    attachments?: TicketAttachment[];
  }): SupportTicket {
    const all = getStoredTickets();

    // Auto Ticket Number: GP-000101, etc.
    const lastNum = all.reduce((max, t) => {
      const numMatch = t.ticketNumber?.match(/GP-(\d+)/);
      if (numMatch) {
        const n = parseInt(numMatch[1], 10);
        return n > max ? n : max;
      }
      return max;
    }, 100);

    const newTicketNum = `GP-${String(lastNum + 1).padStart(6, '0')}`;
    const newId = `tkt_${Date.now()}`;
    const userPlan = params.membershipPlan || 'Free';
    const autoPriority = this.getPriorityForMembership(userPlan);
    const nowIso = new Date().toISOString();

    const initialReply: SupportReply = {
      id: `rep_${Date.now()}`,
      ticketId: newId,
      senderName: params.userName,
      senderRole: 'user',
      isStaff: false,
      content: params.description,
      createdAt: nowIso,
      attachments: params.attachments,
    };

    const newTicket: SupportTicket = {
      id: newId,
      ticketNumber: newTicketNum,
      userId: params.userId || `usr_${Date.now()}`,
      userName: params.userName,
      userEmail: params.userEmail,
      membershipPlan: userPlan,
      subject: params.subject,
      description: params.description,
      department: params.department,
      priority: autoPriority,
      status: 'Open',
      createdAt: nowIso,
      updatedAt: nowIso,
      lastReplyAt: nowIso,
      replyCount: 1,
      attachments: params.attachments || [],
      replies: [initialReply],
      messages: [
        {
          id: `m_${Date.now()}`,
          sender: 'user',
          senderName: params.userName,
          content: params.description,
          timestamp: nowIso,
          attachments: params.attachments,
        },
      ],
    };

    const updated = [newTicket, ...all];
    saveTickets(updated);

    // Notify Admin Panel
    adminService.addAdminNotification({
      title: `تذكرة دعم جديدة #${newTicketNum}`,
      message: `${params.userName} (${userPlan}) - ${params.subject}`,
      type: 'user',
      relatedLink: 'support-tickets',
    });

    // Audit log
    adminService.logSystemActivity(
      'إنشاء تذكرة دعم',
      'Support Tickets',
      `تذكرة جديدة #${newTicketNum} من العميل ${params.userName} (${params.userEmail})`,
      '127.0.0.1'
    );

    // Sync and persist ticket on the server
    const headers = {
      'Content-Type': 'application/json',
      ...authService.getAuthHeaders(),
    };
    fetch('/api/support/tickets', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ticketNumber: newTicketNum,
        subject: params.subject,
        department: params.department,
        description: params.description,
        attachments: params.attachments || [],
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data.ticket) {
          const normalized = normalizeTicketShape(data.ticket);
          const current = getStoredTickets();
          const replaced = [
            normalized,
            ...current.filter((t) => t.id !== newId && t.ticketNumber !== normalized.ticketNumber),
          ];
          saveTickets(replaced);
        }
      })
      .catch(() => {
        // Fallback email dispatch endpoint
        fetch('/api/support/tickets/create', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            id: newId,
            ticketNumber: newTicketNum,
            userName: params.userName,
            userEmail: params.userEmail,
            membershipPlan: userPlan,
            subject: params.subject,
            priority: autoPriority,
            department: params.department,
            description: params.description,
            attachments: params.attachments || [],
          }),
        }).catch((err) => console.warn('Support ticket dispatch warning:', err));
      });

    return newTicket;
  },

  addReply(
    ticketId: string,
    content: string,
    senderName: string,
    isStaff: boolean = false,
    attachments?: TicketAttachment[]
  ): SupportReply | null {
    const all = getStoredTickets();
    const ticket = all.find((t) => t.id === ticketId || t.ticketNumber === ticketId);
    if (!ticket) return null;

    const nowIso = new Date().toISOString();
    const reply: SupportReply = {
      id: `rep_${Date.now()}`,
      ticketId: ticket.id,
      senderName,
      senderRole: isStaff ? 'admin' : 'user',
      isStaff,
      content,
      createdAt: nowIso,
      attachments,
    };

    if (!ticket.replies) ticket.replies = [];
    ticket.replies.push(reply);

    ticket.messages.push({
      id: `m_${Date.now()}`,
      sender: isStaff ? 'support' : 'user',
      senderName,
      content,
      timestamp: nowIso,
      attachments,
    });

    ticket.replyCount = (ticket.replyCount || 0) + 1;
    ticket.updatedAt = nowIso;
    ticket.lastReplyAt = nowIso;

    // Automatically adjust ticket status
    if (isStaff) {
      ticket.status = 'Answered'; // تم الرد
    } else {
      ticket.status = 'Pending'; // قيد الانتظار
    }

    saveTickets(all);

    // Trigger server persistence & notifications
    const authHeaders = {
      'Content-Type': 'application/json',
      ...authService.getAuthHeaders(),
    };
    fetch('/api/support/tickets/reply', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        ticketId: ticket.id,
        ticketNumber: ticket.ticketNumber,
        userName: ticket.userName,
        userEmail: ticket.userEmail,
        adminName: isStaff ? senderName : undefined,
        replyContent: content,
        isStaff,
        attachments,
      }),
    }).catch((err) => console.warn('Support ticket reply sync warning:', err));

    if (isStaff) {
      // Log staff action
      adminService.logSystemActivity(
        'الرد على تذكرة دعم',
        'Support Tickets',
        `تم الرد على التذكرة #${ticket.ticketNumber} بواسطة ${senderName}`,
        '127.0.0.1'
      );
    } else {
      // User replied, notify admin
      adminService.addAdminNotification({
        title: `رد جديد من العميل #${ticket.ticketNumber}`,
        message: `${senderName}: ${content.substring(0, 50)}...`,
        type: 'user',
        relatedLink: 'support-tickets',
      });
    }

    return reply;
  },

  updateTicketStatus(
    ticketId: string,
    newStatus: TicketStatus,
    adminStaffName?: string
  ): SupportTicket | null {
    const all = getStoredTickets();
    const ticket = all.find((t) => t.id === ticketId || t.ticketNumber === ticketId);
    if (!ticket) return null;

    ticket.status = newStatus;
    ticket.updatedAt = new Date().toISOString();
    saveTickets(all);

    adminService.logSystemActivity(
      'تغيير حالة تذكرة دعم',
      'Support Tickets',
      `تحديث حالة التذكرة #${ticket.ticketNumber} إلى (${newStatus}) بواسطة ${adminStaffName || 'الإدارة'}`,
      '127.0.0.1'
    );

    // Persist status update on server (+ send closure email if closed/resolved)
    fetch('/api/support/tickets/status', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authService.getAuthHeaders(),
      },
      body: JSON.stringify({
        ticketId: ticket.id,
        ticketNumber: ticket.ticketNumber,
        userName: ticket.userName,
        userEmail: ticket.userEmail,
        status: newStatus,
      }),
    }).catch((err) => console.warn('Support ticket status sync warning:', err));

    return ticket;
  },

  updateTicketPriority(
    ticketId: string,
    newPriority: TicketPriority,
    adminStaffName?: string
  ): SupportTicket | null {
    const all = getStoredTickets();
    const ticket = all.find((t) => t.id === ticketId || t.ticketNumber === ticketId);
    if (!ticket) return null;

    ticket.priority = newPriority;
    ticket.updatedAt = new Date().toISOString();
    saveTickets(all);

    adminService.logSystemActivity(
      'تعديل أولوية تذكرة دعم',
      'Support Tickets',
      `تعديل أولوية التذكرة #${ticket.ticketNumber} إلى (${newPriority})`,
      '127.0.0.1'
    );

    return ticket;
  },
};
