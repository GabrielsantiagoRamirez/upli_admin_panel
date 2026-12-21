import { Component } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { UserService } from '../../services/user.service';
import { inject } from '@angular/core';
import { buildApiUrl } from '../../core/admin-api/api-url.util';


@Component({
  selector: 'app-verify-code',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, HttpClientModule],
  templateUrl: './verify-code.component.html',
})
export class VerifyCodeComponent {
  form: FormGroup;
  message = '';
  success = false;
  email: string = '';
  private userService = inject(UserService);

  constructor(
    private fb: FormBuilder,
    private http: HttpClient,
    private router: Router,
   
  ) {
    this.email = localStorage.getItem('verify_email') || '';

    this.form = this.fb.group({
      code: ['', Validators.required],
    });
  }

  onSubmit() {
    if (this.form.invalid) return;

    const body = {
      email: this.email,
      code: this.form.value.code,
    };

    this.http
      .post<{ msg: string }>(buildApiUrl('auth/verify-code'), body)
      .subscribe({
        next: (res) => {
          this.message = res.msg;
          this.success = true;

          this.userService.setStoreUser({
            id: 0,
            name: '',
            authToken: '',
            role: 1,
          });

          localStorage.removeItem('verify_email');
          this.router.navigate(['/club-profile']);
        },
        error: (err) => {
          this.message = err?.error || 'Error verificando el código';
          this.success = false;
        },
      });
  }
}
