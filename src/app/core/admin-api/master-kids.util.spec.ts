import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { apiValue, createIntentKey, csvFilename, shieldDecision, validateCoordinates, validateKidsTimezone, validateScheduleJson } from './master-kids.util';

describe('Master Kids utilities', () => {
  it('normaliza Response<T> y rechaza fallos de dominio HTTP 200', () => {
    expect(apiValue({ status: true, value: 7 })).toBe(7);
    expect(() => apiValue({ status: false, msg: 'rechazado' })).toThrowError('rechazado');
  });

  it('valida scheduleJson como string con ventanas válidas', () => {
    expect(validateScheduleJson('{"windows":[{"day":1,"startMinutes":480,"endMinutes":1080}]}')).toBeNull();
    expect(validateScheduleJson('{"windows":[{"day":7,"startMinutes":480,"endMinutes":10}]}')).toContain('day 0..6');
    expect(validateScheduleJson('{"foo":[]}')).toContain('windows');
    expect(validateScheduleJson('no-json')).toContain('JSON válido');
  });

  it('aplica coordenadas fail-closed', () => {
    expect(validateCoordinates(undefined, undefined)).toContain('obligatorias');
    expect(validateCoordinates(91, 0)).toContain('rango');
    expect(validateCoordinates(4.7, -74.1)).toBeNull();
  });

  it('solo acepta IDs de timezone documentados como soportados', () => {
    expect(validateKidsTimezone('America/Bogota')).toBeNull();
    expect(validateKidsTimezone('COT')).toContain('soportado');
  });

  it('clasifica Shield disponible sin inventar bypass crítico', () => {
    expect(shieldDecision({ shield: { allowed: true } }).allowed).toBeTrue();
    expect(shieldDecision({ shieldDecision: { allowed: false, requiresApproval: true } }).requiresApproval).toBeTrue();
    expect(shieldDecision({ allowed: false, requiresApproval: false, reasonCode: 'CARD_BLOCKED' }).critical).toBeTrue();
    expect(shieldDecision({ amount: 100 }).available).toBeFalse();
  });

  it('genera claves por intención acotadas', () => {
    const one = createIntentKey('issue-310');
    const two = createIntentKey('issue-310');
    expect(one).not.toBe(two);
    expect(one.length).toBeLessThanOrEqual(100);
  });

  it('respeta Content-Disposition y sanea el nombre', () => {
    const response = new HttpResponse<Blob>({
      headers: new HttpHeaders({ 'Content-Disposition': `attachment; filename*=UTF-8''auditor%C3%ADa.csv` }),
    });
    expect(csvFilename(response)).toBe('auditoría.csv');
  });
});
