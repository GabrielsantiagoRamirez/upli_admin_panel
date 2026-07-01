import { Component, inject } from '@angular/core';
import { InputComponent } from '../../../components/input/input.component';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AlertService } from '../../../services/alert.service';
import { Router, RouterLink } from '@angular/router';
import { AdminAuthService } from '../../../core/admin-api/admin-auth.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessMembershipContextService } from '../../../core/admin-api/business-membership-context.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { AdminSession } from '../../../core/admin-api/admin-auth.models';

@Component({
  selector: 'app-login',
  imports: [InputComponent, ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent {

  #alertService = inject(AlertService);
  #authService = inject(AdminAuthService);
  #apiErrorService = inject(ApiErrorService);
  #sessionService = inject(AdminSessionService);
  #membershipContext = inject(BusinessMembershipContextService);
  #router = inject(Router);

  form: FormGroup = inject(FormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });
  showPassword = false;

  togglePasswordVisibility() {
    this.showPassword = !this.showPassword;
  }

  login() {
    if (this.form.invalid) return;

    this.#alertService.loadingStatus(true);
    const { email, password } = this.form.value;
    const request = { email, password };

    this.#authService.login(request).subscribe({
      next: (data) => {
        const response = data as ApiResponse<AdminSession>;
        if (response.status === false || response.success === false) {
          this.#alertService.loadingStatus(false);
          this.#alertService.displayError(response.message ?? response.msg ?? 'No se pudo iniciar sesion.');
          return;
        }
        this.finishLogin();
      },
      error: (ex) => {
        this.#alertService.loadingStatus(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(ex));
      }
    });
  }

  finishLogin() {
    this.#alertService.loadingStatus();
    if (!this.#sessionService.canAccessAdminPanel()) {
      this.#sessionService.clearSession();
      this.#membershipContext.clear();
      this.#alertService.displayError('Esta cuenta no tiene acceso al panel administrativo.');
      return;
    }
    const navigate = () => {
      if (this.#sessionService.isSuperAdmin()) {
        this.#router.navigate(['/admin/dashboard']);
        return;
      }
      if (this.#sessionService.isBusinessOwner()) {
        this.#router.navigate(['/owner/dashboard']);
        return;
      }
      if (this.#sessionService.isBusinessStaff()) {
        this.#router.navigate(['/staff']);
        return;
      }
      this.#sessionService.clearSession();
      this.#membershipContext.clear();
      this.#alertService.displayError('Rol no reconocido para el panel.');
    };

    if (this.#sessionService.isBusinessOwner() || this.#sessionService.isBusinessStaff()) {
      this.#membershipContext.load().subscribe({
        next: () => navigate(),
        error: () => navigate(),
      });
      return;
    }
    navigate();
  }

}
