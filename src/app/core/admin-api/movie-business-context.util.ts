import { ParamMap } from '@angular/router';
import { AdminSessionService } from './admin-session.service';
import { BusinessContextService } from './business-context.service';

export interface MovieBusinessScope {
  businessId: number | null;
  forbidden: boolean;
  message: string;
  locked: boolean;
}

export interface MovieScannerAccess {
  forbidden: boolean;
  message: string;
}

/** BusinessOrAdmin no exige ownership; el backend valida que Business administre el comercio del cine. */
export function resolveMovieScannerAccess(session: AdminSessionService): MovieScannerAccess {
  const current = session.getSession();
  const role = Number(current?.roleId ?? current?.role ?? 0);
  const kind = String(current?.accountKind ?? '').toLowerCase();
  const allowed = session.isSuperAdmin() || session.isBusinessOwner() || session.isBusinessStaff()
    || role === 2 || kind === 'businessuser' || kind === 'platformadmin';
  return allowed
    ? { forbidden: false, message: session.isBusinessStaff() ? 'Acceso de personal: solo consumo QR; CRUD Movie permanece bloqueado.' : '' }
    : { forbidden: true, message: 'El escáner Movie requiere policy BusinessOrAdmin.' };
}

export function resolveMovieBusinessScope(
  params: ParamMap,
  session: AdminSessionService,
  context: BusinessContextService,
): MovieBusinessScope {
  if (!session.isSuperAdmin() && !session.isBusinessOwner()) {
    return { businessId: null, forbidden: true, locked: true, message: 'Solo Admin Enterprise u Owner pueden administrar Movie.' };
  }

  const routeValue = params.get('businessId')?.trim() ?? '';
  if (session.isBusinessOwner()) {
    const sessionBusinessId = positiveId(session.getBusinessId().trim());
    const contextBusinessId = positiveId(context.activeBusinessId());
    const routeBusinessId = positiveId(routeValue);
    const businessId = routeBusinessId ?? contextBusinessId ?? sessionBusinessId;
    if (!businessId) {
      return { businessId: null, forbidden: true, locked: true, message: 'La sesión Owner no contiene un comercio válido.' };
    }
    context.setSelectedBusinessId(businessId);
    return {
      businessId,
      forbidden: false,
      locked: true,
      message: 'El backend validará que el comercio seleccionado pertenezca al Owner.',
    };
  }

  const candidate = routeValue || context.activeBusinessId();
  const businessId = positiveId(candidate);
  if (routeValue && businessId) context.setSelectedBusinessId(businessId);
  return {
    businessId,
    forbidden: false,
    locked: false,
    message: businessId ? '' : 'Selecciona un comercio para operar cines, salas y funciones.',
  };
}

function positiveId(value: string): number | null {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}
