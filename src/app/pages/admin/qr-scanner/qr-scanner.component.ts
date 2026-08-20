import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, switchMap, map, Observable } from 'rxjs';
import { AdminBookingsService } from '../../../core/admin-api/admin-bookings.service';
import { AdminOrganizerTicketsService } from '../../../core/admin-api/admin-organizer-tickets.service';
import { TicketsValidateResponse } from '../../../core/admin-api/admin-organizer-tickets.models';
import { AdminQrService } from '../../../core/admin-api/admin-qr.service';
import { QrResolveResult } from '../../../core/admin-api/admin-qr.models';
import { buildQrScanPayload, extractTokenFromRaw } from '../../../core/admin-api/admin-qr.util';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { AdminPaymentsService } from '../../../core/admin-api/admin-payments.service';
import { PinPaymentResponse } from '../../../core/admin-api/admin-payments.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ModuleRecord, NonFinancialModulesService } from '../../../core/admin-api/non-financial-modules.service';
import { AlertService } from '../../../services/alert.service';
import jsQR from 'jsqr';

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

type ScanHandlerKind = 'universal' | 'payment' | 'booking' | 'gift_card' | 'ticket' | 'event_checkin';

@Component({
  selector: 'app-qr-scanner',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './qr-scanner.component.html',
  styleUrl: './qr-scanner.component.scss',
})
export class QrScannerComponent implements OnInit, OnDestroy {
  #api = inject(NonFinancialModulesService);
  #tickets = inject(AdminOrganizerTicketsService);
  #qr = inject(AdminQrService);
  #bookings = inject(AdminBookingsService);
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
  resolveResult = signal<QrResolveResult | null>(null);
  handlerKind = signal<ScanHandlerKind>('universal');

  code = '';
  eventId = '';
  pinAmount = 0;
  pinTerminal = 'POS-001';
  mode: 'qr' | 'eventCheckin' | 'ticketValidate' | 'ciervoPin' = 'qr';
  lastRaw = '';

  #stream: MediaStream | null = null;
  #detector: BarcodeDetectorLike | null = null;
  #scanTimer = 0;
  #lastDetected = '';
  #canvas: HTMLCanvasElement | null = null;

  readonly canUseCamera = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
  isSuperAdmin = () => this.#session.isSuperAdmin();
  isOwner = () => this.#session.isBusinessOwner();
  isStaff = () => this.#session.isBusinessStaff();
  hasScannerPermission = () => !this.isStaff() || ['qr.scan', 'qr.validate', 'qr.redeem', 'events.checkin', 'tickets.validate', 'payments.pin', 'payments.capture'].some(permission => this.#session.hasPermission(permission));
  canCapturePin = () => !this.isStaff() || this.#session.hasPermission('payments.pin') || this.#session.hasPermission('payments.capture') || this.#session.hasPermission('payments.manage');
  currentBusinessId = () => this.#route.snapshot.paramMap.get('businessId') ?? this.#context.activeBusinessId() ?? this.#session.getBusinessId();
  generatorLink = () => {
    if (this.isSuperAdmin()) return '/admin/qr-generator';
    const businessId = this.currentBusinessId();
    if (this.isOwner() && businessId) return `/owner/businesses/${businessId}/qr-generator`;
    if (this.isStaff()) return '/staff/qr-generator';
    return '/admin/qr-generator';
  };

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
    if (!this.canUseCamera) {
      this.cameraError.set('Este navegador no soporta acceso a camara. Usa entrada manual.');
      return;
    }
    try {
      if (window.BarcodeDetector) {
        this.#detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      } else {
        this.#detector = null;
      }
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
    this.processScan(value);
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
    const raw = this.lastRaw || this.code.trim();
    if (!raw) {
      this.error.set('Valida un QR antes de redimir.');
      return;
    }

    this.loading.set(true);
    this.error.set('');
    const extras = this.scanExtras();
    const request$ = this.mode === 'eventCheckin' && this.eventId.trim()
      ? this.#api.checkinEvent(this.eventId.trim(), buildQrScanPayload(raw, extras))
      : this.mode === 'ticketValidate' && this.eventId.trim()
        ? this.#api.validateEventTicketQr(this.eventId.trim(), buildQrScanPayload(raw, extras))
        : this.#qr.redeem(raw, extras);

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
        this.validation.set({ ...(this.validation() ?? {}), ...value, status: value['status'] ?? 'Used' });
        this.#alerts.displaySuccess(response.msg ?? 'QR redimido.');
        this.loadHistory();
      },
      error: error => {
        this.error.set(this.#errors.getErrorMessage(error));
        this.loadHistory();
      },
    });
  }

  processScan(raw: string): void {
    if (!this.hasScannerPermission()) {
      this.error.set('Sin permiso: tu cuenta de personal no tiene permisos de lector QR.');
      return;
    }

    this.lastRaw = raw;
    this.code = raw;
    this.loading.set(true);
    this.error.set('');
    this.redeemResult.set(null);
    this.resolveResult.set(null);

    if (this.mode === 'eventCheckin' && this.eventId.trim()) {
      this.handlerKind.set('event_checkin');
      this.#api.checkinEvent(this.eventId.trim(), buildQrScanPayload(raw, this.scanExtras())).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.handleApiValidation(response, 'event_checkin'),
        error: error => this.handleScanError(error),
      });
      return;
    }

    if (this.mode === 'ticketValidate' || this.isCiervoTicketRaw(raw)) {
      this.validateCiervoTicket(raw);
      return;
    }

    this.#qr.resolve(raw).pipe(
      switchMap(resolveResponse => {
        if (resolveResponse.status === false || resolveResponse.success === false) {
          throw new Error(resolveResponse.msg ?? resolveResponse.message ?? 'No se pudo resolver el codigo.');
        }
        const resolved = (resolveResponse.value ?? resolveResponse.data ?? {}) as QrResolveResult;
        this.resolveResult.set(resolved);
        return this.routeResolvedScan(raw, resolved);
      }),
      finalize(() => this.loading.set(false)),
    ).subscribe({
      next: result => {
        this.validation.set(result);
        this.loadHistory();
      },
      error: error => this.handleScanError(error),
    });
  }

  private validateCiervoTicket(raw: string): void {
    this.handlerKind.set('ticket');
    this.#tickets.validate(raw).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false || response.success === false) {
          this.handleApiValidation(
            { status: false, msg: response.msg ?? response.message ?? 'Ticket invalido' },
            'ticket'
          );
          return;
        }
        const value = (response.value ?? response.data ?? null) as TicketsValidateResponse | null;
        this.validation.set(this.mapTicketsValidate(value));
        if (value?.valid) {
          this.#alerts.displaySuccess(value.message ?? 'Entrada validada.');
        } else {
          this.error.set(value?.message ?? `Ticket ${value?.status ?? 'INVALID'}`);
        }
        this.loadHistory();
      },
      error: error => this.handleScanError(error),
    });
  }

  private isCiervoTicketRaw(raw: string): boolean {
    const value = raw.trim();
    return /^CIERVO-TICKET-/i.test(value) || value.toLowerCase().startsWith('ciervo://ticket');
  }

  private mapTicketsValidate(value: TicketsValidateResponse | null): ModuleRecord {
    if (!value) return { valid: false, status: 'Invalid', type: 'CiervoTicket', channel: 'ticket_code' };
    const ticketStatus = String(value.status || 'INVALID').toUpperCase();
    const status = !value.valid
      ? (ticketStatus === 'USED' ? 'Already used' : 'Invalid')
      : (ticketStatus === 'PAID' ? 'Active' : 'Used');
    return {
      valid: !!value.valid,
      status,
      ticketId: value.ticketId,
      holder: value.holder,
      entryTime: value.entryTime,
      message: value.message,
      ticketStatus: value.status,
      type: 'CiervoTicket',
      channel: 'ticket_code',
      title: value.holder || value.ticketId || 'Ticket CIERVO',
    };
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

  resolvedChannelLabel(): string {
    const channel = String(this.resolveResult()?.channel ?? this.handlerKind());
    const labels: Record<string, string> = {
      payment: 'Pago (mostrador)',
      universal: 'QR universal',
      booking_code: 'Codigo de reserva',
      ticket_code: 'Codigo de entrada',
      gift_card_code: 'Tarjeta regalo',
      event_checkin: 'Check-in evento',
      ticket: 'Ticket evento',
      booking: 'Reserva',
      gift_card: 'Gift card',
    };
    return labels[channel] ?? channel;
  }

  status(): QrStatus {
    const data = this.validation();
    const raw = String(data?.['status'] ?? data?.['qrStatus'] ?? data?.['state'] ?? (data?.['valid'] === false ? 'Invalid' : 'Unknown'));
    if (/used|attended|checked.?in/i.test(raw)) return raw === 'Already used' ? 'Already used' : 'Used';
    if (/expired/i.test(raw)) return 'Expired';
    if (/cancel/i.test(raw)) return 'Cancelled';
    if (/invalid/i.test(raw)) return 'Invalid';
    if (/permission|forbidden|403/i.test(raw)) return 'No permission';
    if (/active|valid|confirmed|pending/i.test(raw)) return 'Active';
    return 'Unknown';
  }

  canRedeem(): boolean {
    const kind = this.handlerKind();
    if (kind === 'payment' || kind === 'booking') return false;
    const data = this.validation();
    if (!data) return false;
    if (this.status() !== 'Active' && data['valid'] !== true) return false;
    if (data['canRedeem'] === false || data['redeemable'] === false) return false;
    if (this.isStaff() && !['qr.redeem', 'events.checkin', 'tickets.validate', 'benefits.redeem', 'giftcards.redeem', 'bookings.validate'].some(permission => this.#session.hasPermission(permission))) return false;
    return kind === 'universal' || kind === 'gift_card' || kind === 'ticket' || kind === 'event_checkin';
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

  private routeResolvedScan(raw: string, resolved: QrResolveResult): Observable<ModuleRecord> {
    const channel = String(resolved.channel ?? 'universal').toLowerCase();
    const extras = this.scanExtras();

    switch (channel) {
      case 'payment': {
        this.handlerKind.set('payment');
        const token = String(resolved.token ?? extractTokenFromRaw(raw));
        return this.#qr.getPaymentQr(token).pipe(map(response => this.unwrapValidation(response, { type: 'Payment', channel })));
      }
      case 'booking_code': {
        this.handlerKind.set('booking');
        const code = String(resolved.code ?? resolved.publicCode ?? raw).trim();
        return this.#bookings.getByCode(code).pipe(map(response => {
          if (response.status === false || !response.value) {
            throw new Error(response.msg ?? response.message ?? 'Reserva no encontrada.');
          }
          return { valid: true, status: response.value.status ?? 'Active', type: 'Booking', channel, booking: response.value, publicCode: code };
        }));
      }
      case 'gift_card_code': {
        this.handlerKind.set('gift_card');
        return this.#api.validateGiftCard(buildQrScanPayload(raw, extras)).pipe(map(response => this.unwrapValidation(response, { type: 'GiftCard', channel })));
      }
      case 'ticket_code': {
        this.handlerKind.set('ticket');
        return this.#tickets.validate(raw).pipe(
          map(response => {
            if (response.status === false || response.success === false) {
              throw new Error(response.msg ?? response.message ?? 'Ticket invalido.');
            }
            return this.mapTicketsValidate((response.value ?? response.data ?? null) as TicketsValidateResponse | null);
          })
        );
      }
      case 'universal':
      default: {
        this.handlerKind.set('universal');
        return this.#qr.validate(raw, extras).pipe(map(response => this.unwrapValidation(response, { type: resolved.qrType ?? 'Universal', channel: channel || 'universal' })));
      }
    }
  }

  private handleApiValidation(response: ApiResponse<ModuleRecord>, kind: ScanHandlerKind): void {
    if (response.status === false || response.success === false) {
      this.validation.set({ valid: false, status: 'Invalid', msg: response.msg ?? response.message ?? 'QR invalido' });
      this.error.set(this.statusMessage(response.msg ?? response.message ?? 'QR invalido', response.value));
      this.loadHistory();
      return;
    }
    this.validation.set((response.value ?? response.data ?? {}) as ModuleRecord);
    this.loadHistory();
  }

  private handleScanError(error: unknown): void {
    this.validation.set({ valid: false, status: 'Invalid' });
    this.error.set(error instanceof Error ? error.message : this.#errors.getErrorMessage(error));
    this.loadHistory();
  }

  private unwrapValidation(response: ApiResponse<ModuleRecord>, meta: ModuleRecord = {}): ModuleRecord {
    if (response.status === false || response.success === false) {
      throw new Error(this.statusMessage(response.msg ?? response.message ?? 'QR invalido', response.value));
    }
    return { ...(response.value ?? response.data ?? {}), ...meta, valid: true };
  }

  private scanFrame(): void {
    const video = this.video?.nativeElement;
    if (!video || !this.cameraActive()) return;
    this.decodeFrame(video).then(value => {
      if (value && value !== this.#lastDetected) {
        this.#lastDetected = value;
        this.processScan(value);
      }
    }).catch(() => {
      this.cameraError.set('No se pudo leer el frame de la camara.');
    }).finally(() => {
      if (this.cameraActive()) this.#scanTimer = requestAnimationFrame(() => this.scanFrame());
    });
  }

  private decodeFrame(video: HTMLVideoElement): Promise<string> {
    if (this.#detector) {
      return this.#detector.detect(video).then(results => results[0]?.rawValue?.trim() ?? '');
    }
    if (!video.videoWidth || !video.videoHeight) return Promise.resolve('');
    if (!this.#canvas) this.#canvas = document.createElement('canvas');
    const canvas = this.#canvas;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return Promise.resolve('');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'dontInvert' });
    return Promise.resolve(code?.data?.trim() ?? '');
  }

  private scanExtras(): ModuleRecord {
    const extras: ModuleRecord = {
      scannedAt: new Date().toISOString(),
      deviceInfo: navigator.userAgent,
    };
    const businessId = this.currentBusinessId();
    if (businessId) extras['businessId'] = businessId;
    if (this.eventId.trim()) extras['eventId'] = Number(this.eventId.trim()) || this.eventId.trim();
    return extras;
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
