import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminKidsService } from '../../../core/admin-api/admin-kids.service';
import {
  AdminKidsApproval,
  AdminKidsCard,
  KIDS_APPROVAL_STATUS_OPTIONS,
  kidsApprovalStatusLabel,
  kidsCardBlocked,
} from '../../../core/admin-api/admin-kids.models';
import { formatAdminDate, formatAdminMoney } from '../../../core/admin-api/content-status.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';

type Tab = 'cards' | 'approvals';

@Component({
  selector: 'app-kids-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './kids-admin.component.html',
  styleUrl: './kids-admin.component.scss',
})
export class KidsAdminComponent implements OnInit {
  #api = inject(AdminKidsService);
  #errors = inject(ApiErrorService);

  readonly statusOptions = KIDS_APPROVAL_STATUS_OPTIONS;
  readonly approvalLabel = kidsApprovalStatusLabel;
  readonly isBlocked = kidsCardBlocked;
  readonly formatDate = formatAdminDate;
  readonly formatMoney = formatAdminMoney;

  tab = signal<Tab>('cards');
  loading = signal(false);
  error = signal('');
  cards = signal<AdminKidsCard[]>([]);
  approvals = signal<AdminKidsApproval[]>([]);

  cardFilters = { take: 100 };
  approvalFilters = { take: 100, status: '' };

  ngOnInit(): void {
    this.load();
  }

  setTab(tab: Tab): void {
    this.tab.set(tab);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    if (this.tab() === 'cards') {
      this.#api.getCards(this.cardFilters).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.handleCardsResponse(response),
        error: err => this.handleError(err),
      });
      return;
    }
    this.#api.getApprovals(this.approvalFilters).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => this.handleApprovalsResponse(response),
      error: err => this.handleError(err),
    });
  }

  private handleCardsResponse(response: { status?: boolean; value?: AdminKidsCard[]; data?: AdminKidsCard[]; msg?: string }): void {
    if (response.status === false) {
      this.error.set(response.msg ?? 'No se pudieron cargar tarjetas Kids.');
      return;
    }
    this.cards.set((response.value ?? response.data ?? []) as AdminKidsCard[]);
  }

  private handleApprovalsResponse(response: { status?: boolean; value?: AdminKidsApproval[]; data?: AdminKidsApproval[]; msg?: string }): void {
    if (response.status === false) {
      this.error.set(response.msg ?? 'No se pudieron cargar aprobaciones Kids.');
      return;
    }
    this.approvals.set((response.value ?? response.data ?? []) as AdminKidsApproval[]);
  }

  private handleError(err: unknown): void {
    this.error.set(this.#errors.getErrorMessage(err));
  }
}
