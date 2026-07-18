import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { KidsPaymentRealtimeService, terminalKidsEvent } from './kids-payment-realtime.service';
import { MasterKidsService } from './master-kids.service';

describe('KidsPaymentRealtimeService', () => {
  it('detecta estados terminales sin renderizar payloadJson', () => {
    expect(terminalKidsEvent({ cursor: 1, type: 'Update', payloadJson: '{"status":"PaymentSuccess"}', createdAt: '' }))
      .toBe('PaymentSuccess');
    expect(terminalKidsEvent({ cursor: 1, type: 'Update', payloadJson: '{"sessionStatus":9}', createdAt: '' }))
      .toBe('PaymentSuccess');
    expect(terminalKidsEvent({ cursor: 2, type: 'WaitingParent', payloadJson: 'inválido', createdAt: '' }))
      .toBeNull();
  });

  it('deduplica por cursor, avanza y se detiene al estado terminal', () => {
    const api = jasmine.createSpyObj<MasterKidsService>('MasterKidsService', ['paymentSessionEvents']);
    api.paymentSessionEvents.and.returnValue(of({
      status: true,
      value: {
        nextCursor: 2,
        hasMore: true,
        items: [
          { cursor: 1, type: 'WaitingParent', createdAt: '2030-01-01T00:00:00Z' },
          { cursor: 1, type: 'WaitingParent', createdAt: '2030-01-01T00:00:00Z' },
          { cursor: 2, type: 'PaymentSuccess', createdAt: '2030-01-01T00:01:00Z' },
        ],
      },
    }));
    TestBed.configureTestingModule({ providers: [
      KidsPaymentRealtimeService,
      { provide: MasterKidsService, useValue: api },
    ] });
    const service = TestBed.inject(KidsPaymentRealtimeService);
    service.start('session-publica');
    expect(service.events().map(event => event.cursor)).toEqual([1, 2]);
    expect(service.cursor()).toBe(2);
    expect(service.terminalStatus()).toBe('PaymentSuccess');
    expect(api.paymentSessionEvents).toHaveBeenCalledOnceWith('session-publica', 0, 100);
  });

  it('reintenta con backoff tras un error', fakeAsync(() => {
    const api = jasmine.createSpyObj<MasterKidsService>('MasterKidsService', ['paymentSessionEvents']);
    api.paymentSessionEvents.and.returnValues(
      throwError(() => new Error('temporal')),
      of({ status: true, value: { nextCursor: 1, hasMore: false, items: [
        { cursor: 1, type: 'Expired', createdAt: '' },
      ] } })
    );
    TestBed.configureTestingModule({ providers: [
      KidsPaymentRealtimeService,
      { provide: MasterKidsService, useValue: api },
    ] });
    const service = TestBed.inject(KidsPaymentRealtimeService);
    service.start('session');
    tick(999);
    expect(api.paymentSessionEvents).toHaveBeenCalledTimes(1);
    tick(1);
    expect(api.paymentSessionEvents).toHaveBeenCalledTimes(2);
    expect(service.terminalStatus()).toBe('Expired');
  }));
});
