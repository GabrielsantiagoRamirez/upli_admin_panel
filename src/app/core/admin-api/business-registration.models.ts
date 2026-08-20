export type BusinessRegistrationStatus =
  | 'Draft'
  | 'PendingDocuments'
  | 'InReview'
  | 'NeedsChanges'
  | 'Rejected'
  | 'Active'
  | 'Suspended'
  | string;

export interface BusinessRegistrationStatusResponse {
  id?: number | string;
  businessId?: number | string;
  businessName?: string;
  legalName?: string;
  businessCategory?: number;
  businessAddress?: string;
  city?: string;
  countryCode?: string;
  bankAccount?: Record<string, unknown>;
  services?: Record<string, unknown>;
  security?: Record<string, unknown>;
  documents?: unknown[];
  ciervoId?: string;
  statusName?: BusinessRegistrationStatus;
  verificationLevel?: string;
  walletId?: number | string;
  walletStatus?: string;
  canOperate?: boolean;
  canPublish?: boolean;
  canReceivePayments?: boolean;
  missingFields?: string[];
  missingDocuments?: string[];
  nextStep?: string;
  reviewNotes?: string;
  [key: string]: unknown;
}

export interface BusinessOwnerRequestPayload {
  name: string;
  email: string;
  password: string;
  lastname?: string;
  phone?: string;
  businessName: string;
  businessDescription?: string;
  businessCategory?: number | string | null;
  businessPhone?: string;
  businessAddress?: string;
  countryCode?: string;
  city?: string;
  latitude?: number | null;
  longitude?: number | null;
  /** RUT (CL) o NIT (CO). */
  taxId?: string;
  numeroTributario?: string;
  rut?: string;
  nit?: string;
  [key: string]: unknown;
}

export interface BusinessRegistrationPayload {
  nombreComercial?: string;
  razonSocial?: string;
  categoriaId?: number | string | null;
  direccion?: string;
  ciudad?: string;
  pais?: string;
  contacto?: string;
  emailContacto?: string;
  telefonoContacto?: string;
  numeroTributario?: string;
  taxId?: string;
  rut?: string;
  nit?: string;
  latitude?: number | null;
  longitude?: number | null;
  bankAccount?: Record<string, unknown>;
  security?: Record<string, unknown>;
  country?: string;
  commercialName?: string;
  businessName?: string;
  legalName?: string;
  categoryId?: number | string | null;
  categoryName?: string;
  address?: string;
  city?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  bankName?: string;
  bankAccountType?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
  bankAccountHolderDocument?: string;
  services?: Record<string, boolean>;
  adminPin?: string;
  supervisorPin?: string;
  cashierPin?: string;
  twoFactorEnabled?: boolean;
  allowedDevices?: string;
  [key: string]: unknown;
}

export interface BusinessRegistrationDocumentPayload {
  documentType: string;
  url?: string;
  documentUrl?: string;
  fileName?: string;
  notes?: string;
  [key: string]: unknown;
}
