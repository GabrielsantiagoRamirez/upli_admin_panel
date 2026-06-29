import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { AdminFinancialService } from '../../../core/admin-api/admin-financial.service';
import {
  CHAT_BUTTON_MATRIX_KEYS,
  ChatButtonDefinition,
  chatButtonProductionState,
} from '../../../core/admin-api/admin-financial.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';

@Component({
  selector: 'app-chat-buttons',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './chat-buttons.component.html',
  styleUrl: './chat-buttons.component.scss',
})
export class ChatButtonsComponent implements OnInit {
  #api = inject(AdminFinancialService);
  #errors = inject(ApiErrorService);

  loading = signal(false);
  error = signal('');
  buttons = signal<ChatButtonDefinition[]>([]);
  matrixKeys = CHAT_BUTTON_MATRIX_KEYS;

  activeButtons = computed(() => this.buttons().filter(b => chatButtonProductionState(b) === 'active'));
  disabledMessageButtons = computed(() => this.buttons().filter(b => chatButtonProductionState(b) === 'disabled-message'));
  inactiveButtons = computed(() => this.buttons().filter(b => chatButtonProductionState(b) === 'inactive'));

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.#api.getChatButtons().subscribe({
      next: response => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.msg ?? response.message ?? 'No se pudieron cargar los botones.');
          return;
        }
        this.buttons.set(Array.isArray(response.value) ? response.value : []);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(this.#errors.getErrorMessage(err));
      },
    });
  }

  findButton(key: string): ChatButtonDefinition | undefined {
    return this.buttons().find(b => String(b.buttonKey).toLowerCase() === key.toLowerCase());
  }

  productionState(button: ChatButtonDefinition | undefined): string {
    if (!button) return 'No configurado';
    const state = chatButtonProductionState(button);
    if (state === 'active') return 'ProductionReady';
    if (state === 'disabled-message') return 'DisabledWithMessage';
    return String(button.productionStatus ?? button.availability ?? 'Inactivo');
  }

  statusClass(button: ChatButtonDefinition | undefined): string {
    if (!button) return 'status-missing';
    const state = chatButtonProductionState(button);
    if (state === 'active') return 'status-ready';
    if (state === 'disabled-message') return 'status-disabled';
    const raw = String(button.productionStatus ?? button.availability ?? '');
    if (raw === 'HiddenForMvp') return 'status-hidden';
    if (raw === 'RequiresProvider') return 'status-provider';
    if (raw === 'NotIncludedInMvp') return 'status-nomvp';
    return 'status-unknown';
  }

  activeForProduction(button: ChatButtonDefinition | undefined): string {
    if (!button) return 'No';
    return chatButtonProductionState(button) === 'active' ? 'Sí' : 'No';
  }
}
