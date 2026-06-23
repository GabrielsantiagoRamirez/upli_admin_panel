export type DeliveryOrderStatus = 'PendingAssignment' | 'Assigned' | 'Accepted' | 'ArrivedAtBusiness' | 'PickedUp' | 'OnTheWay' | 'ArrivedAtCustomer' | 'Delivered' | 'Cancelled' | 'pending' | 'accepted' | 'preparing' | 'ready_for_pickup' | 'assigned' | 'picked_up' | 'delivered' | 'cancelled' | 'rejected';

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

export interface DeliveryOrder {
  id: number;
  businessId?: number;
  clientUserId: number;
  reference?: string | null;
  pickupAddress?: string | null;
  deliveryAddress: string;
  notes?: string | null;
  totalAmount?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  status: DeliveryOrderStatus;
  deliveryProfileId?: number | null;
  deliveryName?: string | null;
  customerName?: string | null;
  clientName?: string | null;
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
