# Panel Admin — Mercado Pago Fondos y Solicitudes

**Base URL prod:** `https://api.ciervo.club`  
**Auth:** `Authorization: Bearer {token}` · envelope `{ status, value, msg }`  
**Fecha:** 2026-08-19

---

## Contexto importante

Hoy CIERVO usa **cuenta Mercado Pago de plataforma por país** (CO / CL). Los cobros MP de comercio (QR MP, delivery MP, etc.) pasan por esa cuenta.

Por eso:

| Vista | Qué muestra |
|-------|-------------|
| **Comercio** `/mercadopago/funds` | Fondos **atribuidos al comercio** en ledger CIERVO (`PaymentIntent` MP − comisión). |
| **Superadmin summary** | Totales por país/estado + saldo **live** de cuenta MP plataforma (si API responde). |

No hay OAuth MP por comercio todavía; el comercio ve **sus** cobros MP registrados en CIERVO, no el login MP del dueño.

---

## 1) Comercio — fondos MP propios

```http
GET /api/businesses/{businessId}/mercadopago/funds
Authorization: Bearer {businessToken}
Policy: BusinessOrAdmin + permiso payments.view
```

**Respuesta:**
```json
{
  "status": true,
  "value": {
    "businessId": 10,
    "businessName": "Cafe Test",
    "countryCode": "CO",
    "currency": "COP",
    "availableBalance": 850000,
    "pendingBalance": 120000,
    "totalGrossSucceeded": 900000,
    "totalCommission": 50000,
    "minimumWithdrawalAmount": 10000,
    "canRequestWithdrawal": true,
    "succeededCount": 12,
    "pendingCount": 2,
    "lastSyncAt": "2026-08-19T21:00:00Z",
    "source": "ciervo_ledger"
  }
}
```

### Campos UI

| Campo | Uso en panel |
|-------|----------------|
| `countryCode` / `currency` | País del comercio |
| `availableBalance` | Neto disponible (cobros MP exitosos − comisión Ciervo) |
| `pendingBalance` | Cobros MP en pending/processing |
| `canRequestWithdrawal` | Habilitar botón retiro si `availableBalance >= minimumWithdrawalAmount` |
| `lastSyncAt` | “Última actualización” |
| `source` | Mostrar tooltip: “Calculado desde movimientos CIERVO” |

### Endpoints relacionados (ya existían)

| Ruta | Notas |
|------|-------|
| `GET /api/businesses/{id}/payments` | Detalle intent MP con `countryCode`, `providerPaymentId` |
| `GET /api/businesses/{id}/payments/summary` | Totales pagos |
| `GET /api/businesses/{id}/wallet` | Wallet interno CIERVO (todos los medios, no solo MP) |

---

## 2) Superadmin — listado de solicitudes MP

```http
GET /api/admin/mercadopago/requests?page=1&pageSize=20&countryCode=CO&status=succeeded&businessId=10
Authorization: Bearer {adminToken}
Policy: AdminOnly
```

**Cada item:**
```json
{
  "paymentIntentId": 456,
  "businessId": 10,
  "businessName": "Cafe Test",
  "countryCode": "CO",
  "requesterUserId": 123,
  "requesterName": "Gabriel Perez",
  "requesterCiervoCode": "CIERVO-81935499",
  "requesterUsername": "gabriel",
  "amount": 25000,
  "currency": "COP",
  "status": "succeeded",
  "mpPaymentId": "1234567890",
  "type": "delivery",
  "createdAt": "2026-08-19T20:00:00Z",
  "paidAt": "2026-08-19T20:01:00Z"
}
```

**Filtros query:** `page`, `pageSize`, `businessId`, `countryCode`, `status`, `from`, `to`

**Status values:** `pending`, `processing`, `requires_external_action`, `succeeded`, `failed`, `cancelled`, `expired`

### Equivalente legacy (sigue válido)

`GET /api/admin/payments?providerCode=2` — lista intents MP sin enriquecer requester igual.

---

## 3) Superadmin — resumen

```http
GET /api/admin/mercadopago/summary?from=2026-08-01&to=2026-08-31
Authorization: Bearer {adminToken}
```

**Respuesta:**
```json
{
  "status": true,
  "value": {
    "generatedAt": "2026-08-19T21:00:00Z",
    "totalGrossSucceeded": 5000000,
    "totalCommission": 250000,
    "totalNetToBusinesses": 4750000,
    "totalPending": 300000,
    "totalRequests": 120,
    "byCountry": [
      {
        "countryCode": "CO",
        "currency": "COP",
        "requestCount": 100,
        "succeededCount": 80,
        "grossSucceeded": 4000000,
        "commission": 200000,
        "netToBusinesses": 3800000,
        "pending": 200000
      },
      {
        "countryCode": "CL",
        "currency": "CLP",
        "requestCount": 20,
        "succeededCount": 15,
        "grossSucceeded": 1000000,
        "commission": 50000,
        "netToBusinesses": 950000,
        "pending": 100000
      }
    ],
    "byStatus": [
      { "status": "succeeded", "count": 95, "amount": 5000000 },
      { "status": "pending", "count": 10, "amount": 150000 }
    ],
    "platformBalances": [
      {
        "countryCode": "CO",
        "currency": "COP",
        "availableBalance": 1200000,
        "unavailableBalance": 50000,
        "lastSyncAt": "2026-08-19T21:00:00Z",
        "liveFromProvider": true,
        "providerError": null
      }
    ]
  }
}
```

`platformBalances` consulta API MP (`/users/me/mercadopago_account/balance`) con token de plataforma por país. Si falla, `liveFromProvider=false` y `providerError` con motivo.

---

## Checklist UI panel comercio

- [ ] Tarjeta “Fondos Mercado Pago” con país + moneda
- [ ] Disponible / Pendiente / Comisión
- [ ] Badge `canRequestWithdrawal`
- [ ] Tabla solicitudes → usar `GET /api/businesses/{id}/payments?providerCode=2`
- [ ] Tooltip: fondos calculados en CIERVO (no saldo MP OAuth del comercio)

## Checklist UI superadmin

- [ ] Dashboard resumen → `GET /api/admin/mercadopago/summary`
- [ ] Tabla solicitudes → `GET /api/admin/mercadopago/requests`
- [ ] Filtros país / comercio / estado / fechas
- [ ] Columnas: comercio, país, solicitante, monto, estado, mpPaymentId

---

## Pendiente futuro (no bloquea UI actual)

- Retiros MP persistidos (hoy `POST .../wallet/transfers` solo encola mock)
- OAuth MP por comercio (marketplace split)
- Saldo MP live por comercio individual
