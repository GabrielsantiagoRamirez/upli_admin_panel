import { PaymentChannelPreset, PaymentIntent } from './admin-payments.models';

export const PAYMENT_CHANNEL_OPTIONS: Array<{ value: PaymentChannelPreset; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'qr', label: 'QR comercio' },
  { value: 'nfc', label: 'NFC' },
  { value: 'kids', label: 'Kids' },
  { value: 'vakupli', label: 'Vakuply' },
  { value: 'secure_shipment', label: 'Envío seguro' },
];

export function paymentChannelLabel(item: PaymentIntent): string {
  const ref = String(item.externalReference ?? '').toLowerCase();
  const type = String(item.type ?? '').toLowerCase();
  if (type === 'secure_shipment' || type === '13') return 'Envío seguro';
  if (ref.includes('merchant-qr')) return 'QR';
  if (ref.includes('vakupli')) return 'Vakuply';
  if (ref.includes('kids-') || item.receipt?.recipientChildProfileId) return 'Kids';
  if (ref.includes('nfc') || ref.includes('ciervo-nfc')) return 'NFC';
  if (ref.includes('wallet-recharge')) return 'Wallet';
  if (ref.includes('delivery-order')) return 'Delivery';
  if (ref.includes('ciervo-pin')) return 'PIN';
  return item.type ? String(item.type) : '-';
}

export function matchesPaymentChannel(item: PaymentIntent, preset: PaymentChannelPreset): boolean {
  if (preset === 'all') return true;
  const ref = String(item.externalReference ?? '').toLowerCase();
  const receipt = item.receipt;
  switch (preset) {
    case 'qr':
      return ref.includes('merchant-qr');
    case 'nfc':
      return ref.includes('nfc') || ref.includes('ciervo-nfc');
    case 'kids':
      return ref.includes('kids-') || !!receipt?.recipientChildProfileId;
    case 'vakupli':
      return ref.includes('vakupli');
    case 'secure_shipment': {
      const type = String(item.type ?? '').toLowerCase();
      return type === 'secure_shipment' || type === '13'
        || String(item.description ?? '').toLowerCase().includes('envío seguro');
    }
    default:
      return true;
  }
}

export function exportPaymentsCsv(items: PaymentIntent[], filename = 'pagos-ciervo.csv'): void {
  const headers = ['paymentIntentId', 'type', 'channel', 'amount', 'currency', 'status', 'businessId', 'userId', 'externalReference', 'providerPaymentId', 'paidAt'];
  const rows = items.map(item => [
    item.paymentIntentId ?? item.id ?? '',
    item.type ?? '',
    paymentChannelLabel(item),
    item.amount ?? '',
    item.currency ?? '',
    item.status ?? '',
    item.businessId ?? '',
    item.userId ?? '',
    item.externalReference ?? '',
    item.providerPaymentId ?? '',
    item.paidAt ?? item.createdAt ?? '',
  ]);
  const csv = [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}
