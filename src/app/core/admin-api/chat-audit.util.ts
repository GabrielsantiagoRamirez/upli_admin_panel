import { FinancialAuditLog } from './admin-financial.models';

const CHAT_EVENT_TYPES = new Set([
  'chat_pay_p2p',
  'chat_pay_business',
  'chat_gift_sent',
  'chat_payment',
  'chat_commerce_search',
  'payment_request_pay_for_me',
  'wallet_recharge_by_ciervo_id',
  'vakupli_contribution_paid',
  'vakupli_settlement',
]);

export function isChatFinancialEvent(eventType?: string | null): boolean {
  if (!eventType) return false;
  const key = eventType.toLowerCase();
  return CHAT_EVENT_TYPES.has(key) || key.startsWith('chat_pay') || key.startsWith('chat_');
}

export function extractChatConversationId(log: FinancialAuditLog): number | null {
  const direct = log.conversationId;
  if (direct != null && direct !== '' && direct !== '-') {
    const n = Number(direct);
    if (Number.isFinite(n) && n > 0) return n;
  }
  const raw = log.metadataJson;
  if (!raw) return null;
  try {
    const meta = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const id = meta?.chatConversationId ?? meta?.conversationId;
    const n = Number(id);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    const match = String(raw).match(/chatConversationId[=:](\d+)/i);
    return match ? Number(match[1]) : null;
  }
}

export function extractPaymentIntentId(log: FinancialAuditLog): number | null {
  const n = Number(log.paymentIntentId);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function extractPaymentReceiptId(log: FinancialAuditLog): number | null {
  const n = Number(log.paymentReceiptId);
  return Number.isFinite(n) && n > 0 ? n : null;
}
