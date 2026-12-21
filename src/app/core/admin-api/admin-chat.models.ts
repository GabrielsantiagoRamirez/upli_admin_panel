export type ChatConversationType = 'Business' | 'Delivery' | 'Family' | 'Support' | 'Direct';
export type ChatConversationStatus = 'Open' | 'Closed' | 'Archived';
export type ChatMessageType = 'Text' | 'Image' | 'File' | 'System' | 'Location' | 'Share' | 'Payment' | 'Gift';

export interface ChatConversation {
  id: number;
  type: ChatConversationType;
  businessId: number | null;
  businessName?: string | null;
  reservationId: number | null;
  orderId: number | null;
  clientUserId: number | null;
  clientName?: string | null;
  peerUserId?: number | null;
  peerName?: string | null;
  peerDisplayName?: string | null;
  requesterName?: string | null;
  title: string | null;
  status: ChatConversationStatus;
  lastMessageAt: string | null;
  createdAt: string;
  unreadCount: number;
}

export interface ChatParticipant { userId: number; role: string; businessId: number | null; joinedAt: string; lastReadAt: string | null; }
export interface ChatConversationDetail extends ChatConversation { participants: ChatParticipant[]; }

export interface ChatMessage {
  id: number;
  conversationId: number;
  senderUserId: number;
  senderRole: 'Client' | 'BusinessOwner' | 'Staff' | 'Delivery' | 'Family' | 'Support' | 'SuperAdmin';
  messageType: ChatMessageType;
  body: string | null;
  attachmentUrl: string | null;
  metadataJson: string | null;
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
  mapsUrl?: string | null;
  createdAt: string;
  isOwnMessage: boolean;
}
export interface BookingReceipt { publicCode: string; business?: string; client?: string; bookingDate?: string; bookingType?: string; eventId?: number|null; serviceId?: number|null; promotionId?: number|null; status?: string; total?: number|null; currency?: string; }

export interface SendChatMessageRequest { messageType: Exclude<ChatMessageType, 'System'>; body: string | null; attachmentUrl: string | null; metadataJson: string | null; }
export interface PaginatedResult<T> { page: number; pageSize: number; total: number; totalPages: number; items: T[]; }
export interface AdminChatFilters { page?: number; pageSize?: number; businessId?: string | number; userId?: string | number; status?: ChatConversationStatus | ''; type?: ChatConversationType | ''; }
