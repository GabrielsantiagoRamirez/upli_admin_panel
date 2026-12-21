# CIERVO MOVE — Guía de adaptación para el panel de administración

> Documento de traspaso técnico para el frontend del **panel admin**. Cubre la gestión de tarifas,
> la revisión de conductores/vehículos/documentos y la operación del módulo **CIERVO MOVE**.
> Todos los endpoints admin requieren un JWT con rol Admin (policy `AdminOnly`:
> claim de rol `3` o `accountKind = PlatformAdmin`) y `Authorization: Bearer <token>`.

## 1. Envelope y convenciones
- Respuestas `{ status, value, msg, errorCode }`. Listados admin devuelven `PagedResponse<T>`:
  `{ page, pageSize, total, totalPages, items }`.
- Importes enteros en moneda local (COP/CLP). Porcentajes como decimales (0.09 = 9%).

## 2. Gestión de TARIFAS

### 2.1 Listar configuraciones
`GET /api/v1/admin/move/fares?countryCode=CO` → `List<MoveFareConfigDto>` (incluye `bands`).

### 2.2 Crear / actualizar (upsert)
`POST /api/v1/admin/move/fares`
```json
{
  "countryCode": "CO", "city": null, "vehicleCategory": 2, "currency": "COP",
  "baseFare": 3000, "waitMinuteRate": 100, "airportSurcharge": 0,
  "nightSurchargePct": 0.15, "rainSurchargePct": 0.10,
  "highDemandMinPct": 0.10, "highDemandMaxPct": 0.40,
  "commissionPct": 0.09, "cashbackPct": 0.03,
  "minOfferPct": -0.20, "maxOfferPct": 0.30,
  "maxCounterOffers": 3, "responseSeconds": 20, "requestExpirySeconds": 120,
  "roundingUnit": 50, "isActive": true,
  "bands": [
    { "fromKm": 0, "toKm": 5, "perKm": 1300 },
    { "fromKm": 5, "toKm": 15, "perKm": 1200 },
    { "fromKm": 15, "toKm": null, "perKm": 1100 }
  ]
}
```
- El upsert resuelve por `(countryCode, city, vehicleCategory)`. Reemplaza las bandas.
- Al guardar, cada viaje futuro toma una **instantánea** de la config (los históricos no cambian).
- Campos clave para la operación:
  - `commissionPct`: comisión de la plataforma (se descuenta del neto del conductor).
  - `cashbackPct`: cashback al pasajero (se acredita en su wallet al finalizar).
  - `minOfferPct/maxOfferPct`: rango de negociación relativo a la tarifa sugerida.
  - `roundingUnit`: redondeo del precio final (p. ej. 50).

### 2.3 Activar / desactivar
`PATCH /api/v1/admin/move/fares/{id}/active` con `{ "isActive": true|false }`.

### 2.4 UI sugerida (tarifas)
- Tabla por país/ciudad/categoría con toggle de activo.
- Editor de bandas de distancia (validar que sean contiguas y crecientes).
- Vista previa: llama a `POST /api/v1/move/fare/calculate` para simular una tarifa con la config vigente.

## 3. Revisión de CONDUCTORES

### 3.1 Listado con filtros
`GET /api/v1/admin/move/drivers?status=PendingReview&countryCode=CO&city=Bogota&page=1&pageSize=30`
→ `PagedResponse<MoveDriverProfileDto>` (incluye `vehicles` y `documents` con sus estados).
- `status`: `PendingReview | Approved | Rejected | Suspended | Blocked`.

### 3.2 Detalle
`GET /api/v1/admin/move/drivers/{driverId}` → `MoveDriverProfileDto`.

### 3.3 Acciones sobre el conductor
`POST /api/v1/admin/move/drivers/{driverId}/review`
```json
{ "action": "approve", "reason": "Documentos OK" }
```
- `action`: `approve | reject | suspend | block | reactivate`.
- `approve`/`reactivate` marcan `Approved` (registran admin y fecha). `reject/suspend/block` ponen el
  motivo y fuerzan `isOnline=false`.

### 3.4 Revisión de documentos y vehículos
- Documento: `POST /api/v1/admin/move/drivers/documents/{documentId}/review` → `{ action: "approve"|"reject", notes }`.
- Vehículo: `POST /api/v1/admin/move/drivers/vehicles/{vehicleId}/review` → `{ action: "approve"|"reject", notes }`.
  - Aprobar un vehículo lo pone `Active` (requisito para que el conductor se ponga en línea).

### 3.5 UI sugerida (onboarding)
- Bandeja "Pendientes de revisión" con contadores por país.
- Ficha del conductor: datos, lista de documentos (con visor del `fileUrl` y estado), vehículos.
- Botones de aprobar/rechazar por ítem + acción global sobre el conductor.
- Un conductor solo puede operar cuando: perfil `Approved` **y** al menos un vehículo `Active`.

## 4. Modelo de datos (resumen para la UI)

`MoveDriverProfileDto`: `id, publicId, userId, fullName, phone, countryCode, city, status, statusName,
statusReason, ratingAvg, ratingCount, tripsCompleted, isOnline, currentLat, currentLng,
locationUpdatedAt, vehicles[], documents[]`.

`MoveVehicleDto`: `id, category, categoryName, plate, brand, model, year, color, seats, status, statusName, isDefault`.

`MoveDocumentDto`: `id, documentType, documentTypeName, fileUrl, documentNumber, status, statusName, reviewNotes, expiresAt`.

`MoveTripDto` (para dashboards/soporte): incluye `publicCode, status/statusName, paymentStatus,
suggestedFare/agreedFare/finalFare, commissionAmount, driverNet, cashbackAmount, pointsAwarded,
origin/dest, driverName, vehiclePlate, timestamps, offers[]`.

Enums (valores enteros):
- `MoveDriverStatus`: PendingReview=1, Approved=2, Rejected=3, Suspended=4, Blocked=5.
- `MoveVehicleStatus`: PendingReview=1, Active=2, Rejected=3, Inactive=4.
- `MoveDocumentStatus`: Pending=1, Approved=2, Rejected=3, Expired=4.
- `MoveDocumentType`: DriverLicense=1, NationalId=2, VehicleRegistration=3, Insurance=4, CriminalRecord=5, ProfilePhoto=6, VehiclePhoto=7, Other=99.
- `MoveTripStatus` / `MovePaymentStatus` / `MovePaymentMethod` / `MoveVehicleCategory`: ver guía Flutter.

## 5. Observabilidad / soporte (sugerido)
- Para soporte de un viaje puntual, el admin puede consultar el detalle usando los endpoints de viaje
  (el rol Admin puede ver cualquier viaje vía `GET /api/v1/move/trips/{id}` — la autorización de
  visualización permite Admin).
- La liquidación de cada viaje queda en `commissionAmount`, `driverNet`, `cashbackAmount` del `MoveTripDto`
  y en las `WALLET_TRANSACTION` con `referenceType` = `MoveTripPayment` / `MoveTripPayout` / `MoveTripCashback`.

## 6. Índice de endpoints admin MOVE
| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/v1/admin/move/fares` | Listar tarifas |
| POST | `/api/v1/admin/move/fares` | Upsert tarifa + bandas |
| PATCH | `/api/v1/admin/move/fares/{id}/active` | Activar/desactivar |
| GET | `/api/v1/admin/move/drivers` | Listar conductores (filtros + paginación) |
| GET | `/api/v1/admin/move/drivers/{id}` | Detalle conductor |
| POST | `/api/v1/admin/move/drivers/{id}/review` | Aprobar/rechazar/suspender/bloquear |
| POST | `/api/v1/admin/move/drivers/documents/{id}/review` | Revisar documento |
| POST | `/api/v1/admin/move/drivers/vehicles/{id}/review` | Revisar vehículo |
