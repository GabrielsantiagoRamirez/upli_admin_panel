import { ModuleRecord } from './non-financial-modules.service';

export type QrResolveChannel =
  | 'payment'
  | 'universal'
  | 'booking_code'
  | 'ticket_code'
  | 'gift_card_code'
  | string;

export interface QrTypeDefinition {
  type: string;
  label?: string;
  description?: string;
  requiresReferenceId?: boolean;
  requiresBusinessId?: boolean;
  [key: string]: unknown;
}

export interface QrResolveResult {
  channel: QrResolveChannel;
  token?: string;
  code?: string;
  publicCode?: string;
  recommendedEndpoint?: string;
  recommendedMethod?: string;
  qrType?: string;
  [key: string]: unknown;
}

export interface QrStandardResponse {
  qrId?: string | number;
  token?: string;
  qrToken?: string;
  qrPayload?: string;
  payload?: ModuleRecord;
  publicCode?: string;
  status?: string;
  expiresAt?: string | null;
  preventDoubleUse?: boolean;
  [key: string]: unknown;
}
