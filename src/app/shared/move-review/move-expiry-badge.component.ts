import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-move-expiry-badge',
  standalone: true,
  template: `<span class="expiry" [class.expiry--expired]="state().expired">{{ state().label }}</span>`,
  styles: [`
    .expiry { display:inline-flex; padding:.2rem .5rem; border-radius:.35rem; background:#ecfdf5; color:#166534; font-size:.8rem; }
    .expiry--expired { background:#fee2e2; color:#991b1b; font-weight:700; }
  `],
})
export class MoveExpiryBadgeComponent {
  readonly expiresAt = input<string | null | undefined>(null);
  readonly now = input<Date>(new Date());

  readonly state = computed(() => {
    const raw = this.expiresAt();
    if (!raw) return { expired: false, label: 'Sin vencimiento informado' };
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return { expired: false, label: 'Vigencia no válida' };
    const expired = date.getTime() <= this.now().getTime();
    return {
      expired,
      label: `${expired ? 'Vencido' : 'Vigente'} · ${date.toLocaleDateString('es-CO', { timeZone: 'UTC' })}`,
    };
  });
}
