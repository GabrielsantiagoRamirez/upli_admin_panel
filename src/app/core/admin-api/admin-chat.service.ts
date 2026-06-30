import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import { AdminChatFilters, ChatConversation, ChatConversationDetail, ChatMessage, PaginatedResult, SendChatMessageRequest } from './admin-chat.models';

@Injectable({ providedIn: 'root' })
export class AdminChatService {
  #http = inject(HttpClient);

  getConversations(businessId: string | number, page = 1, pageSize = 30) {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.#http.get<ApiResponse<PaginatedResult<ChatConversation>>>(
      buildApiUrl(`businesses/${businessId}/chat/conversations`),
      { params }
    );
  }

  getMessages(businessId: string | number, conversationId: string | number, page = 1, pageSize = 50) {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.#http.get<ApiResponse<PaginatedResult<ChatMessage>>>(
      buildApiUrl(`businesses/${businessId}/chat/conversations/${conversationId}/messages`),
      { params }
    );
  }

  sendMessage(businessId: string | number, conversationId: string | number, payload: SendChatMessageRequest) {
    return this.#http.post<ApiResponse<ChatMessage>>(
      buildApiUrl(`businesses/${businessId}/chat/conversations/${conversationId}/messages`), payload
    );
  }

  markAsRead(businessId: string | number, conversationId: string | number) {
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${businessId}/chat/conversations/${conversationId}/read`),
      null
    );
  }

  closeConversation(businessId: string | number, conversationId: string | number) {
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${businessId}/chat/conversations/${conversationId}/close`),
      null
    );
  }

  getAdminConversations(filters: AdminChatFilters) {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== '') params = params.set(key, String(value));
    });
    return this.#http.get<ApiResponse<PaginatedResult<ChatConversation>>>(buildApiUrl('admin/chat/conversations'), { params });
  }

  getAdminConversation(conversationId: string | number) {
    return this.#http.get<ApiResponse<ChatConversationDetail>>(buildApiUrl(`admin/chat/conversations/${conversationId}`));
  }

  getAdminMessages(conversationId: string | number, page = 1, pageSize = 50) {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.#http.get<ApiResponse<PaginatedResult<ChatMessage>>>(buildApiUrl(`admin/chat/conversations/${conversationId}/messages`), { params });
  }

  closeAdminConversation(conversationId: string | number) {
    return this.#http.post<ApiResponse<boolean>>(buildApiUrl(`admin/chat/conversations/${conversationId}/close`), {});
  }

  moderateMessage(messageId: string | number, note?: string) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/chat/messages/${messageId}/moderate`), { note: note ?? '' });
  }
}
