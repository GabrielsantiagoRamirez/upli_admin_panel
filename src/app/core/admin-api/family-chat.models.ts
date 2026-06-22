export interface FamilyConversation { id: number|string; childId: number; title?: string; participants?: Array<{ userId:number; name?:string }>; unreadCount?: number; updatedAt?: string; }
export interface FamilyMessage { id: number|string; conversationId?: number|string; senderUserId?: number; senderName?: string; message?: string; content?: string; createdAt?: string; }
export interface CreateFamilyConversationRequest { childId: number; participantUserId: number; title?: string; }
