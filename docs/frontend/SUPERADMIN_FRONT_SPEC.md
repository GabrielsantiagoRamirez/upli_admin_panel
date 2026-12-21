# SuperAdmin Front Spec

Documento funcional para construir las vistas del panel SuperAdmin. La navegacion debe activarse cuando el login devuelva `accountKind = "PlatformAdmin"` y `roleName = "SuperAdmin"`.

## Rutas sugeridas

```txt
/admin/dashboard
/admin/users
/admin/business-owners
/admin/businesses
/admin/approvals
/admin/approvals/businesses
/admin/approvals/services
/admin/approvals/events
/admin/approvals/products
/admin/approvals/promotions
/admin/approvals/discounts
/admin/approvals/ads
/admin/services
/admin/events
/admin/products
/admin/promotions
/admin/discounts
/admin/ads
/admin/bookings
/admin/payments
/admin/audit
```

## Modulos visibles

- Dashboard
- Usuarios
- Dueños de negocio
- Negocios
- Aprobaciones pendientes
- Servicios
- Eventos
- Productos
- Promociones
- Descuentos
- Ads
- Reservas
- Pagos
- Auditoria

## Reglas generales

- El SuperAdmin puede ver todo.
- El SuperAdmin autoriza negocios, servicios, eventos, productos, promociones, descuentos y ads antes de que sean visibles al cliente.
- El frontend no debe mostrar como publico un registro con `approvalStatus` pendiente, rechazado o suspendido.
- Las acciones de aprobar, rechazar y suspender solo deben estar disponibles para SuperAdmin.
- Si una accion devuelve `status = false`, mostrar el mensaje del backend y no asumir exito por HTTP 200.

## Estados que debe pintar

- `PendingApproval` o `approvalStatus = 1`: Pendiente de aprobacion.
- `Approved` o `approvalStatus = 2`: Aprobado.
- `Rejected` o `approvalStatus = 3`: Rechazado.
- `Suspended` o `approvalStatus = 4`: Suspendido.
- `isVisibleToClient = true`: Visible al cliente.
- `isVisibleToClient = false`: No visible al cliente.
- `statusId = 1` o `status = "Active"`: Activo.
- `statusId = 0` o `status = "Inactive"`: Inactivo.

## Vista SuperAdmin - Dashboard

Debe mostrar:

- negocios creados
- negocios activos/aprobados
- negocios pendientes de aprobacion
- dueños creados
- dueños activos
- staff creado
- usuarios clientes
- negocios sin dueño
- ultimos dueños registrados
- staff reciente
- auditoria reciente

Endpoint:

```http
GET /api/admin/dashboard/summary
```

Datos esperados en `value`:

```txt
totalBusinesses
activeBusinesses
pendingBusinesses
totalOwners
activeOwners
totalStaff
totalClients
businessesWithoutOwner
businessesWithoutOwnerCount
recentOwners
recentStaff
recentAuditLogs
```

Mensajes recomendados:

- "No hay datos recientes para mostrar."
- "Hay negocios pendientes de aprobacion."
- "Existen negocios sin dueño asignado."

## Vista SuperAdmin - Negocios

Debe mostrar:

- ID del negocio
- nombre
- dueño principal: `ownerName`
- email del dueño: `ownerEmail`
- telefono del dueño: `ownerPhone`
- ciudad
- pais
- categoria
- estado operativo
- estado de aprobacion
- visible al cliente
- fecha de creacion

Acciones:

- ver detalle
- aprobar
- rechazar
- suspender
- habilitar / inhabilitar
- ver dueño asociado

Endpoint para listado:

```http
GET /api/businesses
```

Endpoint para detalle:

```http
GET /api/businesses/{id}
```

Endpoint para aprobar:

```http
POST /api/admin/approvals/businesses/{businessId}/approve
```

Endpoint para rechazar:

```http
POST /api/admin/approvals/businesses/{businessId}/reject
```

Payload:

```json
{
  "reason": "No cumple requisitos de publicacion"
}
```

Endpoint para suspender:

```http
POST /api/admin/approvals/businesses/{businessId}/suspend
```

Payload:

```json
{
  "reason": "Informacion sensible pendiente de revision"
}
```

Endpoint para estado operativo:

```http
PUT /api/businesses/{id}/status
```

Regla:

El SuperAdmin debe poder ver negocios pendientes, aprobados, rechazados, suspendidos, activos e inactivos. Los negocios recien creados por Dueño deben quedar pendientes y no visibles.

## Vista SuperAdmin - Aprobaciones pendientes

Debe mostrar pestañas:

- Negocios
- Servicios
- Eventos
- Productos
- Promociones
- Descuentos
- Ads

Endpoint:

```http
GET /api/admin/approvals/pending
```

Campos comunes por tabla:

- ID
- negocio
- nombre o titulo
- descripcion resumida
- estado operativo
- estado de aprobacion
- visible al cliente
- fecha de creacion
- fecha de actualizacion si existe

Botones:

- Aprobar
- Rechazar
- Suspender
- Ver detalle

Validaciones:

- Rechazar y suspender deben pedir motivo.
- Aprobar puede ejecutarse directo, pero debe mostrar confirmacion.
- Tras cualquier accion, recargar la lista de pendientes.

Mensajes recomendados:

- "Este contenido quedara visible para clientes si tambien esta activo."
- "Indica el motivo del rechazo."
- "El registro fue enviado a suspendido y no sera visible al cliente."

## Vista SuperAdmin - Servicios

Debe mostrar:

- ID
- negocio
- nombre
- precio base
- moneda
- estado operativo
- estado de aprobacion
- visible al cliente
- fecha de creacion

Endpoint listado global:

```http
GET /api/admin/services
```

Acciones:

```http
POST /api/admin/approvals/services/{serviceId}/approve
POST /api/admin/approvals/services/{serviceId}/reject
POST /api/admin/approvals/services/{serviceId}/suspend
```

Regla:

Servicios creados o editados por Dueño/Staff deben permanecer ocultos hasta aprobacion.

## Vista SuperAdmin - Eventos

Debe mostrar:

- ID
- negocio
- titulo
- fecha inicio
- fecha fin
- estado operativo
- estado de aprobacion
- visible al cliente
- fecha de creacion

Endpoint listado global:

```http
GET /api/admin/events
```

Acciones:

```http
POST /api/admin/approvals/events/{eventId}/approve
POST /api/admin/approvals/events/{eventId}/reject
POST /api/admin/approvals/events/{eventId}/suspend
```

Regla:

Un evento publicado por el negocio no debe mostrarse publicamente si no esta aprobado.

## Vista SuperAdmin - Productos

Debe mostrar:

- ID
- negocio
- nombre
- categoria
- precio
- inventario
- disponible
- estado operativo
- estado de aprobacion
- visible al cliente
- fecha de creacion

Endpoint listado global:

```http
GET /api/admin/products
```

Acciones:

```http
POST /api/admin/approvals/products/{productId}/approve
POST /api/admin/approvals/products/{productId}/reject
POST /api/admin/approvals/products/{productId}/suspend
```

## Vista SuperAdmin - Promociones

Debe mostrar:

- ID
- negocio
- titulo
- tipo de promocion
- ciudad
- destacada
- fecha inicio
- fecha fin
- estado operativo
- estado de aprobacion
- visible al cliente

Endpoint listado global:

```http
GET /api/admin/promotions
```

Acciones:

```http
POST /api/admin/approvals/promotions/{promotionId}/approve
POST /api/admin/approvals/promotions/{promotionId}/reject
POST /api/admin/approvals/promotions/{promotionId}/suspend
```

## Vista SuperAdmin - Descuentos

Debe mostrar:

- ID
- negocio
- titulo
- tipo de descuento
- valor
- fecha inicio
- fecha fin
- estado operativo
- estado de aprobacion
- visible al cliente

Endpoint listado global:

```http
GET /api/admin/discounts
```

Acciones:

```http
POST /api/admin/approvals/discounts/{discountId}/approve
POST /api/admin/approvals/discounts/{discountId}/reject
POST /api/admin/approvals/discounts/{discountId}/suspend
```

## Vista SuperAdmin - Ads

Debe mostrar:

- ID campaña
- negocio
- nombre
- descripcion
- estado operativo de campaña
- estado de aprobacion
- visible al cliente
- fecha inicio
- fecha fin
- fecha de creacion

Endpoint listado global:

```http
GET /api/admin/ads
```

Acciones:

```http
POST /api/admin/ads/{campaignId}/approve
POST /api/admin/ads/{campaignId}/reject
POST /api/admin/ads/{campaignId}/suspend
```

Alternativa compatible:

```http
POST /api/admin/ads/campaigns/{campaignId}/approve
POST /api/admin/ads/campaigns/{campaignId}/reject
POST /api/admin/ads/campaigns/{campaignId}/suspend
```

Regla:

Una campaña recien creada por Dueño/Staff debe verse como pendiente/draft y no debe salir en feed publico.

## Vista SuperAdmin - Usuarios

Debe mostrar:

- ID
- nombre
- apellido
- email
- telefono
- rol
- estado
- fecha de creacion

Endpoints:

```http
GET  /api/admin/users
GET  /api/admin/users/{id}
POST /api/admin/users
PUT  /api/admin/users/{id}
PUT  /api/admin/users/{id}/status
GET  /api/admin/users/{id}/businesses
```

Formulario:

- nombre
- apellido
- documento
- tipo documento
- email
- telefono
- password si crea usuario
- rol
- estado

Validaciones:

- email valido
- telefono requerido si aplica
- password requerido al crear
- no duplicar email o telefono

## Vista SuperAdmin - Dueños de negocio

Debe mostrar:

- ID
- nombre
- apellido
- email
- telefono
- estado
- negocios asociados
- fecha de creacion

Endpoints:

```http
GET    /api/admin/business-owners
POST   /api/admin/business-owners
PUT    /api/admin/business-owners/{id}
PUT    /api/admin/business-owners/{id}/status
POST   /api/admin/businesses/{businessId}/owner
PUT    /api/admin/businesses/{businessId}/owner/{userId}
DELETE /api/admin/businesses/{businessId}/owner/{userId}
```

Formulario crear/editar:

- nombre
- apellido
- documento
- tipo documento
- email
- telefono
- password al crear
- estado

Mensajes recomendados:

- "Dueño creado correctamente."
- "Dueño inhabilitado. No podra operar negocios hasta reactivarse."
- "Dueño asignado al negocio."

## Vista SuperAdmin - Staff por negocio

Debe mostrarse desde detalle de negocio o ruta dedicada.

Campos:

- ID
- nombre
- apellido
- email
- telefono
- estado
- permisos
- activo en negocio

Endpoint:

```http
GET /api/admin/businesses/{businessId}/staff
```

Regla:

SuperAdmin puede gestionar staff de cualquier negocio. El Dueño usa la misma ruta, pero solo para sus negocios.

## Vista SuperAdmin - Reservas

Debe mostrar:

- ID
- negocio
- cliente
- servicio
- evento si aplica
- fecha de reserva
- numero de personas
- estado
- fecha de creacion

Endpoint:

```http
GET /api/admin/bookings
```

Acciones:

- ver detalle
- filtrar por negocio
- filtrar por fecha
- filtrar por estado

## Vista SuperAdmin - Pagos

Debe mostrar intenciones y transacciones en pestañas.

Endpoints:

```http
GET /api/admin/payments/intents
GET /api/admin/payments/transactions
```

Campos sugeridos:

- ID
- usuario
- negocio si aplica
- monto
- moneda
- estado
- proveedor
- referencia
- fecha

## Vista SuperAdmin - Auditoria

Debe mostrar:

- ID
- fecha
- actor
- rol actor
- accion
- recurso
- recurso ID
- metadata

Endpoints:

```http
GET /api/admin/audit-logs
GET /api/admin/audit-logs/{id}
```

Mensajes recomendados:

- "No hay eventos de auditoria para los filtros actuales."
- "Accion registrada por el backend."

## Respuesta esperada resumida

La mayoria de endpoints responden con:

```json
{
  "status": true,
  "value": {}
}
```

En errores funcionales:

```json
{
  "status": false,
  "message": "Mensaje del backend"
}
```

El frontend debe validar `status` o `success`, no solo HTTP 200.

## Endpoints faltantes o dudas para backend

- Confirmar si `PUT /api/businesses/{id}/status` espera payload `{ "statusId": 1 }` o una forma distinta.
- Confirmar si los listados globales `GET /api/admin/services|events|products|promotions|discounts|ads|bookings` necesitan paginacion/filtros server-side o si por ahora el frontend filtra localmente.
- Confirmar contrato exacto de campos de pagos porque depende de los DTO internos de payment.
