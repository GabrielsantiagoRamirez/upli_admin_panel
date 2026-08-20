/** Contrato: docs/ADMIN-MERCADOPAGO-FUNDS-API.md */

export interface BusinessMercadoPagoFunds {
  businessId?: number | string;
  businessName?: string;
  countryCode?: string;
  currency?: string;
  availableBalance?: number;
  pendingBalance?: number;
  totalGrossSucceeded?: number;
  totalCommission?: number;
  minimumWithdrawalAmount?: number;
  canRequestWithdrawal?: boolean;
  succeededCount?: number;
  pendingCount?: number;
  lastSyncAt?: string;
  source?: string;
}

export interface MercadoPagoRequestRow {
  paymentIntentId?: number | string;
  businessId?: number | string;
  businessName?: string;
  countryCode?: string;
  requesterUserId?: number | string;
  requesterName?: string;
  requesterCiervoCode?: string;
  requesterUsername?: string;
  amount?: number;
  currency?: string;
  status?: string;
  mpPaymentId?: string;
  type?: string;
  createdAt?: string;
  paidAt?: string;
  [key: string]: unknown;
}

export interface MercadoPagoCountrySummary {
  countryCode?: string;
  currency?: string;
  requestCount?: number;
  succeededCount?: number;
  grossSucceeded?: number;
  commission?: number;
  netToBusinesses?: number;
  pending?: number;
}

export interface MercadoPagoStatusSummary {
  status?: string;
  count?: number;
  amount?: number;
}

export interface MercadoPagoPlatformBalance {
  countryCode?: string;
  currency?: string;
  availableBalance?: number;
  unavailableBalance?: number;
  lastSyncAt?: string;
  liveFromProvider?: boolean;
  providerError?: string | null;
}

export interface MercadoPagoAdminSummary {
  generatedAt?: string;
  totalGrossSucceeded?: number;
  totalCommission?: number;
  totalNetToBusinesses?: number;
  totalPending?: number;
  totalRequests?: number;
  byCountry?: MercadoPagoCountrySummary[];
  byStatus?: MercadoPagoStatusSummary[];
  platformBalances?: MercadoPagoPlatformBalance[];
}

export interface MercadoPagoRequestFilters {
  page?: number;
  pageSize?: number;
  businessId?: string | number;
  countryCode?: string;
  status?: string;
  from?: string;
  to?: string;
  [key: string]: string | number | undefined;
}

export interface MercadoPagoSummaryFilters {
  from?: string;
  to?: string;
  [key: string]: string | undefined;
}

export const MP_REQUEST_STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'pending', label: 'Pendiente' },
  { value: 'processing', label: 'Procesando' },
  { value: 'requires_external_action', label: 'Acción externa' },
  { value: 'succeeded', label: 'Exitoso' },
  { value: 'failed', label: 'Fallido' },
  { value: 'cancelled', label: 'Cancelado' },
  { value: 'expired', label: 'Expirado' },
];

export const MP_COUNTRY_OPTIONS = [
  { value: '', label: 'Todos los países' },
  { value: 'CO', label: 'Colombia (COP)' },
  { value: 'CL', label: 'Chile (CLP)' },
];
