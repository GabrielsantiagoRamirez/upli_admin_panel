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

import { RolEnum } from '../../interfaces/rol-enum';
import { StatusEnum } from '../../interfaces/status-enum';
import { CommonModule } from '@angular/common';
import { ClientService } from '../../services/client.service';
import { UserService } from '../../services/user.service';

@Component({
  selector: 'app-client-register',
  imports: [ReactiveFormsModule, InputComponent, CommonModule],
  templateUrl: './client-register.component.html',
  styleUrl: './client-register.component.scss',
})
export default class ClientRegisterComponent {
  #router = inject(Router);
  #alertService = inject(AlertService);
  #clientService = inject(ClientService);
  #userService = inject(UserService);

  step = 1;

  form: FormGroup = inject(FormBuilder).group({
    id: [0],
    name: ['', Validators.required],
    lastName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', Validators.required],
    identityDocument: ['', Validators.required],
    documentType: ['', Validators.required],
    password: ['', Validators.required],
  });

  codeForm: FormGroup = inject(FormBuilder).group({
    code: ['', Validators.required],
  });

  // Paso 1: Enviar código al correo
  sendVerificationCode() {
    localStorage.setItem('user_type', 'client');

    if (this.form.invalid) {
      console.warn('⚠️ Formulario inválido:', this.form.errors);
      this.#alertService.displayError('Formulario incompleto o inválido.');
      return;
    }

    const formData = this.form.value;

    // 🔍 Mostrar todos los datos capturados antes de enviarlos
    console.log(
      '📤 Enviando datos al backend:',
      JSON.stringify(formData, null, 2)
    );

    // Validación adicional de campos vacíos (aunque el formulario sea "válido")
    const missingFields = Object.entries(formData).filter(
      ([key, value]) => !value && value !== 0
    );
    if (missingFields.length > 0) {
      console.warn(
        '⚠️ Campos faltantes o vacíos:',
        missingFields.map(([key]) => key)
      );
    }

    this.#clientService.sendVerificationCode(formData).subscribe({
      next: (res) => {
        console.log('✅ Respuesta del servidor:', res);

        if (res.status) {
          // Guardar temporalmente los datos
          localStorage.setItem('pending_user', JSON.stringify(formData));
          localStorage.setItem('verify_email', formData.email);
          localStorage.setItem('pending_code', res.value); // solo para pruebas

          // Confirmación de almacenamiento local
          console.log('🧠 Datos guardados en localStorage:', {
            pending_user: formData,
            verify_email: formData.email,
            pending_code: res.value,
          });

          // Redirigir
          this.#router.navigate(['/confirm-email', formData.email]);
        } else {
          console.error('❌ Error de lógica del backend:', res.msg);
          this.#alertService.displayError(res.msg || 'Error desconocido.');
        }
      },
      error: (err) => {
        console.error('❌ Error HTTP al enviar código:', err);
        const msg =
          err?.error?.msg ||
          err?.error?.title ||
          err?.message ||
          'Error inesperado al enviar el código.';
        this.#alertService.displayError(msg);
      },
    });
  }

  // Paso 2 (usado si decides verificar directamente sin redirección)
  confirmAndRegister() {
    localStorage.setItem('user_type', 'client');

    const formData = this.form.value;

    const payload = {
      code: this.codeForm.value.code,
      userClient: {
        id: 0,
        name: formData.name,
        lastname: formData.lastname,
        email: formData.email,
        phone: formData.phone,
        identityDocument: formData.identityDocument,
        documentType: formData.documentType,
        password: formData.password,
        code: this.codeForm.value.code,
        rolId: RolEnum.Client,
        statusId: StatusEnum.Enabled,
      },
    };

    console.log(
      '📦 Payload enviado al backend:',
      JSON.stringify(payload, null, 2)
    );

    const missingFields = Object.entries(payload.userClient).filter(
      ([_, val]) => !val && val !== 0
    );
    if (missingFields.length > 0) {
      console.warn(
        '⚠️ Campos faltantes o vacíos:',
        missingFields.map(([key]) => key)
      );
    }

    this.#alertService.loadingStatus(true);

    this.#clientService.confirmAndRegister(payload).subscribe({
      next: (res) => {
        console.log('✅ Respuesta del servidor:', res);

        if (res.status) {
          const userClient = res.value;

          this.#userService.setCustomer({
            id: userClient.id,
            name: userClient.name,
            authToken: '',
            expiresIn: undefined,
            role: RolEnum.Client,
          });

          this.#alertService.displaySuccess(
            'Registro completado correctamente'
          );

          
        } else {
          console.error('❌ Error del backend:', res.msg);
          this.#alertService.displayError(res.msg);
        }

        this.#alertService.loadingStatus(false);
      },
      error: (err) => {
        console.error('❌ Error HTTP:', err);
        const serverMsg =
          err?.error?.msg ||
          err?.error?.title ||
          err?.message ||
          'Error inesperado al registrar.';
        this.#alertService.displayError(serverMsg);
        this.#alertService.loadingStatus(false);
      },
    });
  }

  

  goToLogin = () => {
    const email = this.form.value.email ?? '';
    this.#router.navigate(['/confirm-email', email]);
  };
}
