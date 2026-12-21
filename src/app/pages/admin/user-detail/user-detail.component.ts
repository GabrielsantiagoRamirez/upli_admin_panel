import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AdminUsersService } from '../../../core/admin-api/admin-users.service';
import { AdminUser, AdminUserPayload } from '../../../core/admin-api/admin-users.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-admin-user-detail',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './user-detail.component.html',
  styleUrl: './user-detail.component.scss',
})
export class AdminUserDetailComponent implements OnInit {
  #route = inject(ActivatedRoute);
  #usersService = inject(AdminUsersService);
  #apiErrorService = inject(ApiErrorService);
  #alertService = inject(AlertService);
  #location = inject(Location);
  #router = inject(Router);

  id = '';
  loading = signal(false);
  error = signal('');
  user = signal<AdminUser | null>(null);
  businesses = signal<unknown[]>([]);
  payload: AdminUserPayload = { email: '' };

  ngOnInit(): void {
    this.id = this.#route.snapshot.paramMap.get('id') ?? '';
    this.loadUser();
  }

  loadUser(): void {
    if (!this.id) return;
    this.loading.set(true);
    this.error.set('');
    this.#usersService.getUserById(this.id).subscribe({
      next: (response) => {
        const user = (response.value ?? response.data ?? null) as AdminUser | null;
        this.user.set(user);
        this.payload = {
          fullName: user?.fullName ?? user?.name ?? '',
          email: user?.email ?? '',
          phone: user?.phone ?? '',
          roleId: user?.roleId,
          accountKind: user?.accountKind,
          statusId: user?.statusId,
        };
        this.loadBusinesses();
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  loadBusinesses(): void {
    this.#usersService.getUserBusinesses(this.id).subscribe({
      next: (response) => {
        this.loading.set(false);
        const data = response.value ?? response.data ?? [];
        this.businesses.set(Array.isArray(data) ? data : []);
      },
      error: () => this.loading.set(false),
    });
  }

  save(): void {
    this.loading.set(true);
    this.#usersService.updateUser(this.id, this.payload).subscribe({
      next: () => {
        this.loading.set(false);
        this.#alertService.displaySuccess('Usuario actualizado.');
        this.loadUser();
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
    this.#router.navigate(['/admin/users']);
  }
}
