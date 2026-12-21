import {
  businessProfileFromRecord,
  isModuleAllowedForBusiness,
  menuItemModuleKey,
  resolveBusinessModules,
  resolveBusinessVertical,
} from './business-vertical.util';

describe('business-vertical.util', () => {
  it('detecta vertical cine y oculta delivery salvo amenity', () => {
    const decision = resolveBusinessModules({
      businessId: '10',
      categoryCode: 'cines',
      categoryName: 'Cines',
      hasDelivery: false,
    });
    expect(decision.vertical).toBe('cinema');
    expect(decision.modules.has('movie')).toBeTrue();
    expect(decision.modules.has('products')).toBeTrue();
    expect(decision.modules.has('delivery')).toBeFalse();
  });

  it('detecta bar/nightlife y oculta movie', () => {
    const decision = resolveBusinessModules({
      businessId: '11',
      categoryCode: 'bares',
      categoryName: 'Bares',
      hasDelivery: false,
      requiresReservation: false,
    });
    expect(decision.vertical).toBe('nightlife');
    expect(decision.modules.has('movie')).toBeFalse();
    expect(decision.modules.has('products')).toBeTrue();
    expect(decision.modules.has('events')).toBeTrue();
    expect(decision.modules.has('bookings')).toBeFalse();
  });

  it('activa delivery y reservas por amenities en restaurante', () => {
    const decision = resolveBusinessModules({
      businessId: '12',
      categoryCode: 'restaurantes',
      hasDelivery: true,
      requiresReservation: true,
    });
    expect(decision.vertical).toBe('restaurant');
    expect(decision.modules.has('delivery')).toBeTrue();
    expect(decision.modules.has('bookings')).toBeTrue();
    expect(decision.modules.has('movie')).toBeFalse();
  });

  it('mapea ítems de menú a claves de módulo', () => {
    expect(menuItemModuleKey({ path: '/owner/businesses/1/movie/movies', section: 'CIERVO MOVIE' })).toBe('movie');
    expect(menuItemModuleKey({ featureKey: 'delivery', path: '/owner/businesses/1/delivery', label: 'Pedidos' })).toBe('delivery');
    expect(menuItemModuleKey({ path: '/owner/businesses/1/nfc-charge', featureKey: 'payments' })).toBe('nfc');
    expect(menuItemModuleKey({ label: 'Inicio', path: '/owner/dashboard' })).toBeNull();
  });

  it('permite módulos base aunque el vertical sea genérico', () => {
    expect(isModuleAllowedForBusiness('payments', { businessId: '1', categoryCode: 'xyz' })).toBeTrue();
    expect(isModuleAllowedForBusiness('movie', { businessId: '1', categoryCode: 'bares' })).toBeFalse();
  });

  it('construye perfil desde record de negocio', () => {
    const profile = businessProfileFromRecord('9', {
      name: 'Demo',
      category: 103,
      hasDelivery: true,
      requiresReservation: 0,
    }, { code: 'bares', name: 'Bares' });
    expect(profile.categoryCode).toBe('bares');
    expect(profile.hasDelivery).toBeTrue();
    expect(profile.requiresReservation).toBeFalse();
    expect(resolveBusinessVertical(profile)).toBe('nightlife');
  });
});
