import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { AdminOrganizerTicketsService } from './admin-organizer-tickets.service';
import { environment } from '../../../environments/environment';

describe('AdminOrganizerTicketsService', () => {
  let service: AdminOrganizerTicketsService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/api`;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    service = TestBed.inject(AdminOrganizerTicketsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('crea evento organizador en v1', () => {
    service.create({
      businessId: 10,
      title: 'Noche en vivo',
      ticketPrice: 45000,
      ticketCapacity: 200,
      currency: 'COP',
    }).subscribe();
    const req = http.expectOne(`${base}/v1/organizers/events`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.title).toBe('Noche en vivo');
    req.flush({ status: true, value: { eventId: 'event-1', title: 'Noche en vivo', status: 'PendingApproval', published: false } });
  });

  it('valida ticket en puerta', () => {
    service.validate('CIERVO-TICKET-TK123').subscribe();
    const req = http.expectOne(`${base}/v1/tickets/validate`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ qr: 'CIERVO-TICKET-TK123' });
    req.flush({ status: true, value: { valid: true, ticketId: 'TK123', status: 'USED' } });
  });

  it('normaliza listado de negocio a event-{id}', () => {
    let items: unknown[] = [];
    service.listByBusiness(10).subscribe(r => { items = r.value ?? []; });
    const req = http.expectOne(`${base}/businesses/10/events`);
    req.flush({ status: true, value: [{ id: 22, title: 'Show', isVisibleToClient: false }] });
    expect(items[0]).toEqual(jasmine.objectContaining({ eventId: 'event-22', title: 'Show' }));
  });
});
