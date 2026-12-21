import { ModuleRecord } from './non-financial-modules.service';
import { QrStandardResponse } from './admin-qr.models';

export function extractTokenFromRaw(raw: string): string {
  const trimmed = raw.trim();
  const payMatch = trimmed.match(/ciervo:\/\/pay\/qr\/([^/?#\s]+)/i);
  if (payMatch?.[1]) return payMatch[1];
  const qrMatch = trimmed.match(/ciervo:\/\/qr\/([^/?#\s]+)/i);
  if (qrMatch?.[1]) return qrMatch[1];
  return trimmed;
}

export function buildQrScanPayload(raw: string, extras: ModuleRecord = {}): ModuleRecord {
  const trimmed = raw.trim();
  const token = extractTokenFromRaw(trimmed);
  return {
    raw: trimmed,
    token,
    qrCode: trimmed,
    qrToken: token,
    publicCode: trimmed,
    code: trimmed,
    value: trimmed,
    ...extras,
  };
}

export function extractQrPayloadFromRecord(data: ModuleRecord | QrStandardResponse | null | undefined): string {
  if (!data) return '';
  const directKeys = ['qrPayload', 'QrPayload', 'payQrPayload', 'paymentQrPayload', 'merchantQrPayload', 'payloadUri'];
  for (const key of directKeys) {
    const value = data[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  const token = data['qrToken'] ?? data['token'] ?? data['Token'];
  if (typeof token === 'string' && token.trim()) {
    const trimmed = token.trim();
    if (trimmed.startsWith('ciervo://')) return trimmed;
    return `ciervo://qr/${trimmed}`;
  }
  return '';
}
