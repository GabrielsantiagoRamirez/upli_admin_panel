import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminAuditService } from '../../../core/admin-api/admin-audit.service';
import { AuditLog, AuditLogFilters } from '../../../core/admin-api/admin-audit.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';

@Component({
  selector: 'app-admin-audit',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './audit.component.html',
  styleUrl: './audit.component.scss',
})
export class AdminAuditComponent implements OnInit {
  #auditService = inject(AdminAuditService);
  #apiErrorService = inject(ApiErrorService);

  loading = signal(false);
  error = signal('');
  logs = signal<AuditLog[]>([]);

  filters: AuditLogFilters = {
    actor: '',
    action: '',
    entity: '',
    from: '',
    to: '',
  };

  ngOnInit(): void {
    this.loadLogs();
  }

  loadLogs(): void {
    this.loading.set(true);
    this.error.set('');
    this.#auditService.getLogs(this.filters).subscribe({
      next: (response) => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.msg ?? response.message ?? 'No se pudieron cargar los registros de auditoria.');
          this.logs.set([]);
          return;
        }
        this.logs.set(this.extractArray(response));
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  private extractArray(response: ApiResponse<unknown> | null): AuditLog[] {
    const data = response?.value ?? response?.data ?? [];
    if (Array.isArray(data)) return data as AuditLog[];
    if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown[] }).items)) {
      return (data as { items: AuditLog[] }).items;
    }
    return [];
  }
}
