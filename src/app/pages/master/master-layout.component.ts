import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { finalize } from 'rxjs';
import { MasterAuthService } from '../../core/admin-api/master-auth.service';

@Component({
  selector: 'app-master-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="master-shell">
      <aside>
        <div class="brand">CIERVO KIDS</div>
        <nav aria-label="Navegación familiar">
          @for (item of items; track item.path) {
            <a [routerLink]="item.path" routerLinkActive="active">{{ item.label }}</a>
          }
        </nav>
        <button type="button" class="logout" (click)="logout()">Cerrar sesión</button>
      </aside>
      <section class="content"><router-outlet /></section>
    </div>
  `,
  styles: [`
    .master-shell{min-height:100vh;display:grid;grid-template-columns:230px 1fr;background:var(--app-background,#f6f7fb)}
    aside{padding:24px 16px;background:#172018;color:#fff;display:flex;flex-direction:column;gap:22px}
    .brand{font-weight:800;letter-spacing:.08em}
    nav{display:grid;gap:7px}a{padding:11px 13px;border-radius:9px;color:inherit;text-decoration:none}
    a:hover,a.active{background:rgba(255,255,255,.14)}.logout{margin-top:auto}
    .content{min-width:0}@media(max-width:760px){.master-shell{grid-template-columns:1fr}aside{position:static}nav{grid-template-columns:repeat(2,minmax(0,1fr))}}
  `],
})
export class MasterLayoutComponent {
  private readonly auth = inject(MasterAuthService);
  private readonly router = inject(Router);
  readonly items = [
    { label: 'Inicio', path: '/master/dashboard' },
    { label: 'Menores', path: '/master/kids' },
    { label: 'Solicitudes', path: '/master/payment-requests' },
    { label: 'Movie', path: '/master/movie' },
    { label: 'Historial Movie', path: '/master/movie/history' },
    { label: 'Auditoría', path: '/master/audit' },
  ];

  logout(): void {
    this.auth.logout().pipe(
      finalize(() => void this.router.navigate(['/master/login']))
    ).subscribe({ error: () => undefined });
  }
}
