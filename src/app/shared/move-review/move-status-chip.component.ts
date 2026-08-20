import { Component, computed, input } from '@angular/core';
import { parseMoveReviewStatus } from './move-review.util';

@Component({
  selector: 'app-move-status-chip',
  standalone: true,
  template: `<span class="chip" [class]="'chip chip--' + parsed().key">{{ parsed().label }}</span>`,
  styles: [`
    .chip { display:inline-flex; padding:.25rem .6rem; border-radius:999px; font-size:.78rem; font-weight:700; background:#e5e7eb; color:#374151; }
    .chip--approved { background:#dcfce7; color:#166534; }
    .chip--blocked,.chip--rejected { background:#fee2e2; color:#991b1b; }
    .chip--pending { background:#fef3c7; color:#92400e; }
    .chip--suspended { background:#ffedd5; color:#9a3412; }
    .chip--draft { background:#e0e7ff; color:#3730a3; }
  `],
})
export class MoveStatusChipComponent {
  readonly status = input<unknown>(null);
  readonly parsed = computed(() => parseMoveReviewStatus(this.status()));
}
