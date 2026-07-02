import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { AdminPaymentsService } from '../../../core/admin-api/admin-payments.service';
import { PinPaymentResponse } from '../../../core/admin-api/admin-payments.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ModuleRecord, NonFinancialModulesService } from '../../../core/admin-api/non-financial-modules.service';
import { AlertService } from '../../../services/alert.service';

type QrStatus = 'Active' | 'Used' | 'Expired' | 'Cancelled' | 'Invalid' | 'Already used' | 'No permission' | 'Unknown';

interface DetectedBarcode {
  rawValue: string;
}

interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => BarcodeDetectorLike;
  }
}

@Component({
  selector: 'app-qr-scanner',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './qr-scanner.component.html',
  styleUrl: './qr-scanner.component.scss',
})
export class QrScannerComponent implements OnInit, OnDestroy {
  #api = inject(NonFinancialModulesService);
  #payments = inject(AdminPaymentsService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);
  #session = inject(AdminSessionService);
  #context = inject(BusinessContextService);
  #route = inject(ActivatedRoute);

  @ViewChild('video') video?: ElementRef<HTMLVideoElement>;

  loading = signal(false);
  cameraActive = signal(false);
  cameraError = signal('');
  error = signal('');
  validation = signal<ModuleRecord | null>(null);
  redeemResult = signal<ModuleRecord | null>(null);
  pinResult = signal<PinPaymentResponse | null>(null);
  scans = signal<ModuleRecord[]>([]);

  code = '';
  eventId = '';
  pinAmount = 0;
  pinTerminal = 'POS-001';
  mode: 'qr' | 'eventCheckin' | 'ticketValidate' | 'ciervoPin' = 'qr';
  lastPayload: ModuleRecord | null = null;

  #stream: MediaStream | null = null;
  #detector: BarcodeDetectorLike | null = null;
  #scanTimer = 0;
  #lastDetected = '';

  readonly canUseCamera = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof window !== 'undefined' && !!window.BarcodeDetector;
  isSuperAdmin = () => this.#session.isSuperAdmin();
  isOwner = () => this.#session.isBusinessOwner();
  isStaff = () => this.#session.isBusinessStaff();
  hasScannerPermission = () => !this.isStaff() || ['qr.scan', 'qr.validate', 'qr.redeem', 'events.checkin', 'tickets.validate', 'payments.pin', 'payments.capture'].some(permission => this.#session.hasPermission(permission));
  canCapturePin = () => !this.isStaff() || this.#session.hasPermission('payments.pin') || this.#session.hasPermission('payments.capture') || this.#session.hasPermission('payments.manage');
  currentBusinessId = () => this.#route.snapshot.paramMap.get('businessId') ?? this.#context.activeBusinessId() ?? this.#session.getBusinessId();

  ngOnInit(): void {
    const routeBusinessId = this.#route.snapshot.paramMap.get('businessId') ?? '';
    if (routeBusinessId) this.#context.setSelectedBusinessId(routeBusinessId);
    this.loadHistory();
  }

  ngOnDestroy(): void {
    this.stopCamera();
  }

  async startCamera(): Promise<void> {
    this.cameraError.set('');
    this.error.set('');
    if (!this.canUseCamera || !window.BarcodeDetector) {
      this.cameraError.set('Este navegador no soporta lector QR nativo. Usa entrada manual.');
      return;
    }
    try {
      this.#detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      this.#stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      const video = this.video?.nativeElement;
      if (!video) return;
      video.srcObject = this.#stream;
      await video.play();
      this.cameraActive.set(true);
      this.scanFrame();
    } catch (error) {
      this.cameraError.set(error instanceof Error ? error.message : 'No se pudo abrir la camara.');
      this.stopCamera();
    }
  }

  stopCamera(): void {
    if (this.#scanTimer) cancelAnimationFrame(this.#scanTimer);
    this.#scanTimer = 0;
    this.#stream?.getTracks().forEach(track => track.stop());
    this.#stream = null;
    this.cameraActive.set(false);
  }

  validateManual(): void {
    const value = this.code.trim();
    if (!value) {
      this.error.set(this.mode === 'ciervoPin' ? 'Ingresa el PIN CIERVO de 6 digitos.' : 'Pega o escanea un codigo QR.');
      return;
    }
    if (this.mode === 'ciervoPin') return this.capturePin(value);
    this.validateCode(value);
  }

  capturePin(pin: string): void {
    const businessId = Number(this.currentBusinessId());
    const amount = Number(this.pinAmount);
    if (!businessId || !/^\d{6}$/.test(pin) || amount <= 0) {
      this.error.set('Negocio, PIN de 6 digitos y monto son obligatorios.');
      return;
    }
    if (!this.canCapturePin()) {
      this.error.set('Sin permiso para capturar pagos con PIN CIERVO.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.pinResult.set(null);
    this.#payments.capturePinPayment({
      businessId,
      pin,
      amount,
      terminal: this.pinTerminal.trim() || 'POS-001',
      idempotencyKey: `pin-capture-${businessId}-${pin}-${Date.now()}`,
    }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false || response.success === false) {
          this.error.set(response.msg ?? response.message ?? 'No se pudo capturar el PIN.');
          return;
        }
        this.pinResult.set((response.value ?? response.data ?? {}) as PinPaymentResponse);
        this.#alerts.displaySuccess(response.msg ?? 'Pago con PIN capturado.');
      },
      error: error => this.error.set(this.#errors.getErrorMessage(error)),
    });
  }

  redeem(): void {
    const payload = this.lastPayload ?? this.buildPayload(this.code.trim());
    if (!payload['code'] && !payload['token'] && !payload['publicCode']) {
      this.error.set('Valida un QR antes de redimir.');
      return;
    }

    this.loading.set(true);
    this.error.set('');
    const request$ = this.mode === 'eventCheckin' && this.eventId.trim()
      ? this.#api.checkinEvent(this.eventId.trim(), payload)
      : this.mode === 'ticketValidate' && this.eventId.trim()
        ? this.#api.validateEventTicketQr(this.eventId.trim(), payload)
        : this.#api.redeemQr(payload);

    request$.pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false || response.success === false) {
          this.error.set(this.statusMessage(response.msg ?? response.message ?? 'No se pudo redimir.', response.value));
          this.redeemResult.set(null);
          this.loadHistory();
          return;
        }
        const value = (response.value ?? response.data ?? {}) as ModuleRecord;
        this.redeemResult.set(value);
        this.#alerts.displaySuccess(response.msg ?? 'QR redimido.');
        this.loadHistory();
      },
      error: error => {
        this.error.set(this.#errors.getErrorMessage(error));
        this.loadHistory();
      },
    });
  }

  validateCode(value: string): void {
    if (!this.hasScannerPermission()) {
      this.error.set('Sin permiso: tu cuenta de personal no tiene permisos de lector QR.');
      return;
    }

    const payload = this.buildPayload(value);
    this.lastPayload = payload;
    this.loading.set(true);
    this.error.set('');
    this.redeemResult.set(null);
    this.#api.validateQr(payload).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false || response.success === false) {
          this.validation.set({ valid: false, status: 'Invalid', msg: response.msg ?? response.message ?? 'QR invalido' });
          this.error.set(this.statusMessage(response.msg ?? response.message ?? 'QR invalido', response.value));
          this.loadHistory();
          return;
        }
        const result = (response.value ?? response.data ?? {}) as ModuleRecord;
        this.validation.set(result);
        this.code = value;
        this.loadHistory();
      },
      error: error => {
        this.validation.set({ valid: false, status: 'Invalid' });
        this.error.set(this.#errors.getErrorMessage(error));
        this.loadHistory();
      },
    });
  }

  loadHistory(): void {
    const businessId = this.currentBusinessId();
    if (this.isSuperAdmin()) {
      this.#api.adminQrScans({ page: 1, pageSize: 50 }).subscribe({
        next: r => this.scans.set(this.extractItems(r.value ?? r.data)),
        error: () => this.scans.set([]),
      });
      return;
    }
    if (this.isStaff()) {
      this.#api.myQrScans().subscribe({ next: r => this.scans.set(this.extractItems(r.value ?? r.data)), error: () => this.scans.set([]) });
      return;
    }
    if (businessId && !this.isSuperAdmin()) {
      this.#api.businessQrScans(businessId).subscribe({ next: r => this.scans.set(this.extractItems(r.value ?? r.data)), error: () => this.scans.set([]) });
      return;
    }
    this.scans.set([]);
  }

  status(): QrStatus {
    const data = this.validation();
    const raw = String(data?.['status'] ?? data?.['qrStatus'] ?? data?.['state'] ?? (data?.['valid'] === false ? 'Invalid' : 'Unknown'));
    if (/used/i.test(raw)) return raw === 'Already used' ? 'Already used' : 'Used';
    if (/expired/i.test(raw)) return 'Expired';
    if (/cancel/i.test(raw)) return 'Cancelled';
    if (/invalid/i.test(raw)) return 'Invalid';
    if (/permission|forbidden|403/i.test(raw)) return 'No permission';
    if (/active|valid/i.test(raw)) return 'Active';
    return 'Unknown';
  }

  canRedeem(): boolean {
    const data = this.validation();
    if (!data || this.status() !== 'Active') return false;
    if (data['canRedeem'] === false || data['redeemable'] === false) return false;
    if (this.isStaff() && !['qr.redeem', 'events.checkin', 'tickets.validate', 'benefits.redeem', 'giftcards.redeem', 'bookings.validate'].some(permission => this.#session.hasPermission(permission))) return false;
    return true;
  }

  statusLabel(status = this.status()): string {
    const labels: Record<QrStatus, string> = {
      Active: 'Activo',
      Used: 'Usado',
      Expired: 'Expirado',
      Cancelled: 'Cancelado',
      Invalid: 'Invalido',
      'Already used': 'Ya usado',
      'No permission': 'Sin permiso',
      Unknown: 'Desconocido',
    };
    return labels[status] ?? status;
  }

  field(...keys: string[]): string {
    const data = this.validation();
    const value = keys.map(key => data?.[key]).find(item => item !== undefined && item !== null && item !== '');
    if (value === undefined || value === null || value === '') return '-';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }

  scanValue(item: ModuleRecord, ...keys: string[]): string {
    const value = keys.map(key => item[key]).find(entry => entry !== undefined && entry !== null && entry !== '');
    if (value === undefined || value === null || value === '') return '-';
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
  }

  private scanFrame(): void {
    const video = this.video?.nativeElement;
    if (!video || !this.#detector || !this.cameraActive()) return;
    this.#detector.detect(video).then(results => {
      const value = results[0]?.rawValue?.trim();
      if (value && value !== this.#lastDetected) {
        this.#lastDetected = value;
        this.code = value;
        this.validateCode(value);
      }
    }).catch(() => {
      this.cameraError.set('No se pudo leer el frame de la camara.');
    }).finally(() => {
      if (this.cameraActive()) this.#scanTimer = requestAnimationFrame(() => this.scanFrame());
    });
  }

  private buildPayload(value: string): ModuleRecord {
    const payload: ModuleRecord = {
      code: value,
      token: value,
      publicCode: value,
      qrCode: value,
      qrToken: value,
      value,
      rawValue: value,
      scannedAt: new Date().toISOString(),
      deviceInfo: navigator.userAgent,
    };
    const businessId = this.currentBusinessId();
    if (businessId) payload['businessId'] = businessId;
    if (this.eventId.trim()) payload['eventId'] = Number(this.eventId.trim()) || this.eventId.trim();
    return payload;
  }

  private extractItems(value: unknown): ModuleRecord[] {
    if (Array.isArray(value)) return value as ModuleRecord[];
    if (value && typeof value === 'object' && Array.isArray((value as { items?: unknown[] }).items)) return (value as { items: ModuleRecord[] }).items;
    return [];
  }

  private statusMessage(message: string, value: unknown): string {
    if (/permission|forbidden|403|negocio/i.test(message)) return `Sin permiso: ${message}`;
    if (/used|usado/i.test(message)) return `Ya usado: ${message}`;
    if (/expired|expir/i.test(message)) return `Expirado: ${message}`;
    if (/cancel/i.test(message)) return `Cancelado: ${message}`;
    if (value && typeof value === 'object' && String((value as ModuleRecord)['status'] ?? '').toLowerCase() === 'used') return `Ya usado: ${message}`;
    return message;
  }
}
