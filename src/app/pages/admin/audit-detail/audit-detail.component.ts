import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AdminAuditService } from '../../../core/admin-api/admin-audit.service';
import { AuditLog } from '../../../core/admin-api/admin-audit.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { redactSensitiveData } from '../../../core/admin-api/admin-redaction.util';

@Component({
  selector: 'app-admin-audit-detail',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './audit-detail.component.html',
  styleUrl: './audit-detail.component.scss',
})
export class AdminAuditDetailComponent implements OnInit {
  #route = inject(ActivatedRoute);
  #auditService = inject(AdminAuditService);
  #apiErrorService = inject(ApiErrorService);
  #location = inject(Location);
  #router = inject(Router);

  id = '';
  loading = signal(false);
  error = signal('');
  log = signal<AuditLog | null>(null);
  safeLog = computed(() => redactSensitiveData(this.log()));

  ngOnInit(): void {
    this.id = this.#route.snapshot.paramMap.get('id') ?? '';
    this.loadLog();
  }

  loadLog(): void {
    this.loading.set(true);
    this.error.set('');
    this.#auditService.getLogById(this.id).subscribe({
      next: (response) => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.msg ?? response.message ?? 'No se pudo cargar el registro.');
          this.log.set(null);
          return;
        }
        this.log.set((response.value ?? response.data ?? null) as AuditLog | null);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  goBack(): void {
    if (window.history.length > 1) {
      this.#location.back();
      return;
    }
    this.#router.navigate(['/admin/audit']);
  }
}
