import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminAuthService } from '../../../core/admin-api/admin-auth.service';

@Component({
  imports: [RouterLink, RouterOutlet],
  template: `
    <header>
      <a routerLink="/admin/tupana-bank-accounts" class="brand">
        <img src="/trans-conecta.jpg" alt="" />
        <span>Trans Conecta</span>
      </a>
      <button type="button" [disabled]="signingOut" (click)="logout()">Cerrar sesión</button>
    </header>
    <main><router-outlet /></main>
    <footer>Trans Conecta · Chile</footer>
  `,
  styles: `
    :host { display: block; min-height: 100dvh; background: var(--ciervo-bg); }
    header, main, footer { width: min(100% - 2rem, 70rem); margin-inline: auto; }
    header { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 1rem; padding-block: 1rem; border-bottom: 1px solid var(--trans-border-accent); }
    .brand { display: flex; align-items: center; gap: .75rem; color: var(--trans-accent-soft); font-weight: 700; }
    img { width: 3rem; height: 3rem; border-radius: .5rem; object-fit: contain; }
    main { padding-block: 2rem; }
    footer { color: var(--ciervo-text-muted); padding-block: 1rem; border-top: 1px solid var(--trans-border-accent); }
  `,
})
export class TransConectaLayoutComponent {
  private readonly auth = inject(AdminAuthService);
  private readonly router = inject(Router);
  signingOut = false;

  logout(): void {
    if (this.signingOut) return;
    this.signingOut = true;
    this.auth.logout().pipe(finalize(() => {
      this.signingOut = false;
      void this.router.navigateByUrl('/login');
    })).subscribe({ error: () => undefined });
  }
}
