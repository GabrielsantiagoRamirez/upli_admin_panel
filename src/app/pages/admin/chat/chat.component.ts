import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AdminChatService } from '../../../core/admin-api/admin-chat.service';
import { AdminChatFilters, BookingReceipt, ChatConversation, ChatConversationDetail, ChatMessage } from '../../../core/admin-api/admin-chat.models';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-owner-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chat.component.html',
  styleUrl: './chat.component.scss',
})
export class OwnerChatComponent implements OnInit {
  #chatService = inject(AdminChatService);
  #sessionService = inject(AdminSessionService);
  #businessContext = inject(BusinessContextService);
  #apiErrorService = inject(ApiErrorService);
  #alertService = inject(AlertService);
  #route = inject(ActivatedRoute);

  conversations = signal<ChatConversation[]>([]);
  selectedConversation = signal<ChatConversation | null>(null);
  conversationDetail = signal<ChatConversationDetail | null>(null);
  messages = signal<ChatMessage[]>([]);
  loadingConversations = signal(false);
  loadingMessages = signal(false);
  conversationError = signal('');
  messageError = signal('');
  page = signal(1);
  totalPages = signal(1);
  messagePage = signal(1);
  messageTotalPages = signal(1);
  businessId = '';
  draftMessage = '';
  sending = signal(false);
  adminFilters: AdminChatFilters = { page: 1, pageSize: 50, businessId: '', userId: '', status: '', type: '' };

  isSuperAdmin = () => this.#sessionService.isSuperAdmin();
  isOwner = () => this.#sessionService.isBusinessOwner();
  canView = () => this.isSuperAdmin() || this.isOwner() || this.#sessionService.hasPermission('chat.view');
  canEdit = () => this.isOwner() || this.#sessionService.hasPermission('chat.edit');

  ngOnInit(): void {
    this.businessId = this.#route.snapshot.paramMap.get('businessId')
      ?? this.#businessContext.activeBusinessId()
      ?? this.#sessionService.getBusinessId();
    if (this.isSuperAdmin() || this.businessId) this.loadConversations(undefined, Number(this.#route.snapshot.queryParamMap.get('conversationId')) || undefined);
    else this.conversationError.set('Selecciona un negocio para consultar el chat.');
  }

  loadConversations(page = this.page(), selectConversationId?: number): void {
    if (!this.canView()) {
      this.conversationError.set('No tienes permiso chat.view para consultar conversaciones.');
      return;
    }
    this.loadingConversations.set(true);
    this.conversationError.set('');
    const request$ = this.isSuperAdmin()
      ? this.#chatService.getAdminConversations({ ...this.adminFilters, page })
      : this.#chatService.getConversations(this.businessId, page);
    request$.subscribe({
      next: response => {
        this.loadingConversations.set(false);
        if (response.status === false) {
          this.conversationError.set(response.msg ?? 'No se pudieron cargar las conversaciones.');
          return;
        }
        const result = response.value;
        this.conversations.set(result?.items ?? []);
        this.page.set(result?.page ?? page);
        this.totalPages.set(result?.totalPages ?? 1);
        const requested = selectConversationId ? this.conversations().find(item => item.id === selectConversationId) : undefined;
        if (requested) this.selectConversation(requested);
      },
      error: error => {
        this.loadingConversations.set(false);
        this.conversationError.set(this.#apiErrorService.getErrorMessage(error));
      },
    });
  }

  selectConversation(conversation: ChatConversation): void {
    this.selectedConversation.set(conversation);
    this.messagePage.set(1);
    this.loadMessages(1);
    if (this.isSuperAdmin()) this.loadAdminDetail(conversation.id);
  }

  loadMessages(page = this.messagePage()): void {
    const conversation = this.selectedConversation();
    if (!conversation) return;
    this.loadingMessages.set(true);
    this.messageError.set('');
    const request$ = this.isSuperAdmin()
      ? this.#chatService.getAdminMessages(conversation.id, page)
      : this.#chatService.getMessages(this.businessId, conversation.id, page);
    request$.subscribe({
      next: response => {
        this.loadingMessages.set(false);
        if (response.status === false) {
          this.messageError.set(response.msg ?? 'No se pudieron cargar los mensajes.');
          return;
        }
        const result = response.value;
        this.messages.set(result?.items ?? []);
        this.messagePage.set(result?.page ?? page);
        this.messageTotalPages.set(result?.totalPages ?? 1);
      },
      error: error => {
        this.loadingMessages.set(false);
        this.messageError.set(this.#apiErrorService.getErrorMessage(error));
      },
    });
  }

  markAsRead(): void {
    const conversation = this.selectedConversation();
    if (!conversation) return;
    this.#chatService.markAsRead(this.businessId, conversation.id).subscribe({
      next: response => {
        if (response.status === false) {
          this.#alertService.displayError(response.msg ?? 'No se pudo marcar la conversación como leída.');
          return;
        }
        this.patchConversation(conversation.id, { unreadCount: 0 });
        this.#alertService.displaySuccess('Conversación marcada como leída.');
      },
      error: error => this.#alertService.displayError(this.#apiErrorService.getErrorMessage(error)),
    });
  }

  closeConversation(): void {
    const conversation = this.selectedConversation();
    if (!conversation || (!this.canEdit() && !this.isSuperAdmin())) return;
    const request$ = this.isSuperAdmin()
      ? this.#chatService.closeAdminConversation(conversation.id)
      : this.#chatService.closeConversation(this.businessId, conversation.id);
    request$.subscribe({
      next: response => {
        if (response.status === false) {
          this.#alertService.displayError(response.msg ?? 'No se pudo cerrar la conversación.');
          return;
        }
        this.patchConversation(conversation.id, { status: 'Closed' });
        this.#alertService.displaySuccess('Conversación cerrada.');
      },
      error: error => this.#alertService.displayError(this.#apiErrorService.getErrorMessage(error)),
    });
  }

  sendMessage(): void {
    const conversation = this.selectedConversation();
    const body = this.draftMessage.trim();
    if (!conversation || !body || !this.canEdit() || conversation.status !== 'Open') return;
    this.sending.set(true);
    this.#chatService.sendMessage(this.businessId, conversation.id, {
      messageType: 'Text', body, attachmentUrl: null, metadataJson: null,
    }).subscribe({
      next: response => {
        this.sending.set(false);
        if (response.status === false || !response.value) {
          this.#alertService.displayError(response.msg ?? 'No se pudo enviar el mensaje.');
          return;
        }
        this.messages.update(items => [...items, response.value!]);
        this.draftMessage = '';
        this.loadConversations();
      },
      error: error => {
        this.sending.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(error));
      },
    });
  }

  bookingReceipt(message: ChatMessage): BookingReceipt | null {
    if (message.messageType !== 'System' || !message.metadataJson) return null;
    try {
      const metadata = JSON.parse(message.metadataJson) as { type?: string; booking?: BookingReceipt };
      return metadata.type === 'booking_receipt' && metadata.booking ? metadata.booking : null;
    } catch { return null; }
  }

  statusLabel(status?: string | null): string {
    const labels: Record<string, string> = {
      Open: 'Abierta',
      Closed: 'Cerrada',
      Archived: 'Archivada',
      Pending: 'Pendiente',
      Confirmed: 'Confirmada',
      Rejected: 'Rechazada',
      Cancelled: 'Cancelada',
      Attended: 'Asistida',
      NoShow: 'No asistio',
    };
    return labels[String(status ?? '')] ?? String(status ?? '-');
  }

  typeLabel(type?: string | null): string {
    const labels: Record<string, string> = {
      Business: 'Negocio',
      Delivery: 'Domicilios',
      Family: 'Familia',
      Support: 'Soporte',
    };
    return labels[String(type ?? '')] ?? String(type ?? '-');
  }

  roleLabel(role?: string | number | null): string {
    const labels: Record<string, string> = {
      Staff: 'Personal',
      Business: 'Negocio',
      Client: 'Cliente',
      Delivery: 'Domiciliario',
      Admin: 'Administrador',
      SuperAdmin: 'Superadministrador',
      System: 'Sistema',
    };
    return labels[String(role ?? '')] ?? String(role ?? '-');
  }

  private loadAdminDetail(conversationId: number): void {
    this.conversationDetail.set(null);
    this.#chatService.getAdminConversation(conversationId).subscribe({
      next: response => {
        if (response.status !== false) this.conversationDetail.set(response.value ?? null);
      },
      error: () => this.conversationDetail.set(null),
    });
  }

  private patchConversation(id: number, patch: Partial<ChatConversation>): void {
    this.conversations.update(items => items.map(item => item.id === id ? { ...item, ...patch } : item));
    const selected = this.selectedConversation();
    if (selected?.id === id) this.selectedConversation.set({ ...selected, ...patch });
  }
}
