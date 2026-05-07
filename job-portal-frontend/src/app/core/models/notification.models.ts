export interface Notification {
  id: string;
  message: string;
  type: NotificationType;
  targetUrl?: string;
  isRead: boolean;
  receivedAt: string; // ISO 8601
}

export type NotificationType = 'ApplicationUpdate' | 'JobApproved' | 'JobFlagged' | 'PaymentConfirmed' | 'General';
