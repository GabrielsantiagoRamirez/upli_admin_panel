import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiEnvelopeInterceptor } from './api-envelope.interceptor';

describe('apiEnvelopeInterceptor', () => {
  let client: HttpClient;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiEnvelopeInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('convierte status=false en error semántico', () => {
    const errors: HttpErrorResponse[] = [];
    client.get('/api/resource').subscribe({ error: error => errors.push(error) });
    http.expectOne('/api/resource').flush({
      status: false,
      msg: 'El recurso cambió.',
      errorCode: 'CONFLICT',
    });

    expect(errors[0].status).toBe(409);
    expect(errors[0].error.msg).toBe('El recurso cambió.');
  });

  it('mantiene envelopes exitosos', () => {
    let value: unknown;
    client.get('/api/resource').subscribe(response => value = response);
    http.expectOne('/api/resource').flush({ status: true, value: { id: 1 } });

    expect(value).toEqual({ status: true, value: { id: 1 } });
  });

  it('no confunde tokens de pago vencidos con autenticación JWT', () => {
    const errors: HttpErrorResponse[] = [];
    client.get('/api/payment/token/validate').subscribe({ error: error => errors.push(error) });
    http.expectOne('/api/payment/token/validate').flush({
      status: false,
      errorCode: 'PAYMENT_TOKEN_EXPIRED',
    });

    expect(errors[0].status).toBe(410);
  });
});
