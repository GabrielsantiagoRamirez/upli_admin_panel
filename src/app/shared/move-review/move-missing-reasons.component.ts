import { Component, input } from '@angular/core';

@Component({
  selector: 'app-move-missing-reasons',
  standalone: true,
  template: `
    @if (missing().length) {
      <section aria-label="Información faltante">
        <strong>Falta</strong>
        <ul>@for (item of missing(); track $index) { <li>{{ item }}</li> }</ul>
      </section>
    }
    @if (reasons().length) {
      <section aria-label="Motivos">
        <strong>Motivos</strong>
        <ul>@for (reason of reasons(); track $index) { <li>{{ reason }}</li> }</ul>
      </section>
    }
    @if (!missing().length && !reasons().length) {
      <span class="empty">Sin faltantes ni motivos reportados</span>
    }
  `,
  styles: [`
    :host { display:grid; gap:.65rem; }
    section { padding:.65rem .8rem; border-left:3px solid #d97706; background:#fffbeb; }
    ul { margin:.35rem 0 0; padding-left:1.2rem; overflow-wrap:anywhere; }
    .empty { color:#6b7280; font-size:.9rem; }
  `],
})
export class MoveMissingReasonsComponent {
  readonly missing = input<readonly string[]>([]);
  readonly reasons = input<readonly string[]>([]);
}
