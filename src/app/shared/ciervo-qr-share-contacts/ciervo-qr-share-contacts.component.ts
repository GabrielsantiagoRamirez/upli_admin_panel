import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminChatService } from '../../core/admin-api/admin-chat.service';
import { ChatConversation } from '../../core/admin-api/admin-chat.models';
import { ApiErrorService } from '../../core/admin-api/api-error.service';
import { BusinessContextService } from '../../core/admin-api/business-context.service';
import { AlertService } from '../../services/alert.service';

@Component({
  selector: 'app-ciervo-qr-share-contacts',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="share-contacts">
      <h4>Contactos CIERVO (chat del comercio)</h4>
      @if (loading()) {
        <p class="muted">Cargando conversaciones...</p>
      } @else if (error()) {
        <p class="error">{{ error() }}</p>
      } @else if (!conversations().length) {
        <p class="muted">No hay conversaciones abiertas para compartir.</p>
      } @else {
        <label>
          Conversacion
          <select [(ngModel)]="selectedId">
            @for (item of conversations(); track item.id) {
              <option [ngValue]="item.id">{{ label(item) }}</option>
            }
          </select>
        </label>
        <button type="button" (click)="send()" [disabled]="!selectedId || sending()">
          {{ sending() ? 'Enviando...' : 'Enviar QR por chat' }}
        </button>
      }
    </section>
  `,
  styles: [`
    .share-contacts { display: grid; gap: .65rem; margin-top: .75rem; padding: .85rem; border: 1px solid rgba(145, 77, 255,.28); border-radius: 12px; background: rgba(0,0,0,.18); }
    h4 { margin: 0; color: var(--trans-accent-soft, #ceafff); font-size: .92rem; }
    label { display: grid; gap: .35rem; font-size: .86rem; color: #c6bdd6; }
    select, button { width: 100%; }
    .muted { margin: 0; color: #c6bdd6; font-size: .86rem; }
    .error { margin: 0; color: #ffb4b4; font-size: .86rem; }
  `],
})
export class CiervoQrShareContactsComponent implements OnInit {
  #chat = inject(AdminChatService);
  #context = inject(BusinessContextService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);

  @Input({ required: true }) payload = '';
  @Input() productName = '';

  loading = signal(false);
  sending = signal(false);
  error = signal('');
  conversations = signal<ChatConversation[]>([]);
  selectedId: number | null = null;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId) {
      this.error.set('Selecciona un negocio para ver contactos CIERVO.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.#chat.getConversations(businessId, 1, 50)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: response => {
          if (response.status === false) {
            this.error.set(response.msg ?? 'No se pudieron cargar contactos.');
            return;
          }
          const page = response.value ?? response.data;
          const items = (page as { items?: ChatConversation[] } | null)?.items
            ?? (Array.isArray(page) ? page : []);
          const open = (items as ChatConversation[]).filter(item => String(item.status).toLowerCase() !== 'closed');
          this.conversations.set(open);
          this.selectedId = open[0]?.id ?? null;
        },
        error: err => this.error.set(this.#errors.getErrorMessage(err)),
      });
  }

  send(): void {
    const businessId = this.#context.activeBusinessId();
    const conversationId = this.selectedId;
    const payload = this.payload.trim();
    if (!businessId || !conversationId || !payload) return;

    const name = this.productName.trim();
    const body = name
      ? `QR de producto "${name}": ${payload}`
      : `QR CIERVO: ${payload}`;

    this.sending.set(true);
    this.#chat.sendMessage(businessId, conversationId, {
      messageType: 'Share',
      body,
      attachmentUrl: null,
      metadataJson: JSON.stringify({ kind: 'qr_share', payload, productName: name || null }),
    }).pipe(finalize(() => this.sending.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.#alerts.displayError(response.msg ?? 'No se pudo enviar el QR por chat.');
          return;
        }
        this.#alerts.displaySuccess('QR enviado a la conversacion CIERVO.');
      },
      error: err => this.#alerts.displayError(this.#errors.getErrorMessage(err)),
    });
  }

  label(item: ChatConversation): string {
    return `${item.title || 'Conversacion'} #${item.id}`;
  }
}
