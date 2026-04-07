import { Component, inject } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { AlertService } from '../../services/alert.service';
import { InputComponent } from '../../components/input/input.component';
import { ClubUserService } from '../../services/club-user.service';
import { ClubUser } from '../../interfaces/club-user';
import { RolEnum } from '../../interfaces/rol-enum';
import { StatusEnum } from '../../interfaces/status-enum';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-club-register',
  imports: [ReactiveFormsModule, InputComponent, CommonModule],
  templateUrl: './club-register.component.html',
  styleUrl: './club-register.component.scss',
})
export default class ClubRegisterComponent {
  #router = inject(Router);
  #alertService = inject(AlertService);
  #clubUserService = inject(ClubUserService);

  step = 1;

  form: FormGroup = inject(FormBuilder).group({
    id: [0],
    name: ['', Validators.required],
    lastName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', Validators.required],
    password: ['', Validators.required],
  });

  codeForm: FormGroup = inject(FormBuilder).group({
    code: ['', Validators.required],
  });

  // Paso 1: Enviar código al correo
  sendVerificationCode() {
    localStorage.setItem('user_type', 'clubuser');

    if (this.form.invalid) return;

    const formData = this.form.value;

    this.#clubUserService.sendVerificationCode(formData).subscribe({
      next: (res) => {
        if (res.status) {
          // Guardar en localStorage
          localStorage.setItem('pending_user', JSON.stringify(formData));
          localStorage.setItem('verify_email', formData.email);
          localStorage.setItem('pending_code', res.value); // solo para pruebas
          console.log('Datos enviados:', formData);
          // Redirigir a la vista de confirmación
          this.#router.navigate(['/confirm-email', formData.email]);
        } else {
          console.log('Datos enviados:', formData);
          console.log('ERROR', res);
          this.#alertService.displayError(res.msg);
        }
      },
      error: (err) => {
        console.log('Datos enviados:', formData);
        console.log('ERROR', err);
        this.#alertService.displayError(
          err.message || 'Error al enviar el código.'
        );
      },
    });
  }

  confirmAndRegister() {
    localStorage.setItem('user_type', 'clubuser');

    const payload = {
      code: this.codeForm.value.code,
      user: {
        ...this.form.value,
        code: this.codeForm.value.code,
        rolId: RolEnum.ClubUser,
        statusId: StatusEnum.Enabled,
      },
    };

    this.#alertService.loadingStatus(true);

    this.#clubUserService.confirmAndRegister(payload).subscribe({
      next: (res) => {
        if (res.status) {
          const user = res.value;
          this.#alertService.displaySuccess(
            'Registro completado correctamente'
          );
        } else {
          this.#alertService.displayError(res.msg);
        }

        this.#alertService.loadingStatus(false);
      },
      error: (err) => {
        this.#alertService.displayError(err.message);
        this.#alertService.loadingStatus(false);
      },
    });
  }

  goToLogin = () => {
    const email = this.form.value.email ?? '';
    this.#router.navigate(['/confirm-email', email]);
  };
}
