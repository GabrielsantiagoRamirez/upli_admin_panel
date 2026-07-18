import { Component, inject, signal } from '@angular/core';
import { LoginService } from '../../../services/login.service';
import { AlertService } from '../../../services/alert.service';
import { UserService } from '../../../services/user.service';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { safeMasterReturnUrl } from '../../../core/admin-api/master-navigation.util';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent {

  #loginService = inject(LoginService);
  #alertService = inject(AlertService);
  #userService = inject(UserService);
  #route = inject(ActivatedRoute);
  #router = inject(Router);

  protected showPasswordAction = signal<boolean>(false);

  formLogin: FormGroup = inject(FormBuilder).group({
    user: ['', Validators.required],
    password: ['', Validators.required]
  });

  showPassword = () => this.showPasswordAction.update(x => !x);

  login() {
    this.#alertService.loadingStatus(true);
    this.#loginService.clientLogin(this.formLogin.value).subscribe({
      next: (data) => {
        if (!data.status) {
          this.#alertService.displayError(data.msg);
          return;
        }
        this.#userService.setCustomer(data.value);
        const returnUrl = this.#route.snapshot.queryParamMap.get('returnUrl');
        void this.#router.navigateByUrl(
          safeMasterReturnUrl(returnUrl) ?? '/master/dashboard'
        );
      },
      complete: () => this.#alertService.loadingStatus(),
      error: (ex) => this.#alertService.displayError(ex.message)
    });
  }

}