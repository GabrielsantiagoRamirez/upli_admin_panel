import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { AdminSecureShipmentService } from '../../../core/admin-api/admin-secure-shipment.service';
import {
  SecureShipmentAuditEvent,
  SecureShipmentDispute,
  SecureShipmentEvidence,
  SecureShipmentHold,
  SecureShipmentPayment,
  SecureShipmentReceipt,
  SecureShipmentSummary,
} from '../../../core/admin-api/admin-secure-shipment.models';
import { formatAdminDate, formatAdminMoney } from '../../../core/admin-api/content-status.util';
import {
  extractPublicIdFromMetadata,
  secureShipmentDisputeLabel,
  secureShipmentStatusClass,
  secureShipmentStatusLabel,
} from '../../../core/admin-api/secure-shipment-status.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { SecureShipmentBadgeService } from '../../../core/admin-api/secure-shipment-badge.service';
import { AlertService } from '../../../services/alert.service';

type DisputeAction = 'resolve' | 'refund' | 'release';

@Component({
  selector: 'app-secure-shipment-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './secure-shipment-detail.component.html',
  styleUrl: './secure-shipment-detail.component.scss',
})
export class SecureShipmentDetailComponent implements OnInit {
  #api = inject(AdminSecureShipmentService);
  #errors = inject(ApiErrorService);
  #route = inject(ActivatedRoute);
  #alerts = inject(AlertService);
  #badges = inject(SecureShipmentBadgeService);

  readonly statusLabel = secureShipmentStatusLabel;
  readonly statusClass = secureShipmentStatusClass;
  readonly disputeLabel = secureShipmentDisputeLabel;
  readonly formatDate = formatAdminDate;
  readonly formatMoney = formatAdminMoney;

  loading = signal(false);
  actionLoading = signal(false);
  error = signal('');
  publicId = signal('');
  shipment = signal<SecureShipmentSummary | null>(null);
  hold = signal<SecureShipmentHold | null>(null);
  payment = signal<SecureShipmentPayment | null>(null);
  receipt = signal<SecureShipmentReceipt | null>(null);
  evidence = signal<SecureShipmentEvidence[]>([]);
  disputes = signal<SecureShipmentDispute[]>([]);
  auditEvents = signal<SecureShipmentAuditEvent[]>([]);

  modalAction = signal<DisputeAction | null>(null);
  modalDispute = signal<SecureShipmentDispute | null>(null);
  resolutionNotes = '';
  partialAmount = '';
  confirmChecked = false;

  ngOnInit(): void {
    this.#route.paramMap.subscribe(params => {
      const id = params.get('publicId') ?? '';
      this.publicId.set(id);
      if (id) this.load(id);
    });
  }

  load(publicId = this.publicId()): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      shipment: this.#api.get(publicId),
      hold: this.#api.getHold(publicId).pipe(catchError(() => of({ status: false, value: null }))),
      payment: this.#api.getPayment(publicId).pipe(catchError(() => of({ status: false, value: null }))),
      receipt: this.#api.getReceipt(publicId).pipe(catchError(() => of({ status: false, value: null }))),
      evidence: this.#api.listEvidence(publicId).pipe(catchError(() => of({ status: false, value: [] }))),
      disputes: this.#api.listDisputes(publicId).pipe(catchError(() => of({ status: false, value: [] }))),
      audit: this.#api.audit(100).pipe(catchError(() => of({ status: false, value: [] }))),
    }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: bundle => {
        const main = bundle.shipment;
        if (main.status === false || !main.value) {
          this.error.set(main.msg ?? 'Envío no encontrado.');
          return;
        }
        this.shipment.set(main.value);
        this.hold.set(bundle.hold.value ?? null);
        this.payment.set(bundle.payment.value ?? null);
        this.receipt.set(bundle.receipt.value ?? null);
        this.evidence.set((bundle.evidence.value ?? []) as SecureShipmentEvidence[]);
        this.disputes.set((bundle.disputes.value ?? []) as SecureShipmentDispute[]);
        const events = ((bundle.audit.value ?? []) as SecureShipmentAuditEvent[])
          .filter(e => extractPublicIdFromMetadata(e.metadataJson) === publicId);
        this.auditEvents.set(events);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  pinTimeline(): Array<{ label: string; done: boolean }> {
    const s = this.shipment();
    if (!s) return [];
    return [
      { label: 'PINs generados', done: s.pinsGenerated },
      { label: 'PIN emisor validado', done: s.senderPinValidated },
      { label: 'PIN receptor validado', done: s.receiverPinValidated },
    ];
  }

  openDisputeModal(dispute: SecureShipmentDispute, action: DisputeAction): void {
    this.modalDispute.set(dispute);
    this.modalAction.set(action);
    this.resolutionNotes = '';
    this.partialAmount = '';
    this.confirmChecked = false;
  }

  closeModal(): void {
    this.modalAction.set(null);
    this.modalDispute.set(null);
  }

  submitDisputeAction(): void {
    const action = this.modalAction();
    const dispute = this.modalDispute();
    const publicId = this.publicId();
    if (!action || !dispute || !publicId || !this.confirmChecked) return;

    this.actionLoading.set(true);
    const done = () => {
      this.actionLoading.set(false);
      this.closeModal();
      this.#badges.refresh();
      this.load(publicId);
    };

    if (action === 'release') {
      this.#api.releaseDispute(publicId, dispute.id, {
        idempotencyKey: crypto.randomUUID(),
      }).pipe(finalize(done)).subscribe({
        next: response => {
          if (response.status === false) {
            this.#alerts.error(response.msg ?? 'No se pudo liberar el pago.');
            return;
          }
          this.#alerts.success('Pago liberado correctamente.');
        },
        error: err => this.#alerts.error(this.#errors.getErrorMessage(err)),
      });
      return;
    }

    const body = {
      resolutionNotes: this.resolutionNotes.trim() || undefined,
      partialAmount: this.partialAmount ? Number(this.partialAmount) : undefined,
    };
    const request = action === 'refund'
      ? this.#api.refundDispute(publicId, dispute.id, body)
      : this.#api.resolveDispute(publicId, dispute.id, body);

    request.pipe(finalize(done)).subscribe({
      next: response => {
        if (response.status === false) {
          this.#alerts.error(response.msg ?? 'Acción no completada.');
          return;
        }
        this.#alerts.success(action === 'refund' ? 'Reembolso procesado.' : 'Disputa resuelta.');
      },
      error: err => this.#alerts.error(this.#errors.getErrorMessage(err)),
    });
  }

  isOpenDispute(d: SecureShipmentDispute): boolean {
    return d.status === 1;
  }

  modalTitle(): string {
    switch (this.modalAction()) {
      case 'resolve': return 'Resolver disputa';
      case 'refund': return 'Reembolsar disputa';
      case 'release': return 'Liberar pago (disputa)';
      default: return '';
    }
  }
}
