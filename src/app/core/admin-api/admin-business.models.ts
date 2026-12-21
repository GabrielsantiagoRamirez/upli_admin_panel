import {
  BusinessDeliveryCoverage,
  BusinessOperationalStatus,
  BusinessSocialLinks,
} from './admin-enabled-modules.models';

export interface BusinessDiscoveryAmenities {
  open24Hours?: boolean;
  acceptsCiervoPayments?: boolean;
  hasDelivery?: boolean;
  requiresReservation?: boolean;
  isFamilyFriendly?: boolean;
  isPetFriendly?: boolean;
  isAccessible?: boolean;
  hasParking?: boolean;
}

export interface AdminBusiness extends BusinessDiscoveryAmenities {
  id?: number | string;
  creationDate?: string;
  name?: string;
  description?: string;
  phone?: string;
  whatsapp?: string;
  schedule?: string;
  scheduleJson?: unknown;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  city?: string;
  state?: string;
  country?: string;
  score?: number;
  likes?: number;
  category?: number;
  categoryId?: number;
  categoryCode?: string | null;
  categoryName?: string | null;
  vertical?: string | null;
  verticalLabel?: string | null;
  enabledModules?: string[];
  logoMediaId?: number | null;
  bannerMediaId?: number | null;
  promoVideoMediaId?: number | null;
  photoMediaIds?: number[];
  socialLinks?: BusinessSocialLinks | null;
  phones?: string[];
  emails?: string[];
  subcategoryIds?: number[];
  acceptedPaymentMethods?: string[];
  deliveryCoverage?: BusinessDeliveryCoverage | null;
  operationalStatus?: BusinessOperationalStatus | string | null;
  operationalStatusManualOverride?: boolean;
  identityDocument?: string;
  statusId?: number;
  status?: string;
  approvalStatus?: number;
  approvalStatusName?: string;
  highlighted?: boolean;
  /** Identidad publica marketplace (QR / CIERVO ID). */
  ciervoId?: string | null;
  qrCode?: string | null;
  [key: string]: unknown;
}

export interface BusinessPayload extends BusinessDiscoveryAmenities {
  name: string;
  description?: string;
  phone?: string;
  whatsapp?: string;
  schedule?: string;
  scheduleJson?: unknown;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  city: string;
  state: string;
  country: string;
  category?: number;
  categoryId?: number;
  identityDocument?: string;
  statusId: number;
  socialLinks?: BusinessSocialLinks | null;
  phones?: string[];
  emails?: string[];
  subcategoryIds?: number[];
  acceptedPaymentMethods?: string[];
  deliveryCoverage?: BusinessDeliveryCoverage | null;
  operationalStatus?: BusinessOperationalStatus | string | null;
  operationalStatusManualOverride?: boolean;
  logoMediaId?: number | null;
  bannerMediaId?: number | null;
  promoVideoMediaId?: number | null;
  photoMediaIds?: number[];
  /** Flags de servicios del comercio (marketplace, delivery, giftCard, etc.). */
  services?: Record<string, boolean>;
}

export type CreateBusinessRequest = BusinessPayload;
export type UpdateBusinessRequest = BusinessPayload;

export interface UpdateBusinessStatusRequest {
  statusId: number;
}
