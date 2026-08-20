import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  TimeoutError,
  catchError,
  concatMap,
  finalize,
  from,
  map,
  timeout,
  throwError,
  toArray,
} from 'rxjs';
import { AdminQrService } from '../../../core/admin-api/admin-qr.service';
import { QrStandardResponse, QrTypeDefinition } from '../../../core/admin-api/admin-qr.models';
import { extractQrPayloadFromRecord } from '../../../core/admin-api/admin-qr.util';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ModuleRecord } from '../../../core/admin-api/non-financial-modules.service';
import { CiervoQrDisplayComponent } from '../../../shared/ciervo-qr-display/ciervo-qr-display.component';
import { CiervoQrShareContactsComponent } from '../../../shared/ciervo-qr-share-contacts/ciervo-qr-share-contacts.component';
import { AdminEntitySearchComponent, EntitySearchSelection } from '../../../shared/admin-entity-search/admin-entity-search.component';
import { AlertService } from '../../../services/alert.service';

const MONTH_LABELS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export interface ExpiryOption {
  value: string;
  label: string;
}

export interface ImageQrResult {
  label: string;
  payload: string;
}

@Component({
  selector: 'app-admin-qr-generator',
  standalone: true,
  imports: [CommonModule, FormsModule, CiervoQrDisplayComponent, CiervoQrShareContactsComponent, AdminEntitySearchComponent],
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
  imageQrResults = signal<ImageQrResult[]>([]);
  imageFiles = signal<File[]>([]);

  readonly expiryOptions = this.buildExpiryOptions();

  selectedType = 'Generic';
  referenceId = '';
  businessId = '';
  expiresAt = '';
  metadataJson = '{}';
  paymentAmount = 0;
  paymentCurrency = 'COP';
  mode: 'universal' | 'payment' = 'universal';
  imageQrMode: 'independent' | 'bundle' = 'independent';
  businessIdLocked = false;

  isSuperAdmin = () => this.#session.isSuperAdmin();

  onBusinessPicked(selection: EntitySearchSelection): void {
    this.businessId = selection.id ?? '';
  }

  ngOnInit(): void {
    this.syncBusinessId(true);
    this.loadTypes();
  }

  syncBusinessId(force = false): void {
    const routeBusinessId = this.#route.snapshot.paramMap.get('businessId') ?? '';
    const activeId = routeBusinessId || this.#context.activeBusinessId() || this.#session.getBusinessId() || '';
    if (activeId) {
      this.#context.setSelectedBusinessId(activeId);
      if (force || !this.businessId.trim() || this.businessIdLocked) {
        this.businessId = String(activeId);
      }
      this.businessIdLocked = !this.#session.isSuperAdmin();
    }
  }

  onImagesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []).filter(file => file.type.startsWith('image/'));
    input.value = '';
    if (!files.length) return;
    const next = [...this.imageFiles(), ...files].slice(0, 5);
    if (files.length + this.imageFiles().length > 5) {
      this.#alerts.displayError('Maximo 5 fotos por lote.');
    }
    this.imageFiles.set(next);
  }

  clearImages(): void {
    this.imageFiles.set([]);
    this.imageQrResults.set([]);
  }

  removeImageFile(index: number): void {
    this.imageFiles.update(list => list.filter((_, i) => i !== index));
  }

  generateImageQrs(): void {
    const files = this.imageFiles();
    if (!files.length) {
      this.#alerts.displayError('Selecciona al menos una foto.');
      return;
    }
    this.error.set('');
    this.generated.set(null);
    this.imageQrResults.set([]);
    this.loading.set(true);

    const businessId = Number(this.businessId) || this.businessId || undefined;
    const expiresAt = this.expiresAt.trim() || undefined;

    if (this.imageQrMode === 'bundle') {
      const referenceId = `imgs-${Date.now()}`;
      const payload: ModuleRecord = {
        type: 'Generic',
        referenceId,
        kind: 'image-bundle',
        imageCount: files.length,
        imageNames: files.map(f => f.name),
      };
      if (businessId) payload['businessId'] = businessId;
      if (expiresAt) payload['expiresAt'] = expiresAt;

      this.#qr.generate(payload).pipe(
        timeout(25000),
        finalize(() => this.loading.set(false)),
      ).subscribe({
        next: response => {
          if (response.status === false || response.success === false) {
            const message = response.msg ?? response.message ?? 'No se pudo generar el QR del lote.';
            this.error.set(message);
            this.#alerts.displayError(message);
            return;
          }
          const value = (response.value ?? response.data ?? null) as QrStandardResponse | null;
          const qrPayload = extractQrPayloadFromRecord(value as ModuleRecord);
          if (!qrPayload) {
            const message = 'El backend respondio sin qrPayload para el lote.';
            this.error.set(message);
            this.#alerts.displayError(message);
            return;
          }
          this.generated.set(value);
          this.imageQrResults.set([{ label: `Lote (${files.length} fotos)`, payload: qrPayload }]);
          this.#alerts.displaySuccess('QR conjunto generado.');
        },
        error: error => this.handleGenerateError(error),
      });
      return;
    }

    from(files).pipe(
      concatMap((file, index) => {
        const payload: ModuleRecord = {
          type: 'Generic',
          referenceId: `img-${Date.now()}-${index + 1}`,
          kind: 'image',
          imageName: file.name,
          imageIndex: index + 1,
        };
        if (businessId) payload['businessId'] = businessId;
        if (expiresAt) payload['expiresAt'] = expiresAt;
        return this.#qr.generate(payload).pipe(
          timeout(25000),
          map(response => ({ file, response })),
        );
      }),
      toArray(),
      finalize(() => this.loading.set(false)),
    ).subscribe({
      next: rows => {
        const results: ImageQrResult[] = [];
        for (const row of rows) {
          if (row.response.status === false || row.response.success === false) {
            this.#alerts.displayError(row.response.msg ?? `No se pudo generar QR para ${row.file.name}.`);
            continue;
          }
          const value = (row.response.value ?? row.response.data ?? null) as QrStandardResponse | null;
          const qrPayload = extractQrPayloadFromRecord(value as ModuleRecord);
          if (!qrPayload) continue;
          results.push({ label: row.file.name, payload: qrPayload });
        }
        this.imageQrResults.set(results);
        if (results.length) {
          this.generated.set(null);
          this.#alerts.displaySuccess(`${results.length} QR independientes listos.`);
        } else {
          this.error.set('No se genero ningun QR de imagen.');
        }
      },
      error: error => this.handleGenerateError(error),
    });
  }

  private buildExpiryOptions(): ExpiryOption[] {
    const options: ExpiryOption[] = [{ value: '', label: 'Sin expiracion' }];
    const now = new Date();
    const startYear = Math.max(2026, now.getFullYear());
    let year = startYear;
    let month = year === now.getFullYear() ? now.getMonth() : 0;
    const hours = [12, 18, 23];
    for (let i = 0; i < 24; i++) {
      for (const hour of hours) {
        const date = new Date(year, month + 1, 0, hour, 0, 0, 0);
        if (date.getTime() <= now.getTime()) continue;
        const pad = (n: number) => String(n).padStart(2, '0');
        options.push({
          value: date.toISOString(),
          label: `${date.getFullYear()} ${MONTH_LABELS[date.getMonth()]} · ${pad(hour)}:00`,
        });
      }
      month += 1;
      if (month > 11) {
        month = 0;
        year += 1;
      }
    }
    return options;
  }

  loadTypes(): void {
    this.typesLoading.set(true);
    this.error.set('');
    this.#qr.getTypes().pipe(
      timeout(20000),
      finalize(() => this.typesLoading.set(false)),
      catchError(error => {
        const message = error instanceof TimeoutError
          ? 'El backend tardo demasiado en responder al cargar tipos QR.'
          : this.#errors.getErrorMessage(error);
        this.error.set(message);
        this.#alerts.displayError(message);
        return throwError(() => error);
      }),
    ).subscribe({
      next: response => {
        if (response.status === false) {
          const message = response.msg ?? 'No se pudieron cargar los tipos QR.';
          this.error.set(message);
          this.#alerts.displayError(message);
          return;
        }
        const items = (response.value ?? response.data ?? []) as QrTypeDefinition[];
        this.types.set(Array.isArray(items) ? items : []);
        if (this.types().length && !this.types().some(item => item.type === this.selectedType)) {
          this.selectedType = String(this.types()[0].type ?? 'Generic');
        }
      },
    });
  }

  generate(): void {
    this.error.set('');
    this.generated.set(null);
    this.imageQrResults.set([]);
    this.syncBusinessId();
    const businessId = Number(this.businessId);
    if (this.#session.isSuperAdmin() && !businessId) {
      const message = 'Selecciona un comercio para generar el QR como superadmin.';
      this.error.set(message);
      this.#alerts.displayError(message);
      return;
    }
    if (this.mode === 'payment') {
      if (!businessId) {
        const message = 'Negocio obligatorio para QR de pago.';
        this.error.set(message);
        this.#alerts.displayError(message);
        return;
      }
      if (!(this.paymentAmount > 0)) {
        const message = 'Ingresa un monto mayor a 0 para el QR de pago.';
        this.error.set(message);
        this.#alerts.displayError(message);
        return;
      }
      this.loading.set(true);
      const payload: ModuleRecord = {
        amount: Number(this.paymentAmount),
        currency: (this.paymentCurrency || 'COP').trim().toUpperCase() || 'COP',
      };
      this.#qr.createBusinessPaymentQr(businessId, payload).pipe(
        timeout(25000),
        finalize(() => this.loading.set(false)),
      ).subscribe({
        next: response => this.handleGenerateResponse(response),
        error: error => this.handleGenerateError(error),
      });
      return;
    }

    const metadata = this.parseMetadata();
    if (this.metadataJson.trim() && this.metadataJson.trim() !== '{}' && !metadata) {
      // parseMetadata ya seteo el error
      this.#alerts.displayError(this.error() || 'Metadata JSON invalido.');
      return;
    }

    const payload: ModuleRecord = { type: this.selectedType };
    if (this.referenceId.trim()) payload['referenceId'] = this.referenceId.trim();
    if (businessId) payload['businessId'] = businessId;
    if (this.expiresAt.trim()) payload['expiresAt'] = this.expiresAt.trim();
    if (metadata) Object.assign(payload, metadata);

    this.loading.set(true);
    this.#qr.generate(payload).pipe(
      timeout(25000),
      finalize(() => this.loading.set(false)),
    ).subscribe({
      next: response => this.handleGenerateResponse(response),
      error: error => this.handleGenerateError(error),
    });
  }

  qrPayload(): string {
    return extractQrPayloadFromRecord(this.generated() as ModuleRecord);
  }

  typeLabel(item: QrTypeDefinition): string {
    return String(item.label ?? item.type ?? '-');
  }

  private handleGenerateResponse(response: {
    status?: boolean;
    success?: boolean;
    msg?: string;
    message?: string;
    value?: QrStandardResponse;
    data?: QrStandardResponse;
  }): void {
    if (response.status === false || response.success === false) {
      const message = response.msg ?? response.message ?? 'No se pudo generar el QR.';
      this.error.set(message);
      this.#alerts.displayError(message);
      return;
    }
    const value = (response.value ?? response.data ?? null) as QrStandardResponse | null;
    this.generated.set(value);
    if (!extractQrPayloadFromRecord(value as ModuleRecord)) {
      const message = 'El backend respondio sin qrPayload. No se puede dibujar la imagen.';
      this.error.set(message);
      this.#alerts.displayError(message);
      return;
    }
    this.#alerts.displaySuccess(response.msg ?? 'QR generado.');
  }

  private handleGenerateError(error: unknown): void {
    let message = error instanceof TimeoutError
      ? 'El backend tardo demasiado en generar el QR. Intenta de nuevo.'
      : this.#errors.getErrorMessage(error);
    const lower = message.toLowerCase();
    if (lower.includes('no autorizado') || lower.includes('unauthorized') || lower.includes('forbid')) {
      message = 'No autorizado para generar QR de pago en este negocio. Verifica que el ID coincida con tu comercio activo y que seas el dueno.';
    } else if (/ownertype.*required/i.test(lower)) {
      message = 'Solo el dueño del comercio puede generar este QR. Inicia sesión como owner o selecciona un negocio activo.';
    }
    this.error.set(message);
    this.#alerts.displayError(message);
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
