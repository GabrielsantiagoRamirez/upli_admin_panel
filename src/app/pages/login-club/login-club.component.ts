import { Component, inject } from '@angular/core';
import { InputComponent } from '../../components/input/input.component';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { AlertService } from '../../services/alert.service';
import { UserService } from '../../services/user.service';
import { LoginService } from '../../services/login.service';
import { Router } from '@angular/router';
import { LoginResponse } from '../../interfaces/login-response';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-login-club',
  standalone: true,
  imports: [InputComponent, ReactiveFormsModule, CommonModule],
  templateUrl: './login-club.component.html',
  styleUrl: './login-club.component.scss',
})
export default class LoginClubComponent {
  #alertService = inject(AlertService);
  #userService = inject(UserService);
  
  #loginService = inject(LoginService);
  #router = inject(Router);

  form: FormGroup = inject(FormBuilder).group({
    user: ['', Validators.required],
    password: ['', Validators.required],
  });

  userType: 'club' | 'cliente' = 'club';

  ngOnInit(): void {
    if (this.#userService.isClubUserLoggedIn()) {
      this.#router.navigate(['/club-profile']);
    }

    if (this.#userService.isClientUserLoggedIn()) {
      this.#router.navigate(['/client-profile']);
    }
  }

  selectType(type: 'club' | 'cliente') {
    this.userType = type;
  }

  login() {
    this.#alertService.loadingStatus(true);

    const loginFn =
      this.userType === 'club'
        ? this.#loginService.clubLogin(this.form.value)
        : this.#loginService.clientLogin(this.form.value);

    loginFn.subscribe({
      next: (data) =>
        data.status
          ? this.finishLogin(data.value)
          : this.#alertService.displayError(data.msg),
      error: (ex) => this.#alertService.displayError(ex.message),
    });
  }

  finishLogin(user: LoginResponse) {
    if (this.userType === 'club') {
      this.#userService.setStoreUser(user);
    } else {
      this.#userService.setCustomer(user);
    }

    this.#alertService.loadingStatus();

    const redirectPath =
      this.userType === 'club' ? '/club-profile' : '/client-profile';
    this.#router.navigate([redirectPath]);
  }

  goToRegister = () => {
    const registerPath =
      this.userType === 'club' ? '/club-register' : '/client-register';
    this.#router.navigate([registerPath]);
  };
}
