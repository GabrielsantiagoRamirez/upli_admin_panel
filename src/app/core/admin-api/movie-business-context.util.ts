import { ParamMap } from '@angular/router';
import { AdminSessionService } from './admin-session.service';
import { BusinessContextService } from './business-context.service';

export interface MovieBusinessScope {
  businessId: number | null;
  forbidden: boolean;
  message: string;
  locked: boolean;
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
    const ownedValue = session.getBusinessId().trim();
    const businessId = positiveId(ownedValue);
    if (!businessId) {
      return { businessId: null, forbidden: true, locked: true, message: 'La sesión Owner no contiene un comercio válido.' };
    }
    context.setSelectedBusinessId(businessId);
    return {
      businessId,
      forbidden: false,
      locked: true,
      message: routeValue && positiveId(routeValue) !== businessId
        ? 'El comercio de la ruta no pertenece a esta sesión. Se forzó el comercio del Owner.'
        : '',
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
