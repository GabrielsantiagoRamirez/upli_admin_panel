import { Component, computed, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { MoveOnboardingReviewAction } from '../../core/admin-api/admin-move-onboarding.models';
import type { MoveReviewSubject, MoveReviewSubmission } from './move-review.types';
import { isValidMoveRowVersion, moveReviewActionsFor } from './move-review.util';

@Component({
  selector: 'app-move-review-dialog',
  standalone: true,
  imports: [FormsModule],
  template: `
    @if (open()) {
      <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="move-review-title">
        <form (ngSubmit)="submitReview()">
          <header>
            <h2 id="move-review-title">{{ title() }}</h2>
            <button type="button" class="close" aria-label="Cerrar" (click)="cancel.emit()">×</button>
          </header>

          <label for="move-review-action">Acción</label>
          <select id="move-review-action" name="action" [(ngModel)]="action">
            @for (option of actions(); track option.action) {
              <option [ngValue]="option.action">{{ option.label }}</option>
            }
          </select>

          <label for="move-review-reason">
            Razón @if (reasonRequired()) { <span aria-hidden="true">*</span> }
          </label>
          <textarea id="move-review-reason" name="reason" maxlength="600"
            [(ngModel)]="reason" [required]="reasonRequired()"></textarea>

          @if (action === 'request-correction') {
            <fieldset>
              <legend>Campos que debe corregir el conductor</legend>
              @for (field of correctionFieldOptions(); track field) {
                <label class="check">
                  <input type="checkbox" [checked]="selectedFields().has(field)"
                    (change)="toggleField(field, $any($event.target).checked)">
                  <span>{{ field }}</span>
                </label>
              }
              @if (!correctionFieldOptions().length) {
                <p>No hay campos de corrección configurados para este sujeto.</p>
              }
            </fieldset>
          }

          @if (validationMessage()) {
            <p class="validation" role="alert">{{ validationMessage() }}</p>
          }

          <footer>
            <button type="button" (click)="cancel.emit()">Cancelar</button>
            <button type="submit" [disabled]="busy()">{{ busy() ? 'Enviando…' : 'Confirmar revisión' }}</button>
          </footer>
        </form>
      </section>
    }
  `,
  styles: [`
    .dialog { position:fixed; inset:0; z-index:1000; display:grid; place-items:center; padding:1rem; background:rgba(17,24,39,.58); }
    form { width:min(34rem,100%); max-height:90vh; overflow:auto; padding:1.2rem; border-radius:.7rem; background:#fff; box-shadow:0 1rem 3rem rgba(0,0,0,.25); }
    header,footer { display:flex; align-items:center; justify-content:space-between; gap:1rem; }
    h2 { margin:0 0 1rem; font-size:1.2rem; }
    label,legend { display:block; margin-top:.8rem; font-weight:600; }
    select,textarea { box-sizing:border-box; width:100%; margin-top:.3rem; padding:.55rem; border:1px solid #9ca3af; border-radius:.35rem; }
    textarea { min-height:6rem; resize:vertical; }
    fieldset { margin:1rem 0; border:1px solid #d1d5db; border-radius:.4rem; }
    .check { display:flex; gap:.5rem; align-items:flex-start; font-weight:400; overflow-wrap:anywhere; }
    .close { border:0; background:transparent; font-size:1.5rem; cursor:pointer; }
    .validation { color:#b91c1c; }
    footer { justify-content:flex-end; margin-top:1rem; }
    footer button { padding:.5rem .8rem; }
  `],
})
export class MoveReviewDialogComponent {
  readonly open = input(false);
  readonly busy = input(false);
  readonly subject = input.required<MoveReviewSubject>();
  readonly rowVersion = input<string | null | undefined>(null);
  readonly title = input('Revisar onboarding MOVE');
  readonly correctionFieldOptions = input<readonly string[]>([]);
  readonly allowedActions = input<readonly MoveOnboardingReviewAction[] | null>(null);
  readonly submitted = output<MoveReviewSubmission>();
  readonly cancel = output<void>();

  readonly selectedFields = signal(new Set<string>());
  readonly validationMessage = signal('');
  readonly actions = computed(() => {
    const options = moveReviewActionsFor(this.subject());
    const allowed = this.allowedActions();
    return allowed ? options.filter(option => allowed.includes(option.action)) : options;
  });
  action: MoveOnboardingReviewAction = 'approve';
  reason = '';

  constructor() {
    effect(() => {
      const actions = this.actions();
      if (!actions.length) return;
      if (!actions.some(option => option.action === this.action)) {
        this.action = actions[0].action;
      }
    });
  }

  toggleField(field: string, checked: boolean): void {
    this.selectedFields.update(current => {
      const next = new Set(current);
      checked ? next.add(field) : next.delete(field);
      return next;
    });
  }

  reasonRequired(): boolean {
    return this.actions().find(option => option.action === this.action)?.reasonRequired ?? false;
  }

  submitReview(): void {
    this.validationMessage.set('');
    const reason = this.reason.trim();
    const fields = [...this.selectedFields()];

    if (!isValidMoveRowVersion(this.rowVersion())) {
      this.validationMessage.set('La revisión cambió o no está actualizada. Recarga el detalle.');
      return;
    }
    if (this.reasonRequired() && !reason) {
      this.validationMessage.set('La razón es obligatoria para esta acción.');
      return;
    }
    if (this.action === 'request-correction' && fields.length === 0) {
      this.validationMessage.set('Selecciona al menos un campo para corregir.');
      return;
    }

    this.submitted.emit({
      action: this.action,
      reason: reason || null,
      correctionFields: this.action === 'request-correction' ? fields : undefined,
      rowVersion: this.rowVersion()!,
    });
  }
}
