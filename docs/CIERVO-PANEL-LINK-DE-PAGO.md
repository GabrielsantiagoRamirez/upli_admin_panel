# Motor de pago — Panel administrativo Ciervo

**Audiencia:** panel web Ciervo (Angular / admin)  
**Fecha:** 2026-08-23  
**Base:** `https://api.ciervo.club`  
**Envelope:** `{ status, value, msg, errorCode }` · camelCase · Bearer

## Colores (obligatorio)

El panel Ciervo mantiene **tokens / theme ya definidos** (sidebar, botones, tablas). No aplicar el verde FamZoo ni el negro/verde de “Payment request info” de los mockups. Badges de estado: usar semántica existente del panel (éxito / warning / error) con la paleta Ciervo.

## SuperAdmin (`AdminOnly`) — `POST /api/auth/admin/login`

`GET /api/v1/admin/payments/requests?status=&origin=&page=1&pageSize=50`

`status` numérico (7 = PAID, 4 = REQUIRES_AUTHORIZATION, 12 = INSUFFICIENT_FUNDS, …).  
`origin`: `USER` | `MERCHANT` | `TRANSPORT` | `KIDS` | `GROUP` | `CHAT` | `QR` | `NFC` | `MARKETPLACE`.

Columnas sugeridas: publicCode, modeName, origin, amount+currency, statusName, creatorName, payerName, merchantName, createdAt, paidAt.

Detalle: reutilizar el mismo DTO (no hay GET admin por id aún: filtrar listado o usar el id si el usuario está en el cobro). Si hace falta ficha, usar el objeto de la lista.

Esto **complementa** `GET /api/admin/payments` (intents MP) y `GET /api/admin/payment-requests` (Paga por mí legacy). Nueva sección: **Links / QR de cobro**.

## Dueño / staff comercio (`BusinessOnly`)

`POST /api/auth/business/login` (o staff). **No** llamar `/api/v1/admin/...`.

| Método | Ruta |
|--------|------|
| POST | `/api/v1/business/payments/requests` |
| GET | `/api/v1/business/payments/requests/sent` |

El POST fuerza `origin=MERCHANT` si viene vacío. Body igual que la app:

```json
{
  "mode": 4,
  "businessId": 55,
  "amount": 35000,
  "currency": "COP",
  "concept": "Pastillas de freno",
  "generatePin": true,
  "payerUsername": null
}
```

Sin pagador: se genera QR/link/PIN para mostrar en caja (QR estático del cobro de esa venta). El cliente escanea en Ciervo/Ubitt, queda como pagador al pagar (hoy el pagador debe ir en el create o ser quien llama `/pay` siendo `payerUserId`). **Implementación actual:** hay que indicar `payer*` o el cliente autenticado solo puede `pay` si es el pagador. Para caja “paga quien escanee”, el flujo de la app es: comercio crea cobro mode=4 sin payer → cliente resolve público → **debe loguearse**; el backend aún exige `payerUserId` en pay. Hasta ampliar el motor, el comercio debe crear el cobro **cuando conoce al cliente** o el cliente inicia PAY mode=1 al comercio (`beneficiary` / `businessId`).

**Caja práctica v1**

- Opción A: cliente en app **Pagar** mode=1 `businessId` del local.  
- Opción B: cajero pide @usuario o código Ciervo y crea mode=4.  
- Mostrar `qrPayload`, `payUrl`, `pinCode` en pantalla tipo “Payment request info” (colores panel Ciervo). Botón copiar/compartir.

## Qué no construir

- Mastercard network / MPQR externo  
- Recargas PayPal/Google Pay en este módulo  
- Flota Ubitt (sigue fuera de alcance en este panel)

## Checklist panel Ciervo

- [ ] Theme Ciervo  
- [ ] Tabla SuperAdmin con filtros origin/status  
- [ ] Comercio: generar cobro + QR + PIN + copiar link  
- [ ] Distinguir de pagos Mercado Pago y de payment-requests Kids  
