import { isTransConectaPath } from '../../../trans-conecta-scope';
import { CommonModule } from '@angular/common';
import { Component, computed, effect, HostListener, inject, OnDestroy, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { catchError, filter, finalize, of } from 'rxjs';
import { AdminAuthService } from '../../../core/admin-api/admin-auth.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessMembershipContextService } from '../../../core/admin-api/business-membership-context.service';
import { MEMBERSHIP_REFRESH_EVENT } from '../../../core/admin-api/business-membership.util';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { AdminBusinessesService } from '../../../core/admin-api/admin-businesses.service';
import { AdminUsersService } from '../../../core/admin-api/admin-users.service';
import { NotificationBadgeService } from '../../../core/admin-api/notification-badge.service';
import { SecureShipmentBadgeService } from '../../../core/admin-api/secure-shipment-badge.service';
import { PrivateMediaDirective } from '../../../shared/private-media/private-media.directive';
import { AdminHubBackComponent } from '../../../shared/admin-hub-back/admin-hub-back.component';
import { resolveAdminHubBack } from '../admin-module-hub/admin-hub-nav.util';
import { isWebPlanEnforcementDisabled } from '../../../core/admin-api/web-commercial.config';
import { menuItemModuleKey } from '../../../core/admin-api/business-vertical.util';
import { businessProfileFromRecord } from '../../../core/admin-api/business-vertical.util';
import { BusinessCategoryService } from '../../../services/business-category.service';

interface AdminMenuItem {
  label: string;
  path: string;
  icon: string;
  permission?: string;
  anyPermission?: string[];
  requiresBusiness?: boolean;
  /** Si se define, el módulo solo aparece cuando el plan lo incluye (owner). */
  featureKey?: string;
  /** Agrupa visualmente bajo una sección del menú lateral. */
  section?: string;
}

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, PrivateMediaDirective, AdminHubBackComponent],
  templateUrl: './admin-layout.component.html',
  styleUrl: './admin-layout.component.scss',
})
export class AdminLayoutComponent implements OnDestroy {
  #auth = inject(AdminAuthService);
  #sessionService = inject(AdminSessionService);
  #membershipContext = inject(BusinessMembershipContextService);
  #businessContext = inject(BusinessContextService);
  #router = inject(Router);
  #businesses = inject(AdminBusinessesService);
  #businessCategories = inject(BusinessCategoryService);
  #notificationBadges = inject(NotificationBadgeService);
  #secureShipmentBadges = inject(SecureShipmentBadgeService);
  #users = inject(AdminUsersService);
  #activityTimer: ReturnType<typeof setInterval> | null = null;
  #lastActivityTouch = 0;

  sidebarOpen = false;
  currentUrl = signal(this.#router.url);
  currentBusinessName = signal('');
  currentBusinessLogoId = signal<number | string | null>(null);
  sessionCiervoId = signal('');
  sessionUsername = signal('');
  #lastLoadedBusinessId = '';
  readonly currentYear = new Date().getFullYear();
  readonly appVersion = 'v1.0.0';
  readonly environmentLabel = 'Cloud Run';

  /** Compact layout for door/phone QR scanning workflows. */
  isScannerRoute = computed(() =>
    /qr-scanner|qr-generator|movie\/scanner|movie-scanner/.test(this.currentUrl())
  );
  isGeneratorRoute = computed(() => /qr-generator/.test(this.currentUrl()));

  hubBackTarget = computed(() => {
    const path = this.currentUrl().split('?')[0].replace(/\/+$/, '') || '/admin';
    if (path === '/admin' || path === '/admin/dashboard' || path.startsWith('/admin/hub/')) return null;
    if (path.startsWith('/owner/') || path.startsWith('/staff/')) return null;
    return resolveAdminHubBack(path);
  });

  constructor() {
    if (this.enforceSessionFreshness()) {
      return;
    }
    this.#sessionService.touchActivity();
    this.hydrateIdentityFromSession();
    this.loadSessionIdentity();
    this.#notificationBadges.refresh();
    if (this.#sessionService.isSuperAdmin()) {
      this.#secureShipmentBadges.startPolling(60_000);
    }
    this.refreshBusinessLabel();
    effect(() => {
      const businessId = this.currentBusinessId();
      if (businessId !== this.#lastLoadedBusinessId) this.refreshBusinessLabel();
    });
    this.#router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(event => {
        this.currentUrl.set(event.urlAfterRedirects);
        this.closeSidebar();
        this.refreshBusinessLabel();
        this.#notificationBadges.refresh();
        this.#secureShipmentBadges.refresh();
        this.#sessionService.touchActivity();
      });
    if (this.#sessionService.isBusinessOwner() || this.#sessionService.isBusinessStaff()) {
      if (!this.#membershipContext.loaded() && !this.#membershipContext.loading()) {
        this.#membershipContext.load().subscribe();
      }
    }
    window.addEventListener(MEMBERSHIP_REFRESH_EVENT, this.#onMembershipRefreshed);
    window.addEventListener('ciervo-business-logo-updated', this.#onBusinessLogoUpdated);
    document.addEventListener('visibilitychange', this.#onVisibilityChange);
    this.#activityTimer = setInterval(() => this.enforceSessionFreshness(), 60_000);
  }

  ngOnDestroy(): void {
    window.removeEventListener(MEMBERSHIP_REFRESH_EVENT, this.#onMembershipRefreshed);
    window.removeEventListener('ciervo-business-logo-updated', this.#onBusinessLogoUpdated);
    document.removeEventListener('visibilitychange', this.#onVisibilityChange);
    if (this.#activityTimer) {
      clearInterval(this.#activityTimer);
      this.#activityTimer = null;
    }
  }

  @HostListener('pointerdown')
  @HostListener('keydown')
  onUserActivity(): void {
    const now = Date.now();
    if (now - this.#lastActivityTouch < 15_000) return;
    this.#lastActivityTouch = now;
    this.#sessionService.touchActivity();
  }

  readonly #onVisibilityChange = () => {
    if (document.visibilityState !== 'visible') return;
    if (this.enforceSessionFreshness()) return;
    // Volver de minimizar dentro de la ventana de 30 min: mantener sesión.
    this.#sessionService.touchActivity();
  };

  readonly #onBusinessLogoUpdated = ((event: Event) => {
    const detail = (event as CustomEvent<{ businessId?: string; mediaId?: number | string | null }>).detail;
    if (!detail?.businessId || detail.businessId === this.currentBusinessId()) {
      this.currentBusinessLogoId.set(detail?.mediaId ?? null);
    }
  }) as EventListener;

  private enforceSessionFreshness(): boolean {
    if (!this.#sessionService.isInactive()) return false;
    this.#sessionService.clearSession();
    this.#businessContext.clear();
    this.#membershipContext.clear();
    void this.#router.navigate(['/login']);
    return true;
  }

  sessionUsernameLabel(): string {
    const username = this.sessionUsername().trim();
    if (!username) return '@—';
    return username.startsWith('@') ? username : `@${username}`;
  }

  private hydrateIdentityFromSession(): void {
    const session = this.#sessionService.getSession();
    if (!session) return;
    const userId = session.userId ?? session.id;
    const ciervoId = String(
      session.ciervoId ?? session.ciervoUserCode ?? session.ciervoCode ?? ''
    ).trim() || (userId != null && userId !== '' ? this.fallbackCiervoId(userId, session.accountKind) : '');
    const username =
      String(session.username ?? session.userName ?? '').trim().replace(/^@+/, '') ||
      this.fallbackUsername(session.email, session.fullName ?? session.name, userId);
    if (ciervoId) this.sessionCiervoId.set(ciervoId);
    if (username) this.sessionUsername.set(username);
  }

  private loadSessionIdentity(): void {
    // Owner/staff: identidad ya viene en login/refresh (CiervoId/Username).
    // Admin/cliente: intenta endpoints de perfil; si fallan, se mantiene el fallback.
    this.#users
      .getMe()
      .pipe(catchError(() => this.#users.getCurrentUserMe().pipe(catchError(() => of(null)))))
      .subscribe({
        next: response => {
          if (!response) return;
          const user = (response.value ?? response.data ?? {}) as Record<string, unknown>;
          const ciervoId = String(
            user['ciervoUserCode'] ?? user['ciervoId'] ?? user['ciervoCode'] ?? user['CiervoUserCode'] ?? ''
          ).trim();
          const username = String(user['username'] ?? user['userName'] ?? user['Username'] ?? '')
            .trim()
            .replace(/^@+/, '');
          if (ciervoId) this.sessionCiervoId.set(ciervoId);
          if (username) this.sessionUsername.set(username);
          if (ciervoId || username) {
            this.#sessionService.patchSessionMeta({
              ciervoId: ciervoId || undefined,
              ciervoUserCode: ciervoId || undefined,
              username: username || undefined,
            });
          }
        },
      });
  }

  private fallbackCiervoId(userId: string | number, accountKind?: string): string {
    const n = Number(userId);
    if (!Number.isFinite(n) || n <= 0) return String(userId);
    const prefix = String(accountKind ?? '').toLowerCase().includes('platform') || String(accountKind ?? '').toLowerCase() === 'admin'
      ? 'AD'
      : 'CV';
    return `${prefix}-${String(Math.trunc(n)).padStart(6, '0')}`;
  }

  private fallbackUsername(
    email?: string | null,
    name?: string | null,
    userId?: string | number | null
  ): string {
    const local = String(email ?? '').split('@')[0]?.trim().toLowerCase();
    if (local) return local.replace(/[^a-z0-9._-]/g, '');
    const fromName = String(name ?? '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '.')
      .replace(/[^a-z0-9._-]/g, '');
    if (fromName) return fromName;
    return userId != null && userId !== '' ? `user${userId}` : '';
  }

  readonly #onMembershipRefreshed = () => {
    // Re-evalúa menuItems computed al refrescar membresía.
    this.currentUrl.set(this.#router.url);
  };

  menuItems = computed(() => this.inheritedMenuItems()
    .filter(item => isTransConectaPath(item.path)));

  private inheritedMenuItems = computed<AdminMenuItem[]>(() => {
    this.#membershipContext.loaded();
    this.#membershipContext.features();
    this.#businessContext.enabledModules();
    this.#businessContext.activeProfile();
    if (this.#sessionService.isSuperAdmin()) {
      /*
       * Menú simplificado: cada hub agrupa vistas que antes aparecían sueltas.
       * Las rutas individuales siguen activas; ver admin-module-hub.config.ts.
       *
       * { label: 'Películas', path: '/admin/movie/movies', ... },
       * { label: 'Cines y funciones', path: '/admin/movie/cinemas', ... },
       * { label: 'Escáner admisión', path: '/admin/movie/scanner', ... },
       * { label: 'Notificaciones', path: '/admin/notifications', ... },
       * { label: 'Membresias', path: '/admin/memberships', ... },
       * { label: 'Usuarios', path: '/admin/users', ... },
       * { label: 'Solicitudes comercios', path: '/admin/business-registrations', ... },
       * { label: 'Negocios', path: '/admin/businesses', ... },
       * { label: 'Aprobaciones', path: '/admin/approvals', ... },
       * { label: 'Auditoría de contenido', path: '/admin/content-audit', ... },
       * { label: 'Moderacion reseñas', path: '/admin/reviews', ... },
       * { label: 'Auto-publicaciones', path: '/admin/auto-publications', ... },
       * { label: 'Payment Intents', path: '/admin/payment-intents', ... },
       * { label: 'Monetización', path: '/admin/monetization', ... },
       * { label: 'Comisiones productos', path: '/admin/product-commissions', ... },
       * { label: 'Servicios', path: '/admin/services', ... },
       * { label: 'Eventos', path: '/admin/events', ... },
       * { label: 'Tickets organizador', path: '/admin/organizer-tickets', ... },
       * { label: 'Productos', path: '/admin/products', ... },
       * { label: 'Promociones', path: '/admin/promotions', ... },
       * { label: 'Marketplace', path: '/admin/marketplace', ... },
       * { label: 'Descuentos', path: '/admin/discounts', ... },
       * { label: 'Ads auditoria', path: '/admin/ads', ... },
       * { label: 'Bonos', path: '/admin/bonuses', ... },
       * { label: 'Favoritos', path: '/admin/favorite-stats', ... },
       * { label: 'Reservas', path: '/admin/bookings', ... },
       * { label: 'Pagos', path: '/admin/payments', ... },
       * { label: 'Kids pagos', path: '/admin/kids-payments', ... },
       * { label: 'Family Payments', path: '/admin/family-payments', ... },
       * { label: 'Vakuply', path: '/admin/vakupli', ... },
       * { label: 'Envíos seguros', path: '/admin/secure-shipments', ... },
       * { label: 'Auditoría financiera', path: '/admin/financial-audit', ... },
       * { label: 'Recibos globales', path: '/admin/receipts', ... },
       * { label: 'Historial financiero', path: '/admin/financial-history', ... },
       * { label: 'Paga por mí', path: '/admin/pay-for-me', ... },
       * { label: 'Aprobaciones pago', path: '/admin/payment-approvals', ... },
       * { label: 'Config. delivery', path: '/admin/delivery-config', ... },
       * { label: 'Botones chat', path: '/admin/chat-buttons', ... },
       * { label: 'Chat', path: '/admin/chat', ... },
       * { label: 'Domiciliarios', path: '/admin/delivery', ... },
       * { label: 'Escanear QR', path: '/admin/qr-scanner', ... },
       * { label: 'Generar QR', path: '/admin/qr-generator', ... },
       * { label: 'No financieros', path: '/admin/non-financial', ... },
       * { label: 'Auditoría', path: '/admin/audit', ... },
       * { label: 'Tarifas', path: '/admin/move/fares', ... },
       * { label: 'Conductores', path: '/admin/move/drivers', ... },
       */
      return [
        { label: 'Inicio', path: '/admin/dashboard', icon: 'D' },
        { label: 'CIERVO Movie', path: '/admin/hub/movie', icon: 'P', section: 'PRODUCTOS CIERVO' },
        { label: 'Supervisión Kids QR', path: '/admin/kids/qr-sessions', icon: 'K', section: 'PRODUCTOS CIERVO' },
        { label: 'CIERVO MOVE', path: '/admin/hub/move', icon: 'M', section: 'PRODUCTOS CIERVO' },
        { label: 'Plataforma', path: '/admin/hub/platform', icon: 'U', section: 'ADMINISTRACIÓN' },
        { label: 'Moderación', path: '/admin/hub/moderation', icon: 'A', section: 'ADMINISTRACIÓN' },
        { label: 'Marketplace', path: '/admin/hub/marketplace', icon: 'K', section: 'COMERCIO' },
        { label: 'Comercio y eventos', path: '/admin/hub/commerce', icon: 'S', section: 'COMERCIO' },
        { label: 'Trans Conecta Pay', path: '/admin/trans-conecta-pay', icon: '$', section: 'FINANZAS Y AUDITORÍA' },
        { label: 'Cuentas bancarias Chile', path: '/admin/tupana-bank-accounts', icon: '$', section: 'FINANZAS Y AUDITORÍA' },
        { label: 'Finanzas', path: '/admin/hub/finances', icon: '$', section: 'FINANZAS Y AUDITORÍA' },
        { label: 'Operaciones', path: '/admin/hub/operations', icon: 'O', section: 'OPERACIONES' },
        { label: 'Auditoría', path: '/admin/hub/audit', icon: 'L', section: 'FINANZAS Y AUDITORÍA' },
        { label: 'Mi perfil', path: '/admin/profile', icon: 'P' },
      ];
    }

    if (this.#sessionService.isBusinessOwner()) {
      const businessId = this.ownerBusinessId();
      const items: AdminMenuItem[] = [
        { label: 'Inicio', path: '/owner/dashboard', icon: 'D' },
        { label: 'Películas', path: this.ownerPath(businessId, 'movie/movies'), icon: 'P', requiresBusiness: true, section: 'CIERVO MOVIE' },
        { label: 'Cines y funciones', path: this.ownerPath(businessId, 'movie/cinemas'), icon: 'C', requiresBusiness: true, section: 'CIERVO MOVIE' },
        { label: 'Escáner admisión', path: this.ownerPath(businessId, 'movie/scanner'), icon: 'Q', requiresBusiness: true, section: 'CIERVO MOVIE' },
        ...(isWebPlanEnforcementDisabled() ? [] : [{ label: 'Mi membresia', path: '/owner/membership', icon: 'M' }]),
        { label: 'Notificaciones', path: this.ownerPath(businessId, 'notifications'), icon: 'N', requiresBusiness: true, featureKey: 'notifications' },
        { label: 'Mis negocios', path: '/owner/businesses', icon: 'N' },
        { label: 'Crear negocio', path: '/owner/businesses/new', icon: '+' },
        { label: 'Personal', path: this.ownerPath(businessId, 'staff'), icon: 'T', requiresBusiness: true, featureKey: 'staff' },
        { label: 'Servicios', path: this.ownerPath(businessId, 'services'), icon: 'S', requiresBusiness: true, featureKey: 'services' },
        { label: 'Eventos', path: this.ownerPath(businessId, 'events'), icon: 'E', requiresBusiness: true, featureKey: 'events' },
        { label: 'Tickets organizador', path: this.ownerPath(businessId, 'organizer-tickets'), icon: 'T', requiresBusiness: true, featureKey: 'events' },
        { label: 'Reservas', path: this.ownerPath(businessId, 'bookings'), icon: 'R', requiresBusiness: true, featureKey: 'bookings' },
        { label: 'Pagos', path: this.ownerPath(businessId, 'payments'), icon: '$', requiresBusiness: true, featureKey: 'payments' },
        { label: 'Fondos MP', path: this.ownerPath(businessId, 'mercadopago-funds'), icon: 'M', requiresBusiness: true, featureKey: 'payments' },
        { label: 'Cobrar NFC', path: this.ownerPath(businessId, 'nfc-charge'), icon: 'N', requiresBusiness: true, featureKey: 'payments' },
        { label: 'Chat', path: this.ownerPath(businessId, 'chat'), icon: 'C', requiresBusiness: true, featureKey: 'chat' },
        { label: 'Mi perfil', path: '/owner/profile', icon: 'P' },
        { label: 'Pedidos', path: this.ownerPath(businessId, 'delivery'), icon: 'D', requiresBusiness: true, featureKey: 'delivery' },
        { label: 'Escanear QR', path: this.ownerPath(businessId, 'qr-scanner'), icon: 'Q', requiresBusiness: true, featureKey: 'qr' },
        { label: 'Generar QR', path: this.ownerPath(businessId, 'qr-generator'), icon: 'G', requiresBusiness: true, featureKey: 'qr' },
        { label: 'No financieros', path: this.ownerPath(businessId, 'non-financial'), icon: 'Q', requiresBusiness: true, featureKey: 'coupons' },
        { label: 'Promociones', path: this.ownerPath(businessId, 'promotions'), icon: 'M', requiresBusiness: true, featureKey: 'promotions' },
        { label: 'Marketplace', path: this.ownerPath(businessId, 'marketplace'), icon: 'K', requiresBusiness: true, featureKey: 'promotions' },
        { label: 'Descuentos', path: this.ownerPath(businessId, 'discounts'), icon: '%', requiresBusiness: true, featureKey: 'discounts' },
        { label: 'Productos', path: this.ownerPath(businessId, 'products'), icon: 'P', requiresBusiness: true, featureKey: 'products' },
        { label: 'Ads', path: this.ownerPath(businessId, 'ads'), icon: 'A', requiresBusiness: true, featureKey: 'ads' },
        { label: 'Bonos', path: this.ownerPath(businessId, 'bonuses'), icon: 'B', requiresBusiness: true, featureKey: 'bonuses' },
        { label: 'Reportes', path: this.ownerPath(businessId, 'reports'), icon: 'R', requiresBusiness: true },
        { label: 'Reseñas', path: this.ownerPath(businessId, 'reviews'), icon: '★', requiresBusiness: true },
        { label: 'Analitica', path: this.ownerPath(businessId, 'insights'), icon: 'I', requiresBusiness: true },
        { label: 'Enterprise', path: this.ownerPath(businessId, 'enterprise'), icon: 'E', requiresBusiness: true, section: 'CIERVO ENTERPRISE' },
      ];
      return items.filter(item => this.isMenuItemVisible(item));
    }

    if (this.#sessionService.isBusinessStaff()) {
      const items: AdminMenuItem[] = [
        { label: 'Inicio', path: '/staff', icon: 'D' },
        { label: 'Notificaciones', path: '/staff/notifications', icon: 'N', featureKey: 'notifications' },
        { label: 'Servicios', path: '/staff/services', icon: 'S', permission: 'services.view', featureKey: 'services' },
        { label: 'Eventos', path: '/staff/events', icon: 'E', permission: 'events.view', featureKey: 'events' },
        {
          label: 'Tickets organizador',
          path: '/staff/organizer-tickets',
          icon: 'T',
          anyPermission: ['events.view', 'events.create', 'events.edit', 'tickets.validate'],
          featureKey: 'events',
        },
        { label: 'Reservas', path: '/staff/bookings', icon: 'R', permission: 'bookings.view', featureKey: 'bookings' },
        { label: 'Pagos', path: '/staff/payments', icon: '$', permission: 'payments.view', featureKey: 'payments' },
        { label: 'Fondos MP', path: '/staff/mercadopago-funds', icon: 'M', permission: 'payments.view', featureKey: 'payments' },
        { label: 'Cobrar NFC', path: '/staff/nfc-charge', icon: 'N', anyPermission: ['payments.view', 'payments.pin', 'payments.capture', 'payments.manage'], featureKey: 'payments' },
        { label: 'Chat', path: '/staff/chat', icon: 'C', anyPermission: ['chat.view', 'chat.edit'], featureKey: 'chat' },
        { label: 'Escáner Movie', path: '/staff/movie-scanner', icon: 'M', section: 'CIERVO MOVIE' },
        { label: 'Mi perfil', path: '/staff/profile', icon: 'P' },
        { label: 'Pedidos', path: '/staff/delivery', icon: 'D', anyPermission: ['orders.view', 'delivery.view', 'products.view'], featureKey: 'delivery' },
        { label: 'Escanear QR', path: '/staff/qr-scanner', icon: 'Q', anyPermission: ['qr.scan', 'qr.validate', 'qr.redeem', 'events.checkin', 'tickets.validate', 'benefits.redeem', 'giftcards.redeem', 'bookings.validate'], featureKey: 'qr' },
        { label: 'Generar QR', path: '/staff/qr-generator', icon: 'G', anyPermission: ['qr.scan', 'qr.validate', 'qr.redeem'], featureKey: 'qr' },
        { label: 'No financieros', path: '/staff/non-financial', icon: 'Q', featureKey: 'coupons' },
        { label: 'Promociones', path: '/staff/promotions', icon: 'M', permission: 'promotions.view', featureKey: 'promotions' },
        { label: 'Marketplace', path: '/staff/marketplace', icon: 'K', permission: 'promotions.view', featureKey: 'promotions' },
        { label: 'Descuentos', path: '/staff/discounts', icon: '%', permission: 'discounts.view', featureKey: 'discounts' },
        { label: 'Productos', path: '/staff/products', icon: 'P', permission: 'products.view', featureKey: 'products' },
        { label: 'Ads', path: '/staff/ads', icon: 'A', permission: 'ads.view', featureKey: 'ads' },
        { label: 'Bonos', path: '/staff/bonuses', icon: 'B', anyPermission: ['bonuses.view', 'promotions.view'], featureKey: 'bonuses' },
      ];
      return items.filter(item =>
        this.isMenuItemVisible(item) &&
        (!item.permission || this.#sessionService.hasPermission(item.permission)) &&
        (!item.anyPermission || item.anyPermission.some(permission => this.#sessionService.hasPermission(permission)))
      );
    }

    return [];
  });

  /** Entradas del menú con cabeceras de sección en orden de aparición. */
  menuEntries = computed(() => {
    const entries: Array<{ type: 'section'; label: string } | { type: 'item'; item: AdminMenuItem }> = [];
    let lastSection = '';
    for (const item of this.menuItems()) {
      const section = item.section ?? '';
      if (section && section !== lastSection) {
        entries.push({ type: 'section', label: section });
        lastSection = section;
      }
      if (!section) lastSection = '';
      entries.push({ type: 'item', item });
    }
    return entries;
  });

  hasNoStaffBusiness = () => this.#sessionService.isBusinessStaff() && !this.#sessionService.getBusinessId();
  hasNoStaffModules = () => this.#sessionService.isBusinessStaff() && this.menuItems().length <= 1;
  isBusinessOwner = () => this.#sessionService.isBusinessOwner();
  hasOwnerBusiness = () => !!this.ownerBusinessId();
  currentBusinessId = () => this.#sessionService.isBusinessStaff() ? this.#sessionService.getBusinessId() : this.ownerBusinessId();
  shouldShowBusinessContext = () =>
    (this.#sessionService.isBusinessOwner() || this.#sessionService.isBusinessStaff()) && !!this.currentBusinessId();
  roleLabel = () => this.#sessionService.isBusinessStaff() ? 'Personal' : this.#sessionService.isBusinessOwner() ? 'Dueno' : 'Superadministrador';
  businessContextTitle = () => this.currentBusinessId()
    ? `${this.currentBusinessName() || 'Negocio'} #${this.currentBusinessId()}`
    : this.#sessionService.isBusinessStaff()
      ? 'Personal sin negocio asignado'
      : 'Selecciona un negocio';
  businessContextMessage = () => this.currentBusinessId()
    ? this.verticalHint()
    : this.#sessionService.isBusinessStaff()
      ? 'Esta cuenta staff no puede operar hasta tener un negocio asignado.'
      : 'Elige un negocio en Mis negocios para activar los modulos de tu tipo de comercio.';
  isDisabled = (item: AdminMenuItem) => this.#sessionService.isBusinessOwner() && !!item.requiresBusiness && !this.hasOwnerBusiness();
  notificationBadge = () => this.#notificationBadges.unreadTotal();
  secureShipmentDisputeBadge = () => this.#secureShipmentBadges.openDisputes();
  isNotificationsItem = (item: AdminMenuItem) =>
    item.path.includes('/notifications') || item.path === '/admin/hub/platform';
  isSecureShipmentItem = (item: AdminMenuItem) =>
    item.path === '/admin/secure-shipments' || item.path === '/admin/hub/operations';
  verticalLabel = () => this.#businessContext.verticalLabel();

  toggleSidebar() {
    this.sidebarOpen = !this.sidebarOpen;
    document.body.classList.toggle('admin-sidebar-open', this.sidebarOpen);
  }

  closeSidebar() {
    this.sidebarOpen = false;
    document.body.classList.remove('admin-sidebar-open');
  }

  /**
   * En mobile a veces el tap enfoca el campo visualmente pero no abre el teclado.
   * Forzamos focus dentro del mismo gesto de touch sobre campos editables.
   */
  @HostListener('touchend', ['$event'])
  ensureMobileKeyboard(event: TouchEvent): void {
    const field = this.resolveEditableField(event.target);
    if (!field) return;
    if (field.disabled || (field instanceof HTMLInputElement && field.readOnly)) return;
    if (document.activeElement !== field) {
      field.focus();
    }
  }

  private resolveEditableField(
    target: EventTarget | null
  ): HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null {
    if (!(target instanceof HTMLElement)) return null;

    const direct = target.closest('input, textarea, select');
    if (this.isKeyboardField(direct)) return direct;

    const label = target.closest('label');
    if (!label) return null;
    const nested = label.querySelector(
      'input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]), textarea, select'
    );
    return this.isKeyboardField(nested) ? nested : null;
  }

  private isKeyboardField(
    el: Element | null
  ): el is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement {
    if (!el) return false;
    if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
    if (!(el instanceof HTMLInputElement)) return false;
    const type = (el.type || 'text').toLowerCase();
    return !['checkbox', 'radio', 'file', 'hidden', 'button', 'submit', 'reset', 'image', 'range', 'color'].includes(type);
  }

  logout() {
    this.#auth.logout()
      .pipe(finalize(() => {
        this.#businessContext.clear();
        this.#membershipContext.clear();
        this.#router.navigate(['/login']);
      }))
      .subscribe({ error: () => undefined });
  }

  private isMenuItemVisible(item: AdminMenuItem): boolean {
    if (item.featureKey && !this.#membershipContext.hasModule(item.featureKey)) return false;
    if (!this.currentBusinessId()) return true;
    // Mientras carga enabled-modules, no ocultar (evita parpadeo).
    if (this.#businessContext.modulesLoading() && !this.#businessContext.enabledModules()) return true;
    const moduleKey = menuItemModuleKey(item);
    return this.#businessContext.hasModule(moduleKey);
  }

  private verticalHint(): string {
    if (!this.#businessContext.enabledModules() && !this.#businessContext.activeProfile()) {
      return 'Todas las acciones operativas se aplican a este negocio.';
    }
    return `Perfil ${this.verticalLabel()}: el menu muestra solo modulos habilitados para este comercio.`;
  }

  private ownerPath(businessId: string, module: string): string {
    return businessId ? `/owner/businesses/${businessId}/${module}` : '/owner/businesses';
  }

  private ownerBusinessId(): string {
    const fromUrl = this.currentUrl().match(/\/owner\/businesses\/([^/]+)/)?.[1] ?? '';
    return fromUrl && fromUrl !== 'new'
      ? fromUrl
      : this.#businessContext.activeBusinessId() || this.#sessionService.getBusinessId();
  }

  private refreshBusinessLabel(): void {
    if (this.#sessionService.isSuperAdmin()) {
      this.currentBusinessName.set('');
      this.#businessContext.setActiveProfile(null);
      return;
    }
    const businessId = this.currentBusinessId();
    this.#lastLoadedBusinessId = businessId;
    if (!businessId) {
      this.currentBusinessName.set('');
      this.currentBusinessLogoId.set(null);
      this.#businessContext.setActiveProfile(null);
      return;
    }
    this.#businessCategories.load().subscribe({
      next: () => this.loadBusinessProfile(businessId),
      error: () => this.loadBusinessProfile(businessId),
    });
  }

  private loadBusinessProfile(businessId: string): void {
    this.#businesses.getBusinessById(businessId).subscribe({
      next: response => {
        const business = (response.value ?? response.data ?? {}) as Record<string, unknown>;
        this.currentBusinessName.set(String(business['name'] ?? ''));
        this.currentBusinessLogoId.set(this.logoIdFromBusiness(business));
        const categoryId = Number(business['category'] ?? business['categoryId'] ?? NaN);
        const category = Number.isFinite(categoryId) ? this.#businessCategories.getById(categoryId) : undefined;
        this.#businessContext.setActiveProfile(businessProfileFromRecord(businessId, business, {
          code: String(business['categoryCode'] ?? category?.code ?? ''),
          name: String(business['categoryName'] ?? category?.name ?? ''),
        }));
        // Fuente de verdad del menú (P0).
        this.#businessContext.loadEnabledModules(businessId).subscribe();
      },
      error: () => {
        this.currentBusinessName.set('');
        this.currentBusinessLogoId.set(null);
        this.#businessContext.setActiveProfile(null);
        this.#businessContext.loadEnabledModules(businessId).subscribe();
      },
    });
  }

  private logoIdFromBusiness(business: Record<string, unknown>): number | string | null {
    const logo = business['logo'] ?? business['logoMedia'];
    const raw = logo && typeof logo === 'object' ? logo as Record<string, unknown> : {};
    return (raw['id'] ?? business['logoId'] ?? null) as number | string | null;
  }
}
