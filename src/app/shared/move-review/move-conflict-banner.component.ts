import { Component, output } from '@angular/core';

@Component({
  selector: 'app-move-conflict-banner',
  standalone: true,
  template: `
    <div class="banner" role="alert">
      <span>Otro operador modificó esta revisión. Recarga y revisa los cambios antes de continuar.</span>
      <button type="button" (click)="reload.emit()">Recargar detalle</button>
    </div>
  `,
  styles: [`
    .banner { display:flex; align-items:center; justify-content:space-between; gap:1rem; padding:.8rem 1rem; border:1px solid #f59e0b; border-radius:.5rem; background:#fffbeb; color:#78350f; }
    button { border:0; border-radius:.35rem; padding:.45rem .7rem; cursor:pointer; background:#92400e; color:#fff; white-space:nowrap; }
  `],
})
export class MoveConflictBannerComponent {
  readonly reload = output<void>();
}
