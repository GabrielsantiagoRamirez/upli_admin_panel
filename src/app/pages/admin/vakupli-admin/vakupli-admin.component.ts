import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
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

@Component({
  selector: 'app-vakupli-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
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

  loading = signal(false);
  detailLoading = signal(false);
  error = signal('');
  groups = signal<VakupliGroupRow[]>([]);
  selected = signal<VakupliGroupRow | null>(null);
  contributions = signal<VakupliContributionRow[]>([]);

  filters = { page: 1, pageSize: 20, status: '' };

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.#api.getGroups(this.filters).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudieron cargar grupos Vakuply.');
          return;
        }
        const data = response.value ?? response.data;
        this.groups.set(Array.isArray(data) ? data : (data as { items?: VakupliGroupRow[] }).items ?? []);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  openGroup(group: VakupliGroupRow): void {
    if (!group.id) {
      this.selected.set(group);
      return;
    }
    this.selected.set(group);
    this.detailLoading.set(true);
    this.#api.getContributions(group.id).pipe(finalize(() => this.detailLoading.set(false))).subscribe({
      next: response => {
        this.contributions.set((response.value ?? response.data ?? []) as VakupliContributionRow[]);
      },
      error: () => this.contributions.set([]),
    });
  }
}
