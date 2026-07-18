export interface OwnerDashboardSummary {
  totalBookingsToday?: number;
  pendingBookings?: number;
  confirmedBookings?: number;
  totalRevenueToday?: number;
  totalRevenueMonth?: number;
  activeEvents?: number;
  pendingOrders?: number;
  unreadChats?: number;
  pendingPayments?: number;
  currency?: string;
  [key: string]: unknown;
}

export interface DashboardActivityItem {
  id?: string | number;
  type?: string;
  title?: string;
  description?: string;
  entityId?: number | string;
  entityType?: string;
  createdAt?: string;
  actorName?: string;
  [key: string]: unknown;
}

export interface DashboardEventItem {
  id?: number | string;
  name?: string;
  startDate?: string;
  status?: string;
  ticketsSold?: number;
  capacity?: number;
  revenue?: number;
  [key: string]: unknown;
}

export interface DashboardVakupliItem {
  id?: number | string;
  name?: string;
  status?: string;
  amount?: number;
  [key: string]: unknown;
}

export interface StaffDashboardTaskCounts {
  pendingBookings?: number;
  ordersToPrepare?: number;
  unreadChats?: number;
  paymentsToday?: number;
}

export interface StaffDashboardQuickLink {
  label?: string;
  path?: string;
  count?: number;
}

export interface StaffDashboardSummary {
  businessId?: number | string;
  businessName?: string;
  todayTasks?: StaffDashboardTaskCounts;
  permissions?: string[];
  quickLinks?: StaffDashboardQuickLink[];
}

export type DashboardSummary = OwnerDashboardSummary;

export interface SuperAdminDashboardSummary {
  totalBusinesses?: number;
  activeBusinesses?: number;
  approvedBusinesses?: number;
  pendingBusinesses?: number;
  totalOwners?: number;
  activeOwners?: number;
  totalStaff?: number;
  totalClients?: number;
  businessesWithoutOwnerCount?: number;
  businessesWithoutOwner?: unknown[];
  recentOwners?: unknown[];
  recentStaff?: unknown[];
  recentAuditLogs?: unknown[];
  staffCreatedByOwners?: unknown[];
  latestAuditLogs?: unknown[];
  auditLogs?: unknown[];
  [key: string]: unknown;
}

export interface AdminEnterpriseModuleMetric {
  module: string;
  total: number;
  active: number;
  pending: number;
  failed: number;
}

export interface AdminEnterpriseOutboxMetric {
  pending: number;
  processing: number;
  processed: number;
  deadLetter: number;
}

export interface AdminEnterpriseAuditItem {
  id: number;
  actorUserId?: number | null;
  actorRoleId?: number | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  createdAt: string;
}

export interface AdminEnterpriseDashboard {
  generatedAt: string;
  modules: AdminEnterpriseModuleMetric[];
  outbox: AdminEnterpriseOutboxMetric;
  audit: import('./api-response.models').PagedResponse<AdminEnterpriseAuditItem>;
}
