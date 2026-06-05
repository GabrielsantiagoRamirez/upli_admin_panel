import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';

interface AdminMenuItem {
  label: string;
  path: string;
  icon: string;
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

  menuItems = computed<AdminMenuItem[]>(() => {
    const isSuperAdmin = this.#sessionService.isSuperAdmin();
    return [
      { label: 'Dashboard', path: '/admin/dashboard', icon: 'D' },
      { label: isSuperAdmin ? 'Negocios' : 'Mi negocio', path: '/admin/businesses', icon: 'N' },
      { label: 'Servicios', path: '/admin/services', icon: 'S' },
      { label: 'Eventos', path: '/admin/events', icon: 'E' },
      { label: 'Reservas', path: '/admin/bookings', icon: 'R' },
      { label: 'Ads', path: '/admin/ads', icon: 'A' },
      { label: 'Reviews', path: '/admin/reviews', icon: 'V' },
      { label: 'Pagos', path: '/admin/payments', icon: 'P' },
    ];
  });

  toggleSidebar() {
    this.sidebarOpen = !this.sidebarOpen;
  }

  logout() {
    this.#sessionService.clearSession();
    this.#businessContext.clear();
    this.#router.navigate(['/admin/login']);
  }
}
