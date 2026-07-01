# Panel comercio — implementación membresía y publicación paga

> Copia de referencia del prompt de backend (`Back/Ciervo-backend/docs/ADMIN-FULL-IMPLEMENTATION-PROMPT.md`).  
> Backend: `https://ciervo-backend-613568140358.southamerica-east1.run.app`

## Dos capas (no confundir)

### A) Membresía mensual del comercio

| Endpoint | Uso en panel |
|----------|----------------|
| `GET /api/business-memberships/me` | Plan activo, estado |
| `GET .../me/features` | Módulos incluidos → menú owner/staff |
| `GET .../me/limits` | Límites técnicos del plan |
| `GET .../me/usage` | Consumo (`usage.resources` con current/limit/remaining/isBlocked) |
| `GET .../me/can-create?resource=` | Habilitar/deshabilitar botones Crear |
| `GET .../me/can-use?feature=` | Acciones por feature |
| `POST .../subscribe-intents` | Checkout plan business |

**Error:** `403 PLAN_LIMIT_REACHED` → diálogo con CTA **Ver planes** → `/owner/membership`.

**Regla:** no hardcodear límites por plan en el front; todo viene del backend.

### B) Pagos por publicación (aunque el plan incluya el módulo)

Ads, promociones destacadas y bonos de pago → flujo **quote + payment-intent + Mercado Pago**.

Ver: `docs/PAID-CONTENT-AUTO-PUBLISH-API-CONTRACT.md` (cuando exista en el repo).

---

## Prioridades implementadas en el front

1. **`BusinessMembershipContextService`** — carga global en login, refresh post-checkout, evento `ciervo-membership-refreshed`.
2. **`AdminApiErrorHandler`** + alerta con botón **Ver planes** en `PLAN_LIMIT_REACHED`.
3. **Menú owner/staff** filtrado por `/me/features` (`featureKey` en `admin-layout`).
4. **`canCreateForStaff(resource, permisoStaff)`** en servicios, eventos, productos, promos, descuentos, ads, bonos, reservas, staff, negocios.
5. **Dashboard owner** — barras `usage.resources` (current / limit / remaining).
6. **Mi membresía** — secciones separadas: *Incluido en plan* vs *Pagas al publicar*.

## Archivos clave

| Archivo | Rol |
|---------|-----|
| `src/app/core/admin-api/business-membership-context.service.ts` | Estado global membresía |
| `src/app/core/admin-api/business-membership.util.ts` | Parseo features/usage, recursos can-create |
| `src/app/core/admin-api/admin-api-error.handler.ts` | CTA upgrade en errores |
| `docs/ADMIN-MEMBERSHIP-GATING-CHECKLIST.md` | Checklist de verificación |

## SuperAdmin (sin cambios requeridos)

- `PUT /api/admin/membership-plans/{id}/features` — `memberships-admin.component`
- `PUT .../limits`, override/trial de owners

## Verificación manual

1. Login owner → Network: `me`, `features`, `limits`, `usage`, varios `can-create`.
2. Plan sin `ads` → menú sin Ads.
3. Límite de servicios → botón Crear deshabilitado; API 403 muestra **Ver planes**.
4. Checkout membresía aprobado → dashboard y menú actualizados sin recargar página completa.
5. Mi membresía muestra dos bloques (plan vs publicación paga).
