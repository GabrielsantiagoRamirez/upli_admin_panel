import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-move-progress',
  standalone: true,
  template: `
    <div class="progress" role="progressbar" aria-label="Progreso del onboarding"
      aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="normalized()">
      <span class="progress__bar" [style.width.%]="normalized()"></span>
    </div>
    <span class="progress__label">{{ normalized() }}%</span>
  `,
  styles: [`
    :host { display:flex; align-items:center; gap:.5rem; }
    .progress { height:.55rem; flex:1; min-width:6rem; overflow:hidden; border-radius:999px; background:#e5e7eb; }
    .progress__bar { display:block; height:100%; background:#2563eb; transition:width .2s ease; }
    .progress__label { min-width:2.8rem; font-size:.8rem; color:#4b5563; }
  `],
})
export class MoveProgressComponent {
  readonly value = input<number | null | undefined>(0);
  readonly normalized = computed(() => {
    const value = Number(this.value());
    return Number.isFinite(value) ? Math.round(Math.min(100, Math.max(0, value))) : 0;
  });
}
