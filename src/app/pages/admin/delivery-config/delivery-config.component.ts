import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminFinancialService } from '../../../core/admin-api/admin-financial.service';
import { DeliveryCountryConfig } from '../../../core/admin-api/admin-financial.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';

const COUNTRY_LABELS: Record<string, string> = { CO: 'Colombia', CL: 'Chile', MX: 'México' };

@Component({
  selector: 'app-delivery-config',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './delivery-config.component.html',
  styleUrl: './delivery-config.component.scss',
})
export class DeliveryConfigComponent implements OnInit {
  #api = inject(AdminFinancialService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);

  loading = signal(false);
  saving = signal(false);
  error = signal('');
  configs = signal<DeliveryCountryConfig[]>([]);
  selected = signal<DeliveryCountryConfig | null>(null);
  editForm = signal<DeliveryCountryConfig>({});

  ngOnInit(): void {
    this.load();
  }

  countryLabel(code?: string): string {
    return COUNTRY_LABELS[String(code ?? '').toUpperCase()] ?? String(code ?? '-');
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.#api.getDeliveryCountryConfigs().subscribe({
      next: response => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.msg ?? response.message ?? 'No se pudo cargar la configuración.');
          return;
        }
        const list = Array.isArray(response.value) ? response.value : [];
        this.configs.set(list.sort((a, b) => String(a.countryCode).localeCompare(String(b.countryCode))));
      },
      error: err => {
        this.loading.set(false);
        this.error.set(this.#errors.getErrorMessage(err));
      },
    });
  }

  edit(config: DeliveryCountryConfig): void {
    this.selected.set(config);
    this.editForm.set({ ...config });
  }

  cancelEdit(): void {
    this.selected.set(null);
    this.editForm.set({});
  }

  save(): void {
    const form = this.editForm();
    const code = form.countryCode;
    if (!code) return;
    const validation = this.validate(form);
    if (validation) {
      this.#alerts.displayError(validation);
      return;
    }
    if (!confirm(`Guardar configuración delivery para ${this.countryLabel(code)}?`)) return;

    this.saving.set(true);
    this.#api.updateDeliveryCountryConfig(code, form).subscribe({
      next: response => {
        this.saving.set(false);
        if (response.status === false || response.success === false) {
          this.#alerts.displayError(response.msg ?? response.message ?? 'No se pudo guardar.');
          return;
        }
        this.#alerts.displaySuccess('Configuración guardada.');
        this.cancelEdit();
        this.load();
      },
      error: err => {
        this.saving.set(false);
        this.#alerts.displayError(this.#errors.getErrorMessage(err));
      },
    });
  }

  patchField(key: keyof DeliveryCountryConfig, value: unknown): void {
    this.editForm.update(f => ({ ...f, [key]: value }));
  }

  private validate(form: DeliveryCountryConfig): string | null {
    if ((form.baseFee ?? -1) < 0) return 'Tarifa base debe ser >= 0.';
    if ((form.includedKm ?? -1) < 0) return 'Km incluidos debe ser >= 0.';
    if ((form.pricePerKm ?? -1) < 0) return 'Valor km adicional debe ser >= 0.';
    const commission = Number(form.platformCommissionPercent ?? -1);
    if (commission < 0 || commission > 100) return 'Comisión debe estar entre 0 y 100.';
    if ((form.maxSearchRadiusKm ?? 0) <= 0) return 'Radio máximo debe ser > 0.';
    if ((form.peakHourMultiplier ?? 0) < 1) return 'Multiplicador hora punta debe ser >= 1.';
    if ((form.rainMultiplier ?? 0) < 1) return 'Multiplicador lluvia debe ser >= 1.';
    if ((form.holidayMultiplier ?? 0) < 1) return 'Multiplicador festivo debe ser >= 1.';
    return null;
  }
}
