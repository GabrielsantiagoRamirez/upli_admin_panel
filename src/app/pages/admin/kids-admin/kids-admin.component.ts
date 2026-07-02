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
import {
  formatBusinessEntity,
  formatChildEntity,
  formatGuardianEntity,
} from '../../../core/admin-api/admin-entity-display.util';
import { AdminEntitySearchComponent, EntitySearchSelection } from '../../../shared/admin-entity-search/admin-entity-search.component';
import { extractApiPaged } from '../../../core/admin-api/admin-list.util';

type Tab = 'cards' | 'approvals';

@Component({
  selector: 'app-kids-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AdminEntitySearchComponent],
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
  readonly childDisplay = formatChildEntity;
  readonly guardianDisplay = formatGuardianEntity;
  readonly businessDisplay = formatBusinessEntity;

  tab = signal<Tab>('cards');
  loading = signal(false);
  error = signal('');
  cards = signal<AdminKidsCard[]>([]);
  approvals = signal<AdminKidsApproval[]>([]);
  totalPages = signal(1);

  cardFilters = { page: 1, pageSize: 20, guardianCiervoId: '', childCiervoId: '', q: '' };
  approvalFilters = { page: 1, pageSize: 20, status: '', guardianCiervoId: '', childCiervoId: '', q: '' };

  ngOnInit(): void {
    this.load();
  }

  setTab(tab: Tab): void {
    this.tab.set(tab);
    this.load();
  }

  onGuardianPicked(selection: EntitySearchSelection): void {
    const ciervoId = selection.ciervoId ?? '';
    this.cardFilters.guardianCiervoId = ciervoId;
    this.approvalFilters.guardianCiervoId = ciervoId;
  }

  onChildPicked(selection: EntitySearchSelection): void {
    const ciervoId = selection.ciervoId ?? '';
    this.cardFilters.childCiervoId = ciervoId;
    this.approvalFilters.childCiervoId = ciervoId;
  }

  load(page = this.tab() === 'cards' ? this.cardFilters.page : this.approvalFilters.page): void {
    if (this.tab() === 'cards') this.cardFilters.page = page;
    else this.approvalFilters.page = page;

    this.loading.set(true);
    this.error.set('');

    if (this.tab() === 'cards') {
      this.#api.getCards(this.cardFilters).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => {
          if (response.status === false) {
            this.error.set(response.msg ?? 'No se pudieron cargar tarjetas Kids.');
            return;
          }
          const paged = extractApiPaged<AdminKidsCard>(response);
          this.cards.set(paged.items);
          this.totalPages.set(paged.totalPages);
        },
        error: err => this.handleError(err),
      });
      return;
    }

    this.#api.getApprovals(this.approvalFilters).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudieron cargar aprobaciones Kids.');
          return;
        }
        const paged = extractApiPaged<AdminKidsApproval>(response);
        this.approvals.set(paged.items);
        this.totalPages.set(paged.totalPages);
      },
      error: err => this.handleError(err),
    });
  }

  private handleError(err: unknown): void {
    this.error.set(this.#errors.getErrorMessage(err));
  }
}
