export interface DashboardSummary {
  [key: string]: unknown;
}

export interface DashboardActivityItem {
  [key: string]: unknown;
}

export interface DashboardEventItem {
  [key: string]: unknown;
}

export interface DashboardVakupliItem {
  [key: string]: unknown;
}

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
