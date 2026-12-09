export interface TicketAttachment {
  id: string;
  name: string;
  size: number; // in bytes
  type: string; // mime type or extension
  dataUrl?: string;
  url?: string;
}

export type TicketStatus = 'Open' | 'Pending' | 'Answered' | 'Resolved' | 'Closed' | 'مفتوحة' | 'قيد الانتظار' | 'تم الرد' | 'تم الحل' | 'مغلقة';
export type TicketPriority = 'عادية' | 'عالية' | 'قصوى (VIP)' | 'عاجلة (VIP)' | 'Low' | 'Medium' | 'High' | 'VIP Royal';
export type TicketDepartment = 'الدعم الفني' | 'الحسابات والمدفوعات' | 'التوصيات والإشارات' | 'الشراكات والعقود' | 'استفسارات عامة';

export interface SupportReply {
  id: string;
  ticketId: string;
  senderName: string;
  senderRole: 'user' | 'agent' | 'admin' | string;
  isStaff: boolean;
  content: string;
  message?: string;
  createdAt: string;
  attachments?: TicketAttachment[];
}

export interface SupportTicket {
  id: string;
  ticketNumber: string; // GP-000001
  userId: string;
  userName: string;
  userEmail: string;
  membershipPlan: 'Royal VIP' | 'Gold' | 'Free' | string;
  subject: string;
  description: string;
  department: TicketDepartment | string;
  priority: TicketPriority | string;
  status: TicketStatus | string;
  createdAt: string;
  updatedAt: string;
  lastReplyAt: string;
  replyCount: number;
  attachments?: TicketAttachment[];
  replies: SupportReply[];
  messages: {
    id: string;
    sender: 'user' | 'support';
    senderName: string;
    content: string;
    timestamp: string;
    attachments?: TicketAttachment[];
  }[];
}
