# Alineación panel Admin CIERVO (2026-08-20)

Revisión Cloud Run objetivo: posterior a `ciervo-backend-00220-zvv`.  
Base: `https://api.ciervo.club/api` · Envelope `{ status, value, msg, errorCode? }` · 4xx/5xx incluyen `correlationId`.

---

## P0 — Favoritos admin (`TAX_ID`)

**Ruta:** `GET /api/admin/favorite-businesses/stats`

Query params (todos opcionales):

| Param | Uso |
|-------|-----|
| `country` | `CLUB.COUNTRY` (texto, case-insensitive) |
| `city` | `CLUB.CITY` |
| `zone` | `CLUB.STATE` o fragmento de `ADDRESS` |
| `category` / `categoryId` | `CLUB.CATEGORY` (`FavoriteQuery.CategoryId`) |

Respuesta `200` + `status: true`:

```json
{
  "status": true,
  "value": {
    "totalFavorites": 12,
    "uniqueUsers": 8,
    "uniqueBusinesses": 5,
    "topBusinesses": [
      {
        "businessId": 2,
        "businessName": "QA Restaurante",
        "businessCiervoId": "CIERVO-…",
        "country": "Colombia",
        "city": "Bogota",
        "zone": "Cundinamarca",
        "favoriteCount": 4
      }
    ]
  }
}
```

Si la consulta falla: `status: false`, `errorCode: "FAVORITES_QUERY_ERROR"`, `msg` en español **sin** SQL.

Columna `BUSINESS_OWNER_REQUEST.TAX_ID` asegurada en prod (idempotente).

---

## P0 — Generación QR (superadmin)

### Universal

`POST /api/qr/generate`

Payload mínimo:

```json
{ "type": "Generic", "businessId": 2 }
```

Campos:

| Campo | Obligatorio |
|-------|-------------|
| `type` | Sí |
| `businessId` | Sí para SuperAdmin si no envía `ownerType`+`ownerId` |
| `ownerType` | No, si hay `businessId` (se infiere `"Business"`) |
| `ownerId` | No, se toma de `businessId` |
| `referenceId`, `amount`, `currency`, `payload`, `expiresAt` | Opcionales |

- SuperAdmin **sin** `businessId` ni `ownerType`: **403**  
  `{ "status": false, "errorCode": "QR_OWNER_ONLY", "msg": "Solo el dueño del comercio puede generar este QR. Inicia sesión como owner o selecciona un negocio activo." }`
- Owner/staff: igual, con su comercio.
- Validación ASP.NET: ya no sale `"The OwnerType field is required."` → `"El campo tipo de dueño (ownerType) es obligatorio."` + `errorCode: VALIDATION_FAILED`.

### QR de pago comercio

`POST /api/businesses/{businessId}/payment-qrs`  
SuperAdmin **sí puede** (policy `BusinessOrAdmin` + `CanManageBusinessStaff` true para admin). Body: `{ amount, currency, description?, expirationMinutes? }`.

---

## P1 — Nombres en listados

| Endpoint | Campos legibles |
|----------|-----------------|
| `GET /api/admin/financial-audit/logs` | `actorName` / `actorUserName`, `sourceUserName`, `targetUserName`, `businessName`, `businessCiervoId` |
| `GET /api/admin/wallet-movements` | alias de `financial-history/global`; `user.fullName`, `userName`, `userCiervoId` |
| `GET /api/admin/financial-history` | igual + `user` anidado |
| `GET /api/admin/chat/conversations` | `businessName`, `peerDisplayName`, `peerName`, `clientName`, `requesterName` (solo lectura; **no** hay POST mensajes admin) |
| `GET /api/admin/kids-qr/sessions` | `childName`, `childCiervoId`, `guardianName`, `businessName` |
| `GET /api/admin/kids-qr/approvals` | igual |
| `GET /api/admin/bookings` | paginado: `businessId`, `status`, `date`, `page`, `pageSize` → `items[].clientName`, `businessName` |
| `GET /api/admin/mercadopago/requests` | `requesterName`, `requesterCiervoCode`, `businessName` (ya poblados) |

---

## P1 — Estados

| Recurso | Contrato |
|---------|----------|
| MOVE conductor `statusName` | Enum inglés: `Draft`, `PendingReview`, `Approved`, `Rejected`, `Suspended`, `Blocked`. `status` numérico. **`statusLabel`** en español (`Aprobado`, `Pendiente`, …). |
| Cuenta liquidación delivery | `verificationStatus`: `Pending` \| `Approved` \| `Rejected` (Verified se serializa como **Approved**). `verificationStatusName`: Pendiente / Aprobado / Rechazado. |

---

## P2 — Mercado Pago fondos (ya en prod)

Ver `docs/ADMIN-MERCADOPAGO-FUNDS-API.md`. Sin `POST .../withdraw` (solo `canRequestWithdrawal`).

---

## Qué debe hacer el front admin

1. Favoritos: `GET /api/admin/favorite-businesses/stats?country=&city=&zone=&categoryId=` — no mostrar SQL; usar `msg` / `FAVORITES_QUERY_ERROR`.
2. QR generator SuperAdmin: enviar **`businessId`** (selector de comercio). Dejar de exigir `ownerType` en el form.
3. Tablas: preferir `businessName` / `fullName` / `childName` / `peerName` antes del fallback `#id`.
4. MOVE: mostrar `statusLabel` si existe; si no, mapear `Approved` → Aprobado.
5. Delivery settlement: `verificationStatus` = `Approved` (no `Verified`).
6. Chat: solo listado/detalle; no implementar envío SuperAdmin.
