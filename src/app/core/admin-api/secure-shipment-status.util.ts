const STATUS_LABELS: Record<number, string> = {
  1: 'Creado',
  2: 'Pendiente aceptación',
  3: 'Rechazado',
  4: 'Aceptado',
  5: 'Fondos retenidos',
  6: 'PINs generados',
  7: 'Recogido',
  8: 'En tránsito',
  9: 'Centro logístico',
  10: 'En reparto',
  11: 'Llegó destino',
  12: 'PIN emisor OK',
  13: 'PIN receptor OK',
  14: 'Entrega confirmada',
  15: 'Pago liberado',
  16: 'Completado',
  17: 'Cancelado',
  18: 'Expirado',
  19: 'En disputa',
  20: 'Reembolsado',
  21: 'Fallido',
};

const STATUS_CSS: Record<number, string> = {
  1: 'status-pending',
  2: 'status-pending',
  3: 'status-rejected',
  4: 'status-processing',
  5: 'status-processing',
  6: 'status-processing',
  7: 'status-processing',
  8: 'status-processing',
  9: 'status-processing',
  10: 'status-processing',
  11: 'status-processing',
  12: 'status-processing',
  13: 'status-processing',
  14: 'status-approved',
  15: 'status-approved',
  16: 'status-approved',
  17: 'status-cancelled',
  18: 'status-expired',
  19: 'status-rejected',
  20: 'status-cancelled',
  21: 'status-rejected',
};

const DISPUTE_LABELS: Record<number, string> = {
  1: 'Abierta',
  2: 'Resuelta',
  3: 'Reembolsada',
  4: 'Liberada',
};

export const SECURE_SHIPMENT_STATUS_OPTIONS = Object.entries(STATUS_LABELS).map(([value, label]) => ({
  value: Number(value),
  label,
}));

export function secureShipmentStatusLabel(status: number | undefined | null, fallback?: string): string {
  if (status == null) return fallback ?? '-';
  return STATUS_LABELS[status] ?? fallback ?? String(status);
}

export function secureShipmentStatusClass(status: number | undefined | null): string {
  if (status == null) return 'status-unknown';
  return STATUS_CSS[status] ?? 'status-unknown';
}

export function secureShipmentDisputeLabel(status: number | undefined | null): string {
  if (status == null) return '-';
  return DISPUTE_LABELS[status] ?? String(status);
}

export function extractPublicIdFromMetadata(metadata?: string | null): string | null {
  if (!metadata) return null;
  const match = metadata.match(/publicId=([^;\s]+)/i);
  return match?.[1] ?? null;
}

export function extractSecureShipmentPublicId(input: {
  type?: string | number | null;
  description?: string | null;
  externalReference?: string | null;
}): string | null {
  const type = String(input.type ?? '').toLowerCase();
  const isSecure = type === 'secure_shipment' || type === '13';
  const fromDesc = String(input.description ?? '').match(/Env[ií]o seguro\s+(\S+)/i)?.[1];
  if (fromDesc) return fromDesc;
  if (!isSecure) return null;
  const ref = String(input.externalReference ?? '');
  const fromRef = ref.match(/secure[-_]?shipment[-_]?(\S+)/i)?.[1];
  return fromRef ?? null;
}
