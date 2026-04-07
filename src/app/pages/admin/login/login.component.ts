import { Component, inject } from '@angular/core';
import { InputComponent } from '../../../components/input/input.component';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AlertService } from '../../../services/alert.service';
import { UserService } from '../../../services/user.service';
import { LoginService } from '../../../services/login.service';
import { LoginResponse } from '../../../interfaces/login-response';

@Component({
  selector: 'app-login',
  imports: [InputComponent, ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent {

  #alertService = inject(AlertService);
  #userService = inject(UserService);
  #loginService = inject(LoginService);

  form: FormGroup = inject(FormBuilder).group({
    user: ['', Validators.required],
    password: ['', Validators.required]
  });

  login() {
    this.#alertService.loadingStatus(true);
    this.#loginService.clubLogin(this.form.value).subscribe({
      next: (data) => data.status ? this.finishLogin(data.value) : this.#alertService.displayError(data.msg),
      error: (ex) => this.#alertService.displayError(ex.message)
    });
  }

  finishLogin(user: LoginResponse) {
    this.#userService.setUser(user);
    this.#alertService.loadingStatus();
  }

}