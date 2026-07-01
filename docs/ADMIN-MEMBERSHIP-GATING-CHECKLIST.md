# Checklist — Gating de membresía comercio (panel admin / owner)

Auditoría del front Angular (`Ciervo-front`) frente al contrato de membresía business.

**Fecha:** 2026-07-01  
**Alcance:** SuperAdmin (`/admin/memberships`), owner (`/owner/*`), staff (`/staff/*`).

---

## Resumen ejecutivo

| # | Pregunta | Estado |
|---|----------|--------|
| 1 | ¿Editan features del plan vía `PUT /api/admin/membership-plans/{id}/features`? | ✅ Sí |
| 2 | ¿El menú oculta módulos según `GET /api/business-memberships/me/features`? | ✅ Sí |
| 3 | ¿Antes de crear recursos consultan `can-create` o `usage.isBlocked`? | ✅ Sí |
| 4 | ¿Tras checkout comercio refrescan `GET /api/business-memberships/me`? | ✅ Sí (global vía context) |
| 5 | ¿Interceptan `PLAN_LIMIT_REACHED` con CTA de upgrade? | ✅ Sí (botón Ver planes) |

---

## 1. Edición de features del plan (SuperAdmin)

**Estado: ✅ Implementado**

- Servicio: `AdminMembershipsService.updatePlanFeatures()` → `PUT admin/membership-plans/{planId}/features`
  - `src/app/core/admin-api/admin-memberships.service.ts`
- UI: pestaña planes en `/admin/memberships` → `saveFeatures()` parsea JSON y llama al PUT
  - `src/app/pages/admin/memberships-admin/memberships-admin.component.ts`
- También expuesto: `updatePlanLimits()` → `PUT .../limits`, `updatePlan()` → `PUT .../{id}`

**Verificación manual**

- [ ] SuperAdmin abre `/admin/memberships`, edita un plan, guarda features JSON válido
- [ ] Network: `PUT /api/admin/membership-plans/{id}/features` → 200

---

## 2. Menú lateral según features de membresía

**Estado: ❌ No implementado**

- `GET business-memberships/me/features` **sí existe** en el servicio (`getMyFeatures()`).
- **Solo se consume** en la pantalla `Mi membresía` (`OwnerMembershipComponent.load()`), para mostrar chips informativos.
- El menú (`AdminLayoutComponent.menuItems`) es **estático**:
  - Owner: lista fija de módulos (servicios, eventos, ads, etc.)
  - Staff: filtrado por **permisos RBAC** (`hasPermission`), no por plan
  - No hay guard de ruta por feature de membresía

**Gap**

- [ ] Cargar features al iniciar sesión owner/staff (servicio compartido o contexto)
- [ ] Mapear feature keys → ítems de menú / rutas
- [ ] Ocultar o deshabilitar entradas cuando `feature === false` o ausente

**Verificación manual**

- [ ] Owner con plan sin `ads` (u otro módulo): menú sigue mostrando Ads → **falla hoy**

---

## 3. Pre-check antes de crear recursos

**Estado: ⚠️ Parcial — solo negocios; sin `can-create` ni `usage.isBlocked`**

### API disponible pero sin uso

- `GET business-memberships/me/can-create?resource=...` → `AdminMembershipsService.canCreate()` — **0 llamadas en UI**
- `GET business-memberships/me/can-use?feature=...` → `canUse()` — **0 llamadas en UI**
- `usage.isBlocked` — **no consultado** en ningún flujo de creación del panel comercio

### Lo que sí hace el panel hoy

| Módulo | Pre-check actual |
|--------|------------------|
| Crear negocio (`club-list`) | `GET .../me/limits` → compara `businesses.max` vs cantidad local |
| Servicios, eventos, productos, promos, descuentos, ads, bonos, reservas | Solo permisos staff (`*.create`); owner siempre puede intentar crear |
| Errores al crear | Backend puede devolver `403 PLAN_LIMIT_REACHED` → mensaje vía `ApiErrorService` |

**Gap**

- [ ] Antes de `POST` crear: llamar `can-create?resource=services` (etc.) o leer `usage[key].isBlocked`
- [ ] Deshabilitar botones “Crear” cuando `allowed === false`
- [ ] Unificar lógica en un helper/servicio de gating (evitar duplicar en cada componente)

**Verificación manual**

- [ ] Owner al límite de servicios: botón crear sigue activo hasta que API rechaza → **comportamiento actual**

---

## 4. Refresh tras checkout comercio

**Estado: ✅ Implementado en `Mi membresía`**

Flujo en `OwnerMembershipComponent`:

1. `POST business-memberships/subscribe-intents` → abre `checkoutUrl`
2. Poll `GET payment-intents/{id}` cada 3s
3. Si `status === 'approved'` → `load()` que incluye:
   - `GET business-memberships/me` ✅
   - También: `/me/limits`, `/me/usage`, `/me/features`, planes, facturas, pagos

**Limitación**

- El refresh **no es global**: dashboard owner (`AdminComponent`) no se invalida automáticamente; solo la página `/owner/membership` (o `/staff/membership` si aplica).

**Verificación manual**

- [ ] Checkout aprobado en otra pestaña → volver a Mi membresía → plan y uso actualizados
- [ ] Dashboard owner requiere navegar o “Reintentar” para ver uso nuevo

---

## 5. Intercepción `PLAN_LIMIT_REACHED` + CTA upgrade

**Estado: ⚠️ Parcial — mensaje en alerta, sin CTA navegable**

- `ApiErrorService.getPlanLimitMessage()` detecta `code === 'PLAN_LIMIT_REACHED'` y arma texto con:
  - feature legible, `current/limit`, “Mejora a {plan}…” o “Mejora tu plan…”
  - `src/app/core/admin-api/api-error.service.ts`
- Usado vía `getErrorMessage()` en la mayoría de componentes admin al manejar errores HTTP.

**No implementado**

- Botón/enlace “Ir a Mi membresía” (`/owner/membership`) en el toast o modal
- Redirect automático al detectar límite
- Banner persistente en módulos cuando usage ≥ 80% (solo existe en página membresía y texto genérico en dashboard)

**Verificación manual**

- [ ] Forzar 403 `PLAN_LIMIT_REACHED` al crear recurso → alerta con texto de upgrade
- [ ] Confirmar que **no** hay link clicable a upgrade en la alerta → **gap**

---

## Endpoints business — cobertura en front

| Endpoint | Usado en panel | Dónde |
|----------|----------------|-------|
| `GET business-memberships/me` | ✅ | membership, dashboard owner |
| `GET .../me/limits` | ✅ | membership, dashboard, club-list (negocios) |
| `GET .../me/usage` | ✅ | membership, dashboard |
| `GET .../me/features` | ⚠️ Solo display | membership (no gating) |
| `GET .../me/can-create` | ❌ | Solo definido en servicio |
| `GET .../me/can-use` | ❌ | Solo definido en servicio |
| `POST .../subscribe-intents` | ✅ | membership checkout |
| `PUT admin/membership-plans/{id}/features` | ✅ | memberships-admin |

---

## Prioridad sugerida (backlog front)

1. **Alta:** Servicio `BusinessMembershipContext` con cache de `me` + `features` + `usage`; filtrar menú owner.
2. **Alta:** Pre-check `can-create` en formularios de alta (servicios, productos, eventos, staff, ads…).
3. **Media:** CTA upgrade en errores `PLAN_LIMIT_REACHED` (alert con acción → `/owner/membership`).
4. **Media:** Tras checkout, emitir evento o invalidar contexto global para dashboard y límites de negocios.
5. **Baja:** Route guards por feature para deep-links directos a módulos no incluidos en el plan.

---

## Referencias

- Contrato pagos/membresía: `docs/PAYMENTS-API-CONTRACT.md` (§ business-memberships, `PLAN_LIMIT_REACHED`)
- Servicio HTTP: `src/app/core/admin-api/admin-memberships.service.ts`
- Modelos: `src/app/core/admin-api/admin-memberships.models.ts`
