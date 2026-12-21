import { convertToParamMap } from '@angular/router';
import { AdminSessionService } from './admin-session.service';
import { BusinessContextService } from './business-context.service';
import { resolveMovieBusinessScope, resolveMovieScannerAccess } from './movie-business-context.util';

describe('resolveMovieBusinessScope', () => {
  const context = {
    activeBusinessId: () => '9',
    setSelectedBusinessId: jasmine.createSpy('setSelectedBusinessId'),
  } as unknown as BusinessContextService;

  it('permite seleccionar otro comercio del Owner y delega ownership final al backend', () => {
    const session = {
      isSuperAdmin: () => false, isBusinessOwner: () => true, getBusinessId: () => '7',
    } as AdminSessionService;
    const scope = resolveMovieBusinessScope(convertToParamMap({ businessId: '99' }), session, context);
    expect(scope.businessId).toBe(99);
    expect(scope.locked).toBeTrue();
    expect(scope.message).toContain('backend');
  });

  it('permite al Admin usar el businessId de ruta', () => {
    const session = {
      isSuperAdmin: () => true, isBusinessOwner: () => false, getBusinessId: () => '',
    } as AdminSessionService;
    const scope = resolveMovieBusinessScope(convertToParamMap({ businessId: '12' }), session, context);
    expect(scope.businessId).toBe(12);
    expect(scope.locked).toBeFalse();
  });

  it('bloquea personal que no sea Admin ni Owner', () => {
    const session = {
      isSuperAdmin: () => false, isBusinessOwner: () => false, getBusinessId: () => '7',
    } as AdminSessionService;
    expect(resolveMovieBusinessScope(convertToParamMap({}), session, context).forbidden).toBeTrue();
  });

  it('permite scanner a staff Business sin habilitar CRUD Movie', () => {
    const session = {
      isSuperAdmin: () => false, isBusinessOwner: () => false, isBusinessStaff: () => true,
      getSession: () => ({ roleId: 2, accountKind: 'BusinessUser' }),
    } as unknown as AdminSessionService;
    expect(resolveMovieScannerAccess(session).forbidden).toBeFalse();
    expect(resolveMovieBusinessScope(convertToParamMap({}), session, context).forbidden).toBeTrue();
  });
});
