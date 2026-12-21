# Ciervo Club Admin Panel API Contract

Documento oficial para conectar el panel administrativo de Ciervo Club.

Este contrato documenta solo endpoints para:

- Super Admin.
- Dueño/Admin de negocio.

No incluye endpoints de app cliente final, endpoints legacy no recomendados, ni integraciones reales futuras de DIGPay/Mercado Pago.

## Base URL

Development:

```txt
http://localhost:5298/api
```

Staging / Production:

```txt
environment.apiUrl
```

Todas las rutas de este documento son relativas a la Base URL, salvo que se indique lo contrario.

Ejemplo:

```txt
GET /businesses
```

equivale en development a:

```txt
GET http://localhost:5298/api/businesses
```

## Autenticacion

### Login Super Admin

Estado: `READY_FRONTEND`

```http
POST /auth/admin/login
```

Body:

```json
{
  "user": "admin@ciervoclub.com",
  "password": "PASSWORD"
}
```

Curl:

```bash
curl -X POST "http://localhost:5298/api/auth/admin/login" \
  -H "Content-Type: application/json" \
  -d "{\"user\":\"admin@ciervoclub.com\",\"password\":\"PASSWORD\"}"
```

Respuesta exitosa esperada:

```json
{
  "status": true,
  "value": {
    "userId": 1,
    "fullName": "Administrador",
    "roleId": 3,
    "accountKind": "PlatformAdmin",
    "accessToken": "JWT",
    "refreshToken": "REFRESH_TOKEN"
  },
  "msg": null
}
```

### Login Business Admin / Dueño

Estado: `READY_FRONTEND`

```http
POST /auth/business/login
```

Body:

```json
{
  "user": "owner@business.com",
  "password": "PASSWORD"
}
```

Curl:

```bash
curl -X POST "http://localhost:5298/api/auth/business/login" \
  -H "Content-Type: application/json" \
  -d "{\"user\":\"owner@business.com\",\"password\":\"PASSWORD\"}"
```

Respuesta exitosa esperada:

```json
{
  "status": true,
  "value": {
    "userId": 10,
    "fullName": "Nombre Dueño",
    "roleId": 2,
    "accountKind": "BusinessUser",
    "businessRoleId": 1,
    "accessToken": "JWT",
    "refreshToken": "REFRESH_TOKEN"
  },
  "msg": null
}
```

### Header Autenticado

Enviar el token JWT en todas las rutas protegidas:

```http
Authorization: Bearer TOKEN
```

## Roles

Super Admin:

- `roleId = 3`.
- Puede ver todo.
- Puede consultar pagos globales.
- Puede moderar reviews y campañas de ads.

Business Admin / Dueño:

- `roleId = 2`.
- Solo puede ver/modificar negocios que administra.
- El frontend debe usar el `businessId` del contexto/sesion del usuario.
- No pedir `businessId` manualmente al usuario.

## Formato Estandar De Respuesta

Respuesta exitosa:

```json
{
  "status": true,
  "value": {},
  "msg": null
}
```

Respuesta con error controlado:

```json
{
  "status": false,
  "value": null,
  "msg": "Mensaje de error"
}
```

Errores HTTP comunes:

| Codigo | Significado | Uso frontend |
|---:|---|---|
| 400 | Validacion invalida | Mostrar errores de formulario. |
| 401 | No autenticado | Redirigir a login. |
| 403 | No autorizado | Mostrar pantalla de acceso denegado. |
| 404 | No encontrado | Mostrar recurso no disponible. |
| 500 | Error interno | Mostrar mensaje generico y reportar. |

## Estados De Endpoint

| Estado | Significado |
|---|---|
| `READY_FRONTEND` | Se puede conectar desde el panel. |
| `PARTIAL` | Existe, pero falta madurar validaciones, UX o casos edge. |
| `DO_NOT_USE` | No conectar. |
| `LEGACY_DEPRECATED` | Existe por compatibilidad, no usar en frontend nuevo. |
| `FALTA` | No existe actualmente. |

## Auth

### POST /auth/admin/login

- Estado: `READY_FRONTEND`
- Rol permitido: Publico.
- Descripcion: autentica Super Admin.
- Query params: ninguno.
- Body: `LoginRequest`.
- Notas frontend: guardar `accessToken`, `refreshToken`, `roleId`, `accountKind`.

Errores comunes:

- `status=false`: credenciales invalidas.
- `400`: body invalido.

### POST /auth/business/login

- Estado: `READY_FRONTEND`
- Rol permitido: Publico.
- Descripcion: autentica dueño/admin de negocio.
- Query params: ninguno.
- Body: `LoginRequest`.
- Notas frontend: despues del login, cargar negocios asociados al usuario antes de abrir dashboard.

Errores comunes:

- `status=false`: credenciales invalidas o usuario inactivo.
- `400`: body invalido.

## Dashboard

Todos los endpoints de dashboard requieren:

```http
Authorization: Bearer TOKEN
```

### GET /dashboard/summary?businessId=

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin, Business Admin/Dueño.
- Descripcion: resumen del negocio.
- Query params:
  - `businessId` requerido.
- Body: no aplica.

Curl:

```bash
curl -H "Authorization: Bearer TOKEN" \
  "http://localhost:5298/api/dashboard/summary?businessId=1"
```

Respuesta exitosa esperada:

```json
{
  "status": true,
  "value": {
    "businessId": 1
  },
  "msg": null
}
```

Errores comunes:

- `403`: el usuario negocio no administra ese `businessId`.

Notas frontend:

- Para dueño/admin negocio, usar el `businessId` activo del contexto.

### GET /dashboard/activity?businessId=

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin, Business Admin/Dueño.
- Descripcion: actividad reciente del negocio.
- Query params:
  - `businessId` requerido.
  - `take` opcional, default backend.

Curl:

```bash
curl -H "Authorization: Bearer TOKEN" \
  "http://localhost:5298/api/dashboard/activity?businessId=1&take=10"
```

### GET /dashboard/events?businessId=

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin, Business Admin/Dueño.
- Descripcion: resumen de eventos del negocio.
- Query params:
  - `businessId` requerido.

Curl:

```bash
curl -H "Authorization: Bearer TOKEN" \
  "http://localhost:5298/api/dashboard/events?businessId=1"
```

### GET /dashboard/vakupli?businessId=

- Estado: `PARTIAL`
- Rol permitido: Super Admin, Business Admin/Dueño.
- Descripcion: resumen Vakupli del negocio.
- Query params:
  - `businessId` requerido.

Curl:

```bash
curl -H "Authorization: Bearer TOKEN" \
  "http://localhost:5298/api/dashboard/vakupli?businessId=1"
```

Notas frontend:

- Usar solo si la pantalla Vakupli ya se va a mostrar en panel.

## Negocios

### GET /businesses

- Estado: `READY_FRONTEND`
- Rol permitido: usuario autenticado.
- Descripcion: lista negocios con filtros.
- Query params:
  - `city` opcional.
  - `category` opcional.
  - `query` opcional.
  - `latitude`, `longitude`, `range`, `radiusKm` opcionales.
- Body: no aplica.

Curl:

```bash
curl -H "Authorization: Bearer TOKEN" \
  "http://localhost:5298/api/businesses?city=Bogota&query=bar"
```

Notas frontend:

- Para Super Admin sirve como listado inicial.
- Para dueño, preferir filtrar por negocios asignados en la sesion/contexto.

### GET /businesses/{id}

- Estado: `READY_FRONTEND`
- Rol permitido: usuario autenticado.
- Descripcion: detalle de negocio.

Curl:

```bash
curl -H "Authorization: Bearer TOKEN" \
  "http://localhost:5298/api/businesses/1"
```

### POST /businesses

- Estado: `PARTIAL`
- Rol permitido: Super Admin, Business Admin/Dueño.
- Descripcion: crea negocio.
- Body esperado: `ClubDTO`.

Body ejemplo:

```json
{
  "name": "Ciervo Bar",
  "description": "Bar restaurante",
  "phone": "3000000000",
  "city": "Bogota",
  "address": "Calle 1 # 2-3",
  "category": 1,
  "statusId": 1
}
```

Curl:

```bash
curl -X POST "http://localhost:5298/api/businesses" \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Ciervo Bar\",\"city\":\"Bogota\",\"address\":\"Calle 1 # 2-3\",\"category\":1,\"statusId\":1}"
```

Notas frontend:

- Validar duplicados por documento, nombre, ciudad y direccion.

### PUT /businesses/{id}

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin, Business Admin/Dueño que administra el negocio.
- Descripcion: actualiza informacion de negocio.
- Body esperado: `ClubDTO`.

Curl:

```bash
curl -X PUT "http://localhost:5298/api/businesses/1" \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Ciervo Bar\",\"city\":\"Bogota\",\"statusId\":1}"
```

Errores comunes:

- `403`: negocio no administrado por el usuario.

### PUT /businesses/{id}/status

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin, Business Admin/Dueño que administra el negocio.
- Descripcion: actualiza estado del negocio.
- Query params:
  - `statusId` requerido.

Curl:

```bash
curl -X PUT "http://localhost:5298/api/businesses/1/status?statusId=1" \
  -H "Authorization: Bearer TOKEN"
```

### POST /businesses/{id}/photos

- Estado: `PARTIAL`
- Rol permitido: Super Admin, Business Admin/Dueño que administra el negocio.
- Descripcion: sube foto del negocio.
- Body: `multipart/form-data` con campo `file`.

Curl:

```bash
curl -X POST "http://localhost:5298/api/businesses/1/photos" \
  -H "Authorization: Bearer TOKEN" \
  -F "file=@photo.jpg"
```

### POST /businesses/{id}/documents

- Estado: `PARTIAL`
- Rol permitido: Super Admin, Business Admin/Dueño que administra el negocio.
- Descripcion: sube documento del negocio.
- Body: `multipart/form-data` con campo `file`.

Curl:

```bash
curl -X POST "http://localhost:5298/api/businesses/1/documents" \
  -H "Authorization: Bearer TOKEN" \
  -F "file=@document.pdf"
```

## Servicios / Productos / Catalogo

### Servicios

#### GET /businesses/{businessId}/services

- Estado: `READY_FRONTEND`
- Rol permitido: publico/autenticado. Para panel usar autenticado.
- Descripcion: lista servicios del negocio.

Curl:

```bash
curl -H "Authorization: Bearer TOKEN" \
  "http://localhost:5298/api/businesses/1/services"
```

#### POST /businesses/{businessId}/services

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin, Business Admin/Dueño que administra el negocio.
- Body: `BusinessServiceRequest`.

Body ejemplo:

```json
{
  "name": "Reserva mesa VIP",
  "description": "Mesa para 4 personas",
  "basePrice": 50000,
  "currency": "COP",
  "isActive": true
}
```

Curl:

```bash
curl -X POST "http://localhost:5298/api/businesses/1/services" \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Reserva mesa VIP\",\"basePrice\":50000,\"currency\":\"COP\",\"isActive\":true}"
```

#### PUT /businesses/{businessId}/services/{id}

- Estado: `READY_FRONTEND`
- Ruta real: `/businesses/{businessId}/services/{serviceId}`
- Rol permitido: Super Admin, Business Admin/Dueño que administra el negocio.

Curl:

```bash
curl -X PUT "http://localhost:5298/api/businesses/1/services/5" \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Reserva mesa VIP\",\"basePrice\":60000,\"currency\":\"COP\",\"isActive\":true}"
```

#### DELETE /businesses/{businessId}/services/{id}

- Estado: `READY_FRONTEND`
- Ruta real: `/businesses/{businessId}/services/{serviceId}`
- Rol permitido: Super Admin, Business Admin/Dueño que administra el negocio.

Curl:

```bash
curl -X DELETE "http://localhost:5298/api/businesses/1/services/5" \
  -H "Authorization: Bearer TOKEN"
```

### Productos

#### GET /businesses/{businessId}/products

- Estado: `READY_FRONTEND`
- Descripcion: lista productos.

#### POST /businesses/{businessId}/products

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin, Business Admin/Dueño que administra el negocio.
- Body: `ProductRequest`.

Body ejemplo:

```json
{
  "name": "Botella agua",
  "description": "Agua sin gas",
  "category": "bebidas",
  "price": 5000,
  "currency": "COP",
  "stockQuantity": 100,
  "isAvailable": true,
  "isAgeRestricted": false,
  "isActive": true
}
```

Curl:

```bash
curl -X POST "http://localhost:5298/api/businesses/1/products" \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Botella agua\",\"price\":5000,\"currency\":\"COP\",\"isAvailable\":true,\"isActive\":true}"
```

#### PUT /businesses/{businessId}/products/{id}

- Estado: `READY_FRONTEND`
- Ruta real: `/businesses/{businessId}/products/{productId}`.

#### DELETE /businesses/{businessId}/products/{id}

- Estado: `READY_FRONTEND`
- Ruta real: `/businesses/{businessId}/products/{productId}`.

### Descuentos

#### GET /businesses/{businessId}/discounts

- Estado: `READY_FRONTEND`

#### POST /businesses/{businessId}/discounts

- Estado: `READY_FRONTEND`
- Body: `DiscountRequest`.

Body ejemplo:

```json
{
  "title": "Happy hour",
  "description": "20% de descuento",
  "discountType": "percentage",
  "value": 20,
  "startsAt": "2026-06-01T00:00:00Z",
  "endsAt": "2026-06-30T23:59:59Z",
  "isActive": true
}
```

#### PUT /businesses/{businessId}/discounts/{id}

- Estado: `READY_FRONTEND`
- Ruta real: `/businesses/{businessId}/discounts/{discountId}`.

#### DELETE /businesses/{businessId}/discounts/{id}

- Estado: `READY_FRONTEND`
- Ruta real: `/businesses/{businessId}/discounts/{discountId}`.

### Promociones

#### GET /businesses/{businessId}/promotions

- Estado: `READY_FRONTEND`

#### POST /businesses/{businessId}/promotions

- Estado: `READY_FRONTEND`
- Body: `PromotionRequest`.

Body ejemplo:

```json
{
  "title": "Noche de salsa",
  "description": "Promo viernes",
  "promotionType": "standard",
  "startsAt": "2026-06-01T00:00:00Z",
  "endsAt": "2026-06-30T23:59:59Z",
  "city": "Bogota",
  "isHighlighted": false,
  "isActive": true
}
```

#### PUT /businesses/{businessId}/promotions/{id}

- Estado: `READY_FRONTEND`
- Ruta real: `/businesses/{businessId}/promotions/{promotionId}`.

#### DELETE /businesses/{businessId}/promotions/{id}

- Estado: `READY_FRONTEND`
- Ruta real: `/businesses/{businessId}/promotions/{promotionId}`.

## Eventos

### GET /events?businessId=

- Estado: `FALTA`
- Observacion: el endpoint real usa `clubId`, no `businessId`.
- Usar temporalmente:

```http
GET /events?clubId={businessId}
```

### GET /events?clubId=

- Estado: `READY_FRONTEND`
- Rol permitido: autenticado.
- Descripcion: lista eventos por negocio.
- Query params:
  - `clubId` opcional.
  - `onlyUpcoming` opcional.

Curl:

```bash
curl -H "Authorization: Bearer TOKEN" \
  "http://localhost:5298/api/events?clubId=1&onlyUpcoming=true"
```

Notas frontend:

- Usar el `businessId` del contexto como `clubId` hasta homologar nombres.

### POST /events

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin, Business Admin/Dueño que administra el negocio.
- Body: `EventDTO`.

Curl:

```bash
curl -X POST "http://localhost:5298/api/events" \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"clubId\":1,\"name\":\"Evento\",\"startDate\":\"2026-06-01T20:00:00Z\"}"
```

### PUT /events/{id}

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin, Business Admin/Dueño del negocio real del evento.
- Descripcion: actualiza evento.
- Nota seguridad: backend valida ownership con el `ClubId` real del evento, no con el body.

### PUT /events/{id}/publish

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin, Business Admin/Dueño del negocio real del evento.

Curl:

```bash
curl -X PUT "http://localhost:5298/api/events/10/publish" \
  -H "Authorization: Bearer TOKEN"
```

### PUT /events/{id}/cancel

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin, Business Admin/Dueño del negocio real del evento.

Curl:

```bash
curl -X PUT "http://localhost:5298/api/events/10/cancel" \
  -H "Authorization: Bearer TOKEN"
```

## Reservas

### GET /bookings/by-business/{businessId}

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin, Business Admin/Dueño que administra el negocio.
- Descripcion: lista reservas del negocio.

Curl:

```bash
curl -H "Authorization: Bearer TOKEN" \
  "http://localhost:5298/api/bookings/by-business/1"
```

### PUT /bookings/{id}/status

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin, Business Admin/Dueño del negocio de la reserva.
- Body: `BookingStatusRequest`.

Body ejemplo:

```json
{
  "status": "confirmed"
}
```

Curl:

```bash
curl -X PUT "http://localhost:5298/api/bookings/20/status" \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"status\":\"confirmed\"}"
```

## Ads / Banners

### Campañas de negocio

#### GET /businesses/{businessId}/ads/campaigns

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin, Business Admin/Dueño que administra el negocio.

#### POST /businesses/{businessId}/ads/campaigns

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin, Business Admin/Dueño que administra el negocio.
- Body: `CreateAdCampaignRequest`.

Body ejemplo:

```json
{
  "name": "Campaña junio",
  "description": "Promocion de apertura",
  "startsAt": "2026-06-01T00:00:00Z",
  "endsAt": "2026-06-30T23:59:59Z"
}
```

Curl:

```bash
curl -X POST "http://localhost:5298/api/businesses/1/ads/campaigns" \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Campaña junio\",\"startsAt\":\"2026-06-01T00:00:00Z\",\"endsAt\":\"2026-06-30T23:59:59Z\"}"
```

#### GET /businesses/{businessId}/ads/campaigns/{campaignId}

- Estado: `READY_FRONTEND`

#### PUT /businesses/{businessId}/ads/campaigns/{campaignId}

- Estado: `READY_FRONTEND`
- Body: `UpdateAdCampaignRequest`.

#### DELETE /businesses/{businessId}/ads/campaigns/{campaignId}

- Estado: `READY_FRONTEND`

### Banners

#### POST /businesses/{businessId}/ads/campaigns/{campaignId}/banners

- Estado: `READY_FRONTEND`
- Body: `CreateAdBannerRequest`.

Body ejemplo:

```json
{
  "title": "Reserva hoy",
  "imageUrl": "https://cdn.example.com/banner.jpg",
  "targetUrl": "https://ciervoclub.com/business/1",
  "ctaText": "Reservar",
  "placement": "home",
  "city": "Bogota",
  "category": "bar"
}
```

#### GET /businesses/{businessId}/ads/campaigns/{campaignId}/banners

- Estado: `READY_FRONTEND`

#### PUT /businesses/{businessId}/ads/campaigns/{campaignId}/banners/{bannerId}

- Estado: `READY_FRONTEND`
- Body: `UpdateAdBannerRequest`.

#### DELETE /businesses/{businessId}/ads/campaigns/{campaignId}/banners/{bannerId}

- Estado: `READY_FRONTEND`

### Moderacion Admin Ads

#### POST /admin/ads/campaigns/{campaignId}/approve

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin.

Curl:

```bash
curl -X POST "http://localhost:5298/api/admin/ads/campaigns/5/approve" \
  -H "Authorization: Bearer ADMIN_TOKEN"
```

#### POST /admin/ads/campaigns/{campaignId}/reject

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin.
- Query params:
  - `note` opcional.

#### POST /admin/ads/campaigns/{campaignId}/suspend

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin.
- Query params:
  - `note` opcional.

## Reviews

### GET /reviews/by-business/{businessId}

- Estado: `READY_FRONTEND`
- Rol permitido: publico/autenticado. Para panel usar autenticado.
- Descripcion: lista reviews del negocio.

Curl:

```bash
curl -H "Authorization: Bearer TOKEN" \
  "http://localhost:5298/api/reviews/by-business/1"
```

### POST /reviews/{id}/moderate

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin.
- Body: `ReviewModerateRequest`.

Body ejemplo:

```json
{
  "status": "hidden"
}
```

Curl:

```bash
curl -X POST "http://localhost:5298/api/reviews/10/moderate" \
  -H "Authorization: Bearer ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"status\":\"hidden\"}"
```

Notas frontend:

- Dueño/Admin negocio puede listar reviews del negocio.
- Moderacion directa queda reservada a Super Admin.

## Pagos

No documentar ni conectar pagos reales DIGPay/Mercado Pago como listos.

Los endpoints siguientes son solo lectura y no exponen `rawRequest` ni `rawResponse`.

Filtros disponibles:

- `page` default `1`.
- `pageSize` default `20`, max `100`.
- `status` opcional.
- `providerCode` opcional.
- `businessId` opcional en rutas admin.
- `from` opcional.
- `to` opcional.

Respuesta paginada:

```json
{
  "status": true,
  "value": {
    "page": 1,
    "pageSize": 20,
    "total": 1,
    "totalPages": 1,
    "items": []
  },
  "msg": null
}
```

### GET /admin/payments/intents

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin.
- Descripcion: lista global de intenciones de pago.

Curl:

```bash
curl -H "Authorization: Bearer ADMIN_TOKEN" \
  "http://localhost:5298/api/admin/payments/intents?page=1&pageSize=20&status=4&providerCode=1&businessId=1"
```

### GET /admin/payments/transactions

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin.
- Descripcion: lista global de transacciones.

Curl:

```bash
curl -H "Authorization: Bearer ADMIN_TOKEN" \
  "http://localhost:5298/api/admin/payments/transactions?page=1&pageSize=20&from=2026-05-01&to=2026-05-28"
```

### GET /businesses/{businessId}/payments/intents

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin, Business Admin/Dueño que administra el negocio.
- Descripcion: intenciones de pago del negocio.

Curl:

```bash
curl -H "Authorization: Bearer TOKEN" \
  "http://localhost:5298/api/businesses/1/payments/intents?page=1&pageSize=20"
```

### GET /businesses/{businessId}/payments/transactions

- Estado: `READY_FRONTEND`
- Rol permitido: Super Admin, Business Admin/Dueño que administra el negocio.
- Descripcion: transacciones del negocio.

Curl:

```bash
curl -H "Authorization: Bearer TOKEN" \
  "http://localhost:5298/api/businesses/1/payments/transactions?page=1&pageSize=20&status=4"
```

## Endpoints Que El Frontend NO Debe Usar

### Legacy deprecated

Estado: `LEGACY_DEPRECATED`

No usar en frontend nuevo:

- `GET /Club/GetAll`
- `GET /Club/GetById`
- `GET /Club/GetAllByCity`
- `GET /Club/GetAllByGeoLocation`
- `GET /Club/GetAllByUser`
- `POST /Club/Add`
- `POST /Club/Update`
- `POST /Club/AddManage`
- `GET /Service/GetAllByClub`
- `GET /Service/GetAll`
- `POST /Service/Add`
- `POST /Service/Update`
- `GET /Event/GetAllByClubId`
- `GET /Event/GetAllByClubIdUpcoming`
- `POST /Event/Add`
- `POST /Event/Update`
- `GET /Booking/GetByClub`
- `POST /Booking/Update`
- `POST /Login/CustomerLogin`
- `POST /Login/ClubLogin`

Usar las rutas V2:

- `/businesses`
- `/businesses/{businessId}/services`
- `/events`
- `/bookings`
- `/auth/*`

### Mock payments

Estado: `DO_NOT_USE` fuera de Development/Staging.

- `POST /payments/intents/{id}/confirm-mock`
- `GET /payments/providers/mock/balance`

Notas:

- En Production deben responder `404`.
- No representan pagos reales.
- No conectar a pantallas de usuario final ni panel productivo.

### Auth placeholders no implementados

Estado: `DO_NOT_USE`

- `POST /auth/send-verification-code`
- `POST /auth/verify-code`
- `POST /auth/recover-password`

Notas:

- Actualmente responden `status=false`.
- No construir flujos frontend productivos sobre estos endpoints hasta implementar el flujo real.

### Pagos reales externos

Estado: `FALTA`

No existen todavia como listos:

- Checkout real Mercado Pago.
- Pago real DIGPay.
- Webhook DIGPay.
- Webhook Mercado Pago.
- Consulta real de saldo DIGPay.

## Orden Recomendado De Conexion Frontend

1. Login.
2. Sesion/rol.
3. Dashboard.
4. Mi negocio.
5. Servicios/productos.
6. Eventos.
7. Reservas.
8. Ads.
9. Reviews.
10. Pagos solo lectura.

## Notas Finales Para Frontend

- Siempre usar `Authorization: Bearer TOKEN` despues de login.
- Para dueño/admin negocio, resolver el `businessId` desde sesion/contexto.
- No permitir que el usuario escriba manualmente `businessId`.
- No usar endpoints legacy en pantallas nuevas.
- No exponer ni esperar `rawRequest`/`rawResponse` de pagos.
- Tratar `status=false` como error funcional aunque el HTTP sea `200`.
- Tratar `401` como sesion expirada o token ausente.
- Tratar `403` como negocio no autorizado.
## Chat de negocios

El dueño puede consultar y operar todas las conversaciones asociadas a sus negocios. El Staff
solo puede operar conversaciones del `businessId` incluido en su sesion y segun sus permisos:

| Permiso | Operacion autorizada |
| --- | --- |
| `chat.view` | Listar y consultar conversaciones y mensajes |
| `chat.edit` | Enviar mensajes y cerrar conversaciones |

Rutas disponibles:

```text
GET  /api/businesses/{businessId}/chat/conversations?page=1&pageSize=30
GET  /api/businesses/{businessId}/chat/conversations/{conversationId}/messages?page=1&pageSize=50
POST /api/businesses/{businessId}/chat/conversations/{conversationId}/messages
POST /api/businesses/{businessId}/chat/conversations/{conversationId}/read
POST /api/businesses/{businessId}/chat/conversations/{conversationId}/close
```

Reglas obligatorias de autorizacion del backend:

1. Resolver la identidad, rol, `businessId` y permisos desde el token; nunca aceptar esos datos
   como prueba de autorizacion desde el body o headers personalizados.
2. Para Staff, comprobar que el `businessId` de la ruta coincide con el negocio asignado en la
   relacion activa de Staff. Tambien comprobar que la conversacion pertenece a ese negocio.
3. Exigir `chat.view` para consultar y `chat.edit` para responder o cerrar.
4. Para Dueño, comprobar que es propietario del negocio de la ruta antes de dar acceso completo.
5. Responder `403 Forbidden` ante negocio ajeno o permiso insuficiente y `404 Not Found` cuando
   la conversacion no exista. No devolver datos parciales de conversaciones no autorizadas.
6. Registrar en auditoria respuestas y cierres con usuario, negocio, conversacion y fecha.
