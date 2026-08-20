import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { AdminMoveService } from '../../../core/admin-api/admin-move.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { MoveDriverProfileDto, MoveDriverStatus } from '../../../core/admin-api/admin-move.models';
import { MoveDriverOnboardingStatusDto } from '../../../core/admin-api/admin-move-onboarding.models';
import { MoveOnboardingStore } from '../../../core/admin-api/move-onboarding.store';
import { AlertService } from '../../../services/alert.service';
import { MoveDriverDetailComponent } from './move-driver-detail.component';

describe('MoveDriverDetailComponent', () => {
  let fixture: ComponentFixture<MoveDriverDetailComponent>;
  let component: MoveDriverDetailComponent;

  const onboarding: MoveDriverOnboardingStatusDto = {
    driverId: 25,
    status: 'PendingReview',
    percentage: 88,
    canSubmit: false,
    canGoOnline: false,
    maskedDocument: '***0001',
    maskedLicense: '***0002',
    maskedPlate: 'AB***3',
    vinLast4: '0004',
    payoutLast4: '1234',
    currentLicenseId: 8,
    vehicleId: 15,
    profileRowVersion: 'AAAAAAAAAAE=',
    identityRowVersion: 'AAAAAAAAAAI=',
    licenseRowVersion: 'AAAAAAAAAAM=',
    vehicleRowVersion: 'AAAAAAAAAAQ=',
    vehicleDocuments: [{
      id: 31,
      type: 2,
      status: 2,
      expiresAt: '2099-01-01T00:00:00Z',
      rowVersion: 'AAAAAAAAAAU=',
    }],
    stages: [
      { stage: 1, name: 'Identity', complete: true, percentage: 100, missing: [], reasons: [] },
      { stage: 2, name: 'License', complete: true, percentage: 100, missing: [], reasons: [] },
      { stage: 3, name: 'VehicleAndOperations', complete: false, percentage: 80, missing: ['vehicle.photos'], reasons: [] },
    ],
    missing: [],
    reasons: [],
  };

  const profile: MoveDriverProfileDto = {
    id: 25,
    publicId: 'MOVE-PUBLIC-25',
    userId: 900,
    fullName: 'Persona Ficticia',
    phone: '+570001112233',
    countryCode: 'CO',
    city: 'Bogotá',
    status: MoveDriverStatus.PendingReview,
    statusName: 'PendingReview',
    statusReason: null,
    ratingAvg: 4.8,
    ratingCount: 90,
    tripsCompleted: 700,
    isOnline: false,
    isKidsEligible: false,
    currentLat: 4.61,
    currentLng: -74.08,
    vehicles: [{ id: 15, category: 1, plate: 'FULL123', status: 1 }],
    documents: [{
      id: 99,
      documentType: 1,
      documentNumber: 'SECRET-DOCUMENT',
      fileUrl: 'https://unsafe.invalid/private.jpg',
      status: 1,
      statusName: 'Pending',
      expiresAt: '2099-01-01T00:00:00Z',
    }],
    onboarding,
  };

  function createStore() {
    return {
      profile: signal<MoveDriverProfileDto | null>(profile),
      onboarding: signal<MoveDriverOnboardingStatusDto | null>(onboarding),
      detailLoading: signal(false),
      detailError: signal<unknown>(null),
      mutating: signal(false),
      conflict: signal(false),
      loadDetail: jasmine.createSpy('loadDetail'),
      clearDetail: jasmine.createSpy('clearDetail'),
      reviewIdentity: jasmine.createSpy('reviewIdentity'),
      reviewLicense: jasmine.createSpy('reviewLicense'),
      reviewDocument: jasmine.createSpy('reviewDocument'),
      reviewVehicle: jasmine.createSpy('reviewVehicle'),
      reviewProfile: jasmine.createSpy('reviewProfile'),
    };
  }

  const api = {
    reviewDriver: jasmine.createSpy('reviewDriver'),
    setKidsEligibility: jasmine.createSpy('setKidsEligibility'),
  };
  const alerts = {
    displayError: jasmine.createSpy('displayError'),
    displaySuccess: jasmine.createSpy('displaySuccess'),
  };
  let store: ReturnType<typeof createStore>;

  async function setup(
    params: Record<string, string> = { driverId: '25' },
    query: Record<string, string> = {}
  ): Promise<void> {
    store = createStore();
    api.reviewDriver.calls.reset();
    api.setKidsEligibility.calls.reset();
    alerts.displayError.calls.reset();
    alerts.displaySuccess.calls.reset();
    api.reviewDriver.and.returnValue(of({ status: true, value: profile, msg: 'OK' }));
    api.setKidsEligibility.and.returnValue(of({ status: true, value: profile, msg: 'OK' }));

    await TestBed.configureTestingModule({
      imports: [MoveDriverDetailComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: MoveOnboardingStore, useValue: store },
        { provide: AdminMoveService, useValue: api },
        { provide: AlertService, useValue: alerts },
        ApiErrorService,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap(params),
              queryParamMap: convertToParamMap(query),
            },
          },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(MoveDriverDetailComponent);
    component = fixture.componentInstance;
  }

  afterEach(() => TestBed.resetTestingModule());

  it('acepta driverId y el parámetro legacy id, y rechaza IDs no positivos', async () => {
    await setup({ driverId: '25' });
    fixture.detectChanges();
    expect(store.loadDetail).toHaveBeenCalledWith(25);

    TestBed.resetTestingModule();
    await setup({ id: '9' });
    fixture.detectChanges();
    expect(store.loadDetail).toHaveBeenCalledWith(9);

    TestBed.resetTestingModule();
    await setup({ driverId: '0' });
    fixture.detectChanges();
    expect(component.state()).toBe('validation');
    expect(store.loadDetail).not.toHaveBeenCalled();
  });

  it('normaliza tabs permitidas y conserva el tab en query params', async () => {
    await setup({ driverId: '25' }, { tab: 'documents' });
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture.detectChanges();

    expect(component.activeTab()).toBe('documents');
    component.selectTab('kids');
    expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({
      queryParams: { tab: 'kids' },
      queryParamsHandling: 'merge',
    }));
  });

  it('muestra únicamente máscaras y nunca PII, URLs ni rowVersions', async () => {
    await setup();
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    const html = fixture.nativeElement.innerHTML as string;

    expect(text).toContain('MOVE-PUBLIC-25');
    expect(text).toContain('Persona Ficticia');
    expect(text).toContain('***0001');
    expect(text).toContain('AB***3');
    expect(text).not.toContain('+570001112233');
    expect(text).not.toContain('FULL123');
    expect(text).not.toContain('SECRET-DOCUMENT');
    expect(text).not.toContain('AAAAAAAAAAE=');
    expect(html).not.toContain('unsafe.invalid');
    expect(text).not.toContain('4.61');
  });

  it('muestra indisponibilidad contractual y no confunde documentId con mediaAssetId', async () => {
    await setup({ driverId: '25' }, { tab: 'documents' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Vista no disponible por contrato actual');
    expect(fixture.nativeElement.querySelector('app-secure-move-media-viewer button')).toBeNull();
  });

  it('envía reviews al store para que use la rowVersion actual', async () => {
    await setup();
    fixture.detectChanges();
    component.openReview('identity');
    expect(component.dialogRowVersion()).toBe('AAAAAAAAAAI=');

    component.submitReview({
      action: 'approve',
      reason: null,
      rowVersion: 'AAAAAAAAAAI=',
    });

    expect(store.reviewIdentity).toHaveBeenCalledWith({
      action: 'approve',
      reason: null,
      correctionFields: undefined,
    });
  });

  it('acepta correcciones allowlist y rechaza campos técnicos inventados', async () => {
    await setup();
    fixture.detectChanges();
    component.openReview('license');
    component.submitReview({
      action: 'request-correction',
      reason: 'Imagen ilegible',
      correctionFields: ['license.frontMediaAssetId'],
      rowVersion: 'AAAAAAAAAAM=',
    });
    expect(store.reviewLicense).toHaveBeenCalled();

    component.openReview('license');
    component.submitReview({
      action: 'request-correction',
      reason: 'Dato inválido',
      correctionFields: ['license.secretField'],
      rowVersion: 'AAAAAAAAAAM=',
    });
    expect(component.state()).toBe('validation');
    expect(store.reviewLicense).toHaveBeenCalledTimes(1);
  });

  it('aplica gate conservador y no permite aprobar documentos vencidos', async () => {
    await setup();
    fixture.detectChanges();
    expect(component.canApproveProfile()).toBeTrue();

    store.onboarding.set({
      ...onboarding,
      vehicleDocuments: [{ ...onboarding.vehicleDocuments![0], status: 4, expiresAt: '2020-01-01T00:00:00Z' }],
    });
    fixture.detectChanges();
    expect(component.canApproveProfile()).toBeFalse();

    component.openReview('profile');
    component.submitReview({ action: 'approve', reason: null, rowVersion: 'AAAAAAAAAAE=' });
    expect(store.reviewProfile).not.toHaveBeenCalled();
    expect(component.state()).toBe('validation');
  });

  it('descarta el diálogo ante conflicto y exige revisión manual tras recarga', async () => {
    await setup();
    fixture.detectChanges();
    component.openReview('identity');
    expect(component.dialogOpen()).toBeTrue();

    store.conflict.set(true);
    fixture.detectChanges();
    expect(component.dialogOpen()).toBeFalse();
    expect(component.state()).toBe('conflict');
    expect(fixture.nativeElement.textContent).toContain('Otro operador modificó');
  });

  it('habilita Kids solo para Approved, con razón y confirmación, y recarga completo', async () => {
    await setup();
    spyOn(window, 'confirm').and.returnValue(true);
    fixture.detectChanges();

    component.kidsReason = 'Verificación reforzada completada';
    component.setKidsEligibility(true);
    expect(api.setKidsEligibility).not.toHaveBeenCalled();

    store.profile.set({ ...profile, status: MoveDriverStatus.Approved, statusName: 'Approved' });
    component.setKidsEligibility(true);
    expect(api.setKidsEligibility).toHaveBeenCalledWith(25, {
      isKidsEligible: true,
      reason: 'Verificación reforzada completada',
    });
    expect(store.loadDetail).toHaveBeenCalledTimes(2);
  });

  it('usa exclusivamente reviewDriver para block con profileRowVersion y bloquea doble submit', async () => {
    await setup();
    spyOn(window, 'confirm').and.returnValue(true);
    fixture.detectChanges();
    component.legacyBlockReason.set('Riesgo operativo confirmado');

    component.blockDriver();
    expect(api.reviewDriver).toHaveBeenCalledWith(25, {
      action: 'block',
      reason: 'Riesgo operativo confirmado',
      rowVersion: 'AAAAAAAAAAE=',
    });

    store.mutating.set(true);
    component.blockDriver();
    expect(api.reviewDriver).toHaveBeenCalledTimes(1);
  });

  it('distingue forbidden, notFound, rateLimited, offline y error', async () => {
    await setup();
    fixture.detectChanges();
    const cases = [
      [403, 'forbidden'],
      [404, 'notFound'],
      [429, 'rateLimited'],
      [0, 'offline'],
      [500, 'error'],
    ] as const;
    for (const [status, expected] of cases) {
      store.detailError.set(new HttpErrorResponse({ status }));
      expect(component.state()).toBe(expected);
    }
  });
});
