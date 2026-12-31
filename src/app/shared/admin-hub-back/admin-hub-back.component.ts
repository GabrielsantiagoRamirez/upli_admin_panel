import { CommonModule } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { resolveAdminHubBack } from '../../pages/admin/admin-module-hub/admin-hub-nav.util';

@Component({
  selector: 'app-admin-hub-back',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    @if (target(); as back) {
      <a class="hub-back-link" [routerLink]="back.hubPath">← Volver a {{ back.hubTitle }}</a>
    }
  `,
  styles: `
    .hub-back-link {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      margin-bottom: 0.65rem;
      padding: 0.35rem 0;
      color: var(--trans-accent-soft);
      font-size: 0.88rem;
      font-weight: 600;
      text-decoration: none;
      opacity: 0.92;
    }
    .hub-back-link:hover {
      opacity: 1;
      text-decoration: underline;
    }
  `,
})
export class AdminHubBackComponent {
  #router = inject(Router);
  hubId = input<string | null>(null);
  label = input<string | null>(null);

  target = () => {
    const forced = this.hubId();
    if (forced && ADMIN_HUBS[forced]) {
      return { hubPath: `/admin/hub/${forced}`, hubTitle: this.label() ?? ADMIN_HUBS[forced] };
    }
    return resolveAdminHubBack(this.#router.url);
  };
}

const ADMIN_HUBS: Record<string, string> = {
  moderation: 'Moderación',
  marketplace: 'Marketplace',
  finances: 'Finanzas',
  commerce: 'Comercio y eventos',
  operations: 'Operaciones',
  movie: 'CIERVO Movie',
  move: 'CIERVO MOVE',
  platform: 'Plataforma',
  audit: 'Auditoría',
};
