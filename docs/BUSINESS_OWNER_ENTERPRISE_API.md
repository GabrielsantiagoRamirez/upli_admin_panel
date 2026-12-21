# Business Owner Enterprise API — Front Administrativo (P0 + P1 + P2)

**Base URL prod:** `https://ciervo-backend-613568140358.southamerica-east1.run.app`  
**Alias:** `https://api.ciervo.club`  
**Fecha:** 2026-07-27  
**Auth:** `Authorization: Bearer {token}` · envelope `{ status, value, msg }` · camelCase  
**Policy:** `BusinessOrAdmin` (owner/staff del comercio) salvo donde se indique.

---

## Changelog

| Cambio | Tipo |
|--------|------|
| P0 enabled-modules / dashboard / perfil / media / staff-roles | Ya en prod |
| Branches enterprise: dashboard, reports, inventory, cash-registers, qr/regenerate, pins, DELETE | **Nuevo P1** |
| Staff tipado: `businessStaffRole` + `branchId` en admin staff | **Extensión P1** |
| Pedidos unificados: `/orders-unified` (+ alias `/commerce-orders`) | **Nuevo P1** |
| Delivery: `/delivery/couriers`, `/delivery/metrics` | **Nuevo P1** |
| Bookings: calendar, tables, capacity, remind, check-in/out, waitlist | **Nuevo P1** |
| Wallet business, loyalty, CRM, chat advanced, ads ROI, marketplace, reports, settings, security, support, automations/insights | **Nuevo P2** |
| Migración `20260727030000_BusinessEnterprisePanelP1P2` | **Aplicada en prod** |

**Breaking:** ninguno. `/api/businesses/{id}/orders` sigue siendo delivery-only (legacy). Usar `/orders-unified` para multi-canal.

---

## P0 (resumen — ya documentado)

- `GET /api/businesses/{id}/enabled-modules`
- Enrich `GET|PUT /api/businesses/{id}`
- Dashboard `GET /api/dashboard/summary` extendido
- Media aliases, staff-roles, staff-permissions-catalog, subcategories

Ver secciones 1–3 del doc histórico P0 (mismo archivo / secciones anteriores).

---

## P1 — Operación

### 4) Sucursales enterprise

```http
DELETE /api/businesses/{id}/branches/{branchId}
GET    /api/businesses/{id}/branches/{branchId}/dashboard
GET    /api/businesses/{id}/branches/{branchId}/reports?from=&to=&type=
GET|PUT /api/businesses/{id}/branches/{branchId}/inventory
GET|POST /api/businesses/{id}/branches/{branchId}/cash-registers
POST   /api/businesses/{id}/branches/{branchId}/qr/regenerate
POST   /api/businesses/{id}/branches/{branchId}/pins
```

`POST|PUT .../branches` acepta campos nuevos opcionales:

```json
{
  "name": "Sede Norte",
  "address": "...",
  "phone": "...",
  "latitude": -33.4,
  "longitude": -70.6,
  "isActive": true,
  "adminStaffUserId": 55,
  "scheduleJson": {},
  "hasDelivery": true,
  "status": "active",
  "cashRegisterEnabled": true,
  "inventoryEnabled": true,
  "independentReports": true
}
```

Inventory PUT:

```json
{ "items": [{ "sku": "A1", "name": "Producto", "qty": 10 }] }
```

Cash register POST:

```json
{ "name": "Caja 1", "openingBalance": 0, "currency": "CLP" }
```

Pins POST responde `{ pinId, pinCode, label }` (mostrar `pinCode` una sola vez).

### 5) Staff tipado

Ya existen:

- `GET /api/businesses/{id}/staff-roles`
- `GET /api/businesses/staff-permissions-catalog`
- `POST|PUT /api/admin/businesses/{id}/staff`

Payload staff (nuevos campos):

```json
{
  "email": "cajero@negocio.com",
  "fullName": "Ana Caja",
  "businessStaffRole": 4,
  "branchId": 1,
  "permissions": ["payments.view", "qr.scan"]
}
```

Roles: `1=GeneralAdmin`, `2=Manager`, `3=Supervisor`, `4=Cashier`.

### 6) Pedidos unificados

```http
GET /api/businesses/{id}/orders-unified?channel=&status=&from=&to=&page=&pageSize=
GET /api/businesses/{id}/commerce-orders   # alias
GET /api/businesses/{id}/orders-unified/{orderKey}
PUT /api/businesses/{id}/orders-unified/{orderKey}/status
```

`orderKey`: `delivery:{id}` | `booking:{id}`  
`channel`: `delivery` | `booking` | vacío = ambos  
`status` body: `{ "status": "confirmed", "note": "..." }`

**Importante:** `GET .../orders` legacy = solo delivery. No romper apps actuales.

### 7) Delivery ops

```http
GET /api/businesses/{id}/delivery/couriers
GET /api/businesses/{id}/delivery/metrics
```

Metrics value:

```json
{
  "businessId": 22,
  "inProgress": 3,
  "cancellationsMonth": 1,
  "averageDeliveryMinutes": 34.5,
  "pendingSettlements": 2,
  "ordersMonth": 40
}
```

Rutas delivery-orders existentes se mantienen.

### 8) Reservas avanzadas

```http
GET  /api/businesses/{id}/bookings/calendar?from=&to=
GET|POST /api/businesses/{id}/tables
GET|PUT  /api/businesses/{id}/capacity
POST /api/businesses/{id}/bookings/{bookingId}/remind
POST /api/businesses/{id}/bookings/{bookingId}/check-in
POST /api/businesses/{id}/bookings/{bookingId}/check-out
GET|POST /api/businesses/{id}/waitlist
```

Confirm/reject/cancel/attend ya existían.

Tables POST: `{ "name": "Mesa 1", "capacity": 4, "status": "available" }`  
Capacity PUT: `{ "maxCovers": 50, "maxConcurrent": 20, "payload": {} }`  
Waitlist POST: `{ "name": "Juan", "phone": "...", "partySize": 2 }`

---

## P2 — Diferenciadores

### 9) Wallet empresarial

```http
GET  /api/businesses/{id}/wallet
GET  /api/businesses/{id}/wallet/movements?from=&to=
GET  /api/businesses/{id}/wallet/holds
POST /api/businesses/{id}/wallet/transfers
GET  /api/businesses/{id}/wallet/settlements
GET  /api/businesses/{id}/wallet/refunds
GET  /api/businesses/{id}/payment-methods
```

Wallet resumen:

```json
{ "businessId": 22, "currency": "CLP", "balance": 150000, "holds": 0, "generatedAt": "..." }
```

Transfers: cola lógica (idempotencyKey recomendado). No mueve fondos bancarios reales aún.

### 10) Loyalty

```http
GET|PUT /api/businesses/{id}/loyalty/settings
GET|POST /api/businesses/{id}/loyalty/campaigns
GET|POST /api/businesses/{id}/loyalty/coupons
GET|POST /api/businesses/{id}/loyalty/missions
GET|POST /api/businesses/{id}/loyalty/referral-program
GET /api/businesses/{id}/loyalty/history
```

Settings:

```json
{
  "pointsEnabled": true,
  "pointsPerCurrencyUnit": 1,
  "cashbackPercent": 2.5,
  "tiers": [{ "code": "silver", "minPoints": 0 }],
  "doublePointsWindows": [{ "weekday": 5, "from": "18:00", "to": "22:00" }]
}
```

Items POST: `{ "payload": { ... }, "isActive": true }`

### 11) CRM

```http
GET /api/businesses/{id}/customers?q=&segment=&vip=&page=
GET /api/businesses/{id}/customers/{customerId}
GET /api/businesses/{id}/customers/{customerId}/timeline
```

Timeline tipos: `booking`, `delivery`, `payment`.

### 12) Chat comercial

```http
GET|POST /api/businesses/{id}/chat/quick-replies
GET|POST /api/businesses/{id}/chat/tags
GET|POST /api/businesses/{id}/chat/automations
```

Body: `{ "payload": { "text": "Hola, ¿en qué te ayudo?" }, "isActive": true }`

### 13) Ads ROI

```http
GET /api/businesses/{id}/ads/campaigns/{campaignId}/results
```

```json
{
  "campaignId": 1,
  "spend": 10000,
  "impressions": 1200,
  "clicks": 60,
  "conversions": 12,
  "roi": 1.2,
  "currency": "CLP",
  "breakdown": { "age": [], "sex": [], "location": [], "interest": [], "hour": [] }
}
```

### 14) Marketplace

```http
GET|POST /api/businesses/{id}/marketplace/listings
```

```json
{
  "listingType": "product",
  "ownerType": "BusinessProduct",
  "ownerId": 10,
  "title": "Kit ferretería",
  "status": "draft",
  "payload": {}
}
```

### 15) Reportes

```http
GET /api/businesses/{id}/reports/{type}?from=&to=&format=json|csv
```

`type`: sales, customers, products, inventory, bookings, delivery, wallet, payments, promotions, marketing, staff, finance

### 16) Settings

```http
GET|PUT /api/businesses/{id}/settings
```

PUT: `{ "settings": { "currency": "CLP", "language": "es", "taxes": {}, "tips": {}, "delivery": {}, "notifications": {}, "integrations": {} } }`

### 17) Seguridad

```http
POST /api/businesses/security/2fa/enable   # body: { "businessId": 22 }
POST /api/businesses/security/2fa/verify   # body: { "businessId": 22, "code": "123456" }
GET  /api/businesses/{id}/audit-logs
GET  /api/businesses/{id}/sessions
POST /api/businesses/{id}/sessions/revoke  # { "sessionId": 1 }
GET|PUT /api/businesses/{id}/ip-allowlist  # { "ips": ["1.2.3.4"] }
```

### 18) Soporte / sistema / help

```http
GET|POST /api/businesses/{id}/support/tickets
GET /api/system/status          # AllowAnonymous
GET /api/help/articles?module=  # AllowAnonymous
```

### 19) Automations + insights

```http
GET|POST /api/businesses/{id}/automations
GET /api/businesses/{id}/insights/predictions
GET /api/businesses/{id}/insights/recommendations
```

Automation POST:

```json
{
  "name": "Recordatorio reserva",
  "triggerKey": "booking.created",
  "actionKey": "notify.client",
  "isActive": true,
  "payload": {}
}
```

---

## Matriz role → default permissions

| Role | Code | Defaults |
|------|------|----------|
| 1 | GeneralAdmin | Todo el catálogo staff |
| 2 | Manager | Todo excepto ownership.* / billing |
| 3 | Supervisor | Operación + staff.view |
| 4 | Cashier | payments.*, qr.scan/validate/redeem, orders.view/update |

---

## Checklist Angular (P1/P2)

- [x] Menú: seguir usando enabled-modules (P0)
- [x] Sucursales: dashboard/inventory/caja/QR/PIN
- [x] Hub pedidos: migrar a `/orders-unified` (no `/orders`)
- [x] Delivery metrics widget
- [x] Bookings calendar + mesas + waitlist
- [x] Wallet business panel
- [x] Loyalty settings form
- [x] CRM customers + timeline
- [x] Chat quick-replies/tags
- [x] Ads results ROI
- [x] Reports export CSV
- [x] Settings + 2FA + IP allowlist
- [x] Insights recommendations

Ruta Angular: `/owner/businesses/:businessId/enterprise` (panel tabulado P1/P2).
Staff: `businessStaffRole` + `branchId` en formulario.

---

## Tests / prod

- Build WebApi: **OK**
- Migración prod `20260727030000_BusinessEnterprisePanelP1P2`: **Applied** (tablas + columnas branch/manage/club)
- Deploy Cloud Run: revisión **`ciervo-backend-00188-ttb`** — 100% tráfico
- Smoke prod (owner `sebastian.guerrero2020@gmail.com`, businessId `22`):

| Check | Resultado |
|-------|-----------|
| `GET /api/system/status` | operational |
| `GET .../enabled-modules` | OK |
| `GET .../orders-unified` | OK |
| `GET .../delivery/metrics` | OK |
| `GET .../wallet` | OK |
| `GET .../customers` | OK |
| `GET .../loyalty/settings` | OK |
| `GET .../insights/recommendations` | OK |
| `GET .../settings` | OK |
| `GET /api/help/articles` | OK |

**Deploy:** siempre secrets completos (`scripts/prod-cloudrun-deploy.ps1`).
