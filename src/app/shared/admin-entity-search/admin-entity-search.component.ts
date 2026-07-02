import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminBusinessesService } from '../../core/admin-api/admin-businesses.service';
import { AdminUsersService } from '../../core/admin-api/admin-users.service';
import { extractApiItems, extractApiPaged } from '../../core/admin-api/admin-list.util';
import { formatBusinessEntity, formatUserEntity } from '../../core/admin-api/admin-entity-display.util';

export interface EntitySearchSelection {
  id?: string;
  ciervoId?: string;
  label: string;
}

@Component({
  selector: 'app-admin-entity-search',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-entity-search.component.html',
  styleUrl: './admin-entity-search.component.scss',
})
export class AdminEntitySearchComponent {
  #users = inject(AdminUsersService);
  #businesses = inject(AdminBusinessesService);

  @Input() mode: 'user' | 'business' = 'business';
  @Input() label = 'Buscar';
  @Input() placeholder = 'Nombre o ID Ciervo';
  @Input() country = '';
  @Input() city = '';
  @Output() picked = new EventEmitter<EntitySearchSelection>();

  query = '';
  loading = signal(false);
  results = signal<EntitySearchSelection[]>([]);
  open = signal(false);

  search(): void {
    const q = this.query.trim();
    if (!q) {
      this.results.set([]);
      this.open.set(false);
      return;
    }
    this.loading.set(true);
    const request$ =
      this.mode === 'user'
        ? this.#users.searchUsers({ q, take: 15 })
        : this.#businesses.searchBusinesses({
            q,
            pageSize: 15,
            country: this.country || undefined,
            city: this.city || undefined,
          });

    request$.subscribe({
      next: response => {
        this.loading.set(false);
        const rows =
          this.mode === 'user'
            ? extractApiItems<Record<string, unknown>>(response)
            : extractApiPaged<Record<string, unknown>>(response).items;
        this.results.set(
          rows.map(row => {
            const display = this.mode === 'user' ? formatUserEntity(row, ['userId', 'id']) : formatBusinessEntity(row);
            return {
              id: String(row['userId'] ?? row['businessId'] ?? row['id'] ?? ''),
              ciervoId: String(row['ciervoId'] ?? row['ciervoCode'] ?? row['businessCiervoId'] ?? ''),
              label: display.subtitle ? `${display.title} · ${display.subtitle}` : display.title,
            };
          }),
        );
        this.open.set(this.results().length > 0);
      },
      error: () => {
        this.loading.set(false);
        this.results.set([]);
        this.open.set(false);
      },
    });
  }

  select(item: EntitySearchSelection): void {
    this.query = item.label;
    this.open.set(false);
    this.picked.emit(item);
  }

  clear(): void {
    this.query = '';
    this.results.set([]);
    this.open.set(false);
    this.picked.emit({ label: '' });
  }
}
