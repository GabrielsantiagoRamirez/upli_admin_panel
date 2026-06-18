import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AdminBusinessOwnersService } from '../../../core/admin-api/admin-business-owners.service';
import { BusinessOwner, BusinessOwnerPayload } from '../../../core/admin-api/admin-business-owners.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-admin-business-owner-detail',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './business-owner-detail.component.html',
  styleUrl: './business-owner-detail.component.scss',
})
export class AdminBusinessOwnerDetailComponent implements OnInit {
  private readonly businessOwnerRoleId = 1;

  #route = inject(ActivatedRoute);
  #ownersService = inject(AdminBusinessOwnersService);
  #apiErrorService = inject(ApiErrorService);
  #alertService = inject(AlertService);
  #location = inject(Location);
  #router = inject(Router);

  id = '';
  loading = signal(false);
  error = signal('');
  owner = signal<BusinessOwner | null>(null);
  payload: BusinessOwnerPayload = { email: '' };

  ngOnInit(): void {
    this.id = this.#route.snapshot.paramMap.get('id') ?? '';
    this.loadOwner();
  }

  loadOwner(): void {
    this.loading.set(true);
    this.error.set('');
    this.#ownersService.getOwnerById(this.id).subscribe({
      next: (response) => {
        this.loading.set(false);
        const owner = (response.value ?? response.data ?? null) as BusinessOwner | null;
        this.owner.set(owner);
        this.payload = {
          fullName: owner?.fullName ?? owner?.name ?? '',
          email: owner?.email ?? '',
          phone: owner?.phone ?? '',
          businessId: owner?.businessId,
          statusId: owner?.statusId,
          accountKind: 'BusinessUser',
          rolId: this.businessOwnerRoleId,
          roleId: this.businessOwnerRoleId,
        };
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  save(): void {
    this.loading.set(true);
    this.#ownersService.updateOwner(this.id, {
      ...this.payload,
      accountKind: 'BusinessUser',
      rolId: this.businessOwnerRoleId,
      roleId: this.businessOwnerRoleId,
    }).subscribe({
      next: (response) => {
        this.loading.set(false);
        if (response?.status !== true && response?.success !== true) {
          this.#alertService.displayError(response?.message ?? response?.msg ?? 'No se pudo confirmar la actualizacion del dueño.');
          return;
        }
        this.#alertService.displaySuccess('Dueño actualizado.');
        this.loadOwner();
      },
      error: (err) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  goBack(): void {
    if (window.history.length > 1) {
      this.#location.back();
      return;
    }
    this.#router.navigate(['/admin/business-owners']);
  }
}
