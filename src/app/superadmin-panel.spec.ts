import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { routes } from './app.routes';
import { superAdminGuard } from './core/admin-api/super-admin.guard';
import { AdminMercadoPagoFundsService } from './core/admin-api/admin-mercadopago-funds.service';
import { ADMIN_MODULE_HUBS, SUPERADMIN_NAV_HUBS } from './pages/admin/admin-module-hub/admin-module-hub.config';
import { MercadopagoFundsAdminComponent } from './pages/admin/mercadopago-funds/mercadopago-funds-admin.component';

describe('Trans Conecta superadmin', () => {
  const admin = routes.find(route => route.path === 'admin')!;
  const children = admin.children!;

  it('protege el panel y dirige el acceso anterior de Tupana al inicio', () => {
    expect(admin.canActivate).toContain(superAdminGuard);
    for (const path of ['', 'tupana-bank-accounts']) {
      expect(children.find(route => route.path === path)?.redirectTo).toBe('dashboard');
    }
  });

  it('resuelve todos los enlaces del inicio y los módulos', () => {
    const links = Object.values(ADMIN_MODULE_HUBS).flatMap(hub => hub.links);
    expect(links.length).toBeGreaterThan(50);
    for (const { path } of [...SUPERADMIN_NAV_HUBS, ...links]) {
      const segment = path.replace(/^\/admin\//, '');
      if (segment.startsWith('hub/')) {
        expect(ADMIN_MODULE_HUBS[segment.slice(4)]).toBeDefined();
        expect(children.some(route => route.path === 'hub/:hubId')).toBeTrue();
      } else {
        expect(children.some(route => route.path === segment && route.loadComponent)).withContext(path).toBeTrue();
      }
    }
  });

  for (const countryCode of ['CO', 'CL']) {
    it('filtra solicitudes de ' + countryCode + ' y separa COP de CLP', () => {
      const api = {
        getAdminSummary: () => of({ value: { byCountry: [{ currency: 'COP' }, { currency: 'CLP' }] } }),
        getAdminRequests: jasmine.createSpy().and.returnValue(of({ value: [] })),
      };
      TestBed.configureTestingModule({ providers: [
        { provide: AdminMercadoPagoFundsService, useValue: api },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ countryCode }) } } },
      ] });
      const page = TestBed.runInInjectionContext(() => new MercadopagoFundsAdminComponent());
      page.ngOnInit();
      expect(api.getAdminRequests).toHaveBeenCalledWith(jasmine.objectContaining({ countryCode }));
      expect(page.summaryCurrency()).toBeNull();
    });
  }
});
