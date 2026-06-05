import { Routes } from '@angular/router';
import { AuthGuardService } from './services/auth-guard.service';
import { RolEnum } from './interfaces/rol-enum';

export const routes: Routes = [
  {
    path: 'admin/login',
    loadComponent: () =>
      import('./pages/admin/login/login.component').then((m) => m.LoginComponent),
    data: { showFooter: false },
  },
  {
    path: 'admin',
    canActivate: [AuthGuardService],
    data: { role: [RolEnum.Admin], showFooter: false },
    loadComponent: () =>
      import('./pages/admin/admin-layout/admin-layout.component').then(
        (m) => m.AdminLayoutComponent
      ),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard',
      },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./pages/admin/admin.component').then((m) => m.AdminComponent),
      },
      {
        path: 'businesses',
        loadComponent: () =>
          import('./pages/admin/club-list/club-list.component').then(
            (m) => m.ClubListComponent
          ),
      },
      {
        path: 'services',
        loadComponent: () =>
          import('./pages/admin/services/services.component').then(
            (m) => m.AdminServicesComponent
          ),
      },
      {
        path: 'events',
        loadComponent: () =>
          import('./pages/admin/events/events.component').then(
            (m) => m.AdminEventsComponent
          ),
      },
      {
        path: 'bookings',
        loadComponent: () =>
          import('./pages/admin/bookings/bookings.component').then(
            (m) => m.AdminBookingsComponent
          ),
      },
      {
        path: 'moderation',
        redirectTo: 'reviews',
        pathMatch: 'full',
      },
      {
        path: 'reviews',
        loadComponent: () =>
          import('./pages/admin/moderation/moderation.component').then(
            (m) => m.AdminModerationComponent
          ),
      },
      {
        path: 'ads',
        loadComponent: () =>
          import('./pages/admin/ads/ads.component').then(
            (m) => m.AdminAdsComponent
          ),
      },
      {
        path: 'payments',
        loadComponent: () =>
          import('./pages/admin/payments/payments.component').then(
            (m) => m.AdminPaymentsComponent
          ),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '/admin/login',
    pathMatch: 'full',
  },
];
