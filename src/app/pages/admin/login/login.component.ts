import { Component, inject } from '@angular/core';
import { InputComponent } from '../../../components/input/input.component';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AlertService } from '../../../services/alert.service';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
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
  #route = inject(ActivatedRoute);
  #router = inject(Router);

  form: FormGroup = inject(FormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });
  showPassword = false;

  constructor() {
    const email = this.#route.snapshot.queryParamMap.get('email')?.trim();
    if (email) {
      this.form.patchValue({ email });
    }
  }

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
      const returnUrl = this.validReturnUrl();
      if (returnUrl) {
        void this.#router.navigateByUrl(returnUrl);
        return;
      }
      if (this.#sessionService.isSuperAdmin()) {
        void this.#router.navigate(['/admin/dashboard']);
        return;
      }
      if (this.#sessionService.isBusinessOwner()) {
        void this.#router.navigate(['/owner/dashboard']);
        return;
      }
      if (this.#sessionService.isBusinessStaff()) {
        void this.#router.navigate(['/staff']);
        return;
      }
      this.#sessionService.clearSession();
      this.#membershipContext.clear();
      this.#alertService.displayError('Rol no reconocido para el panel.');
    };

    if (this.#sessionService.isBusinessOwner() || this.#sessionService.isBusinessStaff()) {
      this.#membershipContext.load().subscribe({
        next: navigate,
        error: navigate,
      });
      return;
    }
    navigate();
  }

  private validReturnUrl(): string | null {
    const returnUrl = this.#route.snapshot.queryParamMap.get('returnUrl');
    if (!returnUrl?.startsWith('/') || returnUrl.startsWith('//') || returnUrl.startsWith('/login')) return null;
    if (this.#sessionService.isSuperAdmin() && returnUrl.startsWith('/admin/')) return returnUrl;
    if (this.#sessionService.isBusinessOwner() && returnUrl.startsWith('/owner/')) return returnUrl;
    if (this.#sessionService.isBusinessStaff() && (returnUrl === '/staff' || returnUrl.startsWith('/staff/'))) return returnUrl;
    return null;
  }

}
