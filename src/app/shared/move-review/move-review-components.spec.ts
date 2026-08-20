import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { Type } from '@angular/core';
import { MoveConflictBannerComponent } from './move-conflict-banner.component';
import { MoveExpiryBadgeComponent } from './move-expiry-badge.component';
import { MoveMissingReasonsComponent } from './move-missing-reasons.component';
import { MoveProgressComponent } from './move-progress.component';
import { MoveReviewDialogComponent } from './move-review-dialog.component';
import { MoveStatusChipComponent } from './move-status-chip.component';
import { isValidMoveRowVersion, parseMoveReviewStatus } from './move-review.util';

function fixtureFor<T>(component: Type<T>): ComponentFixture<T> {
  TestBed.configureTestingModule({ imports: [component] });
  return TestBed.createComponent(component);
}

describe('MOVE review shared components', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('parsea estados conocidos y tolera valores futuros', () => {
    expect(parseMoveReviewStatus('pending_review').key).toBe('pending');
    expect(parseMoveReviewStatus(2).label).toBe('Aprobado');
    expect(parseMoveReviewStatus('FutureState').key).toBe('unknown');

    const fixture = fixtureFor(MoveStatusChipComponent);
    fixture.componentRef.setInput('status', 'FutureState');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Estado desconocido (FutureState)');
  });

  it('limita el progreso al rango accesible', () => {
    const fixture = fixtureFor(MoveProgressComponent);
    fixture.componentRef.setInput('value', 140);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=progressbar]').getAttribute('aria-valuenow')).toBe('100');
  });

  it('renderiza missing y reasons como texto escapado', () => {
    const fixture = fixtureFor(MoveMissingReasonsComponent);
    fixture.componentRef.setInput('missing', ['license.frontMediaAssetId']);
    fixture.componentRef.setInput('reasons', ['<img src=x onerror=alert(1)>']);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('<img src=x onerror=alert(1)>');
    expect(fixture.nativeElement.innerHTML).toContain('&lt;img');
  });

  it('marca una fecha pasada como vencida', () => {
    const fixture = fixtureFor(MoveExpiryBadgeComponent);
    fixture.componentRef.setInput('expiresAt', '2025-01-01T00:00:00Z');
    fixture.componentRef.setInput('now', new Date('2026-01-01T00:00:00Z'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Vencido');
  });

  it('emite la recarga del banner de conflicto', () => {
    const fixture = fixtureFor(MoveConflictBannerComponent);
    const reload = jasmine.createSpy('reload');
    fixture.componentInstance.reload.subscribe(reload);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('button').click();
    expect(reload).toHaveBeenCalled();
  });

  it('limita acciones por sujeto y valida razón, campos y rowVersion sin mostrarlo', () => {
    const fixture = fixtureFor(MoveReviewDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('subject', 'identity');
    fixture.componentRef.setInput('rowVersion', 'AAAAAAAAAAE=');
    fixture.componentRef.setInput('correctionFieldOptions', ['identity.selfieMediaAssetId']);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.actions().map(item => item.action)).toEqual(['approve', 'reject', 'request-correction']);
    expect(fixture.nativeElement.textContent).not.toContain('AAAAAAAAAAE=');

    component.action = 'request-correction';
    component.reason = '<b>Imagen ilegible</b>';
    component.submitReview();
    expect(component.validationMessage()).toContain('al menos un campo');

    const submitted = jasmine.createSpy('submitted');
    component.submitted.subscribe(submitted);
    component.toggleField('identity.selfieMediaAssetId', true);
    component.submitReview();
    expect(submitted).toHaveBeenCalledWith({
      action: 'request-correction',
      reason: '<b>Imagen ilegible</b>',
      correctionFields: ['identity.selfieMediaAssetId'],
      rowVersion: 'AAAAAAAAAAE=',
    });
  });

  it('valida que rowVersion sea base64 de exactamente ocho bytes', () => {
    expect(isValidMoveRowVersion('AAAAAAAAAAE=')).toBeTrue();
    expect(isValidMoveRowVersion('YQ==')).toBeFalse();
    expect(isValidMoveRowVersion('no-es-base64')).toBeFalse();
  });
});
