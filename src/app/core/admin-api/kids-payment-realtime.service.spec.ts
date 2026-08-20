import { TestBed, fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';
import { defer, of } from 'rxjs';
import { UserService } from '../../services/user.service';
import { KidsPaymentRealtimeService, parseKidsSseChunk, terminalKidsEvent } from './kids-payment-realtime.service';
import { MasterKidsService } from './master-kids.service';

describe('KidsPaymentRealtimeService', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => sessionStorage.clear());

  function streamResponse(chunks: string[]): Response {
    const encoder = new TextEncoder();
    return new Response(new ReadableStream<Uint8Array>({
      start(controller) {
        chunks.forEach(chunk => controller.enqueue(encoder.encode(chunk)));
        controller.close();
      },
    }), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  }

  function setup(api: jasmine.SpyObj<MasterKidsService>, token: () => string | null = () => 'access-1') {
    const users = jasmine.createSpyObj<UserService>('UserService', ['getCustomerAccessToken']);
    users.getCustomerAccessToken.and.callFake(token);
    TestBed.configureTestingModule({ providers: [
      KidsPaymentRealtimeService,
      { provide: MasterKidsService, useValue: api },
      { provide: UserService, useValue: users },
    ] });
    return TestBed.inject(KidsPaymentRealtimeService);
  }

  async function eventually(predicate: () => boolean): Promise<void> {
    for (let attempt = 0; attempt < 30; attempt++) {
      if (predicate()) return;
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    throw new Error('La condición asíncrona no se cumplió.');
  }

  it('parsea frames SSE fragmentados y metadatos id/event', () => {
    const first = parseKidsSseChunk('', 'id: 1\nevent: WaitingParent\ndata: {"status":');
    expect(first.events).toEqual([]);
    const second = parseKidsSseChunk(first.remainder, '4}\n\n');
    expect(second.events).toEqual([jasmine.objectContaining({
      cursor: 1,
      type: 'WaitingParent',
      payloadJson: '{"status":4}',
    })]);

    const dto = parseKidsSseChunk('', 'data: {"cursor":2,"type":"Approved","createdAt":"2030-01-01"}\n\n');
    expect(dto.events[0]).toEqual(jasmine.objectContaining({ cursor: 2, type: 'Approved' }));
  });

  it('detecta estados terminales sin renderizar payloadJson', () => {
    expect(terminalKidsEvent({ cursor: 1, type: 'Update', payloadJson: '{"status":"PaymentSuccess"}', createdAt: '' }))
      .toBe('PaymentSuccess');
    expect(terminalKidsEvent({ cursor: 1, type: 'Update', payloadJson: '{"sessionStatus":9}', createdAt: '' }))
      .toBe('PaymentSuccess');
    expect(terminalKidsEvent({ cursor: 2, type: 'WaitingParent', payloadJson: 'inválido', createdAt: '' }))
      .toBeNull();
  });

  it('abre SSE con Bearer, deduplica y aborta al estado terminal', async () => {
    const api = jasmine.createSpyObj<MasterKidsService>('MasterKidsService', ['paymentSessionEvents']);
    let signal: AbortSignal | undefined;
    const fetchSpy = spyOn(globalThis, 'fetch').and.callFake((_input, init) => {
      signal = init?.signal ?? undefined;
      return Promise.resolve(streamResponse([
        'data: {"cursor":1,"type":"WaitingParent","createdAt":"2030-01-01"}\n\n',
        'data: {"cursor":1,"type":"WaitingParent","createdAt":"2030-01-01"}\n\n',
        'data: {"cursor":2,"type":"PaymentSuccess","createdAt":"2030-01-01"}\n\n',
      ]));
    });
    const service = setup(api);
    service.start('payment/session');
    await eventually(() => service.terminalStatus() === 'PaymentSuccess');
    expect(service.events().map(event => event.cursor)).toEqual([1, 2]);
    expect(service.cursor()).toBe(2);
    expect(signal?.aborted).toBeTrue();
    expect(api.paymentSessionEvents).not.toHaveBeenCalled();
    const [url, init] = fetchSpy.calls.mostRecent().args;
    expect(String(url)).toContain('/api/kids/payments/payment%2Fsession/events?cursor=0');
    expect((init?.headers as Record<string, string>)['Accept']).toBe('text/event-stream');
    expect((init?.headers as Record<string, string>)['Authorization']).toBe('Bearer access-1');
  });

  it('reanuda el SSE desde el cursor guardado para la sesión', () => {
    sessionStorage.setItem('ciervo_kids_event_cursor:session-7', '12');
    const api = jasmine.createSpyObj<MasterKidsService>('MasterKidsService', ['paymentSessionEvents']);
    const fetchSpy = spyOn(globalThis, 'fetch').and.returnValue(new Promise<Response>(() => undefined));
    const service = setup(api);
    service.start('session-7');

    expect(String(fetchSpy.calls.mostRecent().args[0])).toContain('cursor=12');
    service.stop();
  });

  it('ante 401 usa polling para refresh y reintenta SSE con el token nuevo', fakeAsync(() => {
    const api = jasmine.createSpyObj<MasterKidsService>('MasterKidsService', ['paymentSessionEvents']);
    let token = 'access-viejo';
    api.paymentSessionEvents.and.callFake(() => defer(() => {
      token = 'access-nuevo';
      return of({ status: true, value: { nextCursor: 4, hasMore: false, items: [
        { cursor: 4, type: 'WaitingParent', createdAt: '' },
      ] } });
    }));
    const never = new Promise<Response>(() => undefined);
    const fetchSpy = spyOn(globalThis, 'fetch').and.returnValues(
      Promise.resolve(new Response(null, { status: 401 })),
      never
    );
    const service = setup(api, () => token);
    service.start('session');
    flushMicrotasks();
    tick(0);
    expect(api.paymentSessionEvents).toHaveBeenCalledTimes(1);
    expect(service.cursor()).toBe(4);
    tick(1000);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    const secondHeaders = fetchSpy.calls.argsFor(1)[1]?.headers as Record<string, string>;
    expect(secondHeaders['Authorization']).toBe('Bearer access-nuevo');
    service.stop();
  }));

  it('el fallback polling también detiene todos los transportes en terminal', fakeAsync(() => {
    const api = jasmine.createSpyObj<MasterKidsService>('MasterKidsService', ['paymentSessionEvents']);
    api.paymentSessionEvents.and.returnValue(of({ status: true, value: {
      nextCursor: 7,
      hasMore: false,
      items: [{ cursor: 7, type: 'Expired', createdAt: '' }],
    } }));
    spyOn(globalThis, 'fetch').and.returnValue(Promise.reject(new Error('sin SSE')));
    const service = setup(api);
    service.start('session');
    flushMicrotasks();
    tick(0);
    expect(service.terminalStatus()).toBe('Expired');
    expect(service.polling()).toBeFalse();
    expect(service.connected()).toBeFalse();
    tick(30_000);
    expect(api.paymentSessionEvents).toHaveBeenCalledTimes(1);
  }));
});
