import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AdminMoveService } from '../../../core/admin-api/admin-move.service';
import { MoveDriverProfileDto } from '../../../core/admin-api/admin-move.models';
import { MoveDriversComponent } from './move-drivers.component';

describe('MoveDriversComponent', () => {
  let fixture: ComponentFixture<MoveDriversComponent>;
  let component: MoveDriversComponent;
  const api = { getDrivers: jasmine.createSpy('getDrivers') };
  const originalFeatureFlag = environment.features.moveDriverOnboardingV2;

  const driver: MoveDriverProfileDto = {
    id: 25,
    publicId: 'MOVE-DEMO-25',
    userId: 80,
    fullName: 'Persona Demo',
    phone: '+570000000000',
    countryCode: 'CO',
    city: 'Bogotá',
    status: 1,
    statusName: 'PendingReview',
    statusReason: null,
    ratingAvg: 4.9,
    ratingCount: 99,
    tripsCompleted: 321,
    isOnline: true,
    isKidsEligible: false,
    currentLat: 4.1,
    currentLng: -74.1,
    vehicles: [{ id: 4, category: 1, plate: 'PII123', status: 2 }],
    documents: [{
      id: 7,
      documentType: 1,
      documentNumber: 'DOC-SECRET',
      status: 1,
    }],
    onboarding: {
      driverId: 25,
      status: 'PendingReview',
      percentage: 75,
      canSubmit: false,
      canGoOnline: false,
    },
  };

  function response(items: MoveDriverProfileDto[] = [driver]) {
    return {
      status: true,
      value: {
        items,
        page: 1,
        pageSize: 30,
        total: items.length,
        totalPages: items.length ? 1 : 0,
      },
    };
  }

  async function setup(query: Record<string, string> = {}): Promise<void> {
    api.getDrivers.calls.reset();
    api.getDrivers.and.returnValue(of(response()));
    await TestBed.configureTestingModule({
      imports: [MoveDriversComponent],
      providers: [
        provideRouter([]),
        { provide: AdminMoveService, useValue: api },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(query) } },
        },
      ],
    }).compileComponents();
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(MoveDriversComponent);
    component = fixture.componentInstance;
  }

  afterEach(() => {
    environment.features.moveDriverOnboardingV2 = originalFeatureFlag;
  });

  it('muestra el estado vacío', async () => {
    await setup();
    api.getDrivers.and.returnValue(of(response([])));
    fixture.detectChanges();

    expect(component.state()).toBe('empty');
    expect(fixture.nativeElement.textContent).toContain('Sin conductores');
  });

  it('limpia resultados obsoletos cuando falla la recarga', async () => {
    await setup();
    fixture.detectChanges();
    expect(component.drivers().length).toBe(1);

    api.getDrivers.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    component.load();

    expect(component.state()).toBe('error');
    expect(component.drivers()).toEqual([]);
    expect(component.total()).toBe(0);
  });

  it('normaliza filtros y aplica límites de paginación antes de consultar', async () => {
    await setup({ status: 'Approved', countryCode: ' co ', city: 'Bogotá', page: '0', pageSize: '101' });
    fixture.detectChanges();

    expect(api.getDrivers).toHaveBeenCalledWith(jasmine.objectContaining({
      status: 'Approved',
      countryCode: 'CO',
      city: 'Bogotá',
      page: 1,
      pageSize: 30,
    }));
  });

  it('envía página y pageSize válidos al backend', async () => {
    await setup({ page: '3', pageSize: '50' });
    fixture.detectChanges();

    expect(api.getDrivers).toHaveBeenCalledWith(jasmine.objectContaining({ page: 3, pageSize: 50 }));
  });

  it('conserva el orden entregado por backend', async () => {
    await setup();
    const second = { ...driver, id: 26, publicId: 'MOVE-DEMO-26', status: 2, statusName: 'Approved' };
    api.getDrivers.and.returnValue(of(response([second, driver])));
    fixture.detectChanges();

    expect(component.drivers().map((item) => item.id)).toEqual([26, 25]);
  });

  it('no renderiza PII ni métricas legacy no solicitadas', async () => {
    await setup();
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('MOVE-DEMO-25');
    expect(text).toContain('Persona Demo');
    expect(text).toContain('75%');
    expect(text).not.toContain('+570000000000');
    expect(text).not.toContain('PII123');
    expect(text).not.toContain('DOC-SECRET');
    expect(text).not.toContain('321');
    expect(text).not.toContain('4.9');
  });

  it('genera el enlace canónico cuando MOVE v2 está activo', async () => {
    await setup();
    environment.features.moveDriverOnboardingV2 = true;

    expect(component.detailLink(driver)).toEqual(['/admin/move/drivers', 25, 'onboarding']);
  });

  it('mantiene el deep link canónico pero oculta la acción cuando MOVE v2 está inactivo', async () => {
    await setup();
    environment.features.moveDriverOnboardingV2 = false;

    expect(component.detailLink(driver)).toEqual(['/admin/move/drivers', 25, 'onboarding']);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No habilitado');
  });

  it('presenta los seis chips contractuales', async () => {
    await setup();
    fixture.detectChanges();
    const chips = Array.from(fixture.nativeElement.querySelectorAll('.status-chip'))
      .map((element) => (element as HTMLElement).textContent?.trim());

    expect(chips).toEqual([
      'Todos', 'Draft', 'PendingReview', 'Approved', 'Rejected', 'Suspended', 'Blocked',
    ]);
  });

  it('distingue forbidden, notFound, offline y rateLimited con Retry-After', async () => {
    await setup();
    fixture.detectChanges();
    const cases = [
      { status: 403, expected: 'forbidden' },
      { status: 404, expected: 'notFound' },
      { status: 0, expected: 'offline' },
      { status: 429, expected: 'rateLimited' },
    ] as const;

    for (const testCase of cases) {
      api.getDrivers.and.returnValue(throwError(() => new HttpErrorResponse({
        status: testCase.status,
        headers: testCase.status === 429 ? new HttpHeaders({ 'Retry-After': '12' }) : undefined,
      })));
      component.load();
      expect(component.state()).withContext(`HTTP ${testCase.status}`).toBe(testCase.expected);
    }
    expect(component.message()).toContain('12 segundos');
  });
});
