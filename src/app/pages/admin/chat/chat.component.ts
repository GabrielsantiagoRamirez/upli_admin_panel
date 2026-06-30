import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AdminChatService } from '../../../core/admin-api/admin-chat.service';
import { AdminFinancialService } from '../../../core/admin-api/admin-financial.service';
import { AdminVakupliService } from '../../../core/admin-api/admin-vakupli.service';
import { AdminChatFilters, ChatConversation, ChatConversationDetail, ChatMessage } from '../../../core/admin-api/admin-chat.models';
import { extractPaymentLinks, parseChatMessage, ParsedChatMessage } from '../../../core/admin-api/chat-message.util';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';

type SuperAdminView = 'explorer' | 'dashboard';

interface ChatDashboardStats {
  openTotal: number;
  openBusiness: number;
  openDelivery: number;
  openFamily: number;
  openDirect: number;
  pendingPayForMe: number;
  vakupliGroups: number;
}

@Component({
  selector: 'app-owner-chat',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './chat.component.html',
  styleUrl: './chat.component.scss',
})
export class OwnerChatComponent implements OnInit {
  #chatService = inject(AdminChatService);
  #financialService = inject(AdminFinancialService);
  #vakupliService = inject(AdminVakupliService);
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
  loadingDashboard = signal(false);
  conversationError = signal('');
  messageError = signal('');
  page = signal(1);
  totalPages = signal(1);
  messagePage = signal(1);
  messageTotalPages = signal(1);
  businessId = '';
  draftMessage = '';
  sending = signal(false);
  moderatingId = signal<number | null>(null);
  superView = signal<SuperAdminView>('explorer');
  dashboardStats = signal<ChatDashboardStats | null>(null);
  adminFilters: AdminChatFilters = { page: 1, pageSize: 50, businessId: '', userId: '', status: '', type: '' };
  dateFrom = '';
  dateTo = '';

  parseMessage = parseChatMessage;
  paymentLinks = extractPaymentLinks;

  isSuperAdmin = () => this.#sessionService.isSuperAdmin();
  isOwner = () => this.#sessionService.isBusinessOwner();
  canView = () => this.isSuperAdmin() || this.isOwner() || this.#sessionService.hasPermission('chat.view');
  canEdit = () => this.isOwner() || this.#sessionService.hasPermission('chat.edit');

  ngOnInit(): void {
    this.businessId = this.#route.snapshot.paramMap.get('businessId')
      ?? this.#businessContext.activeBusinessId()
      ?? this.#sessionService.getBusinessId();
    if (this.isSuperAdmin() || this.businessId) {
      this.loadConversations(undefined, Number(this.#route.snapshot.queryParamMap.get('conversationId')) || undefined);
    } else {
      this.conversationError.set('Selecciona un negocio para consultar el chat.');
    }
  }

  setSuperView(view: SuperAdminView): void {
    this.superView.set(view);
    if (view === 'dashboard') this.loadDashboard();
  }

  loadDashboard(): void {
    if (!this.isSuperAdmin()) return;
    this.loadingDashboard.set(true);
    forkJoin({
      open: this.#chatService.getAdminConversations({ status: 'Open', page: 1, pageSize: 1 }),
      business: this.#chatService.getAdminConversations({ status: 'Open', type: 'Business', page: 1, pageSize: 1 }),
      delivery: this.#chatService.getAdminConversations({ status: 'Open', type: 'Delivery', page: 1, pageSize: 1 }),
      family: this.#chatService.getAdminConversations({ status: 'Open', type: 'Family', page: 1, pageSize: 1 }),
      direct: this.#chatService.getAdminConversations({ status: 'Open', type: 'Direct', page: 1, pageSize: 1 }),
      payForMe: this.#financialService.getAdminPaymentRequests({ status: 'Pending', page: 1, pageSize: 1 }),
      vakupli: this.#vakupliService.getGroups({ page: 1, pageSize: 1 }),
    }).subscribe({
      next: bundle => {
        this.loadingDashboard.set(false);
        this.dashboardStats.set({
          openTotal: this.extractTotal(bundle.open),
          openBusiness: this.extractTotal(bundle.business),
          openDelivery: this.extractTotal(bundle.delivery),
          openFamily: this.extractTotal(bundle.family),
          openDirect: this.extractTotal(bundle.direct),
          pendingPayForMe: this.extractTotal(bundle.payForMe),
          vakupliGroups: this.extractVakupliTotal(bundle.vakupli),
        });
      },
      error: () => {
        this.loadingDashboard.set(false);
        this.dashboardStats.set(null);
      },
    });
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
        const items = this.filterByDate(result?.items ?? []);
        this.conversations.set(items);
        this.page.set(result?.page ?? page);
        this.totalPages.set(result?.totalPages ?? 1);
        const requested = selectConversationId ? items.find(item => item.id === selectConversationId) : undefined;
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

  moderateMessage(message: ChatMessage): void {
    if (!this.isSuperAdmin()) return;
    const note = window.prompt('Motivo de moderación (opcional):') ?? '';
    this.moderatingId.set(message.id);
    this.#chatService.moderateMessage(message.id, note).subscribe({
      next: response => {
        this.moderatingId.set(null);
        if (response.status === false) {
          this.#alertService.displayError(response.msg ?? 'No se pudo moderar el mensaje.');
          return;
        }
        this.messages.update(items => items.filter(item => item.id !== message.id));
        this.#alertService.displaySuccess('Mensaje moderado.');
      },
      error: error => {
        this.moderatingId.set(null);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(error));
      },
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

  statusLabel(status?: string | null): string {
    const labels: Record<string, string> = {
      Open: 'Abierta', Closed: 'Cerrada', Archived: 'Archivada',
      Pending: 'Pendiente', Confirmed: 'Confirmada', Rejected: 'Rechazada',
      Cancelled: 'Cancelada', Attended: 'Asistida', NoShow: 'No asistio',
    };
    return labels[String(status ?? '')] ?? String(status ?? '-');
  }

  typeLabel(type?: string | null): string {
    const labels: Record<string, string> = {
      Business: 'Negocio', Delivery: 'Domicilios', Family: 'Familia', Support: 'Soporte', Direct: 'Directo P2P',
    };
    return labels[String(type ?? '')] ?? String(type ?? '-');
  }

  roleLabel(role?: string | number | null): string {
    const labels: Record<string, string> = {
      Staff: 'Personal', Business: 'Negocio', Client: 'Cliente', Delivery: 'Domiciliario',
      Admin: 'Administrador', SuperAdmin: 'Superadministrador', System: 'Sistema',
    };
    return labels[String(role ?? '')] ?? String(role ?? '-');
  }

  shareKindLabel(kind?: string | null): string {
    const labels: Record<string, string> = {
      event: 'Evento', business: 'Negocio', contact: 'Contacto', payment: 'Pago', post: 'Publicación',
    };
    return labels[String(kind ?? '').toLowerCase()] ?? String(kind ?? '-');
  }

  metadataPreview(parsed: ParsedChatMessage): string {
    if (parsed.kind === 'share' && parsed.share) {
      const parts = [this.shareKindLabel(parsed.share.shareKind)];
      if (parsed.share.title) parts.push(parsed.share.title);
      return parts.join(' · ');
    }
    if (parsed.kind === 'payment' && parsed.payment) {
      return [parsed.payment.amount, parsed.payment.currency].filter(Boolean).join(' ');
    }
    if (parsed.kind === 'gift' && parsed.gift) {
      return [parsed.gift.giftType, parsed.gift.amount, parsed.gift.currency].filter(Boolean).join(' · ');
    }
    return '';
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

  private filterByDate(items: ChatConversation[]): ChatConversation[] {
    if (!this.dateFrom && !this.dateTo) return items;
    const from = this.dateFrom ? new Date(this.dateFrom).getTime() : null;
    const to = this.dateTo ? new Date(`${this.dateTo}T23:59:59`).getTime() : null;
    return items.filter(item => {
      const stamp = new Date(item.lastMessageAt ?? item.createdAt).getTime();
      if (from != null && stamp < from) return false;
      if (to != null && stamp > to) return false;
      return true;
    });
  }

  private extractTotal(response: { value?: unknown; data?: unknown }): number {
    const data = response.value ?? response.data;
    if (data && typeof data === 'object' && !Array.isArray(data) && 'total' in data) {
      return Number((data as { total?: number }).total ?? 0);
    }
    if (Array.isArray(data)) return data.length;
    return 0;
  }

  private extractVakupliTotal(response: { value?: unknown; total?: number }): number {
    if (response.total != null && Number.isFinite(Number(response.total))) {
      return Number(response.total);
    }
    const data = response.value;
    if (data && typeof data === 'object' && !Array.isArray(data) && 'total' in data) {
      return Number((data as { total?: number }).total ?? 0);
    }
    if (Array.isArray(data)) return data.length;
    if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown[] }).items)) {
      return Number((data as { total?: number }).total ?? (data as { items: unknown[] }).items.length);
    }
    return 0;
  }
}
