import { Component, inject, OnInit } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { UserService } from '../../services/user.service';
import { ClientService } from '../../services/client.service';
import { AlertService } from '../../services/alert.service';
import { ClubUserService } from '../../services/club-user.service';
import { buildApiUrl } from '../../core/admin-api/api-url.util';

@Component({
  selector: 'app-confirm-email',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, HttpClientModule],
  templateUrl: './confirm-email.component.html',
  styleUrls: ['./confirm-email.component.scss'],
})
export class ConfirmEmailComponent implements OnInit {
  #alertService = inject(AlertService);



  userEmail = '';
  message = '';
  form: FormGroup = inject(FormBuilder).group({
    code: ['', Validators.required],
  });
  success = false;
  private http = inject(HttpClient);
  userService = inject(UserService);
  clientService = inject(ClientService);
  clubUserService = inject(ClubUserService);

  router = inject(Router);

  pendingUser: any = null;

  ngOnInit(): void {
    this.userEmail = localStorage.getItem('verify_email') || '';
    const saved = localStorage.getItem('pending_user');
    this.pendingUser = saved ? JSON.parse(saved) : null;
  }

  resendEmail() {
    this.message = 'Correo reenviado con éxito (simulado).';
  }

  private saveClientLocation(userClient: any) {

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const locPayload = {
          ClientId: userClient.id,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };

        this.clientService.saveLocation(locPayload).subscribe({
          next: () => {

            localStorage.removeItem('pending_user');
            localStorage.removeItem('verify_email');
            this.router.navigateByUrl('/client-profile', { replaceUrl: true });
          },
          error: (err) => {
            console.error('❌ Error al guardar ubicación:', err);
            
          },
        });
      },
      (error) => {
        console.warn('⚠️ Error al obtener ubicación:', error);
        this.#alertService.displayError(
          'No se pudo obtener tu ubicación. Actívala en el navegador.'
        );
      }
    );
  }

  private saveClubUserLocation(clubUser: any) {

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const locPayload = {
          clubUserId: clubUser.id,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };


        this.clubUserService.saveLocation(locPayload).subscribe({
          next: () => {

            localStorage.removeItem('pending_user');
            localStorage.removeItem('verify_email');
            this.router.navigateByUrl('/club-profile', { replaceUrl: true });
          },
          error: (err) => {
            console.error('❌ Error al guardar ubicación (ClubUser):', err);
            this.#alertService.displayError('Error guardando ubicación.');
          },
        });
      },
      (error) => {
        console.warn('⚠️ Error al obtener ubicación:', error);
        this.#alertService.displayError(
          'No se pudo obtener tu ubicación. Actívala en el navegador.'
        );
      }
    );
  }



  



  onSubmit() {
    if (
      this.form.invalid ||
      !this.pendingUser?.email ||
      !this.pendingUser?.password
    ) {
      console.warn('Formulario inválido o datos faltantes:', {
        formErrors: this.form.errors,
        pendingUser: this.pendingUser,
      });

      this.message = 'Faltan datos para continuar.';
      this.success = false;
      return;
    }

    const userType = localStorage.getItem('user_type') || 'clubuser';

    const endpoint =
      userType === 'client'
        ? buildApiUrl('Client/confirm-registration')
        : buildApiUrl('ClubUser/confirm-registration');

    const payload = {
      code: this.form.value.code,
      [userType === 'client' ? 'userClient' : 'user']: this.pendingUser,
    };

   

    this.http.post(endpoint, payload).subscribe({
      next: (res: any) => {

        if (res?.status && res?.value) {
          this.success = true;
          this.message = 'Cuenta verificada y registrada con éxito.';

          const user = res.value;

          this.userService.setStoreUser({
            id: user.id,
            name: user.name,
            authToken: '',
            role: userType === 'client' ? 2 : 1,
          });

          if (userType === 'client') {
            this.saveClientLocation(user); 
          }

          if (userType === 'clubuser') {
            
            this.saveClubUserLocation(user); 
          }

          localStorage.removeItem('verify_email');
          localStorage.removeItem('pending_user');
          localStorage.removeItem('user_type');
          localStorage.setItem('logged_user', JSON.stringify(user));


          this.router.navigate(['/club-login']);
        } else {
          console.error(' Error :', res);
          this.success = false;
          this.message = 'No se pudo completar el registro.';
        }
      },
      error: (err) => {
        console.error('Error HTTP durante confirmacion:', err);
        this.message =
          err?.error?.msg ||
          err?.error?.message ||
          'Error verificando el código';
        this.success = false;
      },
    });
  }
}
