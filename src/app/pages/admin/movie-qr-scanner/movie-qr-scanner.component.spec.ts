import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { AdminMovieService } from '../../../core/admin-api/admin-movie.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { MovieQrScannerComponent } from './movie-qr-scanner.component';

describe('MovieQrScannerComponent', () => {
  let fixture: ComponentFixture<MovieQrScannerComponent>;
  let component: MovieQrScannerComponent;
  const api = { consumeAdmission: jasmine.createSpy('consumeAdmission') };

  beforeEach(async () => {
    api.consumeAdmission.calls.reset();
    await TestBed.configureTestingModule({
      imports: [MovieQrScannerComponent],
      providers: [
        { provide: AdminMovieService, useValue: api },
        { provide: ApiErrorService, useValue: { getErrorMessage: () => 'Error' } },
        { provide: AdminSessionService, useValue: {
          isSuperAdmin: () => true, isBusinessOwner: () => false, isBusinessStaff: () => false,
          getBusinessId: () => '', getSession: () => ({ roleId: 3, accountKind: 'PlatformAdmin' }),
        } },
        { provide: BusinessContextService, useValue: { activeBusinessId: () => '', setSelectedBusinessId: () => undefined } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({}) } } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(MovieQrScannerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('limpia el token y solo conserva el resultado seguro', () => {
    spyOn(window, 'confirm').and.returnValue(true);
    api.consumeAdmission.and.returnValue(of({ status: true, value: { qrId: 1, reservationId: 2, consumedAt: '2030-01-01T00:00:00Z', tokenHash: 'no-modelado' } }));
    component.token = '12345678901234567890';
    component.consume();
    expect(component.token).toBe('');
    expect(component.result()).toEqual(jasmine.objectContaining({ qrId: 1, reservationId: 2 }));
    expect(api.consumeAdmission).toHaveBeenCalledWith('12345678901234567890');
  });

  it('limpia entrada inválida sin llamar al backend', () => {
    component.token = 'corto';
    component.consume();
    expect(component.token).toBe('');
    expect(api.consumeAdmission).not.toHaveBeenCalled();
  });
});
