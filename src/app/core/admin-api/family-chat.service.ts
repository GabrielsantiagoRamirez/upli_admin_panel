import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { CreateFamilyConversationRequest, FamilyConversation, FamilyMessage } from './family-chat.models';
import { buildApiUrl } from './api-url.util';

@Injectable({providedIn:'root'})
export class FamilyChatService {
  #http=inject(HttpClient);
  create(body:CreateFamilyConversationRequest){return this.#http.post<ApiResponse<FamilyConversation>>(buildApiUrl('family/conversations'),body);}
  list(){return this.#http.get<ApiResponse<FamilyConversation[]>>(buildApiUrl('family/conversations'));}
  messages(id:number|string){return this.#http.get<ApiResponse<FamilyMessage[]>>(buildApiUrl(`family/conversations/${id}/messages`));}
  send(id:number|string,message:string){return this.#http.post<ApiResponse<FamilyMessage>>(buildApiUrl(`family/conversations/${id}/messages`),{message,content:message});}
  read(id:number|string){return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`family/conversations/${id}/read`),{});}
}
