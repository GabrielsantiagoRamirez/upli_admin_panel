import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminQrService } from '../../../core/admin-api/admin-qr.service';
import { QrStandardResponse, QrTypeDefinition } from '../../../core/admin-api/admin-qr.models';
import { extractQrPayloadFromRecord } from '../../../core/admin-api/admin-qr.util';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ModuleRecord } from '../../../core/admin-api/non-financial-modules.service';
import { CiervoQrDisplayComponent } from '../../../shared/ciervo-qr-display/ciervo-qr-display.component';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-admin-qr-generator',
  standalone: true,
  imports: [CommonModule, FormsModule, CiervoQrDisplayComponent],
  templateUrl: './admin-qr-generator.component.html',
  styleUrl: './admin-qr-generator.component.scss',
})
export class AdminQrGeneratorComponent implements OnInit {
  #qr = inject(AdminQrService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);
  #session = inject(AdminSessionService);
  #context = inject(BusinessContextService);
  #route = inject(ActivatedRoute);

  loading = signal(false);
  typesLoading = signal(false);
  error = signal('');
  types = signal<QrTypeDefinition[]>([]);
  generated = signal<QrStandardResponse | null>(null);

  selectedType = 'Generic';
  referenceId = '';
  businessId = '';
  expiresAt = '';
  metadataJson = '{}';
  paymentAmount = 0;
  mode: 'universal' | 'payment' = 'universal';

  ngOnInit(): void {
    const routeBusinessId = this.#route.snapshot.paramMap.get('businessId') ?? '';
    if (routeBusinessId) {
      this.#context.setSelectedBusinessId(routeBusinessId);
      this.businessId = routeBusinessId;
    } else {
      this.businessId = this.#context.activeBusinessId() ?? this.#session.getBusinessId() ?? '';
    }
    this.loadTypes();
  }

  loadTypes(): void {
    this.typesLoading.set(true);
    this.#qr.getTypes().pipe(finalize(() => this.typesLoading.set(false))).subscribe({
      next: response => {
        const items = (response.value ?? response.data ?? []) as QrTypeDefinition[];
        this.types.set(Array.isArray(items) ? items : []);
        if (this.types().length && !this.types().some(item => item.type === this.selectedType)) {
          this.selectedType = String(this.types()[0].type ?? 'Generic');
        }
      },
      error: error => this.error.set(this.#errors.getErrorMessage(error)),
    });
  }

  generate(): void {
    this.error.set('');
    this.generated.set(null);
    const businessId = Number(this.businessId);
    if (this.mode === 'payment') {
      if (!businessId) {
        this.error.set('Negocio obligatorio para QR de pago.');
        return;
      }
      this.loading.set(true);
      const payload: ModuleRecord = {};
      if (this.paymentAmount > 0) payload['amount'] = this.paymentAmount;
      this.#qr.createBusinessPaymentQr(businessId, payload).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.handleGenerateResponse(response),
        error: error => this.error.set(this.#errors.getErrorMessage(error)),
      });
      return;
    }

    const payload: ModuleRecord = { type: this.selectedType };
    if (this.referenceId.trim()) payload['referenceId'] = this.referenceId.trim();
    if (businessId) payload['businessId'] = businessId;
    if (this.expiresAt.trim()) payload['expiresAt'] = this.expiresAt.trim();
    const metadata = this.parseMetadata();
    if (metadata) Object.assign(payload, metadata);

    this.loading.set(true);
    this.#qr.generate(payload).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => this.handleGenerateResponse(response),
      error: error => this.error.set(this.#errors.getErrorMessage(error)),
    });
  }

  qrPayload(): string {
    return extractQrPayloadFromRecord(this.generated() as ModuleRecord);
  }

  typeLabel(item: QrTypeDefinition): string {
    return String(item.label ?? item.type ?? '-');
  }

  private handleGenerateResponse(response: { status?: boolean; success?: boolean; msg?: string; message?: string; value?: QrStandardResponse; data?: QrStandardResponse }): void {
    if (response.status === false || response.success === false) {
      this.error.set(response.msg ?? response.message ?? 'No se pudo generar el QR.');
      return;
    }
    const value = (response.value ?? response.data ?? null) as QrStandardResponse | null;
    this.generated.set(value);
    this.#alerts.displaySuccess(response.msg ?? 'QR generado.');
  }

  private parseMetadata(): ModuleRecord | null {
    const raw = this.metadataJson.trim();
    if (!raw || raw === '{}') return null;
    try {
      const parsed = JSON.parse(raw) as unknown;
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as ModuleRecord) : null;
    } catch {
      this.error.set('Metadata JSON invalido.');
      return null;
    }
  }
}
