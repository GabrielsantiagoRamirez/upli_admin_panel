import {
  isModuleEnabled,
  normalizeEnabledModules,
} from './admin-enabled-modules.models';

describe('admin-enabled-modules.models', () => {
  it('normaliza enabled-modules del contrato P0', () => {
    const modules = normalizeEnabledModules({
      businessId: 22,
      vertical: 'retail',
      verticalLabel: 'Retail / tienda',
      categoryCode: 'ferreterias',
      modules: ['Payments', 'products', 'delivery'],
      moduleDetails: [{ key: 'movie', enabled: false, reason: 'vertical!=cinema' }],
      amenities: { hasDelivery: true, acceptsCiervoPayments: true },
    });
    expect(modules?.businessId).toBe(22);
    expect(modules?.vertical).toBe('retail');
    expect(modules?.modules).toEqual(['payments', 'products', 'delivery']);
    expect(isModuleEnabled(modules, 'products')).toBeTrue();
    expect(isModuleEnabled(modules, 'movie')).toBeFalse();
  });

  it('sin payload no bloquea el menú', () => {
    expect(isModuleEnabled(null, 'movie')).toBeTrue();
    expect(isModuleEnabled(undefined, null)).toBeTrue();
  });
});
