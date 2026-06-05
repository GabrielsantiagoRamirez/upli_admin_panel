import { Component, inject } from '@angular/core';
import { InputComponent } from '../../../components/input/input.component';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AlertService } from '../../../services/alert.service';
import { Router } from '@angular/router';
import { AdminAuthService } from '../../../core/admin-api/admin-auth.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AdminBusinessesService } from '../../../core/admin-api/admin-businesses.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';

@Component({
  selector: 'app-login',
  imports: [InputComponent, ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent {

  #alertService = inject(AlertService);
  #authService = inject(AdminAuthService);
  #apiErrorService = inject(ApiErrorService);
  #businessesService = inject(AdminBusinessesService);
  #sessionService = inject(AdminSessionService);
  #router = inject(Router);

  form: FormGroup = inject(FormBuilder).group({
    accountKind: ['PlatformAdmin', Validators.required],
    user: ['', Validators.required],
    password: ['', Validators.required]
  });

  login() {
    if (this.form.invalid) return;

    this.#alertService.loadingStatus(true);
    const { accountKind, user, password } = this.form.value;
    const request = { user, password };
    const login$ = accountKind === 'BusinessUser'
      ? this.#authService.businessLogin(request)
      : this.#authService.adminLogin(request);

    login$.subscribe({
      next: (data) => {
        if (data.status === false) {
          this.#alertService.loadingStatus(false);
          this.#alertService.displayError(data.message ?? data.msg ?? 'No se pudo iniciar sesion.');
          return;
        }
        if (accountKind === 'BusinessUser' && !this.#sessionService.getBusinessId()) {
          this.loadBusinessContextAndFinish();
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
    this.#router.navigate(['/admin/dashboard']);
  }

  private loadBusinessContextAndFinish() {
    this.#businessesService.getBusinesses().subscribe({
      next: (response) => {
        const businesses = (response.value ?? response.data ?? []) as Array<{ id?: number | string }>;
        const businessId = businesses[0]?.id;
        if (!businessId) {
          this.#alertService.loadingStatus(false);
          this.#alertService.displayError('No se encontro un negocio asociado a esta cuenta.');
          return;
        }

        this.#sessionService.updateSession({ businessId });
        this.finishLogin();
      },
      error: (ex) => {
        this.#alertService.loadingStatus(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(ex));
      }
    });
  }

}
