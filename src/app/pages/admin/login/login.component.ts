import { Component, inject } from '@angular/core';
import { InputComponent } from '../../../components/input/input.component';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AlertService } from '../../../services/alert.service';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AdminAuthService } from '../../../core/admin-api/admin-auth.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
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
  #route = inject(ActivatedRoute);
  #router = inject(Router);

  form: FormGroup = inject(FormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });
  showPassword = false;
  loginError: string | null = null;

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

    this.loginError = null;
    this.#alertService.loadingStatus(true);
    const { email, password } = this.form.value;
    const request = { email, password };

    this.#authService.login(request).subscribe({
      next: (data) => {
        const response = data as ApiResponse<AdminSession>;
        if (response.status === false || response.success === false) {
          this.#alertService.loadingStatus(false);
          this.#alertService.displayError(response.message ?? response.msg ?? 'No se pudo iniciar sesión.');
          return;
        }
        this.finishLogin();
      },
      error: (ex) => {
        this.#alertService.loadingStatus(false);
        this.loginError = ex?.status === 401
          ? 'No pudimos iniciar sesión. Revisa tu correo y contraseña del panel administrativo.'
          : this.#apiErrorService.getErrorMessage(ex);
      }
    });
  }

  finishLogin() {
    this.#alertService.loadingStatus();
    if (!this.#sessionService.isSuperAdmin()) {
      this.#sessionService.clearSession();
      this.loginError = 'Esta cuenta no tiene acceso al panel de Trans Conecta.';
      return;
    }
    void this.#router.navigateByUrl('/admin/tupana-bank-accounts');
  }

}
