import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';

interface AdminMenuItem {
  label: string;
  path: string;
  icon: string;
  permission?: string;
  requiresBusiness?: boolean;
}

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.component.html',
  styleUrl: './admin-layout.component.scss',
})
export class AdminLayoutComponent {
  #sessionService = inject(AdminSessionService);
  #businessContext = inject(BusinessContextService);
  #router = inject(Router);

  sidebarOpen = false;
  currentUrl = signal(this.#router.url);
  readonly currentYear = new Date().getFullYear();
  readonly appVersion = 'v1.0.0';
  readonly environmentLabel = 'Cloud Run';

  constructor() {
    this.#router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(event => this.currentUrl.set(event.urlAfterRedirects));
  }

  menuItems = computed<AdminMenuItem[]>(() => {
    if (this.#sessionService.isSuperAdmin()) {
      return [
        { label: 'Dashboard', path: '/admin/dashboard', icon: 'D' },
        { label: 'Usuarios', path: '/admin/users', icon: 'U' },
        { label: 'Dueños de negocio', path: '/admin/business-owners', icon: 'O' },
        { label: 'Negocios', path: '/admin/businesses', icon: 'N' },
        { label: 'Aprobaciones', path: '/admin/approvals', icon: 'A' },
        { label: 'Servicios', path: '/admin/services', icon: 'S' },
        { label: 'Eventos', path: '/admin/events', icon: 'E' },
        { label: 'Productos', path: '/admin/products', icon: 'P' },
        { label: 'Promociones', path: '/admin/promotions', icon: 'M' },
        { label: 'Descuentos', path: '/admin/discounts', icon: '%' },
        { label: 'Ads', path: '/admin/ads', icon: 'R' },
        { label: 'Reservas', path: '/admin/bookings', icon: 'B' },
        { label: 'Pagos', path: '/admin/payments', icon: '$' },
        { label: 'Auditoría', path: '/admin/audit', icon: 'L' },
      ];
    }

    if (this.#sessionService.isBusinessOwner()) {
      const businessId = this.ownerBusinessId();
      return [
        { label: 'Dashboard', path: '/owner/dashboard', icon: 'D' },
        { label: 'Mis negocios', path: '/owner/businesses', icon: 'N' },
        { label: 'Crear negocio', path: '/owner/businesses/new', icon: '+' },
        { label: 'Staff', path: this.ownerPath(businessId, 'staff'), icon: 'T', requiresBusiness: true },
        { label: 'Servicios', path: this.ownerPath(businessId, 'services'), icon: 'S', requiresBusiness: true },
        { label: 'Eventos', path: this.ownerPath(businessId, 'events'), icon: 'E', requiresBusiness: true },
        { label: 'Reservas', path: this.ownerPath(businessId, 'bookings'), icon: 'R', requiresBusiness: true },
        { label: 'Pagos', path: this.ownerPath(businessId, 'payments'), icon: '$', requiresBusiness: true },
        { label: 'Promociones', path: this.ownerPath(businessId, 'promotions'), icon: 'M', requiresBusiness: true },
        { label: 'Descuentos', path: this.ownerPath(businessId, 'discounts'), icon: '%', requiresBusiness: true },
        { label: 'Productos', path: this.ownerPath(businessId, 'products'), icon: 'P', requiresBusiness: true },
        { label: 'Ads', path: this.ownerPath(businessId, 'ads'), icon: 'A', requiresBusiness: true },
      ];
    }

    if (this.#sessionService.isBusinessStaff()) {
      const items: AdminMenuItem[] = [
        { label: 'Inicio', path: '/staff', icon: 'D' },
        { label: 'Servicios', path: '/staff/services', icon: 'S', permission: 'services.view' },
        { label: 'Eventos', path: '/staff/events', icon: 'E', permission: 'events.view' },
        { label: 'Reservas', path: '/staff/bookings', icon: 'R', permission: 'bookings.view' },
        { label: 'Pagos', path: '/staff/payments', icon: '$', permission: 'payments.view' },
        { label: 'Promociones', path: '/staff/promotions', icon: 'M', permission: 'promotions.view' },
        { label: 'Descuentos', path: '/staff/discounts', icon: '%', permission: 'discounts.view' },
        { label: 'Productos', path: '/staff/products', icon: 'P', permission: 'products.view' },
        { label: 'Ads', path: '/staff/ads', icon: 'A', permission: 'ads.view' },
      ];
      return items.filter(item => !item.permission || this.#sessionService.hasPermission(item.permission));
    }

    return [];
  });

  hasNoStaffBusiness = () => this.#sessionService.isBusinessStaff() && !this.#sessionService.getBusinessId();
  hasNoStaffModules = () => this.#sessionService.isBusinessStaff() && this.menuItems().length <= 1;
  isBusinessOwner = () => this.#sessionService.isBusinessOwner();
  hasOwnerBusiness = () => !!this.ownerBusinessId();
  isDisabled = (item: AdminMenuItem) => this.#sessionService.isBusinessOwner() && !!item.requiresBusiness && !this.hasOwnerBusiness();

  toggleSidebar() {
    this.sidebarOpen = !this.sidebarOpen;
  }

  closeSidebar() {
    this.sidebarOpen = false;
  }

  logout() {
    this.#sessionService.clearSession();
    this.#businessContext.clear();
    this.#router.navigate(['/login']);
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
}
