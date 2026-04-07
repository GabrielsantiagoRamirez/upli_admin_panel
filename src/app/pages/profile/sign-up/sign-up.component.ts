import { Component, inject, signal } from '@angular/core';
import { LoginService } from '../../../services/login.service';
import { ClientService } from '../../../services/client.service';
import { AlertService } from '../../../services/alert.service';
import { UserService } from '../../../services/user.service';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Client } from '../../../interfaces/client';
import { Login } from '../../../interfaces/login';

@Component({
  selector: 'app-sign-up',
  imports: [ReactiveFormsModule],
  templateUrl: './sign-up.component.html',
  styleUrl: './sign-up.component.scss'
})
export class SignUpComponent {

  #loginService = inject(LoginService);
  #clientService = inject(ClientService);
  #alertService = inject(AlertService);
  #userService = inject(UserService);

  protected showPasswordAction = signal<boolean>(true);

  form: FormGroup = inject(FormBuilder).group({
    id: [0],
    name: ['', Validators.required],
    lastname: ['', Validators.required],
    email: ['', Validators.required],
    phoneCountryCode: ['+56', Validators.required], // Código del país
    phone: ['', [Validators.required, Validators.pattern(/^\d+$/)]], // Solo números
    password: ['', Validators.required],
    documentType: ['', Validators.required],
    identityDocument: ['', Validators.required],
    termsAndConditions: [false, Validators.requiredTrue],
  });
/* 
  signUp() {
    this.#alertService.loadingStatus(true);
    let client: Client = this.form.value;
    client.phone = `${this.form.value.phoneCountryCode}-${this.form.value.phone}`;
    this.#clientService.add(this.form.value).subscribe({
      next: (data) => data.status ? this.login(data.value) : this.#alertService.displayError(data.msg),
      error: (ex) => this.#alertService.displayError(ex.message)
    });
  } */

  login(client: Client) {
    let login: Login = {
      user: client.email!,
      password: client.password!
    }
    this.#loginService.clientLogin(login).subscribe({
      next: (data) => data.status ? this.#userService.setCustomer(data.value) : this.#alertService.displayError(data.msg),
      complete: () => this.#alertService.loadingStatus(),
      error: (ex) => this.#alertService.displayError(ex.message)
    });
  }

}