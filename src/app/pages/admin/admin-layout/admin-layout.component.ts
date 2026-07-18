import { CommonModule } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, finalize } from 'rxjs';
import { AdminAuthService } from '../../../core/admin-api/admin-auth.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessMembershipContextService } from '../../../core/admin-api/business-membership-context.service';
import { MEMBERSHIP_REFRESH_EVENT } from '../../../core/admin-api/business-membership.util';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { AdminBusinessesService } from '../../../core/admin-api/admin-businesses.service';
import { NotificationBadgeService } from '../../../core/admin-api/notification-badge.service';
import { SecureShipmentBadgeService } from '../../../core/admin-api/secure-shipment-badge.service';
import { PrivateMediaDirective } from '../../../shared/private-media/private-media.directive';
import { isWebPlanEnforcementDisabled } from '../../../core/admin-api/web-commercial.config';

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
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, PrivateMediaDirective],
  templateUrl: './admin-layout.component.html',
  styleUrl: './admin-layout.component.scss',
})
export class AdminLayoutComponent {
  #auth = inject(AdminAuthService);
  #sessionService = inject(AdminSessionService);
  #membershipContext = inject(BusinessMembershipContextService);
  #businessContext = inject(BusinessContextService);
  #router = inject(Router);
  #businesses = inject(AdminBusinessesService);
  #notificationBadges = inject(NotificationBadgeService);
  #secureShipmentBadges = inject(SecureShipmentBadgeService);

  sidebarOpen = false;
  currentUrl = signal(this.#router.url);
  currentBusinessName = signal('');
  currentBusinessLogoId = signal<number | string | null>(null);
  #lastLoadedBusinessId = '';
  readonly currentYear = new Date().getFullYear();
  readonly appVersion = 'v1.0.0';
  readonly environmentLabel = 'Cloud Run';

  constructor() {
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
        this.refreshBusinessLabel();
        this.#notificationBadges.refresh();
        this.#secureShipmentBadges.refresh();
      });
    if (this.#sessionService.isBusinessOwner() || this.#sessionService.isBusinessStaff()) {
      if (!this.#membershipContext.loaded() && !this.#membershipContext.loading()) {
        this.#membershipContext.load().subscribe();
      }
    }
    window.addEventListener(MEMBERSHIP_REFRESH_EVENT, this.#onMembershipRefreshed);
    window.addEventListener('ciervo-business-logo-updated', ((event: Event) => {
      const detail = (event as CustomEvent<{ businessId?: string; mediaId?: number | string | null }>).detail;
      if (!detail?.businessId || detail.businessId === this.currentBusinessId()) {
        this.currentBusinessLogoId.set(detail?.mediaId ?? null);
      }
    }) as EventListener);
  }

  readonly #onMembershipRefreshed = () => {
    // Re-evalúa menuItems computed al refrescar membresía.
    this.currentUrl.set(this.#router.url);
  };

  menuItems = computed<AdminMenuItem[]>(() => {
    this.#membershipContext.loaded();
    this.#membershipContext.features();
    if (this.#sessionService.isSuperAdmin()) {
      return [
        { label: 'Inicio', path: '/admin/dashboard', icon: 'D' },
        { label: 'Películas', path: '/admin/movie/movies', icon: 'P', section: 'CIERVO MOVIE' },
        { label: 'Cines y funciones', path: '/admin/movie/cinemas', icon: 'C', section: 'CIERVO MOVIE' },
        { label: 'Escáner admisión', path: '/admin/movie/scanner', icon: 'Q', section: 'CIERVO MOVIE' },
        { label: 'Supervisión Kids QR', path: '/admin/kids/qr-sessions', icon: 'K', section: 'KIDS' },
        { label: 'Notificaciones', path: '/admin/notifications', icon: 'N' },
        { label: 'Membresias', path: '/admin/memberships', icon: 'M' },
        { label: 'Usuarios', path: '/admin/users', icon: 'U' },
        { label: 'Solicitudes comercios', path: '/admin/business-registrations', icon: 'R' },
        { label: 'Negocios', path: '/admin/businesses', icon: 'N' },
        { label: 'Aprobaciones', path: '/admin/approvals', icon: 'A' },
        { label: 'Auditoría de contenido', path: '/admin/content-audit', icon: 'C' },
        { label: 'Moderacion reseñas', path: '/admin/reviews', icon: '★' },
        { label: 'Auto-publicaciones', path: '/admin/auto-publications', icon: 'P' },
        { label: 'Payment Intents', path: '/admin/payment-intents', icon: 'I' },
        { label: 'Monetización', path: '/admin/monetization', icon: '$' },
        { label: 'Comisiones productos', path: '/admin/product-commissions', icon: '%' },
        { label: 'Servicios', path: '/admin/services', icon: 'S' },
        { label: 'Eventos', path: '/admin/events', icon: 'E' },
        { label: 'Productos', path: '/admin/products', icon: 'P' },
        { label: 'Promociones', path: '/admin/promotions', icon: 'M' },
        { label: 'Descuentos', path: '/admin/discounts', icon: '%' },
        { label: 'Ads auditoria', path: '/admin/ads', icon: 'R' },
        { label: 'Bonos', path: '/admin/bonuses', icon: 'B' },
        { label: 'Favoritos', path: '/admin/favorite-stats', icon: 'F' },
        { label: 'Reservas', path: '/admin/bookings', icon: 'B' },
        { label: 'Pagos', path: '/admin/payments', icon: '$', section: 'Finanzas' },
        { label: 'Kids pagos', path: '/admin/kids-payments', icon: 'K', section: 'Finanzas' },
        { label: 'Family Payments', path: '/admin/family-payments', icon: 'F', section: 'Finanzas' },
        { label: 'Vakuply', path: '/admin/vakupli', icon: 'V' },
        { label: 'Envíos seguros', path: '/admin/secure-shipments', icon: 'E' },
        { label: 'Auditoría financiera', path: '/admin/financial-audit', icon: 'F', section: 'Finanzas' },
        { label: 'Recibos globales', path: '/admin/receipts', icon: 'R', section: 'Finanzas' },
        { label: 'Historial financiero', path: '/admin/financial-history', icon: 'H', section: 'Finanzas' },
        { label: 'Paga por mí', path: '/admin/pay-for-me', icon: 'P', section: 'Finanzas' },
        { label: 'Aprobaciones pago', path: '/admin/payment-approvals', icon: 'A', section: 'Finanzas' },
        { label: 'Config. delivery', path: '/admin/delivery-config', icon: 'D' },
        { label: 'Botones chat', path: '/admin/chat-buttons', icon: 'B' },
        { label: 'Chat', path: '/admin/chat', icon: 'C' },
        { label: 'Mi perfil', path: '/admin/profile', icon: 'P' },
        { label: 'Domiciliarios', path: '/admin/delivery', icon: 'D' },
        { label: 'Escanear QR', path: '/admin/qr-scanner', icon: 'Q' },
        { label: 'Generar QR', path: '/admin/qr-generator', icon: 'G' },
        { label: 'No financieros', path: '/admin/non-financial', icon: 'Q' },
        { label: 'Auditoría', path: '/admin/audit', icon: 'L' },
        { label: 'Tarifas', path: '/admin/move/fares', icon: '$', section: 'CIERVO MOVE' },
        { label: 'Conductores', path: '/admin/move/drivers', icon: 'C', section: 'CIERVO MOVE' },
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
        { label: 'Reservas', path: this.ownerPath(businessId, 'bookings'), icon: 'R', requiresBusiness: true, featureKey: 'bookings' },
        { label: 'Pagos', path: this.ownerPath(businessId, 'payments'), icon: '$', requiresBusiness: true, featureKey: 'payments' },
        { label: 'Cobrar NFC', path: this.ownerPath(businessId, 'nfc-charge'), icon: 'N', requiresBusiness: true, featureKey: 'payments' },
        { label: 'Chat', path: this.ownerPath(businessId, 'chat'), icon: 'C', requiresBusiness: true, featureKey: 'chat' },
        { label: 'Mi perfil', path: '/owner/profile', icon: 'P' },
        { label: 'Pedidos', path: this.ownerPath(businessId, 'delivery'), icon: 'D', requiresBusiness: true, featureKey: 'delivery' },
        { label: 'Escanear QR', path: this.ownerPath(businessId, 'qr-scanner'), icon: 'Q', requiresBusiness: true, featureKey: 'qr' },
        { label: 'Generar QR', path: this.ownerPath(businessId, 'qr-generator'), icon: 'G', requiresBusiness: true, featureKey: 'qr' },
        { label: 'No financieros', path: this.ownerPath(businessId, 'non-financial'), icon: 'Q', requiresBusiness: true, featureKey: 'coupons' },
        { label: 'Promociones', path: this.ownerPath(businessId, 'promotions'), icon: 'M', requiresBusiness: true, featureKey: 'promotions' },
        { label: 'Descuentos', path: this.ownerPath(businessId, 'discounts'), icon: '%', requiresBusiness: true, featureKey: 'discounts' },
        { label: 'Productos', path: this.ownerPath(businessId, 'products'), icon: 'P', requiresBusiness: true, featureKey: 'products' },
        { label: 'Ads', path: this.ownerPath(businessId, 'ads'), icon: 'A', requiresBusiness: true, featureKey: 'ads' },
        { label: 'Bonos', path: this.ownerPath(businessId, 'bonuses'), icon: 'B', requiresBusiness: true, featureKey: 'bonuses' },
        { label: 'Reportes', path: this.ownerPath(businessId, 'reports'), icon: 'R', requiresBusiness: true },
        { label: 'Reseñas', path: this.ownerPath(businessId, 'reviews'), icon: '★', requiresBusiness: true },
        { label: 'Analitica', path: this.ownerPath(businessId, 'insights'), icon: 'I', requiresBusiness: true },
      ];
      return items.filter(item => !item.featureKey || this.#membershipContext.hasModule(item.featureKey));
    }

    if (this.#sessionService.isBusinessStaff()) {
      const items: AdminMenuItem[] = [
        { label: 'Inicio', path: '/staff', icon: 'D' },
        { label: 'Notificaciones', path: '/staff/notifications', icon: 'N', featureKey: 'notifications' },
        { label: 'Servicios', path: '/staff/services', icon: 'S', permission: 'services.view', featureKey: 'services' },
        { label: 'Eventos', path: '/staff/events', icon: 'E', permission: 'events.view', featureKey: 'events' },
        { label: 'Reservas', path: '/staff/bookings', icon: 'R', permission: 'bookings.view', featureKey: 'bookings' },
        { label: 'Pagos', path: '/staff/payments', icon: '$', permission: 'payments.view', featureKey: 'payments' },
        { label: 'Cobrar NFC', path: '/staff/nfc-charge', icon: 'N', anyPermission: ['payments.view', 'payments.pin', 'payments.capture', 'payments.manage'], featureKey: 'payments' },
        { label: 'Chat', path: '/staff/chat', icon: 'C', anyPermission: ['chat.view', 'chat.edit'], featureKey: 'chat' },
        { label: 'Mi perfil', path: '/staff/profile', icon: 'P' },
        { label: 'Pedidos', path: '/staff/delivery', icon: 'D', anyPermission: ['orders.view', 'delivery.view', 'products.view'], featureKey: 'delivery' },
        { label: 'Escanear QR', path: '/staff/qr-scanner', icon: 'Q', anyPermission: ['qr.scan', 'qr.validate', 'qr.redeem', 'events.checkin', 'tickets.validate', 'benefits.redeem', 'giftcards.redeem', 'bookings.validate'], featureKey: 'qr' },
        { label: 'Generar QR', path: '/staff/qr-generator', icon: 'G', anyPermission: ['qr.scan', 'qr.validate', 'qr.redeem'], featureKey: 'qr' },
        { label: 'No financieros', path: '/staff/non-financial', icon: 'Q', featureKey: 'coupons' },
        { label: 'Promociones', path: '/staff/promotions', icon: 'M', permission: 'promotions.view', featureKey: 'promotions' },
        { label: 'Descuentos', path: '/staff/discounts', icon: '%', permission: 'discounts.view', featureKey: 'discounts' },
        { label: 'Productos', path: '/staff/products', icon: 'P', permission: 'products.view', featureKey: 'products' },
        { label: 'Ads', path: '/staff/ads', icon: 'A', permission: 'ads.view', featureKey: 'ads' },
        { label: 'Bonos', path: '/staff/bonuses', icon: 'B', anyPermission: ['bonuses.view', 'promotions.view'], featureKey: 'bonuses' },
      ];
      return items.filter(item =>
        (!item.featureKey || this.#membershipContext.hasModule(item.featureKey)) &&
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
    ? 'Todas las acciones operativas se aplican a este negocio.'
    : this.#sessionService.isBusinessStaff()
      ? 'Esta cuenta staff no puede operar hasta tener un negocio asignado.'
      : 'Elige un negocio en Mis negocios para activar productos, servicios, eventos, reservas, staff y demas modulos.';
  isDisabled = (item: AdminMenuItem) => this.#sessionService.isBusinessOwner() && !!item.requiresBusiness && !this.hasOwnerBusiness();
  notificationBadge = () => this.#notificationBadges.unreadTotal();
  secureShipmentDisputeBadge = () => this.#secureShipmentBadges.openDisputes();
  isNotificationsItem = (item: AdminMenuItem) => item.path.includes('/notifications');
  isSecureShipmentItem = (item: AdminMenuItem) => item.path === '/admin/secure-shipments';

  toggleSidebar() {
    this.sidebarOpen = !this.sidebarOpen;
  }

  closeSidebar() {
    this.sidebarOpen = false;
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
    if (this.#sessionService.isSuperAdmin()) { this.currentBusinessName.set(''); return; }
    const businessId = this.currentBusinessId();
    this.#lastLoadedBusinessId = businessId;
    if (!businessId) { this.currentBusinessName.set(''); return; }
    this.#businesses.getBusinessById(businessId).subscribe({
      next: response => {
        const business = (response.value ?? response.data ?? {}) as Record<string, unknown>;
        this.currentBusinessName.set(String(business['name'] ?? ''));
        this.currentBusinessLogoId.set(this.logoIdFromBusiness(business));
      },
      error: () => { this.currentBusinessName.set(''); this.currentBusinessLogoId.set(null); },
    });
  }

  private logoIdFromBusiness(business: Record<string, unknown>): number | string | null {
    const logo = business['logo'] ?? business['logoMedia'];
    const raw = logo && typeof logo === 'object' ? logo as Record<string, unknown> : {};
    return (raw['id'] ?? business['logoId'] ?? null) as number | string | null;
  }
}
