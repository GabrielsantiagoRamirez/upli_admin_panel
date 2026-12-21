import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminPaymentsService } from '../../../core/admin-api/admin-payments.service';
import { NfcChargeResponse, NfcValidateResponse } from '../../../core/admin-api/admin-payments.models';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { AlertService } from '../../../services/alert.service';

type NfcMode = 'session' | 'physical';

@Component({
  selector: 'app-nfc-charge',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './nfc-charge.component.html',
  styleUrl: './nfc-charge.component.scss',
})
export class NfcChargeComponent implements OnInit {
  #payments = inject(AdminPaymentsService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);
  #session = inject(AdminSessionService);
  #context = inject(BusinessContextService);
  #route = inject(ActivatedRoute);

  loading = signal(false);
  error = signal('');
  validation = signal<NfcValidateResponse | null>(null);
  chargeResult = signal<NfcChargeResponse | null>(null);

  mode: NfcMode = 'session';
  token = '';
  physicalCardUid = '';
  amount = 0;
  currency = 'COP';
  terminal = 'POS-1';
  sessionLockedAmount: number | null = null;

  isSuperAdmin = () => this.#session.isSuperAdmin();
  canCharge = () =>
    this.#session.isBusinessOwner() ||
    this.#session.isSuperAdmin() ||
    ['payments.pin', 'payments.capture', 'payments.manage', 'payments.view'].some(p => this.#session.hasPermission(p));

  businessId = (): number => Number(this.#route.snapshot.paramMap.get('businessId') ?? this.#context.activeBusinessId() ?? this.#session.getBusinessId() ?? 0);

  ngOnInit(): void {
    const routeBusinessId = this.#route.snapshot.paramMap.get('businessId') ?? '';
    if (routeBusinessId) this.#context.setSelectedBusinessId(routeBusinessId);
    if (this.isSuperAdmin()) {
      this.error.set('Esta pantalla es para dueño/staff del comercio. SuperAdmin audita en Auditoría financiera (eventos ciervo_nfc_*).');
    } else if (!this.businessId()) {
      this.error.set('Selecciona un negocio activo para cobrar por NFC.');
    } else if (!this.canCharge()) {
      this.error.set('Sin permiso para cobrar con NFC CIERVO.');
    }
  }

  setMode(mode: NfcMode): void {
    this.mode = mode;
    this.validation.set(null);
    this.chargeResult.set(null);
    this.error.set('');
    this.sessionLockedAmount = null;
  }

  validateSession(): void {
    const businessId = this.businessId();
    const token = this.token.trim();
    if (!businessId || !token) {
      this.error.set('Negocio y token de sesión son obligatorios.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.validation.set(null);
    this.#payments
      .validateNfcSession({ businessId, token })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: response => {
          const value = (response.value ?? response.data ?? {}) as NfcValidateResponse;
          this.validation.set(value);
          if (value.valid && value.amount != null) {
            this.amount = Number(value.amount);
            this.currency = String(value.currency ?? this.currency);
            this.sessionLockedAmount = this.amount;
          } else {
            this.sessionLockedAmount = null;
            this.error.set(this.mapError(value.reason ?? response.msg ?? response.message ?? 'Token inválido o expirado.'));
          }
        },
        error: err => this.error.set(this.mapError(this.#errors.getErrorMessage(err))),
      });
  }

  charge(): void {
    const businessId = this.businessId();
    if (!businessId || !this.canCharge()) {
      this.error.set('Negocio o permisos insuficientes.');
      return;
    }

    const amount = Number(this.amount);
    if (amount <= 0) {
      this.error.set('Monto debe ser mayor a cero.');
      return;
    }

    if (this.mode === 'session') {
      const token = this.token.trim();
      if (!token) {
        this.error.set('Token de sesión requerido.');
        return;
      }
      const preview = this.validation();
      if (preview?.valid && preview.amount != null && Number(preview.amount) !== amount) {
        this.error.set('El monto debe coincidir con el de la sesión NFC.');
        return;
      }
      this.runCharge({
        idempotencyKey: `charge-${crypto.randomUUID()}`,
        businessId,
        token,
        amount,
        currency: this.currency.trim() || 'COP',
        terminal: this.terminal.trim() || 'POS-1',
        deviceInfo: 'panel-web',
      });
      return;
    }

    const uid = this.physicalCardUid.trim();
    if (!uid) {
      this.error.set('UID de tarjeta física requerido.');
      return;
    }
    this.runCharge({
      idempotencyKey: `charge-phys-${crypto.randomUUID()}`,
      businessId,
      physicalCardUid: uid,
      amount,
      currency: this.currency.trim() || 'COP',
      terminal: this.terminal.trim() || 'POS-1',
      deviceInfo: 'panel-web',
    });
  }

  reset(): void {
    this.token = '';
    this.physicalCardUid = '';
    this.amount = 0;
    this.sessionLockedAmount = null;
    this.validation.set(null);
    this.chargeResult.set(null);
    this.error.set('');
  }

  amountLocked(): boolean {
    return this.mode === 'session' && this.sessionLockedAmount !== null;
  }

  deliveryPaid(): boolean {
    return String(this.chargeResult()?.deliveryOrderStatus ?? '').toLowerCase() === 'paid';
  }

  mapError(message: string): string {
    const lower = message.toLowerCase();
    if (lower.includes('token') && (lower.includes('invalid') || lower.includes('expirado') || lower.includes('expired'))) {
      return 'Token inválido o expirado. Pide al cliente regenerar la sesión NFC en la app.';
    }
    if (lower.includes('hold') || lower.includes('insufficient')) {
      return 'Hold insuficiente o saldo insuficiente. Cancela la sesión y reintenta.';
    }
    if (lower.includes('no autorizado') || lower.includes('403') || lower.includes('forbidden')) {
      return 'No autorizado: tu usuario no es staff de este comercio.';
    }
    if (lower.includes('nfc') && lower.includes('plan') || lower.includes('plus')) {
      return 'NFC no disponible para el plan del cliente. Usa otro método de pago.';
    }
    return message;
  }

  private runCharge(payload: Parameters<AdminPaymentsService['chargeNfc']>[0]): void {
    this.loading.set(true);
    this.error.set('');
    this.chargeResult.set(null);
    this.#payments
      .chargeNfc(payload)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: response => {
          if (response.status === false || response.success === false) {
            this.error.set(this.mapError(response.msg ?? response.message ?? 'No se pudo cobrar.'));
            return;
          }
          const value = (response.value ?? response.data ?? {}) as NfcChargeResponse;
          this.chargeResult.set(value);
          this.#alerts.displaySuccess('Cobro NFC confirmado.');
        },
        error: err => this.error.set(this.mapError(this.#errors.getErrorMessage(err))),
      });
  }
}
