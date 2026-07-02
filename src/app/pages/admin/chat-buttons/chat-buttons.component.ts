import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminFinancialService } from '../../../core/admin-api/admin-financial.service';
import {
  CHAT_BUTTON_MATRIX_KEYS,
  ChatButtonDefinition,
  chatButtonProductionState,
} from '../../../core/admin-api/admin-financial.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-chat-buttons',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chat-buttons.component.html',
  styleUrl: './chat-buttons.component.scss',
})
export class ChatButtonsComponent implements OnInit {
  #api = inject(AdminFinancialService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);

  loading = signal(false);
  saving = signal(false);
  error = signal('');
  buttons = signal<ChatButtonDefinition[]>([]);
  matrixKeys = CHAT_BUTTON_MATRIX_KEYS;
  editingKey = signal('');
  showForm = signal(false);

  form: ChatButtonDefinition = this.emptyForm();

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
        const data = response.value ?? response.data;
        this.buttons.set(Array.isArray(data) ? data : []);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(this.#errors.getErrorMessage(err));
      },
    });
  }

  startCreate(): void {
    this.editingKey.set('');
    this.form = this.emptyForm();
    this.showForm.set(true);
  }

  startEdit(button: ChatButtonDefinition): void {
    this.editingKey.set(String(button.buttonKey ?? ''));
    this.form = { ...button };
    this.showForm.set(true);
  }

  cancelForm(): void {
    this.showForm.set(false);
    this.editingKey.set('');
    this.form = this.emptyForm();
  }

  saveForm(): void {
    const key = String(this.form.buttonKey ?? '').trim();
    if (!key) {
      this.#alerts.displayError('buttonKey es obligatorio.');
      return;
    }
    this.saving.set(true);
    const request$ = this.editingKey()
      ? this.#api.updateChatButton(this.editingKey(), this.form)
      : this.#api.createChatButton(this.form);
    request$.subscribe({
      next: response => {
        this.saving.set(false);
        if (response.status === false || response.success === false) {
          this.#alerts.displayError(response.msg ?? response.message ?? 'No se pudo guardar.');
          return;
        }
        this.#alerts.displaySuccess('Botón guardado.');
        this.cancelForm();
        this.load();
      },
      error: err => {
        this.saving.set(false);
        this.#alerts.displayError(this.#errors.getErrorMessage(err));
      },
    });
  }

  removeButton(button: ChatButtonDefinition): void {
    const key = String(button.buttonKey ?? '').trim();
    if (!key || !confirm(`¿Eliminar botón "${key}"?`)) return;
    this.#api.deleteChatButton(key).subscribe({
      next: response => {
        if (response.status === false || response.success === false) {
          this.#alerts.displayError(response.msg ?? response.message ?? 'No se pudo eliminar.');
          return;
        }
        this.#alerts.displaySuccess('Botón eliminado.');
        this.load();
      },
      error: err => this.#alerts.displayError(this.#errors.getErrorMessage(err)),
    });
  }

  findButton(key: string): ChatButtonDefinition | undefined {
    return this.buttons().find(b => String(b.buttonKey).toLowerCase() === key.toLowerCase());
  }

  isExtraButton(buttonKey: unknown): boolean {
    const key = String(buttonKey ?? '');
    return !!key && !this.matrixKeys.some(item => item.toLowerCase() === key.toLowerCase());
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

  private emptyForm(): ChatButtonDefinition {
    return {
      buttonKey: '',
      label: '',
      module: 'chat',
      availability: 'ProductionReady',
      productionStatus: 'ProductionReady',
      showOnMobile: true,
      showOnAdmin: true,
      endpoint: '',
      httpMethod: 'POST',
      notes: '',
      disabledMessage: '',
    };
  }
}
