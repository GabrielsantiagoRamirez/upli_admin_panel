import {
  FamilyPaymentApprovalRow,
  FamilyPaymentAuditRow,
  FamilyPaymentCardRow,
  FamilyPaymentExportFormat,
  FamilyPaymentRow,
} from './admin-family-payments.models';
import { familyPaymentFundSourceLabel, maskCardLast4 } from './family-payment-status.util';

type ExportTab = 'cards' | 'payments' | 'approvals' | 'audit';

export function exportFamilyPaymentsClient(
  tab: ExportTab,
  format: FamilyPaymentExportFormat,
  cards: FamilyPaymentCardRow[],
  payments: FamilyPaymentRow[],
  approvals: FamilyPaymentApprovalRow[],
  audit: FamilyPaymentAuditRow[],
  filenameBase = 'family-payments'
): void {
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `${filenameBase}-${tab}-${stamp}`;
  if (format === 'pdf') {
    exportPdf(tab, cards, payments, approvals, audit, filename);
    return;
  }
  const rows = tabRows(tab, cards, payments, approvals, audit);
  const csv = toCsv(rows.headers, rows.data);
  const mime = format === 'xlsx'
    ? 'application/vnd.ms-excel;charset=utf-8;'
    : 'text/csv;charset=utf-8;';
  const ext = format === 'xlsx' ? 'xls' : 'csv';
  downloadBlob(new Blob([csv], { type: mime }), `${filename}.${ext}`);
}

function tabRows(
  tab: ExportTab,
  cards: FamilyPaymentCardRow[],
  payments: FamilyPaymentRow[],
  approvals: FamilyPaymentApprovalRow[],
  audit: FamilyPaymentAuditRow[]
): { headers: string[]; data: unknown[][] } {
  switch (tab) {
    case 'cards':
      return {
        headers: ['cardId', 'tutorUserId', 'brand', 'last4', 'status', 'isFrozen', 'createdAt'],
        data: cards.map(row => [
          row.cardId ?? row.id,
          row.guardianUserId ?? row.tutorUserId,
          row.brand,
          maskCardLast4(row.last4),
          row.status,
          row.isFrozen ? 'Sí' : 'No',
          row.createdAt,
        ]),
      };
    case 'payments':
      return {
        headers: ['paymentId', 'kidId', 'tutorUserId', 'merchantName', 'amount', 'currency', 'status', 'source', 'createdAt'],
        data: payments.map(row => [
          row.paymentId ?? row.id,
          row.kidId ?? row.childProfileId,
          row.guardianUserId ?? row.tutorUserId,
          row.merchantName,
          row.amount,
          row.currency,
          row.status,
          familyPaymentFundSourceLabel(row.fundSource ?? row.source),
          row.createdAt,
        ]),
      };
    case 'approvals':
      return {
        headers: ['approvalId', 'paymentId', 'kidId', 'tutorUserId', 'amount', 'currency', 'status', 'expiresAt'],
        data: approvals.map(row => [
          row.approvalId ?? row.id,
          row.paymentId,
          row.kidId ?? row.childProfileId,
          row.guardianUserId ?? row.tutorUserId,
          row.amount,
          row.currency,
          row.status,
          row.expiresAt,
        ]),
      };
    default:
      return {
        headers: ['id', 'userId', 'action', 'ip', 'createdAt', 'result'],
        data: audit.map(row => [
          row.id,
          row.userId ?? row.guardianUserId,
          row.action ?? row.eventType,
          row.ipAddress ?? '-',
          row.createdAt,
          row.result ?? row.status,
        ]),
      };
  }
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers, ...rows].map(row =>
    row.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
  );
  return lines.join('\n');
}

function exportPdf(
  tab: ExportTab,
  cards: FamilyPaymentCardRow[],
  payments: FamilyPaymentRow[],
  approvals: FamilyPaymentApprovalRow[],
  audit: FamilyPaymentAuditRow[],
  filename: string
): void {
  const rows = tabRows(tab, cards, payments, approvals, audit);
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Family Payments</title>
    <style>body{font-family:Arial,sans-serif;padding:24px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:6px;font-size:12px}th{background:#f4f4f4}</style>
    </head><body><h1>Family Payments — ${tab}</h1><table><thead><tr>${rows.headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.data.map(r => `<tr>${r.map(c => `<td>${String(c ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></body></html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank');
  if (win) {
    win.onload = () => {
      win.print();
      URL.revokeObjectURL(url);
    };
    return;
  }
  downloadBlob(blob, `${filename}.html`);
}

function downloadBlob(blob: Blob, filename: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

export async function exportFamilyPaymentsFromApi(
  blob: Blob,
  format: FamilyPaymentExportFormat,
  filenameBase = 'family-payments-export'
): Promise<void> {
  const ext = format === 'pdf' ? 'pdf' : format === 'xlsx' ? 'xlsx' : 'csv';
  downloadBlob(blob, `${filenameBase}.${ext}`);
}
