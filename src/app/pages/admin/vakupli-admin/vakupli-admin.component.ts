import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminVakupliService } from '../../../core/admin-api/admin-vakupli.service';
import {
  VakupliContributionRow,
  VakupliGroupRow,
  vakupliContributionStatusLabel,
  vakupliGroupStatusLabel,
} from '../../../core/admin-api/admin-vakupli.models';
import { formatAdminDate, formatAdminMoney } from '../../../core/admin-api/content-status.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import {
  formatBusinessEntity,
  formatParticipantEntity,
  formatUserEntity,
} from '../../../core/admin-api/admin-entity-display.util';
import { AdminEntitySearchComponent, EntitySearchSelection } from '../../../shared/admin-entity-search/admin-entity-search.component';

@Component({
  selector: 'app-vakupli-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AdminEntitySearchComponent],
  templateUrl: './vakupli-admin.component.html',
  styleUrl: './vakupli-admin.component.scss',
})
export class VakupliAdminComponent implements OnInit {
  #api = inject(AdminVakupliService);
  #errors = inject(ApiErrorService);

  readonly groupStatusLabel = vakupliGroupStatusLabel;
  readonly contributionStatusLabel = vakupliContributionStatusLabel;
  readonly formatDate = formatAdminDate;
  readonly formatMoney = formatAdminMoney;
  readonly businessDisplay = formatBusinessEntity;
  readonly creatorDisplay = (row: VakupliGroupRow) => formatUserEntity(row, ['createdByUserId']);
  readonly participantDisplay = formatParticipantEntity;
  readonly isContributionPaid = (row: VakupliContributionRow) => Number(row.contributionStatus) === 5;

  loading = signal(false);
  detailLoading = signal(false);
  error = signal('');
  groups = signal<VakupliGroupRow[]>([]);
  selected = signal<VakupliGroupRow | null>(null);
  contributions = signal<VakupliContributionRow[]>([]);
  total = signal(0);

  filters = { page: 1, pageSize: 20, status: '', createdByCiervoId: '', code: '' };

  totalPages = computed(() => {
    const size = Math.max(1, this.filters.pageSize);
    return Math.max(1, Math.ceil(this.total() / size));
  });

  ngOnInit(): void {
    this.load();
  }

  onCreatorPicked(selection: EntitySearchSelection): void {
    this.filters.createdByCiervoId = selection.ciervoId ?? '';
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.#api.getGroups(this.filters).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudieron cargar grupos Vakuply.');
          this.groups.set([]);
          this.total.set(0);
          return;
        }
        this.groups.set(this.extractGroups(response));
        this.total.set(this.extractTotal(response));
      },
      error: err => {
        this.error.set(this.#errors.getErrorMessage(err));
        this.groups.set([]);
        this.total.set(0);
      },
    });
  }

  openGroup(group: VakupliGroupRow): void {
    if (!group.id) {
      this.selected.set(group);
      return;
    }
    this.selected.set(group);
    this.detailLoading.set(true);
    this.contributions.set([]);
    this.#api.getContributions(group.id).pipe(finalize(() => this.detailLoading.set(false))).subscribe({
      next: response => {
        this.contributions.set((response.value ?? response.data ?? []) as VakupliContributionRow[]);
      },
      error: () => this.contributions.set([]),
    });
  }

  prevPage(): void {
    if (this.filters.page <= 1) return;
    this.filters.page -= 1;
    this.load();
  }

  nextPage(): void {
    if (this.filters.page >= this.totalPages()) return;
    this.filters.page += 1;
    this.load();
  }

  private extractGroups(response: ApiResponse<unknown>): VakupliGroupRow[] {
    const data = response.value ?? response.data;
    if (Array.isArray(data)) return data as VakupliGroupRow[];
    if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown[] }).items)) {
      return (data as { items: VakupliGroupRow[] }).items;
    }
    return [];
  }

  private extractTotal(response: ApiResponse<unknown>): number {
    const rootTotal = Number((response as { total?: number }).total);
    if (Number.isFinite(rootTotal) && rootTotal >= 0) return rootTotal;
    const data = response.value ?? response.data;
    if (data && typeof data === 'object' && !Array.isArray(data) && 'total' in data) {
      return Number((data as { total?: number }).total ?? 0);
    }
    return this.extractGroups(response).length;
  }
}
