import { Routes } from '@angular/router';
import { AuthGuardService } from './services/auth-guard.service';
import { RolEnum } from './interfaces/rol-enum';
import { ConfirmEmailComponent } from './pages/confirm-email/confirm-email.component';
import { VerifyCodeComponent } from './pages/verify-code/verify-code.component';
import { LayoutComponent } from './layout/layout.component';

export const routes: Routes = [
  // Rutas públicas
  {
    path: '',
    loadComponent: () => import('./pages/home/home.component'),
    data: { animation: 'routeTransition' },
  },
  {
    path: 'about',
    loadComponent: () => import('./pages/about/about.component'),
  },
  {
    path: 'terms-and-conditions',
    loadComponent: () =>
      import('./pages/terms-and-conditions/terms-and-conditions.component'),
  },
  {
    path: 'privacy-policy',
    loadComponent: () =>
      import('./pages/privacy-policies/privacy-policies.component'),
  },
  {
    path: 'profile',
    loadComponent: () => import('./pages/profile/profile.component'),
  },
  {
    path: 'booking/:id',
    loadComponent: () => import('./pages/booking/booking.component'),
  },
  {
    path: 'confirm-email/:email',
    loadComponent: () =>
      import('./pages/confirm-email/confirm-email.component').then(
        (m) => m.ConfirmEmailComponent
      ),
  },

  {
    path: 'verificar-correo',
    loadComponent: () =>
      import('./pages/verify-code/verify-code.component').then(
        (m) => m.VerifyCodeComponent
      ),
  },

  // Rutas con layout (sidebar)
  {
    path: '',
    component: LayoutComponent,
    children: [
      {
        path: 'club',
        loadComponent: () =>
          import('./components/club/club.component').then(
            (m) => m.ClubComponent
          ),
        canActivate: [AuthGuardService],
        data: { role: [RolEnum.ClubUser], showFooter: false },
      },
      {
        path: 'club-profile',
        loadComponent: () =>
          import('./pages/club-profile/club-profile.component'),
        canActivate: [AuthGuardService],
        data: { role: [RolEnum.ClubUser], showFooter: false },
      },
      {
        path: 'club-bookings/:clubId',
        loadComponent: () =>
          import('./pages/club-bookings/club-bookings.component'),
        canActivate: [AuthGuardService],
        data: { role: [RolEnum.ClubUser] },
      },
      {
        path: 'club-services/:clubId',
        loadComponent: () =>
          import('./pages/club-services/club-services.component'),
        canActivate: [AuthGuardService],
        data: { role: [RolEnum.ClubUser] },
      },
      {
        path: 'club-events',
        loadComponent: () =>
          import('./pages/club-events/club-events.component'),
        canActivate: [AuthGuardService],
        data: { role: [RolEnum.ClubUser], showFooter: false },
      },
      {
        path: 'club-create',
        loadComponent: () =>
          import('./components/club-create/club-create.component').then(
            (m) => m.ClubCreateComponent
          ),
        canActivate: [AuthGuardService],
        data: { role: [RolEnum.ClubUser], showFooter: false },
      },
    ],
  },

  // Rutas sin layout
  {
    path: 'club-login',
    loadComponent: () => import('./pages/login-club/login-club.component'),
    data: { showFooter: false },
  },
  {
    path: 'club-register',
    loadComponent: () =>
      import('./pages/club-register/club-register.component'),
  },
  {
    path: 'client-register',
    loadComponent: () =>
      import('./pages/client-register/client-register.component'),
  },
  {
    path: 'client-profile',
    loadComponent: () => import('./pages/home/home.component'),
    data: { animation: 'routeTransition' },
  },

  // Fallback
  {
    path: '**',
    redirectTo: '/',
    pathMatch: 'full',
  },
];
