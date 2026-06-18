export interface AuditLog {
  id?: number | string;
  actorId?: number | string;
  actorName?: string;
  action?: string;
  entity?: string;
  entityId?: number | string;
  createdAt?: string;
  date?: string;
  details?: unknown;
  before?: unknown;
  after?: unknown;
  ipAddress?: string;
  userAgent?: string;
  [key: string]: unknown;
}

export interface AuditLogFilters {
  actor?: string;
  action?: string;
  entity?: string;
  from?: string;
  to?: string;
}
