import { isTransConectaPath } from './trans-conecta-scope';
import { Routes } from '@angular/router';
import { AuthGuardService } from './services/auth-guard.service';
import { RolEnum } from './interfaces/rol-enum';
import { businessOwnerGuard, businessStaffGuard, staffPermissionGuard, superAdminGuard } from './core/admin-api/super-admin.guard';
import { masterGuard } from './core/admin-api/master.guard';
import { moveOnboardingFeatureGuard } from './core/admin-api/move-onboarding-feature.guard';

const inheritedRoutes: Routes = [
  {
    path: '',
    redirectTo: '/login',
    pathMatch: 'full',
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/admin/login/login.component').then((m) => m.LoginComponent),
    data: { showFooter: false },
  },
  {
    path: 'recover-password',
    loadComponent: () =>
      import('./pages/admin/password-recovery/password-recovery.component').then(
        (m) => m.PasswordRecoveryComponent
      ),
    data: { showFooter: false },
  },
  {
    path: 'register-business',
    loadComponent: () =>
      import('./pages/admin/register-business/register-business.component').then(
        (m) => m.RegisterBusinessComponent
      ),
    data: { showFooter: false },
  },
  {
    path: 'admin/login',
    redirectTo: '/login',
    pathMatch: 'full',
  },
  {
    path: 'master/login',
    loadComponent: () =>
      import('./pages/profile/login/login.component').then((m) => m.LoginComponent),
    data: { showFooter: false },
  },
  {
    path: 'movie/reservations/:resourceId',
    canActivate: [masterGuard],
    loadComponent: () =>
      import('./pages/master/movie-reservation-deep-link.component').then(
        (m) => m.MovieReservationDeepLinkComponent
      ),
    data: { showFooter: false },
  },
  {
    path: 'master',
    canActivate: [masterGuard],
    loadComponent: () =>
      import('./pages/master/master-layout.component').then((m) => m.MasterLayoutComponent),
    data: { showFooter: false },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./pages/master/master-dashboard.component').then((m) => m.MasterDashboardComponent),
      },
      {
        path: 'kids',
        loadComponent: () =>
          import('./pages/master/master-kids-list.component').then((m) => m.MasterKidsListComponent),
      },
      {
        path: 'kids/:kidId',
        loadComponent: () =>
          import('./pages/master/master-kid-detail.component').then((m) => m.MasterKidDetailComponent),
      },
      {
        path: 'kids/:kidId/devices',
        loadComponent: () =>
          import('./pages/master/master-kid-devices.component').then((m) => m.MasterKidDevicesComponent),
      },
      {
        path: 'kids/:kidId/rules',
        loadComponent: () =>
          import('./pages/master/master-kid-rules.component').then((m) => m.MasterKidRulesComponent),
      },
      {
        path: 'kids/:kidId/security',
        loadComponent: () =>
          import('./pages/master/master-kid-security.component').then((m) => m.MasterKidSecurityComponent),
      },
      {
        path: 'payment-requests',
        loadComponent: () =>
          import('./pages/master/master-payment-requests.component').then((m) => m.MasterPaymentRequestsComponent),
      },
      {
        path: 'audit',
        loadComponent: () =>
          import('./pages/master/master-kids-audit.component').then((m) => m.MasterKidsAuditComponent),
      },
      {
        path: 'movie/history',
        loadComponent: () =>
          import('./pages/master/master-movie-history.component').then(
            (m) => m.MasterMovieHistoryComponent
          ),
      },
      {
        path: 'movie',
        loadComponent: () =>
          import('./pages/master/master-movie-client.component').then(
            (m) => m.MasterMovieClientComponent
          ),
      },
    ],
  },
  {
    path: 'admin',
    canActivate: [AuthGuardService, superAdminGuard],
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
          import('./pages/admin/enterprise-dashboard/enterprise-dashboard.component').then(
            (m) => m.EnterpriseDashboardComponent
          ),
      },
      {
        path: 'hub/:hubId',
        loadComponent: () =>
          import('./pages/admin/admin-module-hub/admin-module-hub.component').then(
            (m) => m.AdminModuleHubComponent
          ),
      },
      {
        path: 'kids/qr-sessions',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/kids-qr-supervision/kids-qr-supervision.component').then(
            (m) => m.KidsQrSupervisionComponent
          ),
      },
      {
        path: 'movie/movies',
        loadComponent: () =>
          import('./pages/admin/movies/movies.component').then((m) => m.MoviesComponent),
      },
      {
        path: 'movie/cinemas',
        loadComponent: () =>
          import('./pages/admin/cinemas/cinemas.component').then((m) => m.CinemasComponent),
      },
      {
        path: 'movie/cinemas/:cinemaId/halls',
        loadComponent: () =>
          import('./pages/admin/halls/halls.component').then((m) => m.HallsComponent),
      },
      {
        path: 'movie/cinemas/:cinemaId/showtimes',
        loadComponent: () =>
          import('./pages/admin/showtimes/showtimes.component').then((m) => m.ShowtimesComponent),
      },
      {
        path: 'movie/halls/:hallId/seats',
        loadComponent: () =>
          import('./pages/admin/seats/seats.component').then((m) => m.SeatsComponent),
      },
      {
        path: 'movie/scanner',
        loadComponent: () =>
          import('./pages/admin/movie-qr-scanner/movie-qr-scanner.component').then(
            (m) => m.MovieQrScannerComponent
          ),
      },
      {
        path: 'notifications',
        loadComponent: () =>
          import('./pages/admin/notifications/notifications.component').then(
            (m) => m.AdminNotificationsComponent
          ),
      },
      {
        path: 'memberships',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/memberships-admin/memberships-admin.component').then(
            (m) => m.AdminMembershipsComponent
          ),
      },
      {
        path: 'businesses',
        loadComponent: () =>
          import('./pages/admin/club-list/club-list.component').then(
            (m) => m.ClubListComponent
          ),
      },
      {
        path: 'users',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/users/users.component').then(
            (m) => m.AdminUsersComponent
          ),
      },
      {
        path: 'users/:id',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/user-detail/user-detail.component').then(
            (m) => m.AdminUserDetailComponent
          ),
      },
      {
        path: 'move/fares',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/move-fares/move-fares.component').then(
            (m) => m.MoveFaresComponent
          ),
      },
      {
        path: 'move/drivers',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/move-drivers/move-drivers.component').then(
            (m) => m.MoveDriversComponent
          ),
      },
      {
        path: 'move/drivers/:driverId/onboarding',
        canActivate: [superAdminGuard, moveOnboardingFeatureGuard],
        loadComponent: () =>
          import('./pages/admin/move-driver-detail/move-driver-detail.component').then(
            (m) => m.MoveDriverDetailComponent
          ),
      },
      {
        path: 'move/drivers/:id',
        canActivate: [superAdminGuard, moveOnboardingFeatureGuard],
        loadComponent: () =>
          import('./pages/admin/move-driver-detail/move-driver-detail.component').then(
            (m) => m.MoveDriverDetailComponent
          ),
      },
      {
        path: 'business-registrations',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/business-registrations/business-registrations.component').then(
            (m) => m.AdminBusinessRegistrationsComponent
          ),
      },
      {
        path: 'business-owners',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/business-owners/business-owners.component').then(
            (m) => m.AdminBusinessOwnersComponent
          ),
      },
      {
        path: 'business-owners/:id',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/business-owner-detail/business-owner-detail.component').then(
            (m) => m.AdminBusinessOwnerDetailComponent
          ),
      },
      {
        path: 'staff',
        loadComponent: () =>
          import('./pages/admin/staff/staff.component').then(
            (m) => m.AdminStaffComponent
          ),
      },
      {
        path: 'staff/:id',
        loadComponent: () =>
          import('./pages/admin/staff-detail/staff-detail.component').then(
            (m) => m.AdminStaffDetailComponent
          ),
      },
      {
        path: 'approvals',
        loadComponent: () =>
          import('./pages/admin/generic-resource/generic-resource.component').then(
            (m) => m.AdminGenericResourceComponent
          ),
        data: { resource: 'approvals' },
      },
      {
        path: 'approvals/:type',
        loadComponent: () =>
          import('./pages/admin/generic-resource/generic-resource.component').then(
            (m) => m.AdminGenericResourceComponent
          ),
        data: { resource: 'approvals' },
      },
      {
        path: 'audit',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/audit/audit.component').then(
            (m) => m.AdminAuditComponent
          ),
      },
      {
        path: 'audit/:id',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/audit-detail/audit-detail.component').then(
            (m) => m.AdminAuditDetailComponent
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
        path: 'organizer-tickets',
        loadComponent: () =>
          import('./pages/admin/organizer-tickets/organizer-tickets.component').then(
            (m) => m.OrganizerTicketsComponent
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
        path: 'products',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/admin-products/admin-products.component').then(
            (m) => m.AdminProductsComponent
          ),
      },
      {
        path: 'promotions',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/promotions/promotions.component').then((m) => m.PromotionsComponent),
      },
      {
        path: 'marketplace',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/marketplace-dashboard/marketplace-dashboard.component').then(
            (m) => m.MarketplaceDashboardComponent
          ),
      },
      {
        path: 'discounts',
        loadComponent: () =>
          import('./pages/admin/generic-resource/generic-resource.component').then(
            (m) => m.AdminGenericResourceComponent
          ),
        data: { resource: 'discounts' },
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
          import('./pages/admin/ads-audit/ads-audit.component').then(
            (m) => m.AdsAuditComponent
          ),
      },
      {
        path: 'bonuses',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/admin-bonuses/admin-bonuses.component').then(
            (m) => m.AdminBonusesComponent
          ),
      },
      {
        path: 'favorite-stats',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/favorite-stats/favorite-stats.component').then(
            (m) => m.FavoriteStatsComponent
          ),
      },
      {
        path: 'loyalty',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/loyalty/loyalty-admin.component').then((m) => m.LoyaltyAdminComponent),
      },
      {
        path: 'tupana-bank-accounts',
        canActivate: [superAdminGuard],
        loadComponent: () => import('./pages/admin/tupana-bank-accounts/tupana-bank-accounts.component').then(m => m.TupanaBankAccountsComponent),
      },
      {
        path: 'trans-conecta-pay',
        canActivate: [superAdminGuard],
        loadComponent: () => import('./pages/admin/trans-conecta-pay/trans-conecta-pay.component').then(m => m.TransConectaPayComponent),
      },
      {
        path: 'payments',
        loadComponent: () =>
          import('./pages/admin/payments/payments.component').then(
            (m) => m.AdminPaymentsComponent
          ),
      },
      {
        path: 'kids-payments',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/kids-admin/kids-admin.component').then(
            (m) => m.KidsAdminComponent
          ),
      },
      {
        path: 'family-payments',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/family-payments/family-payments.component').then(
            (m) => m.FamilyPaymentsComponent
          ),
      },
      {
        path: 'vakupli',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/vakupli-admin/vakupli-admin.component').then(
            (m) => m.VakupliAdminComponent
          ),
      },
      {
        path: 'secure-shipments/disputes',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/secure-shipments-admin/secure-shipments-admin.component').then(
            (m) => m.SecureShipmentsAdminComponent
          ),
      },
      {
        path: 'secure-shipments/audit',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/secure-shipments-admin/secure-shipments-admin.component').then(
            (m) => m.SecureShipmentsAdminComponent
          ),
      },
      {
        path: 'secure-shipments/:publicId',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/secure-shipment-detail/secure-shipment-detail.component').then(
            (m) => m.SecureShipmentDetailComponent
          ),
      },
      {
        path: 'secure-shipments',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/secure-shipments-admin/secure-shipments-admin.component').then(
            (m) => m.SecureShipmentsAdminComponent
          ),
      },
      {
        path: 'content-audit',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/content-audit/content-audit.component').then(
            (m) => m.ContentAuditComponent
          ),
      },
      {
        path: 'auto-publications',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/auto-publications-audit/auto-publications-audit.component').then(
            (m) => m.AutoPublicationsAuditComponent
          ),
      },
      {
        path: 'payment-intents',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/payment-intents-admin/payment-intents-admin.component').then(
            (m) => m.PaymentIntentsAdminComponent
          ),
      },
      {
        path: 'monetization',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/monetization-dashboard/monetization-dashboard.component').then(
            (m) => m.MonetizationDashboardComponent
          ),
      },
      {
        path: 'mercadopago-funds',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/mercadopago-funds/mercadopago-funds-admin.component').then(
            (m) => m.MercadopagoFundsAdminComponent
          ),
      },
      {
        path: 'product-commissions',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/product-commissions/product-commissions.component').then(
            (m) => m.ProductCommissionsComponent
          ),
      },
      {
        path: 'financial-audit',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/financial-audit/financial-audit.component').then(
            (m) => m.FinancialAuditComponent
          ),
      },
      {
        path: 'receipts',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/admin-receipts/admin-receipts.component').then(
            (m) => m.AdminReceiptsComponent
          ),
      },
      {
        path: 'financial-history',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/admin-financial-history/admin-financial-history.component').then(
            (m) => m.AdminFinancialHistoryComponent
          ),
      },
      {
        path: 'pay-for-me',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/pay-for-me/pay-for-me.component').then(
            (m) => m.PayForMeComponent
          ),
      },
      {
        path: 'payment-links',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/payment-links/payment-links.component').then(
            (m) => m.PaymentLinksComponent
          ),
      },
      {
        path: 'delivery-config',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/delivery-config/delivery-config.component').then(
            (m) => m.DeliveryConfigComponent
          ),
      },
      {
        path: 'chat-buttons',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/chat-buttons/chat-buttons.component').then(
            (m) => m.ChatButtonsComponent
          ),
      },
      {
        path: 'payment-approvals',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./pages/admin/payment-approvals/payment-approvals.component').then(
            (m) => m.PaymentApprovalsComponent
          ),
      },
      {
        path: 'chat',
        loadComponent: () => import('./pages/admin/chat/chat.component').then((m) => m.OwnerChatComponent),
      },
      {
        path: 'delivery',
        loadComponent: () => import('./pages/admin/delivery/delivery.component').then((m) => m.AdminDeliveryComponent),
      },
      {
        path: 'non-financial',
        loadComponent: () => import('./pages/admin/non-financial/non-financial.component').then((m) => m.NonFinancialComponent),
      },
      {
        path: 'movie-scanner',
        loadComponent: () =>
          import('./pages/admin/movie-qr-scanner/movie-qr-scanner.component').then(
            (m) => m.MovieQrScannerComponent
          ),
      },
      {
        path: 'qr-scanner',
        loadComponent: () => import('./pages/admin/qr-scanner/qr-scanner.component').then((m) => m.QrScannerComponent),
      },
      {
        path: 'qr-generator',
        loadComponent: () => import('./pages/admin/qr-generator/admin-qr-generator.component').then((m) => m.AdminQrGeneratorComponent),
      },
      { path: 'family-chat', loadComponent: () => import('./pages/admin/family-chat/family-chat.component').then(m => m.FamilyChatComponent) },
      { path: 'profile', loadComponent: () => import('./pages/admin/profile/admin-profile.component').then(m => m.AdminProfileComponent) },
      { path: 'membership', loadComponent: () => import('./pages/admin/membership/membership.component').then(m => m.OwnerMembershipComponent) },
    ],
  },
  {
    path: 'owner',
    canActivate: [AuthGuardService, businessOwnerGuard],
    data: { role: [RolEnum.Admin], showFooter: false },
    loadComponent: () =>
      import('./pages/admin/admin-layout/admin-layout.component').then(
        (m) => m.AdminLayoutComponent
      ),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./pages/admin/admin.component').then((m) => m.AdminComponent),
      },
      {
        path: 'businesses/:businessId/movie/movies',
        loadComponent: () =>
          import('./pages/admin/movies/movies.component').then((m) => m.MoviesComponent),
      },
      {
        path: 'businesses/:businessId/movie/cinemas',
        loadComponent: () =>
          import('./pages/admin/cinemas/cinemas.component').then((m) => m.CinemasComponent),
      },
      {
        path: 'businesses/:businessId/movie/cinemas/:cinemaId/halls',
        loadComponent: () =>
          import('./pages/admin/halls/halls.component').then((m) => m.HallsComponent),
      },
      {
        path: 'businesses/:businessId/movie/cinemas/:cinemaId/showtimes',
        loadComponent: () =>
          import('./pages/admin/showtimes/showtimes.component').then((m) => m.ShowtimesComponent),
      },
      {
        path: 'businesses/:businessId/movie/halls/:hallId/seats',
        loadComponent: () =>
          import('./pages/admin/seats/seats.component').then((m) => m.SeatsComponent),
      },
      {
        path: 'businesses/:businessId/movie/scanner',
        loadComponent: () =>
          import('./pages/admin/movie-qr-scanner/movie-qr-scanner.component').then(
            (m) => m.MovieQrScannerComponent
          ),
      },
      {
        path: 'businesses',
        loadComponent: () => import('./pages/admin/club-list/club-list.component').then((m) => m.ClubListComponent),
      },
      {
        path: 'businesses/new',
        loadComponent: () => import('./pages/admin/club-list/club-list.component').then((m) => m.ClubListComponent),
      },
      {
        path: 'businesses/:businessId',
        loadComponent: () => import('./pages/admin/club-list/club-list.component').then((m) => m.ClubListComponent),
      },
      {
        path: 'businesses/:businessId/edit',
        loadComponent: () => import('./pages/admin/club-list/club-list.component').then((m) => m.ClubListComponent),
      },
      {
        path: 'businesses/:businessId/staff',
        loadComponent: () => import('./pages/admin/staff/staff.component').then((m) => m.AdminStaffComponent),
      },
      {
        path: 'businesses/:businessId/staff/:id',
        loadComponent: () =>
          import('./pages/admin/staff-detail/staff-detail.component').then(
            (m) => m.AdminStaffDetailComponent
          ),
      },
      {
        path: 'businesses/:businessId/services',
        loadComponent: () => import('./pages/admin/services/services.component').then((m) => m.AdminServicesComponent),
      },
      {
        path: 'businesses/:businessId/events',
        loadComponent: () => import('./pages/admin/events/events.component').then((m) => m.AdminEventsComponent),
      },
      {
        path: 'businesses/:businessId/organizer-tickets',
        loadComponent: () =>
          import('./pages/admin/organizer-tickets/organizer-tickets.component').then(
            (m) => m.OrganizerTicketsComponent
          ),
      },
      {
        path: 'businesses/:businessId/bookings',
        loadComponent: () => import('./pages/admin/bookings/bookings.component').then((m) => m.AdminBookingsComponent),
      },
      {
        path: 'businesses/:businessId/payments',
        loadComponent: () => import('./pages/admin/payments/payments.component').then((m) => m.AdminPaymentsComponent),
      },
      {
        path: 'businesses/:businessId/payment-links',
        loadComponent: () =>
          import('./pages/admin/payment-links/payment-links.component').then((m) => m.PaymentLinksComponent),
      },
      {
        path: 'businesses/:businessId/loyalty',
        loadComponent: () =>
          import('./pages/admin/loyalty/loyalty-business.component').then((m) => m.LoyaltyBusinessComponent),
      },
      {
        path: 'businesses/:businessId/mercadopago-funds',
        loadComponent: () =>
          import('./pages/admin/mercadopago-funds/mercadopago-funds-business.component').then(
            (m) => m.MercadopagoFundsBusinessComponent
          ),
      },
      {
        path: 'businesses/:businessId/chat',
        loadComponent: () => import('./pages/admin/chat/chat.component').then((m) => m.OwnerChatComponent),
      },
      {
        path: 'businesses/:businessId/delivery',
        loadComponent: () => import('./pages/admin/business-delivery/business-delivery.component').then((m) => m.BusinessDeliveryComponent),
      },
      {
        path: 'businesses/:businessId/non-financial',
        loadComponent: () => import('./pages/admin/non-financial/non-financial.component').then((m) => m.NonFinancialComponent),
      },
      {
        path: 'businesses/:businessId/qr-scanner',
        loadComponent: () => import('./pages/admin/qr-scanner/qr-scanner.component').then((m) => m.QrScannerComponent),
      },
      {
        path: 'businesses/:businessId/qr-generator',
        loadComponent: () => import('./pages/admin/qr-generator/admin-qr-generator.component').then((m) => m.AdminQrGeneratorComponent),
      },
      {
        path: 'businesses/:businessId/nfc-charge',
        loadComponent: () => import('./pages/admin/nfc-charge/nfc-charge.component').then((m) => m.NfcChargeComponent),
      },
      {
        path: 'businesses/:businessId/notifications',
        loadComponent: () =>
          import('./pages/admin/notifications/notifications.component').then(
            (m) => m.AdminNotificationsComponent
          ),
      },
      {
        path: 'businesses/:businessId/ads',
        loadComponent: () => import('./pages/admin/ads/ads.component').then((m) => m.AdminAdsComponent),
      },
      {
        path: 'businesses/:businessId/bonuses',
        loadComponent: () => import('./pages/admin/bonuses/bonuses.component').then((m) => m.BonusesComponent),
      },
      {
        path: 'businesses/:businessId/products',
        loadComponent: () => import('./pages/admin/generic-resource/generic-resource.component').then((m) => m.AdminGenericResourceComponent),
        data: { resource: 'products' },
      },
      {
        path: 'businesses/:businessId/promotions',
        loadComponent: () => import('./pages/admin/promotions/promotions.component').then((m) => m.PromotionsComponent),
      },
      {
        path: 'businesses/:businessId/marketplace',
        loadComponent: () =>
          import('./pages/admin/marketplace-dashboard/marketplace-dashboard.component').then(
            (m) => m.MarketplaceDashboardComponent
          ),
      },
      {
        path: 'businesses/:businessId/discounts',
        loadComponent: () => import('./pages/admin/generic-resource/generic-resource.component').then((m) => m.AdminGenericResourceComponent),
        data: { resource: 'discounts' },
      },
      {
        path: 'businesses/:businessId/reviews',
        loadComponent: () => import('./pages/admin/business-reviews/business-reviews.component').then((m) => m.BusinessReviewsComponent),
      },
      {
        path: 'businesses/:businessId/reports',
        loadComponent: () => import('./pages/admin/business-reports/business-reports.component').then((m) => m.BusinessReportsComponent),
      },
      {
        path: 'businesses/:businessId/insights',
        loadComponent: () => import('./pages/admin/business-insights/business-insights.component').then((m) => m.BusinessInsightsComponent),
      },
      {
        path: 'businesses/:businessId/enterprise',
        loadComponent: () =>
          import('./pages/admin/business-enterprise-panel/business-enterprise-panel.component').then(
            (m) => m.BusinessEnterprisePanelComponent
          ),
      },
      { path: 'family-chat', loadComponent: () => import('./pages/admin/family-chat/family-chat.component').then(m => m.FamilyChatComponent) },
      { path: 'profile', loadComponent: () => import('./pages/admin/profile/admin-profile.component').then(m => m.AdminProfileComponent) },
      { path: 'membership', loadComponent: () => import('./pages/admin/membership/membership.component').then(m => m.OwnerMembershipComponent) },
    ],
  },
  {
    path: 'staff',
    canActivate: [AuthGuardService, businessStaffGuard],
    data: { role: [RolEnum.Admin], showFooter: false },
    loadComponent: () =>
      import('./pages/admin/admin-layout/admin-layout.component').then(
        (m) => m.AdminLayoutComponent
      ),
    children: [
      { path: '', loadComponent: () => import('./pages/admin/admin.component').then((m) => m.AdminComponent) },
      {
        path: 'notifications',
        loadComponent: () =>
          import('./pages/admin/notifications/notifications.component').then(
            (m) => m.AdminNotificationsComponent
          ),
      },
      { path: 'services', loadComponent: () => import('./pages/admin/services/services.component').then((m) => m.AdminServicesComponent) },
      { path: 'events', loadComponent: () => import('./pages/admin/events/events.component').then((m) => m.AdminEventsComponent) },
      {
        path: 'organizer-tickets',
        canActivate: [staffPermissionGuard('events.view', 'events.create', 'events.edit', 'tickets.validate')],
        loadComponent: () =>
          import('./pages/admin/organizer-tickets/organizer-tickets.component').then(
            (m) => m.OrganizerTicketsComponent
          ),
      },
      { path: 'bookings', loadComponent: () => import('./pages/admin/bookings/bookings.component').then((m) => m.AdminBookingsComponent) },
      { path: 'payments', canActivate: [staffPermissionGuard('payments.view')], loadComponent: () => import('./pages/admin/payments/payments.component').then((m) => m.AdminPaymentsComponent) },
      {
        path: 'payment-links',
        canActivate: [staffPermissionGuard('payments.view')],
        loadComponent: () =>
          import('./pages/admin/payment-links/payment-links.component').then((m) => m.PaymentLinksComponent),
      },
      {
        path: 'loyalty',
        loadComponent: () =>
          import('./pages/admin/loyalty/loyalty-business.component').then((m) => m.LoyaltyBusinessComponent),
      },
      {
        path: 'mercadopago-funds',
        canActivate: [staffPermissionGuard('payments.view')],
        loadComponent: () =>
          import('./pages/admin/mercadopago-funds/mercadopago-funds-business.component').then(
            (m) => m.MercadopagoFundsBusinessComponent
          ),
      },
      {
        path: 'chat',
        canActivate: [staffPermissionGuard('chat.view', 'chat.edit')],
        loadComponent: () => import('./pages/admin/chat/chat.component').then((m) => m.OwnerChatComponent),
      },
      { path: 'family-chat', loadComponent: () => import('./pages/admin/family-chat/family-chat.component').then(m => m.FamilyChatComponent) },
      { path: 'profile', loadComponent: () => import('./pages/admin/profile/admin-profile.component').then(m => m.AdminProfileComponent) },
      { path: 'delivery', loadComponent: () => import('./pages/admin/business-delivery/business-delivery.component').then((m) => m.BusinessDeliveryComponent) },
      { path: 'non-financial', loadComponent: () => import('./pages/admin/non-financial/non-financial.component').then((m) => m.NonFinancialComponent) },
      {
        path: 'movie-scanner',
        loadComponent: () =>
          import('./pages/admin/movie-qr-scanner/movie-qr-scanner.component').then(
            (m) => m.MovieQrScannerComponent
          ),
      },
      {
        path: 'qr-scanner',
        canActivate: [staffPermissionGuard('qr.scan', 'qr.validate', 'qr.redeem', 'events.checkin', 'tickets.validate', 'benefits.redeem', 'giftcards.redeem', 'bookings.validate')],
        loadComponent: () => import('./pages/admin/qr-scanner/qr-scanner.component').then((m) => m.QrScannerComponent),
      },
      {
        path: 'qr-generator',
        canActivate: [staffPermissionGuard('qr.scan', 'qr.validate', 'qr.redeem')],
        loadComponent: () => import('./pages/admin/qr-generator/admin-qr-generator.component').then((m) => m.AdminQrGeneratorComponent),
      },
      {
        path: 'nfc-charge',
        canActivate: [staffPermissionGuard('payments.view', 'payments.pin', 'payments.capture', 'payments.manage')],
        loadComponent: () => import('./pages/admin/nfc-charge/nfc-charge.component').then((m) => m.NfcChargeComponent),
      },
      { path: 'ads', loadComponent: () => import('./pages/admin/ads/ads.component').then((m) => m.AdminAdsComponent) },
      { path: 'bonuses', loadComponent: () => import('./pages/admin/bonuses/bonuses.component').then((m) => m.BonusesComponent) },
      { path: 'products', loadComponent: () => import('./pages/admin/generic-resource/generic-resource.component').then((m) => m.AdminGenericResourceComponent), data: { resource: 'products' } },
      { path: 'promotions', loadComponent: () => import('./pages/admin/promotions/promotions.component').then((m) => m.PromotionsComponent) },
      { path: 'marketplace', loadComponent: () => import('./pages/admin/marketplace-dashboard/marketplace-dashboard.component').then((m) => m.MarketplaceDashboardComponent) },
      { path: 'discounts', loadComponent: () => import('./pages/admin/generic-resource/generic-resource.component').then((m) => m.AdminGenericResourceComponent), data: { resource: 'discounts' } },
    ],
  },
  {
    path: '**',
    redirectTo: '/login',
    pathMatch: 'full',
  },
];

// Legacy Ciervo screens remain in source for their original deployments.
// Only authentication and the implemented Chilean banking pilot are published here.
const publicPaths = new Set(['', 'login', 'recover-password', 'admin/login', 'admin', '**']);
const bankAccountsPath = 'tupana-bank-accounts';

export const routes: Routes = inheritedRoutes
  .filter(route => publicPaths.has(route.path ?? ''))
  .map(route => route.path === 'admin'
    ? {
        ...route,
        loadComponent: () => import('./pages/admin/admin-layout/trans-conecta-layout.component')
          .then(module => module.TransConectaLayoutComponent),
        children: [
          ...route.children!.filter(child => child.path === bankAccountsPath),
          { path: '**', redirectTo: bankAccountsPath },
        ],
      }
    : route);
