export type FulfillmentType = 'pickup' | 'delivery';

export type DeliveryOrderStatus = 'PendingAssignment' | 'Assigned' | 'Accepted' | 'ArrivedAtBusiness' | 'PickedUp' | 'OnTheWay' | 'ArrivedAtCustomer' | 'Delivered' | 'Cancelled' | 'PendingBusinessApproval' | 'RejectedByBusiness' | 'PendingCourierAcceptance' | 'CourierAssigned' | 'AcceptedByCourier' | 'CourierNotFound' | 'pending_business_approval' | 'rejected_by_business' | 'pending_courier_acceptance' | 'courier_assigned' | 'accepted_by_courier' | 'courier_not_found' | 'pending' | 'accepted' | 'business_accepted' | 'preparing' | 'ready_for_pickup' | 'assigned' | 'picked_up' | 'delivered' | 'cancelled' | 'rejected' | 'arrived_at_business' | 'on_the_way' | 'arrived_at_customer';

export interface HandoverRequest {
  pin?: string;
  ciervoCode?: string;
}

export interface CreateDeliveryOrderRequest {
  clientUserId: number;
  reference?: string | null;
  pickupAddress?: string | null;
  deliveryAddress: string;
  customerPhone?: string | null;
  clientPhone?: string | null;
  phone?: string | null;
  notes?: string | null;
  totalAmount?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  items?: Array<{ productId: number; quantity: number }>;
}

export interface DeliveryProfile {
  id?: number;
  deliveryProfileId?: number;
  userId?: number;
  fullName?: string;
  name?: string;
  vehicle?: string;
  vehicleType?: string;
  status?: string;
  onlineStatus?: string;
  distance?: number;
  distanceKm?: number;
  [key: string]: unknown;
}

export interface BusinessSettlementAccount {
  bank?: string | null;
  bankName?: string | null;
  accountType?: string | null;
  accountNumber?: string | null;
  accountHolder?: string | null;
  holderName?: string | null;
  documentNumber?: string | null;
  nit?: string | null;
  verificationStatus?: string | null;
  status?: string | null;
  [key: string]: unknown;
}

export interface BusinessSettlementAccountRequest {
  bank: string;
  accountType: string;
  accountNumber: string;
  accountHolder: string;
  documentNumber: string;
}

export interface DeliveryAvailability {
  isDeliveryEnabled?: boolean;
  deliveryEnabled?: boolean;
  availableCouriers?: number;
  settlementAccount?: BusinessSettlementAccount | null;
  [key: string]: unknown;
}

export interface DeliveryOrder {
  id: number;
  businessId?: number;
  clientUserId: number;
  reference?: string | null;
  fulfillmentType?: FulfillmentType | null;
  customerCiervoCode?: string | null;
  pickupAddress?: string | null;
  deliveryAddress: string;
  notes?: string | null;
  totalAmount?: number | null;
  productSubtotal?: number | null;
  paymentStatus?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  status: DeliveryOrderStatus;
  deliveryProfileId?: number | null;
  deliveryName?: string | null;
  courierName?: string | null;
  courierPhone?: string | null;
  courierVehicle?: string | null;
  customerName?: string | null;
  clientName?: string | null;
  customerPhone?: string | null;
  clientPhone?: string | null;
  phone?: string | null;
  subtotalAmount?: number | null;
  productsAmount?: number | null;
  productAmount?: number | null;
  deliveryFee?: number | null;
  deliveryAmount?: number | null;
  businessAmount?: number | null;
  courierAmount?: number | null;
  platformCommission?: number | null;
  commissionAmount?: number | null;
  currency?: string | null;
  countryCode?: string | null;
  distanceKm?: number | null;
  items?: Array<{ productId?: number; name?: string; productName?: string; quantity?: number; unitPrice?: number; price?: number; totalPrice?: number; total?: number; [key: string]: unknown }>;
  conversationId?: number | null;
  pickupPin?: string | null;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface AssignDeliveryResponse {
  conversationId: number;
  pickupPin: string;
  order?: DeliveryOrder;
}

export interface PaginatedDeliveryOrders {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  items: DeliveryOrder[];
}

export interface BusinessDeliverySettlement {
  id?: number;
  orderId?: number;
  deliveryOrderId?: number;
  orderReference?: string | null;
  productsAmount?: number | null;
  productAmount?: number | null;
  businessAmount?: number | null;
  businessNetAmount?: number | null;
  deliveryFee?: number | null;
  deliveryAmount?: number | null;
  platformCommission?: number | null;
  commissionAmount?: number | null;
  status?: string | null;
  paymentStatus?: string | null;
  settlementStatus?: string | null;
  currency?: string | null;
  createdAt?: string | null;
  settlementDate?: string | null;
  paidAt?: string | null;
  [key: string]: unknown;
}

export interface DeliverySettlementAccountReview {
  id?: number;
  accountId?: number;
  deliveryProfileId?: number;
  deliveryName?: string | null;
  courierName?: string | null;
  fullName?: string | null;
  bank?: string | null;
  bankName?: string | null;
  accountType?: string | null;
  maskedAccountNumber?: string | null;
  accountNumberMasked?: string | null;
  maskedDocument?: string | null;
  documentMasked?: string | null;
  maskedPhone?: string | null;
  phoneMasked?: string | null;
  maskedNequi?: string | null;
  maskedDaviplata?: string | null;
  maskedMercadoPago?: string | null;
  status?: string | null;
  verificationStatus?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  submittedAt?: string | null;
  [key: string]: unknown;
}

export type SettlementAccountStatus = 'Pending' | 'Approved' | 'Rejected';

export interface DeliveryReturn {
  id?: number;
  orderId?: number;
  status?: string;
  reason?: string;
  amount?: number;
  currency?: string;
  createdAt?: string;
  [key: string]: unknown;
}
