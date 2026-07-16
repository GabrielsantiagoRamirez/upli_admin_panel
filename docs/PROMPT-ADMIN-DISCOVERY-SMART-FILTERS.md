# Prompt — Front administrativo: discovery día/noche/24h + amenities

## Contexto

El backend CIERVO ya expone discovery inteligente. Hay que actualizar el **front administrativo / portal de negocios** para que el dueño y el admin puedan configurar categorías nuevas y amenities, y para que el admin pueda validar/filtrar comercios.

Documento de contrato: `docs/DISCOVERY-SMART-FILTERS.md` en el repo backend.

## Objetivos

1. Ampliar el selector de **categoría** con el catálogo completo (`GET /api/business-categories`).
2. Mostrar `experienceBucket` (día / noche / 24h) como badge informativo junto a la categoría.
3. Permitir editar amenities del comercio en crear/editar negocio.
4. En listados admin, permitir filtrar por amenities y `experienceMode` si el listado admin lo reutiliza; como mínimo mostrar columnas de amenities en detalle.

## Campos a agregar en formulario de negocio (create/update)

Body de `POST /api/businesses` y `PUT /api/businesses/{id}`:

```ts
{
  // ...campos existentes...
  category: number; // ids 1, 101–144
  open24Hours: boolean;
  acceptsCiervoPayments: boolean; // default true
  hasDelivery: boolean;
  requiresReservation: boolean;
  isFamilyFriendly: boolean;
  isPetFriendly: boolean;
  isAccessible: boolean;
  hasParking: boolean;
  scheduleJson: /* existente */;
}
```

### UX sugerida

Sección **"Disponibilidad y atributos"** debajo del horario:

- Toggle **Abierto 24 horas** → si se activa, sugerir/auto-rellenar horario 00:00–00:00 o marcar visualmente que el horario parcial se ignora para discovery 24h.
- Toggle **Acepta pagos CIERVO** (default ON).
- Toggle **Tiene delivery**.
- Toggle **Requiere / ofrece reserva**.
- Toggle **Apto familias**.
- Toggle **Pet friendly**.
- Toggle **Accesible**.
- Toggle **Estacionamiento**.

En el selector de categoría, agrupar por bucket:

- 🌞 Día
- 🌙 Noche
- 🌞🌙 24 horas

Fuente: `GET /api/business-categories` → cada item trae `id`, `code`, `name`, `active`, `experienceBucket`.

## Detalle / ficha del comercio (admin)

Mostrar chips de amenities leídos del `GET /api/businesses/{id}` / public-detail.

## Validaciones

- Si `open24Hours=true`, no exigir validaciones rígidas de franjas day/night en UI (el backend igual acepta).
- Categoría debe ser un id activo del catálogo.
- Mantener flujo de aprobación existente (update de negocio no-admin → pending).

## Fuera de alcance

- No redesign completo del wizard.
- No cambiar flujos de pagos/delivery internos; solo flags de discovery.

## Criterios de aceptación

- [x] Formulario create/edit guarda y rehidrata los 8 booleans.
- [x] Categorías nuevas (cafeterías, pubs, hospitales, etc.) aparecen en el select.
- [x] Badge de bucket visible.
- [x] Detalle admin muestra amenities.
- [x] Sin regresiones en create/update existente.
