import { BookingReceipt, ChatMessage } from './admin-chat.models';

export type ChatMessageDisplayKind = 'text' | 'booking' | 'payment' | 'gift' | 'share' | 'location' | 'media' | 'system';

export interface ShareMetadata {
  shareKind?: string;
  eventId?: number;
  businessId?: number;
  paymentReceiptId?: number;
  paymentIntentId?: number;
  contactCiervoUserCode?: string;
  title?: string;
  deepLink?: string;
}

export interface PaymentMetadata {
  paymentIntentId?: number;
  paymentReceiptId?: number;
  amount?: number;
  currency?: string;
  targetUserId?: number;
  businessId?: number;
}

export interface GiftMetadata {
  giftType?: string;
  amount?: number;
  currency?: string;
  paymentReceiptId?: number;
}

export interface ParsedChatMessage {
  kind: ChatMessageDisplayKind;
  typeLabel: string;
  typeClass: string;
  body: string | null;
  booking?: BookingReceipt | null;
  share?: ShareMetadata | null;
  payment?: PaymentMetadata | null;
  gift?: GiftMetadata | null;
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
  mapsUrl?: string | null;
  attachmentUrl?: string | null;
}

const TYPE_LABELS: Record<string, string> = {
  Text: 'Texto',
  Image: 'Imagen',
  File: 'Archivo',
  System: 'Sistema',
  Location: 'Ubicación',
  Share: 'Compartir',
  Payment: 'Pago',
  Gift: 'Regalo',
};

const TYPE_CLASSES: Record<string, string> = {
  Text: 'msg-text',
  Image: 'msg-image',
  File: 'msg-file',
  System: 'msg-system',
  Location: 'msg-location',
  Share: 'msg-share',
  Payment: 'msg-payment',
  Gift: 'msg-gift',
};

function parseJson<T>(raw?: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function num(value: unknown): number | undefined {
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

export function chatMessageTypeLabel(type?: string | null): string {
  return TYPE_LABELS[String(type ?? '')] ?? String(type ?? 'Mensaje');
}

export function chatMessageTypeClass(type?: string | null): string {
  return TYPE_CLASSES[String(type ?? '')] ?? 'msg-unknown';
}

export function parseChatMessage(message: ChatMessage): ParsedChatMessage {
  const messageType = String(message.messageType ?? 'Text');
  const meta = parseJson<Record<string, unknown>>(message.metadataJson);
  const base: ParsedChatMessage = {
    kind: 'text',
    typeLabel: chatMessageTypeLabel(messageType),
    typeClass: chatMessageTypeClass(messageType),
    body: message.body,
    attachmentUrl: message.attachmentUrl,
  };

  if (messageType === 'System' && meta) {
    const bookingMeta = meta as { type?: string; booking?: BookingReceipt };
    if (bookingMeta.type === 'booking_receipt' && bookingMeta.booking) {
      return { ...base, kind: 'booking', booking: bookingMeta.booking };
    }
    return { ...base, kind: 'system' };
  }

  if (messageType === 'Location' || meta?.['latitude'] != null) {
    const lat = num(message['latitude' as keyof ChatMessage] ?? meta?.['latitude']);
    const lng = num(message['longitude' as keyof ChatMessage] ?? meta?.['longitude']);
    return {
      ...base,
      kind: 'location',
      latitude: lat,
      longitude: lng,
      address: String(meta?.['address'] ?? meta?.['label'] ?? message['address' as keyof ChatMessage] ?? ''),
      mapsUrl: lat != null && lng != null
        ? String(message['mapsUrl' as keyof ChatMessage] ?? `https://maps.google.com/?q=${lat},${lng}`)
        : null,
    };
  }

  if (messageType === 'Share') {
    const share = meta as ShareMetadata | null;
    return { ...base, kind: 'share', share, body: message.body ?? share?.title ?? null };
  }

  if (messageType === 'Payment') {
    const payment: PaymentMetadata = {
      paymentIntentId: num(meta?.['paymentIntentId'] ?? meta?.['intentId']),
      paymentReceiptId: num(meta?.['paymentReceiptId'] ?? meta?.['receiptId']),
      amount: num(meta?.['amount']),
      currency: meta?.['currency'] != null ? String(meta['currency']) : undefined,
      targetUserId: num(meta?.['targetUserId']),
      businessId: num(meta?.['businessId']),
    };
    return { ...base, kind: 'payment', payment, body: message.body ?? 'Pago en chat' };
  }

  if (messageType === 'Gift') {
    const gift: GiftMetadata = {
      giftType: meta?.['giftType'] != null ? String(meta['giftType']) : undefined,
      amount: num(meta?.['amount']),
      currency: meta?.['currency'] != null ? String(meta['currency']) : undefined,
      paymentReceiptId: num(meta?.['paymentReceiptId'] ?? meta?.['receiptId']),
    };
    return { ...base, kind: 'gift', gift, body: message.body ?? 'Regalo enviado' };
  }

  if (messageType === 'Image' || messageType === 'File') {
    return { ...base, kind: 'media' };
  }

  return base;
}

export function extractPaymentLinks(parsed: ParsedChatMessage): { paymentIntentId?: number; paymentReceiptId?: number } {
  return {
    paymentIntentId: parsed.payment?.paymentIntentId ?? parsed.share?.paymentIntentId,
    paymentReceiptId: parsed.payment?.paymentReceiptId ?? parsed.share?.paymentReceiptId ?? parsed.gift?.paymentReceiptId,
  };
}
