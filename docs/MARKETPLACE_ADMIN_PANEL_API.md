# CIERVO Marketplace — Contrato Panel Administrativo (Comercio)

**Base URL prod:** `https://ciervo-backend-613568140358.southamerica-east1.run.app`  
**Alias:** `https://api.ciervo.club`  
**Fecha:** 2026-07-27 (v2 fidelización + QR)  
**Auth:** `Authorization: Bearer {token}` · policy `BusinessOrAdmin`  
**Envelope:** `{ status, value, msg }` · camelCase  
**Login panel:** `POST /api/auth/business/login`

---

## Changelog v2

| Cambio | Tipo |
|--------|------|
| Campos cashback/puntos/membresía/reserva en CRUD promo | Extensión |
| Stats QR / CIERVO ID / reservas / cashback entregado | Extensión dashboard |
| `GET .../marketplace/statistics` (+ alias merchant) | Nuevo |

---

## 1) CRUD promociones

Base: `/api/businesses/{businessId}/promotions`

| Método | Ruta | Permiso |
|--------|------|---------|
| POST | `/` | `promotions.create` |
| GET | `/` | view |
| GET | `/{id}` | view |
| PUT | `/{id}` | edit |
| DELETE | `/{id}` | edit |
| POST | `/{id}/quote` · `/payment-intent` | contenido destacado |

### Body create/update (completo v2)

```json
{
  "title": "Hamburguesa Premium",
  "description": "Incluye papas y bebida",
  "promotionType": "standard",
  "startsAt": "2026-08-01T09:00:00Z",
  "endsAt": "2026-08-31T22:00:00Z",
  "dayMode": "day",
  "city": "Bogotá",
  "isHighlighted": false,
  "isActive": true,
  "categoryId": 102,
  "subcategoryId": 12,
  "price": 12000,
  "offerPrice": 8500,
  "currency": "COP",
  "stock": 150,
  "hasDelivery": true,
  "hasCashback": true,
  "cashbackType": "percentage",
  "cashbackValue": 5,
  "pointsEnabled": true,
  "pointsAward": 120,
  "pointsMultiplier": 1,
  "membershipOnly": false,
  "premiumOnly": false,
  "firstPurchaseBonus": 50,
  "ciervoPayBonusPercent": 0,
  "reservationEnabled": true,
  "pickupEnabled": true,
  "conditions": "No acumulable con otras promos",
  "paymentMethods": ["CIERVO_PAY", "CARD", "CASH"],
  "benefitDays": ["fri", "sat"],
  "benefitHours": ["18:00-23:00"],
  "latitude": 4.711,
  "longitude": -74.072,
  "ctaType": "buy",
  "ctaValue": null
}
```

| Campo | Notas |
|-------|------|
| `cashbackType` | `percentage` (default) o `fixed` |
| `cashbackValue` | % o monto fijo |
| `pointsAward` | puntos base por unidad |
| `membershipOnly` / `premiumOnly` | exclusividad |
| `firstPurchaseBonus` | puntos extra 1ª compra en el comercio |
| `ciervoPayBonusPercent` | cashback extra si paga con CIERVO |
| `reservationEnabled` | habilita `/api/marketplace/reservation` |
| `paymentMethods` | array JSON persistido |

Respuesta también trae: `marketplaceStatus`, contadores analytics.

---

## 2) Ciclo de vida

| Método | Ruta |
|--------|------|
| POST | `.../promotions/{id}/schedule` `{ inicio, fin }` |
| PATCH | `.../promotions/{id}/pause` |
| PATCH | `.../promotions/{id}/activate` |
| GET | `.../promotions/{id}/analytics` |

---

## 3) Media

| Método | Ruta |
|--------|------|
| GET/POST/DELETE | `.../promotions/{id}/images` (máx 5) |
| POST/DELETE | `.../promotions/{id}/video` (1 video, 20s, 50MB, mp4/mov/webm) |
| GET | `.../promotions/{id}/media` |

Field multipart: `image` o `file` · `video` + opcional `durationSeconds`.

---

## 4) Dashboard y estadísticas

| Método | Ruta |
|--------|------|
| GET | `/api/businesses/{businessId}/marketplace/dashboard` |
| GET | `/api/businesses/{businessId}/marketplace/statistics` |
| GET | `/api/merchant/dashboard/statistics?businessId={id}` |

```json
{
  "ventas": 1250,
  "visualizaciones": 5400,
  "clics": 600,
  "promociones": 18,
  "cashback": 5,
  "favoritos": 80,
  "ordenes": 22,
  "escaneosQr": 310,
  "consultasCiervoId": 45,
  "reservas": 12,
  "pagos": 18,
  "cashbackEntregado": 420.5,
  "puntosOtorgados": 5400,
  "ticketPromedio": 56.8,
  "horariosPico": [{ "hour": 20, "visits": 44 }]
}
```

(`horariosPico` solo en `/statistics`)

---

## 5) Identidad pública del comercio (QR / CIERVO ID)

Tras la migración v2 cada `CLUB` tiene:

- `ciervoId` (ej. `CV000022`) — también se backfillea desde owner request
- `qrCode` (default `ciervo://business/{id}`)

La app escanea ese QR o el payload de sucursal (`BUSINESS_BRANCH.QR_PAYLOAD`) y carga el perfil marketplace.

En panel: mostrar/imprimir QR con `qrCode` o `ciervo://business/{businessId}`.

---

## 6) Flujo UI panel recomendado

1. Crear promo con precio + cashback/puntos + flags exclusividad/reserva.
2. Subir media (5 imgs + 1 video).
3. Si destacada → quote/payment-intent.
4. `activate` o `schedule`.
5. Monitorear analytics + statistics (QR scans, conversión, cashback entregado).

---

## 7) Visibilidad en app

Promo visible en feed si:

- no borrada · `isActive` · `isVisibleToClient` · `Approved`
- `marketplaceStatus == active`
- vigente (`startsAt`…`endsAt`)
- si `membershipOnly`/`premiumOnly`, el calculate-benefits / checkout validan elegibilidad

---

## 8) Alias merchant (opcional)

Los CRUD documentados como `/merchant/promotions` en el PDF se implementan en la ruta real del panel:

`/api/businesses/{businessId}/promotions`
