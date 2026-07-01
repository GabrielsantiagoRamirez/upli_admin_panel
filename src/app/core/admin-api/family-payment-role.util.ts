import { AdminSession } from './admin-auth.models';
import { FamilyPaymentAdminRole } from './admin-family-payments.models';

export function resolveFamilyPaymentRole(session: AdminSession | null, isSuperAdmin: boolean): FamilyPaymentAdminRole {
  if (isSuperAdmin) return 'SuperAdmin';
  const roleName = String(session?.roleName ?? session?.role ?? '').toLowerCase();
  if (roleName.includes('finance') || roleName.includes('finanz')) return 'Finance';
  if (roleName.includes('audit') || roleName.includes('auditor')) return 'Auditor';
  if (roleName.includes('support') || roleName.includes('soporte')) return 'Support';
  return 'Support';
}

export function canAccessFamilyPaymentsModule(role: FamilyPaymentAdminRole): boolean {
  return ['SuperAdmin', 'Finance', 'Support', 'Auditor'].includes(role);
}

export function canViewFamilyPaymentStats(role: FamilyPaymentAdminRole): boolean {
  return role === 'SuperAdmin' || role === 'Finance';
}

export function canExportFamilyPayments(role: FamilyPaymentAdminRole): boolean {
  return role === 'SuperAdmin' || role === 'Finance' || role === 'Auditor';
}

export function canViewFamilyPaymentAuditIp(role: FamilyPaymentAdminRole): boolean {
  return role === 'SuperAdmin' || role === 'Finance' || role === 'Auditor';
}

export function canViewFamilyPaymentPayload(role: FamilyPaymentAdminRole): boolean {
  return role !== 'Support';
}

export function maskSensitiveValue(role: FamilyPaymentAdminRole, value: string | null | undefined, visible = false): string {
  if (!value) return '-';
  if (visible || role === 'SuperAdmin' || role === 'Finance') return value;
  if (value.length <= 4) return '••••';
  return `${value.slice(0, 2)}••••${value.slice(-2)}`;
}
