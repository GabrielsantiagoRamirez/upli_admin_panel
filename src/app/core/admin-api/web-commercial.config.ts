/**
 * Configuración comercial exclusiva del panel web (Angular).
 * La app móvil NO consume este archivo.
 *
 * WEB_PLAN_ENFORCEMENT_DISABLED = true:
 *   Todos los comercios web tienen acceso al 100% de funcionalidades sin restricciones de plan.
 *   Para reactivar planes en web: cambiar a false.
 */
export const WEB_PLAN_ENFORCEMENT_DISABLED = true;

/** Monetización web activa: publicidad y campañas promocionadas. */
export const WEB_ADS_MONETIZATION_ENABLED = true;

export function isWebPlanEnforcementDisabled(): boolean {
  return WEB_PLAN_ENFORCEMENT_DISABLED;
}
