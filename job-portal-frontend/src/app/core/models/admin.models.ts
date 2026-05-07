import { UserRole } from './auth.models';

export interface AdminUser {
  id: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
  isDeleted: boolean;
  createdAt: string; // backend returns createdAt, not registeredAt
}

export interface AuditLog {
  id: string;
  action: string;
  adminId: string;       // backend field name
  performedBy?: string;  // optional alias for display
  targetType?: string;
  targetId?: string;
  details?: string;
  createdAt: string;
}

export interface RevenueReportItem {
  date: string;        // ISO 8601 date
  totalAmount: number; // backend returns totalAmount, not revenue
  count: number;
}

export interface AdminStats {
  totalUsers: number;
  totalJobs: number;
  totalApplications: number;
  totalRevenue: number;
}

export interface UserListParams {
  role?: UserRole;
  search?: string;
  page?: number;
  limit?: number;
}

export interface AuditLogParams {
  adminId?: string;
  action?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}
