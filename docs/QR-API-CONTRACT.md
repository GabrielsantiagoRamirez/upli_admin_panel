# QR API — Contrato frontend (Ciervo)

Base: `{apiUrl}/api`

## Catálogo

```http
GET /qr/types
Authorization: Bearer {token}
```

Devuelve tipos oficiales: `EventTicket`, `Booking`, `BusinessBenefit`, `Coupon`, `Generic`, etc.

## Resolver (scanner)

```http
POST /qr/resolve
Content-Type: application/json

{ "raw": "<texto escaneado o pegado>" }
```

**Anónimo** (el front admin puede enviar JWT igualmente). Respuesta incluye `channel` y endpoint recomendado:

| channel | Acción front |
|---------|--------------|
| `payment` | `GET /payments/qr/{token}` |
| `universal` | `POST /qr/validate` → `POST /qr/redeem` |
| `booking_code` | `GET /bookings/by-code/{code}` |
| `ticket_code` | Flujo tickets evento |
| `gift_card_code` | Flujo gift cards |

## Generar

```http
POST /qr/generate
Authorization: Bearer {token}
```

Body ejemplo:

```json
{
  "type": "Generic",
  "referenceId": "123",
  "businessId": 45,
  "expiresAt": null
}
```

## Respuesta estándar (generate y recursos que auto-generan QR)

| Campo | Descripción |
|-------|-------------|
| `qrId` | ID interno |
| `token` | Token raw |
| `qrPayload` | URI `ciervo://qr/{token}` — **usar para imagen QR** |
| `payload` | JSON parseado (metadata) |
| `publicCode` | Código legible (reservas, etc.) |
| `status` | Estado |
| `expiresAt` | Expiración |
| `preventDoubleUse` | Si false, redeem no invalida (beneficios repetibles) |

**No hay `imageUrl`:** el front genera PNG/SVG con `qrPayload` + librería `qrcode`.

## Validar / redimir (universal)

```http
POST /qr/validate
POST /qr/redeem
```

Aceptan `ciervo://qr/...` o token crudo. Body flexible:

```json
{ "raw": "...", "token": "...", "qrCode": "..." }
```

- Reservas: `redeem` marca booking como `Attended`.
- Beneficios con `preventDoubleUse: false`: solo validación repetible.

## QR automático al crear recursos

| Recurso | Endpoint crear | Campos QR en respuesta |
|---------|----------------|------------------------|
| Ticket evento | `POST /events/{id}/tickets` | `qrId`, `qrToken`, `qrPayload` |
| Reserva | `POST /businesses/{id}/bookings` o reservations | `qrId`, `qrToken`, `qrPayload`, `publicCode` |
| Cupón | `POST /coupons` | `qrId`, `qrToken`, `qrPayload` |
| Beneficio | benefits/public | `qrId`, `qrToken`, `qrPayload` |

## Flujos separados (no unificados)

| Flujo | Endpoint |
|-------|----------|
| Pago comercio (mostrador) | `POST /businesses/{id}/payment-qrs` → payload `ciervo://pay/qr/...` |
| Gift cards | Código `GC-` + PIN (sin QR universal por defecto) |

## Auditoría admin

```http
GET /admin/qr/scans?page=&pageSize=&businessCiervoId=&userCiervoId=&dateFrom=&dateTo=
GET /businesses/{id}/qr-scans
GET /staff/qr-scans/me
```

## Flujo scanner recomendado (front)

1. Escanear o pegar texto → `POST /qr/resolve { raw }`
2. Según `channel`, enrutar al endpoint indicado
3. Mostrar resultado + opción redimir si aplica
4. Registrar en historial (`admin/qr/scans` para SuperAdmin)
