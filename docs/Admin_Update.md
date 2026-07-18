# Actualización del panel administrativo: Kids v2 y Movie/Chat v2

## 1. Propósito y regla de implementación

Este documento define lo que el panel Angular puede implementar contra el backend actual. Solo se describen rutas, DTO, policies, estados y reglas existentes en el código. Una pantalla o acción marcada como **no disponible** no debe simularse ni resolverse llamando endpoints de otro actor.

Reglas transversales:

- El actor y su autoridad siempre salen del JWT: `userId`, rol y `accountKind`.
- `ciervoId`, `KidsPublicId`, `PayerCiervoUserCode` y otros identificadores públicos sirven para búsqueda, presentación o validación de coherencia; nunca conceden autoridad.
- Todos los endpoints protegidos usan `Authorization: Bearer <JWT>`.
- En JSON se usa el naming configurado por ASP.NET Core, normalmente camelCase.
- Las respuestas de dominio suelen usar `Response<T>`: `{ "status": true|false, "value": ..., "msg": "...", "errorCode": "..." }`.
- Las listas paginadas usan `PagedResponse<T>`: `page`, `pageSize`, `total`, `totalPages`, `items`.
- No registrar JWT, refresh token, token/PIN de pago, PIN Kids, QR de admisión ni hashes.

## 2. Actores y límites estrictos

### 2.1 Administrador Enterprise

JWT con rol `Admin = 3` o `accountKind = PlatformAdmin`; policy `AdminOnly`.

Puede:

- consultar dashboard Enterprise y dashboard administrativo legacy;
- supervisar sesiones/aprobaciones Kids QR y sus métricas;
- expirar una sesión Kids QR;
- administrar Movie (películas, cines, salas, layout de asientos y funciones) sin restricción de ownership;
- consumir un QR Movie mediante `BusinessOrAdmin`;
- ver la auditoría que ya entregan los dashboards.

No puede, por el solo hecho de ser Admin:

- operar endpoints `ClientOnly` del tutor Master;
- aprobar/rechazar solicitudes familiares o emitir tokens Kids en nombre de un tutor;
- listar o revocar dispositivos Kids;
- editar límites, horarios, categorías o geocercas familiares;
- ver mediante Movie un listado administrativo global de requests, reservas, pagos, QR o eventos, porque esas rutas no existen.

### 2.2 Tutor Master

JWT `Client = 1`, policy `ClientOnly`, más vínculo activo `GuardianChild.IsPrimaryGuardian = true`.

Es el único actor aceptado por Kids v2 para:

- listar, preregistrar, aprobar y revocar dispositivos Kids;
- consultar y reiniciar intentos de seguridad;
- aprobar una solicitud Kids y emitir el token/PIN one-time;
- emitir nuevamente la autorización de una solicitud ya aprobada (sin volver a mostrar el secreto);
- agregar o retirar administradores secundarios;
- consultar/exportar auditoría familiar mediante las rutas v1.

Las rutas familiares legacy basadas en `CanManageChild` también pueden admitir un tutor activo no primario. Por tanto, el panel debe distinguir visualmente “Master” de “administrador secundario”; no debe asumir que todas las rutas `ClientOnly` exigen Master.

### 2.3 Administrador secundario familiar

Es un cliente relacionado con el menor mediante `GuardianChild`, activo y no primario. Puede usar solo las operaciones cuyo servicio comprueba `CanManageChild`; no puede usar operaciones que comprueban `IsPrimaryGuardian`.

El alta/baja de este actor la realiza exclusivamente el Master:

- `POST /api/v1/master/kids/{kidId}/secondary-admin`
- `DELETE /api/v1/master/kids/{kidId}/secondary-admin/{secondaryUserId}`

No existe endpoint v1 para listar administradores secundarios. El panel no debe inventar esa consulta.

### 2.4 Owner de cine/comercio

JWT `Business = 2` o `accountKind = BusinessUser`, policy `BusinessOrAdmin`, y vínculo `Manages` activo con `IsOwner = true`.

Puede administrar Movie únicamente para sus propios comercios/cines. El personal de comercio que no sea owner pasa la policy general, pero el servicio rechaza el CRUD Movie por ownership. Para consumir admisiones Movie, un Business activo que administre el comercio del cine sí está autorizado; esa verificación no exige `IsOwner`.

## 3. Matriz real de policies

- `ClientOnly`: claim de rol `1`.
- `KidOnly`: claim de rol `4`.
- `ClientOrKid`: rol `1` o `4`.
- `AdminOnly`: rol `3` o `accountKind = PlatformAdmin`.
- `BusinessOrAdmin`: rol `2` o `3`, o `accountKind = BusinessUser|PlatformAdmin`.
- Movie y Kids aplican comprobaciones adicionales de actor, ownership, payer, tutor Master y pertenencia a conversación dentro de los servicios.

## 4. Navegación propuesta del panel

Mostrar módulos según autoridad real:

- **Inicio**
  - Administrador Enterprise: `/admin/dashboard`.
  - Tutor Master: `/master/dashboard`.
- **Familia**
  - Menores: `/master/kids`.
  - Detalle: `/master/kids/:kidId`.
  - Dispositivos: `/master/kids/:kidId/devices`.
  - Reglas/Shield: `/master/kids/:kidId/rules`.
  - Intentos: `/master/kids/:kidId/security`.
  - Solicitudes: `/master/payment-requests`.
  - Auditoría: `/master/audit`.
- **Supervisión Kids QR** (solo Enterprise)
  - sesiones, aprobaciones y métricas.
- **Movie**
  - películas, cines, salas/layout y funciones.
  - escáner de admisión.

Los deep links internos son responsabilidad de Angular. El backend Movie genera notificaciones con `deepLink = /movie/reservations/{resourceId}`; el router debe resolverlo o redirigir a una vista compatible. No hay deep links administrativos emitidos por el backend para el resto de las pantallas.

## 5. APIs Kids para tutor Master/familia

### 5.1 Menores y cuenta Kids

Rutas existentes:

- `GET /api/guardians/children`: lista de menores del cliente autenticado.
- `GET /api/guardians/children/{childId}`: detalle; exige `CanManageChild`.
- `POST /api/guardians/children`: crea menor.
- `PUT /api/guardians/children/{childId}`: actualiza menor.
- `DELETE /api/guardians/children/{childId}`: baja mediante el servicio existente.
- Alias v1 Master: `POST /api/v1/master/kids`.
- `POST /api/guardians/children/{kidId}/account` y alias `POST /api/v1/master/kids/{kidId}/account`.
- `PATCH /api/guardians/children/{kidId}/account/status`.
- `PUT /api/guardians/children/{kidId}/account/pin`.

`ChildProfileRequest`:

- requeridos: `firstName` (1..50), `lastName` (1..50), `birthDate`, `relationshipType`;
- opcionales: `documentType` (máx. 10), `documentNumber` (máx. 30), `medicalNotes` (máx. 500);
- `isPrimaryGuardian` es booleano y por defecto `true`.

`ChildProfileResponse` contiene exactamente: `id`, `firstName`, `lastName`, `birthDate`, `age`, `relationshipType`, `isPrimaryGuardian`, `isActive`, `allowedBusinessesCount`, `allowedCategoriesCount`, `photoUrl?`, `documentType?`, `documentNumber?`, `kidsPublicId?`, `hasKidAccount`, `kidUsername?`, `countryCode?`.

`relationshipType`: `1 Mother`, `2 Father`, `3 LegalGuardian`, `4 Relative`, `5 Other`.

`CreateKidAccountRequest`:

- `username`: requerido, máx. 50;
- `pin`: requerido, 4..12; secreto, nunca se vuelve a mostrar;
- `loginMethod`: opcional, máx. 20, valor por defecto `PIN`.

`KidAccountStatusRequest`: `{ "loginEnabled": true|false }`.

`UpdateKidPinRequest`: `{ "pin": "4821" }`, requerido, 4..12. No guardar el valor en estado persistente del frontend, analytics ni logs.

### 5.2 Dispositivos Kids v2 — solo Master

- `GET /api/v1/master/kids/{kidId}/devices`
- `POST /api/v1/master/kids/{kidId}/devices`
- `POST /api/v1/master/kids/{kidId}/devices/{deviceRegistrationId}/approve`
- `POST /api/v1/master/kids/{kidId}/devices/{deviceRegistrationId}/revoke`

El preregistro usa:

```json
{
  "firebaseUid": "firebase-uid-vinculado",
  "deviceId": "android-installation-id",
  "platform": "android",
  "appVersion": "2.3.0"
}
```

`firebaseUid` es requerido, máx. 128, y debe coincidir exactamente con el vínculo Kids existente. `deviceId` es requerido, máx. 160. `platform` y `appVersion` son opcionales, máx. 30.

Respuesta `KidDeviceRegistrationResponse`: `id`, `kidId`, `deviceId`, `platform?`, `appVersion?`, `approved`, `revoked`, `registeredAt`, `approvedAt?`, `lastSeenAt?`.

Estados UI derivados:

- **Pendiente**: `approved=false`, `revoked=false`.
- **Aprobado**: `approved=true`, `revoked=false`.
- **Revocado**: `revoked=true`.

Reglas:

- aprobar una fila ya aprobada es idempotente;
- no se aprueba una fila revocada;
- el máximo de activos viene de configuración backend (limitado internamente a 1..10), no debe hardcodearse;
- preregistrar nuevamente el mismo `deviceId` revocado lo reactiva como pendiente;
- revocar invalida todos los refresh tokens vinculados a ese registro.

La tabla debe mostrar dispositivo, plataforma, versión, estado, registro, aprobación y última actividad. Confirmar revocación indicando que cerrará la capacidad de refrescar sesión de ese dispositivo.

### 5.3 Límites, categorías, comercios, horario y timezone

Rutas canónicas de reglas:

- `GET|PUT /api/kids/{kidId}/rules/limits`
- `GET /api/kids/{kidId}/rules/categories`
- `POST /api/kids/{kidId}/rules/categories` con cuerpo `int[]`
- `GET /api/kids/{kidId}/rules/merchants`
- `POST /api/kids/{kidId}/rules/merchants` con `KidBlockedMerchantRequest`; usa su `businessId` para agregar permitido.
- `DELETE /api/kids/{kidId}/rules/merchants/{merchantId}`
- `GET|PUT /api/kids/{kidId}/rules/schedules`
- `GET /api/kids/{kidId}/category-candidates`
- `GET /api/kids/{kidId}/business-candidates?query=&city=&categoryId=&page=1&pageSize=20`

Compatibilidad:

- límites legacy: `GET|PUT /api/guardians/children/{childId}/spending-limits`;
- alias Master de escritura: `PUT /api/v1/master/kids/{kidId}/limits`;
- categorías legacy: `GET|PUT /api/kids/{kidId}/allowed-categories`;
- alias Master: `PUT /api/v1/master/kids/{kidId}/categories`;
- comercios legacy: `GET|POST|PUT|DELETE /api/kids/{kidId}/allowed-businesses...`.

`ChildSpendingLimitRequest`:

```json
{
  "dailyLimit": 50000,
  "weeklyLimit": 200000,
  "monthlyLimit": 600000,
  "currency": "COP"
}
```

Los tres límites son `decimal?`; `currency` es requerido y máx. 10. La respuesta agrega `id`, `childProfileId`, `guardianUserId`, `isActive`, `createdAt`, `updatedAt?`.

`KidSpendingScheduleDto`:

```json
{
  "timezone": "America/Bogota",
  "scheduleJson": "{\"windows\":[{\"day\":1,\"startMinutes\":480,\"endMinutes\":1080}]}",
  "isActive": true
}
```

`scheduleJson` es un **string JSON**, no un objeto. Debe contener `windows` como arreglo. Cada ventana que el motor acepta usa `day` (`0=domingo` ... `6=sábado`), `startMinutes` y `endMinutes`; rango efectivo 0..1439 y `startMinutes <= endMinutes`. `timezone` debe ser resoluble por `TimeZoneInfo` en el servidor desplegado. El formulario debe ofrecer una zona soportada por el backend y enviar el ID exacto, no abreviaturas como `COT`.

### 5.4 Geocercas y bloqueo de comercios

- `GET /api/kids/{kidId}/rules/geofences`
- `POST /api/kids/{kidId}/rules/geofences`
- `PUT /api/kids/{kidId}/rules/geofences/{geofenceId}`
- `DELETE /api/kids/{kidId}/rules/geofences/{geofenceId}` (desactivación lógica)
- alias de alta: `POST /api/v1/master/kids/{kidId}/geofence`
- `GET|POST /api/kids/{kidId}/rules/blocked-merchants`
- `DELETE /api/kids/{kidId}/rules/blocked-merchants/{merchantId}`

`KidGeofenceRequest`: `name` requerido máx. 120, `centerLatitude`, `centerLongitude`, `radiusMeters` entre 50 y 50000 (por defecto 500). La respuesta agrega `id` e `isActive`.

El panel debe validar visualmente latitud `[-90,90]` y longitud `[-180,180]`, aunque este DTO no tenga atributos de rango. Con geocercas activas, el Shield falla cerrado:

- sin coordenadas: `GEOFENCE_LOCATION_REQUIRED`, crítico, no aprobable;
- coordenadas inválidas: `GEOFENCE_LOCATION_INVALID`, crítico;
- fuera de todas: `GEOFENCE_OUTSIDE`, requiere aprobación;
- dentro de al menos una: continúa la evaluación.

`KidBlockedMerchantRequest`: `businessId` requerido; `reason?` máx. 300.

### 5.5 Intentos, reset, bloqueo/desbloqueo

Intentos v2:

- el Kid registra: `POST /api/v1/kids/security/attempt`;
- el Master consulta: `GET /api/v1/kids/security/attempts/{kidId}`; máximo 500, sin paginación;
- el Master reinicia: `POST /api/v1/master/security/reset-attempts` con `{ "kidId": 123 }`.

`KidSecurityAttemptRequest`: `attemptType` máx. 50, por defecto `shield_rejection`; `resourceId?` máx. 100; `restrictive` por defecto `true`; `reasonCode?` máx. 80.

`KidSecurityAttemptResponse`: `id`, `kidId`, `attemptType`, `resourceId?`, `restrictive`, `reasonCode?`, `createdAt`.

Tres intentos restrictivos desde el último checkpoint, dentro de 15 minutos, deshabilitan login y bloquean la cuenta hasta reset. El reset crea checkpoint, habilita login, limpia `lockedUntil` y `failedAttempts`, y audita.

Bloqueos existentes:

- emergencia familiar: `POST /api/v1/security/block-all` y aliases `POST /api/v1/security/unblock-all|unlock-all`, body `{ "kidId": 123, "reason": "..." }`;
- tarjeta: `GET /api/kids/{kidId}/card/status`, `POST .../block`, `.../unblock`, `.../enable`, `.../disable`;
- NFC: `POST /api/guardians/children/{childId}/nfc/physical/{physicalCardId}/block|unblock`;
- aliases Master NFC: `POST /api/v1/master/kids/{kidId}/nfc/{physicalCardId}/enable|disable`.

`KidsSecurityStatusDto`: `kidId`, `status`, `loginLocked`, `walletLocked`, `cardsLocked`, `nfcInstrumentsLocked`, `tokensRevoked`, `changedAt?`.

Mostrar confirmación reforzada para “bloquear todo”; no equiparar “reset de intentos” con “desbloquear todo”.

### 5.6 Payment requests, token/PIN one-time y ejecución

Inbox Master:

- `GET /api/v1/master/payment-requests/pending` (el servicio devuelve inbox; el panel debe usar el estado de cada fila, no asumir que toda respuesta sigue pendiente).
- `POST /api/v1/master/payment-requests/{id}/approve`
- `POST /api/v1/master/payment-requests/{id}/reject`, body `{ "reason": "..." }`.

Aliases generales:

- `GET /api/payment-requests/inbox`
- `POST /api/payment-requests/{id}/approve|reject`
- creación/listado/cancelación: `/api/v1/kids/payment-request` y `/api/v1/kids/payment-requests`.

`PaymentRequestStatus`: `1 Pending`, `2 Approved`, `3 Rejected`, `4 Expired`, `5 Cancelled`, `6 Paid`, `7 Failed`.

`PaymentRequestResponse` contiene: `id`, `requesterUserId`, `payerUserId`, `targetUserId?`, `businessId?`, `amount`, `currency`, `description?`, `purpose`, `status`, `statusLabel`, `requesterUsername`, `requesterName`, `requesterCiervoUserCode`, `paymentIntentId?`, `walletTransactionId?`, `paymentReceiptId?`, `idempotencyKey`, `expiresAt?`, `approvedAt?`, `rejectedAt?`, `rejectedReason?`, `paidAt?`, `failedAt?`, `createdAt`, `updatedAt?`, `chatConversationId?`, `chatMessageId?`, `bookingId?`, `receipt?`, `checkoutUrl?`.

Para solicitudes Kids, aprobar por la ruta v1 cambia `Pending -> Approved` y emite autorización one-time. Solo el Master del menor puede hacerlo y, si el comercio exige reserva, primero debe aceptar la policy vigente:

- `GET /api/v1/commerce/{commerceId}/reservation-policy` (esta consulta es anónima);
- `POST /api/v1/master/reservation-policy/accept`.

Aceptación:

```json
{
  "paymentRequestId": 310,
  "commerceId": 44,
  "policyVersion": 3,
  "idempotencyKey": "policy-310-v3"
}
```

Emisión separada: `POST /api/v1/payment/token`:

```json
{
  "paymentRequestId": 310,
  "idempotencyKey": "issue-310-01"
}
```

`PaymentTokenIssuedResponse`: `authorizationId`, `paymentRequestId`, `commerceId`, `amount`, `currency`, `token?`, `pin?`, `expiresAt`, `secretShown`.

El token aleatorio y PIN de seis dígitos se muestran solo en la primera emisión; caducan a los 3 minutos. Una repetición devuelve la autorización existente con `token=null`, `pin=null`, `secretShown=false`. Mostrar una pantalla modal de una sola lectura, impedir persistencia y dejar claro que no existe endpoint de recuperación.

Validación y ejecución:

- `POST /api/v1/payment/token/validate`: `token` requerido máx. 256; `pin` requerido 6..12.
- `POST /api/v1/payment/execute`: mismos campos, más `idempotencyKey` requerido máx. 100 y `latitude?`, `longitude?`.

Solo puede validar/ejecutar:

- el mismo tutor guardado en la autorización; o
- un actor no-Kid que pueda administrar el comercio correspondiente.

Un `ciervoId` o `commerceId` enviado por el frontend no sustituye esta comprobación. En ejecución, latitud y longitud deben enviarse juntas; el Shield se evalúa nuevamente, la aceptación debe seguir vigente, la tarjeta Kids debe estar activa y el token no debe estar vencido/consumido.

### 5.7 Auditoría familiar

- `GET /api/v1/audit/kids?kidId=&page=1&pageSize=50`
- `GET /api/v1/audit/export?kidId=`

Consulta: `kidId? > 0`, `page >= 1`, `pageSize 1..200`. Item: `id`, `kidId`, `action`, `resourceType`, `resourceId?`, `createdAt`.

Solo incluye menores donde el actor es tutor primario activo. El CSV contiene hasta 10.000 filas, ordenadas por ID descendente, columnas `id,kidId,action,resourceType,createdAtUtc`; la exportación también se audita. Angular debe descargar la respuesta como `Blob`, respetar el nombre del `Content-Disposition` y neutralizar fórmulas al reutilizar datos CSV en vistas propias.

### 5.8 Dashboard Master

`GET /api/v1/master/dashboard`, `ClientOnly`.

`MasterDashboardDto`:

- saldo: `availableBalance`, `currency`;
- KPIs: `pendingRequests`, `approvedRequests`, `rejectedRequests`, `paymentAttempts`, `restrictiveAttempts`, `blockedAccounts`, `averageApprovalMinutes?`;
- listas: `frequentBusinesses`, `authorizedLocations`, `alerts`, `spendByCategory`;
- `generatedAt`.

No mezclar estos KPIs familiares con los del dashboard Enterprise.

## 6. APIs del Administrador Enterprise

### 6.1 Dashboard

Nuevo: `GET /api/v1/admin/dashboard?page=1&pageSize=25`.

`AdminEnterpriseDashboardDto`: `generatedAt`, `modules[]`, `outbox`, `audit`.

- módulo: `module`, `total`, `active`, `pending`, `failed`;
- outbox: `pending`, `processing`, `processed`, `deadLetter`;
- auditoría paginada: items con `id`, `actorUserId?`, `actorRoleId?`, `action`, `resourceType`, `resourceId?`, `createdAt`.

Los módulos emitidos actualmente son `Users`, `Kids`, `Move`, `Movie`, `Commerce`, `Wallet`, `Chat`, `Reservations`, `Payments`, `Incidents`, `Alerts`, `Logs` y `Audit`. En `Movie`, `total` cuenta reservas, `active` funciones `OnSale`, `pending` requests pendientes y `failed` reservas expiradas o canceladas. Es un KPI agregado: no habilita drilldown administrativo a esas entidades.

Legacy compatible: `GET /api/admin/dashboard/summary`. Devuelve KPIs de negocios/owners/staff/clientes, pendientes por tipo, negocios sin owner, owners/staff recientes y auditoría reciente. Mantenerlo durante migración, pero construir nuevas tarjetas Enterprise desde `/api/v1/admin/dashboard`.

### 6.2 Supervisión Kids QR

- `GET /api/admin/kids-qr/sessions?take=100`, `take` efectivo 1..500.
- `GET /api/admin/kids-qr/approvals?take=100`, 1..500.
- `GET /api/admin/kids-qr/metrics`.
- `POST /api/admin/kids-qr/sessions/{publicSessionId}/expire`.

Sesiones entrega: `publicSessionId`, `childProfileId`, `businessId`, `amount`, `currency`, `status`, `approvalRequired`, `createdAt`.

Métricas de últimos 30 días: `approved`, `rejected`, `pending`, `failed`. La métrica `approved` suma estados `Approved` y `PaymentSuccess`; no equivale solo a pagos liquidados.

La lista de aprobaciones serializa directamente la entidad implementada `KidsPaymentApproval`; no hay DTO público intermedio. Sus campos actuales son: `id`, `publicApprovalId`, `kidsPaymentSessionId`, `guardianUserId`, `childProfileId`, `businessId`, `amount`, `currency`, `status`, `biometricUsed`, `deviceInfo?`, `ipAddress?`, `latitude?`, `longitude?`, `rejectionReason?`, `createdAt`, `approvedAt?`, `rejectedAt?`, `expiresAt?`. Por ser un contrato de entidad, Angular debe tolerar campos adicionales y restringir `ipAddress`, ubicación y `deviceInfo` a perfiles Enterprise autorizados.

`KidsPaymentApprovalStatus`: `0 Pending`, `1 Approved`, `2 Rejected`, `3 Expired`.

El único comando Enterprise disponible es expirar una sesión. No existen endpoints Enterprise para aprobar/rechazar una aprobación familiar, editar reglas, desbloquear cuentas, emitir tokens o ejecutar pagos.

`KidsPaymentSessionStatus`:

1. `QrScanned`
2. `MerchantFound`
3. `RulesValidated`
4. `WaitingParent`
5. `ParentViewing`
6. `Approved`
7. `Rejected`
8. `PaymentProcessing`
9. `PaymentSuccess`
10. `PaymentFailed`
11. `Expired`
12. `Cancelled`

## 7. Movie admin existente

Base: `/api/v1/movie/admin`, policy `BusinessOrAdmin`, más ownership en servicio.

### 7.1 Películas

- `GET /movies?page=1&pageSize=25&businessId=`
- `POST /movies`
- `PUT /movies/{id}`
- `DELETE /movies/{id}`: archiva, no elimina físicamente; cancela funciones futuras no canceladas.

`SaveMovieDto`: `ownerBusinessId?` positivo; `title` requerido 1..180; `description?` máx. 2000; `minimumAge` 0..21; `durationMinutes` 1..600; `language` requerido máx. 40; `imageUrl?` URL máx. 500; `status`.

`MovieStatus`: `1 Draft`, `2 Published`, `3 Archived`.

Respuesta `MovieAdminDto`: `id`, `ownerBusinessId?`, `title`, `description?`, `minimumAge`, `durationMinutes`, `language`, `imageUrl?`, `status`, `createdAt`, `updatedAt?`.

El owner debe enviar su propio `ownerBusinessId`, el comercio debe tener cine y no puede transferir la película. Admin Enterprise puede crear sin owner o asignarla a un comercio existente.

### 7.2 Cines, salas y asientos

- `GET /cinemas?businessId=`
- `POST /cinemas`
- `PUT /cinemas/{id}`
- `DELETE /cinemas/{id}`: inactiva y cancela funciones futuras.
- `GET|POST /cinemas/{cinemaId}/halls`
- `PUT|DELETE /halls/{id}`: delete desactiva sala y cancela funciones futuras.
- `GET /halls/{hallId}/seats`
- `PUT /halls/{hallId}/seats`: reemplaza todo el layout.

`SaveCinemaDto`: `businessId` requerido positivo, `publicName` requerido máx. 160, `status` (`1 Active`, `2 Inactive`). Solo puede existir un cine por comercio.

`SaveCinemaHallDto`: `name` requerido máx. 80, `capacity` 1..1000, `layoutVersion >= 1`, `status` 1..2. No se reduce capacidad por debajo del inventario.

`SaveCinemaSeatsDto`: `seats` requerido, 1..1000. Cada asiento: `row` requerido máx. 12, `number` 1..1000, `type`, `status` 1..2.

`CinemaSeatType`: `1 Standard`, `2 Premium`, `3 Accessible`, `4 Companion`.

El layout no puede exceder capacidad, repetir `(row,number)` ni reemplazarse si hay funciones futuras no canceladas. El backend incrementa `layoutVersion`; el formulario no debe prometer control de concurrencia mediante ese valor.

### 7.3 Funciones

- `GET /showtimes?cinemaId=&page=1&pageSize=25`
- `POST /showtimes`
- `PUT /showtimes/{id}`
- `DELETE /showtimes/{id}`: cambia a `Cancelled`; falla si hay reservas confirmadas.

`SaveMovieShowtimeDto`: `movieId`, `hallId`, `startsAt`, `endsAt`, `currency` requerida con tres mayúsculas, `basePrice > 0`, `status`.

`MovieShowtimeStatus`: `1 Scheduled`, `2 OnSale`, `3 SoldOut`, `4 Cancelled`, `5 Completed`.

Validaciones reales:

- inicio futuro y fin posterior al inicio;
- sala y cine activos;
- al pasar a `OnSale`, película `Published`;
- al menos un asiento activo;
- no solapar otra función no cancelada en la sala;
- owner solo usa películas de su comercio;
- no modificar función con inventario comprometido.

### 7.4 Escáner de admisión

`POST /api/v1/movie/qr/consume`, policy `BusinessOrAdmin`:

```json
{ "token": "token-leido-del-qr" }
```

`token` es requerido, mínimo 20. Respuesta: `qrId`, `reservationId`, `consumedAt`.

Estados QR: `1 Active`, `2 Consumed`, `3 Expired`, `4 Revoked`. El endpoint implementa consumo, detección de consumido y expiración; no existe endpoint admin para revocar ni listar QR. El token debe existir solo en memoria durante el escaneo.

## 8. Supervisión Movie/Chat v2: alcance demostrable

Operaciones administrativas disponibles:

- CRUD lógico de catálogo Movie, cine, sala, layout y función;
- consumo de QR de admisión;
- auditoría indirecta de eventos administrativos Movie en `AuditLogs`, visible solo donde los dashboards la incluyan;
- eventos personales Movie para `ClientOrKid`: polling y SSE.

No hay endpoint CRUD/listado administrativo para:

- solicitudes Movie;
- reservas Movie;
- pagos Movie;
- QR Movie emitidos;
- eventos de dominio Movie globales;
- holds o inventario de una función como recurso administrativo independiente;
- moderación del mensaje `MovieShare`.

Por ello, el panel Enterprise no debe ofrecer tablas “todas las solicitudes/reservas/pagos/QR/eventos Movie” ni botones para alterar sus estados. Las rutas de request/reserva/historial/eventos están limitadas al solicitante, payer, owner de reserva o participante de conversación.

Aliases Chat/Movie existentes:

- `POST /api/v1/chat/movie/request` y `/requests`;
- `GET /request/{id}` y `/requests/{id}`;
- approve/reject/cancel en singular o plural;
- campos alias `chatId|conversationId` y `tickets|ticketCount`.

Si ambos aliases se envían, deben coincidir. `ciervoId?` se valida contra el actor JWT; no selecciona actor.

## 9. Máquinas de estado para la UI

### 9.1 Device

`Pendiente -> Aprobado -> Revocado`. Un preregistro del mismo dispositivo revocado crea una nueva etapa pendiente sobre la misma fila. No existe “desrevocar” directo.

### 9.2 Payment request / token

Request: `Pending -> Approved -> Paid`; alternativas terminales `Rejected`, `Expired`, `Cancelled`, `Failed`.

Token: `Issued (3 min) -> Consumed`; también puede quedar `Expired`. El modelo no expone estado enum del token: derivarlo de la respuesta/resultado, no persistir una ficción en backend. Una autorización ya creada no vuelve a revelar secretos.

### 9.3 Shield/Kids QR

Flujo de sesión: `QrScanned -> MerchantFound -> RulesValidated`; después puede ir a `WaitingParent -> ParentViewing -> Approved -> PaymentProcessing -> PaymentSuccess`, o terminar en `Rejected|PaymentFailed|Expired|Cancelled`.

Decisión Shield:

- `Allowed=true`;
- `Allowed=false, RequiresApproval=true`: excepción aprobable;
- `Allowed=false, RequiresApproval=false`: crítica, no ofrecer bypass.

Reglas observables incluyen `CARD_INACTIVE`, `CARD_BLOCKED`, `INSUFFICIENT_BALANCE`, `MERCHANT_BLOCKED`, `COUNTRY_NOT_ALLOWED`, `GEOFENCE_LOCATION_REQUIRED`, `GEOFENCE_LOCATION_INVALID`, `GEOFENCE_OUTSIDE`, `OUTSIDE_SCHEDULE`, `AGE_RESTRICTED`, `SUSPICIOUS_FREQUENCY`, `MERCHANT_NOT_ALLOWED`, `LIMIT_AMOUNT`, `POLICY_VIOLATION`, `LOW_MERCHANT_TRUST`.

### 9.4 Movie request

`Pending -> Approved -> Reserved`; desde Pending puede ir a `Rejected` o `Expired`; solicitante puede cancelar desde `Pending|Approved`. Requests de actor no-Kid se crean ya `Approved` con método `WALLET`.

### 9.5 Movie reservation/asientos/QR

Reserva: `Draft -> SeatsHeld -> Confirmed`; el enum también contempla `PendingPayment`, `Cancelled`, `Expired`, `Refunded`, `Completed`, aunque no todos tienen transición HTTP explícita en este módulo.

Asiento: `Available -> Held -> Sold`; también `Blocked`. Hold: 10 minutos o hasta poco antes de la función.

Admisión: `Active -> Consumed`; al intentar usar vencido se marca `Expired`. `Revoked` existe en enum pero no tiene endpoint administrativo.

Movie solo soporta `MoviePaymentMethod.Wallet = 1`. No mostrar tarjeta externa, efectivo ni Mercado Pago en Movie.

## 10. Tiempo real, historial y cursores

Kids QR:

- SSE: `GET /api/kids/payments/{paymentSessionId}/events?cursor=0`; reproduce hasta 200 eventos históricos y continúa en vivo.
- Poll: `GET /api/kids/payments/{paymentSessionId}/events/poll?cursor=0&take=100`.
- Alias poll: `GET /api/v1/kids/security/events?paymentSessionId=...&cursor=0&take=100`.
- Respuesta poll: `nextCursor`, `hasMore`, `items[]`; item `cursor`, `type`, `payloadJson?`, `createdAt`.

Movie:

- `GET /api/v1/movie/events?cursor=0&take=100`, `take` efectivo 1..200.
- `GET /api/v1/movie/events/stream?cursor=0`; SSE consulta internamente cada 2 segundos.
- Ambos son `ClientOrKid`, no feeds administrativos.
- `GET /api/v1/movie/history?page=1&pageSize=20`, máximo efectivo 100, solo owner/payer. `MovieHistoryDto` contiene `reservation`, `admissionQrIssued`, `admissionConsumed`.

Angular debe guardar el último cursor procesado, deduplicar por cursor, reconectar SSE desde ese cursor y usar polling como fallback. No usar `EventSource` nativo si no puede adjuntar Bearer; usar cliente SSE compatible con headers o fallback de polling.

## 11. Pantallas, tablas, filtros y validaciones

### 11.1 Tutor Master

- Menores: nombre, edad, Kids public ID, cuenta, rol del tutor; acciones según Master/secundario.
- Dispositivos: filtros locales por estado/plataforma; backend no ofrece filtros/paginación.
- Reglas: tabs de límites, horarios, categorías, comercios, geocercas y bloqueados.
- Solicitudes: estado, menor/solicitante, comercio, monto/moneda, vencimiento; aprobar/rechazar solo en `Pending`.
- Intentos: tipo, código, recurso, restrictivo, fecha; reset con confirmación.
- Auditoría: filtro por menor y paginación; exportación CSV.
- Dashboard: KPIs exactos de `MasterDashboardDto`.

### 11.2 Administrador Enterprise

- Dashboard: módulos, outbox y auditoría.
- Kids QR: sesiones con `take`, chips de los 12 estados, KPI 30 días, detalle de aprobación read-only y acción “Expirar” solo si aún no es terminal.
- Movie: listas jerárquicas comercio/cine/sala/función; formularios con validaciones DTO.
- Escáner: token en control efímero, resultado consumido/expirado/duplicado.

### 11.3 Estados visuales comunes

- skeleton de carga;
- vacío diferenciado de error;
- sin permiso (`403`) sin reintento automático;
- no encontrado (`404`) con regreso seguro;
- conflicto (`409`) con recarga de recurso;
- validación (`400`/`422`) junto al formulario;
- operación en progreso con botón deshabilitado;
- éxito seguido de recarga desde servidor, nunca transición optimista irreversible.

Confirmar explícitamente: revocar dispositivo, bloquear todo, reset de intentos, eliminar/archivar película, inactivar cine/sala, reemplazar layout, cancelar función, expirar sesión y consumir QR.

## 12. Headers, idempotencia y fechas

Headers:

- `Authorization: Bearer <JWT>`;
- `Content-Type: application/json` para JSON;
- `Accept: application/json`;
- SSE: `Accept: text/event-stream`;
- exportación: aceptar `text/csv`.

La idempotencia implementada se envía en el body, no en header:

- `idempotencyKey` requerido en creación/ejecución de token, aceptación de policy, pay-for-me, confirmación Kids QR, requests/reservas/pagos Movie;
- mínimo 8 y máximo 100 en DTO Movie;
- máximo 100 en Kids v2.

Generar una clave nueva por intención de usuario y reutilizarla al reintentar exactamente la misma operación. No reutilizarla para otro recurso o monto. Las aprobaciones Master v1 generan internamente claves deterministas por ID.

Enviar fechas ISO-8601 con offset o `Z`. Movie convierte horarios de función a UTC; mostrar la zona elegida por el operador, pero persistir un instante inequívoco.

## 13. Errores y reintentos

El backend combina dos contratos:

1. `Response<T>` con `status=false`, `msg` y a veces `errorCode`, incluso en HTTP 200 en controladores legacy.
2. HTTP semántico y `ProblemDetails` para respuestas sin cuerpo. `ProblemDetails` incluye `status`, `title`, `detail`, `type`, `instance`, `correlationId`.

El interceptor Angular debe evaluar primero HTTP y luego `body.status`.

- `400`: DTO inválido, regla/estado inválido o fallo de dominio en controladores que mapean todo a BadRequest. Corregir entrada; no reintentar automáticamente.
- `401`: JWT ausente/vencido. Intentar refresh una sola vez; si falla, cerrar sesión.
- `403`: actor/policy/ownership/tutor/payer no autorizado. No reintentar ni cambiar `ciervoId`.
- `404`: recurso no encontrado o no visible.
- `409`: concurrencia, asiento ocupado, idempotency key en uso, layout/función comprometidos, QR ya consumido/emitido. Recargar antes de permitir nueva acción.
- `410`: request Movie o QR vencido.
- `422`: Movie `PAYMENT_ERROR`; mostrar mensaje seguro y refrescar wallet/reserva antes de reintentar.
- `429`: respetar espera y aplicar backoff; login tiene límites más estrictos y el global es 120/minuto por IP.
- `5xx`: mostrar `correlationId`; reintentar solo GET/polling o mutaciones con idempotency key, con backoff y límite.

Movie mapea `NOT_FOUND -> 404`, `FORBIDDEN -> 403`, `CONFLICT -> 409`, `GONE -> 410`, `PAYMENT_ERROR -> 422`; otros códigos (`VALIDATION`, `INVALID_STATE`) terminan en 400.

## 14. Seguridad operativa

- No renderizar ni serializar hashes. Ninguna API documentada debe devolver `TokenHash`, `PinHash` o hash de QR.
- Token/PIN de autorización y QR Movie se muestran una vez; no almacenar en local/session storage, Redux/NgRx persistido, breadcrumbs, Sentry ni analytics.
- Enmascarar PIN mientras se introduce; limpiar controles al cerrar modal o completar operación.
- No mostrar `idempotencyKey` en tablas de negocio aunque algunos DTO legacy la devuelvan.
- Tratar `payloadJson`, motivos y metadata de auditoría como texto no confiable; escapar HTML.
- Aplicar ownership en la UI para ocultar acciones, pero confiar en el backend como autoridad final.
- Geolocalización con geocercas es fail-closed; no sustituir coordenadas faltantes por `0,0`.
- Revocación de dispositivo invalida refresh tokens vinculados, no necesariamente access tokens ya emitidos hasta su expiración.
- Export CSV solo para el Master autenticado; no cachear públicamente ni enviar por telemetría.
- El owner no puede transferir películas/cines ni administrar recursos de otro comercio.

## 15. Migración y compatibilidad legacy

1. Mantener `/api/admin/dashboard/summary` mientras se incorpora `/api/v1/admin/dashboard`.
2. Adoptar rutas `/api/v1/master/...` para funciones estrictas de Master.
3. Conservar rutas `/api/guardians/...` y `/api/kids/{kidId}/rules/...` donde no exista equivalente v1 completo.
4. No deduplicar por texto de ruta: hay aliases deliberados (`request|requests`, `chatId|conversationId`, `tickets|ticketCount`, `unblock-all|unlock-all`).
5. Normalizar en una capa API Angular `Response<T>` y `PagedResponse<T>`, sin cambiar semántica.
6. Separar sesión Enterprise, Business y Client; un usuario no adquiere permisos familiares por estar en el panel admin.
7. Retirar del panel anterior cualquier acción Movie de supervisión global que no tenga endpoint.
8. No asumir que `GET /api/v1/master/payment-requests/pending` filtra exclusivamente `Pending`; filtrar/bloquear acciones por `status`.

## 16. Checklist de aceptación QA

### Autenticación y roles

- [ ] Admin Enterprise no puede abrir endpoints `ClientOnly`.
- [ ] tutor secundario no puede listar/aprobar/revocar dispositivos ni resetear intentos.
- [ ] `ciervoId` ajeno produce rechazo y nunca cambia de actor.
- [ ] owner solo ve/administra Movie de sus comercios.
- [ ] staff no-owner no obtiene CRUD Movie.

### Kids

- [ ] preregistro valida Firebase UID y presenta estado pendiente.
- [ ] aprobación respeta máximo backend.
- [ ] revocación impide refresh del dispositivo.
- [ ] timezone inválido y `scheduleJson` sin `windows` muestran error.
- [ ] geocerca sin coordenadas bloquea en modo crítico.
- [ ] tercer intento restrictivo en 15 minutos bloquea login; reset lo rehabilita.
- [ ] solo Master emite token; secreto se muestra una vez y vence en 3 minutos.
- [ ] repetición idempotente no vuelve a revelar token/PIN.
- [ ] ejecución por comercio ajeno o actor Kid es rechazada.
- [ ] CSV contiene solo menores primarios del actor y máximo 10.000 filas.

### Movie

- [ ] solo `WALLET` aparece como método.
- [ ] no se pone `OnSale` una película no publicada.
- [ ] no se crean funciones solapadas o sin asientos activos.
- [ ] no se reemplaza layout con funciones futuras.
- [ ] no se modifica función con inventario comprometido.
- [ ] no se cancela función con reserva confirmada.
- [ ] QR se muestra una vez; segundo consumo da 409; vencido da 410.
- [ ] panel no presenta CRUD global de requests/reservas/pagos/QR/eventos.

### Errores y realtime

- [ ] interceptor detecta `status=false` aun con HTTP 200.
- [ ] 401 refresca una vez; 403 no reintenta; 409 recarga; 422 conserva contexto.
- [ ] se muestra `correlationId` en fallos ProblemDetails.
- [ ] SSE reconecta con cursor y polling deduplica eventos.
- [ ] historial Movie se pagina solo en superficies Client/Kid, no Admin.

## 17. Referencias fuente revisadas

Controladores:

- `WebApi/Controllers/EnterpriseKidsV2Controller.cs`
- `WebApi/Controllers/KidsEnterpriseV1Controller.cs`
- `WebApi/Controllers/KidsQrModuleController.cs`
- `WebApi/Controllers/KidsRealtimeController.cs`
- `WebApi/Controllers/KidsController.cs`
- `WebApi/Controllers/GuardiansController.cs`
- `WebApi/Controllers/KidsNfcController.cs`
- `WebApi/Controllers/PaymentRequestsController.cs`
- `WebApi/Controllers/MovieController.cs`
- `WebApi/Controllers/AdminDashboardController.cs`

DTO y enums:

- `DTO/EnterpriseKidsV2Dtos.cs`
- `DTO/KidsQrDtos.cs`
- `DTO/KidsSecurityDtos.cs`
- `DTO/KidsParentalControlDtos.cs`
- `DTO/KidAccountDtos.cs`
- `DTO/GuardiansDtos.cs`
- `DTO/ChatPaymentDtos.cs`
- `DTO/MovieDtos.cs`
- `DTO/DashboardDtos.cs`
- `DTO/InternalPaymentDtos.cs`
- `Models/Enums/RoleType.cs`
- `Models/Enums/PaymentIntegrationEnums.cs`
- `Models/Enums/KidsQrEnums.cs`
- `Models/Enums/GuardiansKidsEnums.cs`
- `Models/Response.cs`

Servicios y seguridad:

- `Business/Services/EnterpriseKidsV2Service.cs`
- `Business/Services/MovieService.cs`
- `Business/Services/KidsQr/KidsRulesEngine.cs`
- `Business/Services/KidsQr/KidsRulesManagementService.cs`
- `Business/Services/Contracts/IOwnershipService.cs`
- `IOC/Dependencies.cs`
- `WebApi/Program.cs`

Documento contrastado contra las rutas, validaciones, ownership, mappings HTTP, estados y DTO anteriores. Las limitaciones señaladas corresponden a ausencia comprobada de endpoints en los controladores actuales.
