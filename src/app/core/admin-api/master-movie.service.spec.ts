import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MasterMovieService } from './master-movie.service';

describe('MasterMovieService', () => {
  let service: MasterMovieService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(MasterMovieService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('pagina historial sin inventar filtros backend', () => {
    service.history(2, 20).subscribe();
    const request = http.expectOne(r => r.url.endsWith('/api/v1/movie/history'));
    expect(request.request.params.keys().sort()).toEqual(['page', 'pageSize']);
    expect(request.request.params.get('page')).toBe('2');
    request.flush({ status: true, value: { page: 2, pageSize: 20, total: 0, totalPages: 0, items: [] } });
  });

  it('consulta eventos por cursor y take', () => {
    service.events(25, 100).subscribe();
    const request = http.expectOne(r => r.url.endsWith('/api/v1/movie/events'));
    expect(request.request.params.get('cursor')).toBe('25');
    expect(request.request.params.get('take')).toBe('100');
    request.flush({ status: true, value: { nextCursor: 25, hasMore: false, items: [] } });
  });

  it('soporta aliases singular/plural y valida aliases DTO', () => {
    service.createRequest({
      chatId: 7, conversationId: 7, tickets: 2, ticketCount: 2,
      showtimeId: 'showtime', idempotencyKey: 'request-key-123',
    }, 'request').subscribe();
    const request = http.expectOne(r => r.url.endsWith('/api/v1/chat/movie/request'));
    expect(request.request.body.chatId).toBe(7);
    request.flush({ status: true, value: { id: 'id' } });

    expect(() => service.createRequest({
      chatId: 7, conversationId: 8, tickets: 2, ticketCount: 2,
      showtimeId: 'showtime', idempotencyKey: 'request-key-123',
    })).toThrowError(/deben coincidir/);
  });

  it('usa aliases documentados para detalle y decisiones', () => {
    service.getRequest('request-id', 'request').subscribe();
    http.expectOne(r => r.url.endsWith('/api/v1/chat/movie/request/request-id'))
      .flush({ status: true, value: { id: 'request-id' } });

    service.approveRequest('request-id', 'requests').subscribe();
    const approve = http.expectOne(r => r.url.endsWith('/api/v1/chat/movie/requests/request-id/approve'));
    expect(approve.request.body).toEqual({ paymentMethod: 1 });
    approve.flush({ status: true, value: { id: 'request-id' } });

    service.cancelRequest('request-id', 'request').subscribe();
    http.expectOne(r => r.url.endsWith('/api/v1/chat/movie/request/request-id/cancel'))
      .flush({ status: true, value: { id: 'request-id' } });
  });
});
