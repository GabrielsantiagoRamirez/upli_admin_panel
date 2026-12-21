import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FamilyPaymentsComponent } from './family-payments.component';
import { AdminFamilyPaymentsService } from '../../../core/admin-api/admin-family-payments.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { FamilyPaymentRealtimeService } from '../../../core/admin-api/family-payment-realtime.service';

describe('FamilyPaymentsComponent', () => {
  let fixture: ComponentFixture<FamilyPaymentsComponent>;
  let api: jasmine.SpyObj<AdminFamilyPaymentsService>;

  beforeEach(async () => {
    api = jasmine.createSpyObj('AdminFamilyPaymentsService', [
      'getStats',
      'getCards',
      'getPayments',
      'getApprovals',
      'getAuditLogs',
      'getNotificationEvents',
      'getPayment',
      'exportData',
    ]);
    api.getStats.and.returnValue(of({ status: true, value: { activeCards: 2, walletPayments: 1 } }));
    api.getCards.and.returnValue(of({ status: true, value: { items: [] } }));
    api.getPayments.and.returnValue(of({ status: true, value: { items: [] } }));
    api.getApprovals.and.returnValue(of({ status: true, value: { items: [] } }));
    api.getAuditLogs.and.returnValue(of({ status: true, value: { items: [] } }));
    api.getNotificationEvents.and.returnValue(of({ status: true, value: { items: [] } }));

    await TestBed.configureTestingModule({
      imports: [FamilyPaymentsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AdminFamilyPaymentsService, useValue: api },
        {
          provide: AdminSessionService,
          useValue: { isSuperAdmin: () => true, getSession: () => ({ roleName: 'SuperAdmin' }) },
        },
        { provide: ApiErrorService, useValue: { getErrorMessage: () => 'error' } },
        {
          provide: FamilyPaymentRealtimeService,
          useValue: { startPolling: () => undefined, stopPolling: () => undefined, lastEventAt: () => null, refreshTick: () => 0 },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FamilyPaymentsComponent);
    fixture.detectChanges();
  });

  it('debe cargar estadísticas al iniciar', () => {
    expect(api.getStats).toHaveBeenCalled();
  });

  it('debe cambiar a tab pagos y recargar', () => {
    fixture.componentInstance.setTab('payments');
    expect(api.getPayments).toHaveBeenCalled();
  });
});
