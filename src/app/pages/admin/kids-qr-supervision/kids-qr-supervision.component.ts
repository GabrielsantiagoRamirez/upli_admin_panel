import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { finalize } from 'rxjs/operators';
import {
  AdminKidsQrApproval,
  AdminKidsQrMetrics,
  AdminKidsQrSession,
  KIDS_QR_SESSION_STATUSES,
} from '../../../core/admin-api/admin-kids-qr.models';
import { AdminKidsQrService } from '../../../core/admin-api/admin-kids-qr.service';
import {
  isKidsQrSessionTerminal,
  kidsQrApprovalStatusLabel,
  kidsQrSessionStatusLabel,
  normalizeKidsQrTake,
} from '../../../core/admin-api/admin-kids-qr.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse, isApiFailure } from '../../../core/admin-api/api-response.models';
import { formatAdminDate, formatAdminMoney } from '../../../core/admin-api/content-status.util';
import { formatBusinessEntity, formatChildEntity, formatGuardianEntity } from '../../../core/admin-api/admin-entity-display.util';

type KidsQrTab = 'sessions' | 'approvals';

@Component({
  selector: 'app-kids-qr-supervision',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './kids-qr-supervision.component.html',
  styleUrl: './kids-qr-supervision.component.scss',
})
export class KidsQrSupervisionComponent implements OnInit {
  #api = inject(AdminKidsQrService);
  #errors = inject(ApiErrorService);
  #route = inject(ActivatedRoute);
  #router = inject(Router);

  readonly statuses = KIDS_QR_SESSION_STATUSES;
  readonly sessionStatusLabel = kidsQrSessionStatusLabel;
  readonly approvalStatusLabel = kidsQrApprovalStatusLabel;
  readonly formatDate = formatAdminDate;
  readonly formatMoney = formatAdminMoney;
  readonly childDisplay = (row: AdminKidsQrSession | AdminKidsQrApproval) =>
    formatChildEntity(row as unknown as Record<string, unknown>);
  readonly guardianDisplay = (row: AdminKidsQrApproval) =>
    formatGuardianEntity(row as unknown as Record<string, unknown>);
  readonly businessDisplay = (row: AdminKidsQrSession | AdminKidsQrApproval) =>
    formatBusinessEntity(row as unknown as Record<string, unknown>);
  readonly isTerminal = isKidsQrSessionTerminal;

  tab = signal<KidsQrTab>('sessions');
  loading = signal(false);
  error = signal('');
  success = signal('');
  sessions = signal<AdminKidsQrSession[]>([]);
  approvals = signal<AdminKidsQrApproval[]>([]);
  metrics = signal<AdminKidsQrMetrics>({ approved: 0, rejected: 0, pending: 0, failed: 0 });
  selectedStatus = signal<number | null>(null);
  selectedStatusModel: number | null = null;
  selectedApproval = signal<AdminKidsQrApproval | null>(null);
  expiringSessionId = signal('');
  take = 100;

  filteredSessions = computed(() => {
    const status = this.selectedStatus();
    return status === null ? this.sessions() : this.sessions().filter(item => item.status === status);
  });

  ngOnInit(): void {
    const query = this.#route.snapshot.queryParamMap;
    this.take = normalizeKidsQrTake(Number(query.get('take') ?? 100));
    if (query.get('tab') === 'approvals') this.tab.set('approvals');
    const status = query.get('status');
    if (status !== null && KIDS_QR_SESSION_STATUSES.some(item => item.value === Number(status))) {
      this.selectedStatus.set(Number(status));
      this.selectedStatusModel = Number(status);
    }
    this.load();
  }

  setTab(tab: KidsQrTab): void {
    this.tab.set(tab);
    this.syncQuery();
  }

  setStatus(status: number | null): void {
    this.selectedStatusModel = status;
    this.selectedStatus.set(status);
    this.syncQuery();
  }

  load(): void {
    this.take = normalizeKidsQrTake(this.take);
    this.syncQuery();
    this.loading.set(true);
    this.error.set('');
    this.success.set('');

    forkJoin({
      sessions: this.#api.getSessions(this.take),
      approvals: this.#api.getApprovals(this.take),
      metrics: this.#api.getMetrics(),
    }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: ({ sessions, approvals, metrics }) => {
        const failure = [sessions, approvals, metrics].find(response => isApiFailure(response));
        if (failure) {
          this.error.set(failure.msg ?? failure.message ?? 'No se pudo cargar la supervisión Kids QR.');
          return;
        }
        this.sessions.set(this.extract(sessions) ?? []);
        this.approvals.set(this.extract(approvals) ?? []);
        this.metrics.set(this.extract(metrics) ?? { approved: 0, rejected: 0, pending: 0, failed: 0 });
      },
      error: error => this.error.set(this.#errors.getErrorMessage(error)),
    });
  }

  openApproval(approval: AdminKidsQrApproval): void {
    this.selectedApproval.set(approval);
  }

  closeApproval(): void {
    this.selectedApproval.set(null);
  }

  expire(session: AdminKidsQrSession): void {
    if (this.isTerminal(session.status) || this.expiringSessionId()) return;
    const confirmed = typeof window === 'undefined'
      || window.confirm(`¿Expirar la sesión ${session.publicSessionId}? Esta acción no se puede deshacer.`);
    if (!confirmed) return;

    this.expiringSessionId.set(session.publicSessionId);
    this.error.set('');
    this.success.set('');
    this.#api.expireSession(session.publicSessionId)
      .pipe(finalize(() => this.expiringSessionId.set('')))
      .subscribe({
        next: response => {
          if (isApiFailure(response)) {
            this.error.set(response.msg ?? response.message ?? 'No se pudo expirar la sesión.');
            return;
          }
          this.success.set('Sesión expirada. Los datos se recargaron desde el servidor.');
          this.reloadAfterExpire();
        },
        error: error => this.error.set(this.#errors.getErrorMessage(error)),
      });
  }

  private reloadAfterExpire(): void {
    forkJoin({
      sessions: this.#api.getSessions(this.take),
      metrics: this.#api.getMetrics(),
    }).subscribe({
      next: ({ sessions, metrics }) => {
        if (!isApiFailure(sessions)) this.sessions.set(this.extract(sessions) ?? []);
        if (!isApiFailure(metrics)) this.metrics.set(this.extract(metrics) ?? this.metrics());
      },
      error: error => this.error.set(this.#errors.getErrorMessage(error)),
    });
  }

  private extract<T>(response: ApiResponse<T>): T | null {
    return response.value ?? response.data ?? null;
  }

  private syncQuery(): void {
    void this.#router.navigate([], {
      relativeTo: this.#route,
      queryParams: {
        take: this.take,
        tab: this.tab(),
        status: this.selectedStatus(),
      },
      replaceUrl: true,
    });
  }
}
