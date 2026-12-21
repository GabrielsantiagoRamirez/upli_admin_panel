import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminAuthService } from '../../../core/admin-api/admin-auth.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { AlertService } from '../../../services/alert.service';
import { InputComponent } from '../../../components/input/input.component';

type RecoveryStep = 'request' | 'confirm' | 'done';

function passwordsMatchValidator(group: AbstractControl): ValidationErrors | null {
  const password = group.get('newPassword')?.value;
  const confirm = group.get('confirmPassword')?.value;
  if (!password || !confirm) return null;
  return password === confirm ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-password-recovery',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, InputComponent],
  templateUrl: './password-recovery.component.html',
  styleUrl: './password-recovery.component.scss',
})
export class PasswordRecoveryComponent {
  #auth = inject(AdminAuthService);
  #alerts = inject(AlertService);
  #errors = inject(ApiErrorService);
  #fb = inject(FormBuilder);
  #router = inject(Router);
  #route = inject(ActivatedRoute);

  step = signal<RecoveryStep>('request');
  loading = signal(false);
  showPassword = false;
  showConfirm = false;
  recoveredEmail = '';

  requestForm = this.#fb.group({
    email: ['', [Validators.required, Validators.email]],
  });

  confirmForm = this.#fb.group(
    {
      code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required, Validators.minLength(8)]],
    },
    { validators: passwordsMatchValidator },
  );

  constructor() {
    const email = this.#route.snapshot.queryParamMap.get('email')?.trim();
    if (email) {
      this.requestForm.patchValue({ email });
    }
  }

  requestCode(): void {
    if (this.requestForm.invalid || this.loading()) return;
    const email = String(this.requestForm.value.email ?? '').trim();
    this.loading.set(true);
    this.#auth.requestPasswordRecovery(email).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: () => {
        this.recoveredEmail = email;
        this.step.set('confirm');
        this.#alerts.displaySuccess('Si el correo existe, te enviamos un codigo de 6 digitos.');
      },
      error: (err) => {
        const status = Number(err?.status ?? 0);
        if (status === 429) {
          this.#alerts.displayError('Demasiados intentos. Espera un minuto e intentalo de nuevo.');
          return;
        }
        if (status === 0) {
          this.#alerts.displayError('No hay conexion. Revisa tu red e intentalo de nuevo.');
          return;
        }
        // Mensaje generico para no filtrar existencia del correo.
        this.recoveredEmail = email;
        this.step.set('confirm');
        this.#alerts.displaySuccess('Si el correo existe, te enviamos un codigo de 6 digitos.');
      },
    });
  }

  confirmRecovery(): void {
    if (this.confirmForm.invalid || this.loading()) {
      this.confirmForm.markAllAsTouched();
      return;
    }
    const { code, newPassword } = this.confirmForm.getRawValue();
    this.loading.set(true);
    this.#auth.recoverPassword({
      email: this.recoveredEmail,
      code: String(code ?? ''),
      newPassword: String(newPassword ?? ''),
    }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (response) => {
        const api = response as ApiResponse<unknown>;
        if (api.status === false || api.success === false) {
          this.#alerts.displayError(api.msg ?? api.message ?? 'No se pudo restablecer la contrasena.');
          return;
        }
        this.step.set('done');
        this.#alerts.displaySuccess('Contrasena actualizada. Ya puedes iniciar sesion.');
      },
      error: (err) => this.#alerts.displayError(this.#errors.getErrorMessage(err)),
    });
  }

  resendCode(): void {
    if (!this.recoveredEmail || this.loading()) return;
    this.requestForm.patchValue({ email: this.recoveredEmail });
    this.requestCode();
  }

  backToRequest(): void {
    this.step.set('request');
    this.confirmForm.reset();
  }

  goToLogin(): void {
    void this.#router.navigate(['/login'], {
      queryParams: this.recoveredEmail ? { email: this.recoveredEmail } : undefined,
    });
  }

  codeInvalid(): boolean {
    const control = this.confirmForm.controls.code;
    return control.touched && control.invalid;
  }

  passwordMismatch(): boolean {
    return this.confirmForm.touched && this.confirmForm.hasError('passwordMismatch');
  }

  passwordTooShort(): boolean {
    const control = this.confirmForm.controls.newPassword;
    return control.touched && control.hasError('minlength');
  }
}
