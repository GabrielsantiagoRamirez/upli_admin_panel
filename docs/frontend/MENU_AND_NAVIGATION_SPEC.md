# Menu And Navigation Spec

Documento funcional para definir menu lateral, navegacion, dashboards iniciales, rutas, orden de modulos, visibilidad por rol, estados visuales y reglas comunes de UI para SuperAdmin, Dueño de negocio y Staff.

Documentos relacionados:

- `docs/frontend/SUPERADMIN_FRONT_SPEC.md`
- `docs/frontend/BUSINESS_OWNER_FRONT_SPEC.md`
- `docs/frontend/STAFF_FRONT_SPEC.md`

## 1. Reglas generales de navegacion

El frontend no debe usar solo `roleId` para decidir layout, rutas o permisos.

SuperAdmin se identifica por:

- `accountKind = "PlatformAdmin"`
- `roleName = "SuperAdmin"`

Dueño de negocio se identifica por:

- `accountKind = "BusinessOwner"`
- `roleName = "BusinessOwner"`
- `businessRoleId = 1`

Staff se identifica por:

- `accountKind = "BusinessStaff"`
- `roleName = "Staff"`
- `businessRoleId = 2`
- `businessId` con valor

Staff y Dueño pueden compartir `roleId = 2`; por eso la navegacion debe usar `accountKind`, `roleName` y `businessRoleId`.

Reglas comunes:

- Si no hay token, enviar a login.
- Si `accountKind = "PlatformAdmin"`, usar layout SuperAdmin.
- Si `accountKind = "BusinessOwner"`, usar layout Dueño.
- Si `accountKind = "BusinessStaff"`, usar layout Staff.
- Si Staff no trae `businessId`, bloquear panel y mostrar: "Tu sesion no tiene negocio asignado. Contacta al dueño."
- No renderizar botones ni modulos no permitidos, aunque el backend tambien valide.
- Si backend responde `401`, cerrar sesion.
- Si backend responde `403`, mostrar: "No tienes permiso para esta accion."
- Si backend responde `400`, mostrar mensaje del backend.
- No asumir exito solo por HTTP 200; validar `status` o `success`.

## 2. Sidebar SuperAdmin

Visible para `PlatformAdmin`.

| Orden | Label | Ruta | Icono sugerido | Descripcion | Endpoint principal | Visible para |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Dashboard | `/admin/dashboard` | `LayoutDashboard` | Resumen general de plataforma | `GET /api/admin/dashboard/summary` | SuperAdmin |
| 2 | Usuarios | `/admin/users` | `Users` | Gestion de usuarios administrativos/clientes segun backend | `GET /api/admin/users` | SuperAdmin |
| 3 | Dueños de negocio | `/admin/business-owners` | `UserRoundCog` | Crear, editar, activar e inhabilitar dueños | `GET /api/admin/business-owners` | SuperAdmin |
| 4 | Negocios | `/admin/businesses` | `Building2` | Ver todos los negocios y su dueño principal | `GET /api/businesses` | SuperAdmin |
| 5 | Aprobaciones | `/admin/approvals` | `BadgeCheck` | Revisar contenido pendiente | `GET /api/admin/approvals/pending` | SuperAdmin |
| 6 | Servicios | `/admin/services` | `ConciergeBell` | Listado global de servicios | `GET /api/admin/services` | SuperAdmin |
| 7 | Eventos | `/admin/events` | `CalendarDays` | Listado global de eventos | `GET /api/admin/events` | SuperAdmin |
| 8 | Productos | `/admin/products` | `Package` | Listado global de productos | `GET /api/admin/products` | SuperAdmin |
| 9 | Promociones | `/admin/promotions` | `Megaphone` | Listado global de promociones | `GET /api/admin/promotions` | SuperAdmin |
| 10 | Descuentos | `/admin/discounts` | `BadgePercent` | Listado global de descuentos | `GET /api/admin/discounts` | SuperAdmin |
| 11 | Ads | `/admin/ads` | `RectangleHorizontal` | Campañas publicitarias | `GET /api/admin/ads` | SuperAdmin |
| 12 | Reservas | `/admin/bookings` | `BookOpenCheck` | Reservas globales | `GET /api/admin/bookings` | SuperAdmin |
| 13 | Pagos | `/admin/payments` | `CreditCard` | Intenciones y transacciones | `GET /api/admin/payments/intents` | SuperAdmin |
| 14 | Auditoria | `/admin/audit` | `ScrollText` | Acciones recientes del sistema | `GET /api/admin/audit-logs` | SuperAdmin |

## 3. Dashboard SuperAdmin

Ruta:

```txt
/admin/dashboard
```

Endpoint principal:

```http
GET /api/admin/dashboard/summary
```

Debe mostrar cards/resumen de:

- negocios creados: `totalBusinesses`
- negocios activos: `activeBusinesses`
- negocios pendientes: `pendingBusinesses`
- negocios rechazados/suspendidos si el backend los expone o se calculan desde listados
- dueños creados: `totalOwners`
- dueños activos: `activeOwners`
- staff creado: `totalStaff`
- usuarios clientes: `totalClients`
- negocios sin dueño: `businessesWithoutOwnerCount`
- aprobaciones pendientes: usar `pendingBusinesses` y/o `GET /api/admin/approvals/pending`
- ultimas acciones de auditoria: `recentAuditLogs`

Debe mostrar secciones:

- resumen de metricas
- ultimos dueños registrados
- staff reciente
- negocios sin dueño
- auditoria reciente

Accesos rapidos:

- Ver aprobaciones pendientes: `/admin/approvals`
- Crear dueño: `/admin/business-owners`
- Ver negocios: `/admin/businesses`
- Ver auditoria: `/admin/audit`

Mensajes recomendados:

- "No hay datos recientes para mostrar."
- "Hay contenido pendiente de aprobacion."
- "Existen negocios sin dueño asignado."

## 4. Sidebar Dueño de negocio

Visible para `BusinessOwner`.

| Orden | Label | Ruta | Icono sugerido | Descripcion | Endpoint principal | Visible para |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Dashboard | `/owner/dashboard` | `LayoutDashboard` | Resumen del dueño y negocio activo | `GET /api/businesses` | BusinessOwner |
| 2 | Mis negocios | `/owner/businesses` | `Building2` | Negocios asociados al dueño | `GET /api/businesses` | BusinessOwner |
| 3 | Crear negocio | `/owner/businesses/new` | `CirclePlus` | Alta de negocio pendiente de aprobacion | `POST /api/businesses` | BusinessOwner |
| 4 | Staff | `/owner/businesses/:businessId/staff` | `UsersRound` | Gestion de empleados y permisos | `GET /api/admin/businesses/{businessId}/staff` | BusinessOwner con negocio activo |
| 5 | Servicios | `/owner/businesses/:businessId/services` | `ConciergeBell` | Servicios del negocio activo | `GET /api/businesses/{businessId}/services` | BusinessOwner con negocio activo |
| 6 | Eventos | `/owner/businesses/:businessId/events` | `CalendarDays` | Eventos del negocio activo | `GET /api/events?clubId={businessId}` | BusinessOwner con negocio activo |
| 7 | Reservas | `/owner/businesses/:businessId/bookings` | `BookOpenCheck` | Reservas del negocio activo | `GET /api/bookings/by-business/{businessId}` | BusinessOwner con negocio activo |
| 8 | Pagos | `/owner/businesses/:businessId/payments` | `CreditCard` | Pagos del negocio activo | `GET /api/businesses/{businessId}/payments/intents` | BusinessOwner con negocio activo |
| 9 | Promociones | `/owner/businesses/:businessId/promotions` | `Megaphone` | Promociones del negocio activo | `GET /api/businesses/{businessId}/promotions` | BusinessOwner con negocio activo |
| 10 | Descuentos | `/owner/businesses/:businessId/discounts` | `BadgePercent` | Descuentos del negocio activo | `GET /api/businesses/{businessId}/discounts` | BusinessOwner con negocio activo |
| 11 | Productos | `/owner/businesses/:businessId/products` | `Package` | Productos del negocio activo | `GET /api/businesses/{businessId}/products` | BusinessOwner con negocio activo |
| 12 | Ads | `/owner/businesses/:businessId/ads` | `RectangleHorizontal` | Campañas y banners del negocio activo | `GET /api/businesses/{businessId}/ads/campaigns` | BusinessOwner con negocio activo |

Reglas:

- Si el dueño tiene 0 negocios, mostrar dashboard vacio con CTA "Crear mi primer negocio".
- Si tiene 1 negocio, puede seleccionarse automaticamente, pero debe mostrarse selector/resumen visible.
- Si tiene varios negocios, debe seleccionar el negocio activo.
- Si tiene 3 negocios, deshabilitar "Crear negocio" con mensaje: "Alcanzaste el limite inicial de 3 negocios."
- Todo lo creado por el dueño queda pendiente de aprobacion del SuperAdmin.
- El dueño no puede aprobar, rechazar ni suspender.
- Las rutas con `:businessId` no deben estar activas hasta tener negocio seleccionado.

## 5. Dashboard Dueño de negocio

Ruta:

```txt
/owner/dashboard
```

Endpoint base:

```http
GET /api/businesses
```

Para datos por negocio seleccionado usar endpoints documentados en `BUSINESS_OWNER_FRONT_SPEC.md`.

Debe mostrar:

- negocios totales
- negocios activos
- negocios pendientes de aprobacion
- reservas de hoy
- reservas del mes
- pagos/ingresos si existen datos
- servicios activos
- servicios pendientes
- eventos proximos
- productos pendientes
- promociones/descuentos activos
- campañas ads pendientes

Accesos rapidos:

- Crear negocio: `/owner/businesses/new`
- Crear servicio: `/owner/businesses/:businessId/services`
- Crear evento: `/owner/businesses/:businessId/events`
- Ver reservas: `/owner/businesses/:businessId/bookings`
- Crear producto: `/owner/businesses/:businessId/products`
- Crear promocion: `/owner/businesses/:businessId/promotions`
- Gestionar staff: `/owner/businesses/:businessId/staff`

Reglas de UI:

- Mostrar selector de negocio activo en el header del panel.
- Si no hay negocio activo, bloquear accesos rapidos operativos.
- Mostrar badges de aprobacion y visibilidad en las tarjetas de negocio.
- No usar textos como "publicado" o "visible" si `isVisibleToClient = false`.

## 6. Sidebar Staff

Visible para `BusinessStaff`.

| Orden | Label | Ruta | Icono sugerido | Permiso requerido | Endpoint principal |
| --- | --- | --- | --- | --- | --- |
| 1 | Inicio | `/staff` | `LayoutDashboard` | sesion Staff valida | endpoints segun permisos |
| 2 | Servicios | `/staff/services` | `ConciergeBell` | `services.view` | `GET /api/businesses/{businessId}/services` |
| 3 | Eventos | `/staff/events` | `CalendarDays` | `events.view` | `GET /api/events?clubId={businessId}` |
| 4 | Reservas | `/staff/bookings` | `BookOpenCheck` | `bookings.view` | `GET /api/bookings/by-business/{businessId}` |
| 5 | Pagos | `/staff/payments` | `CreditCard` | `payments.view` | `GET /api/businesses/{businessId}/payments/intents` |
| 6 | Promociones | `/staff/promotions` | `Megaphone` | `promotions.view` | `GET /api/businesses/{businessId}/promotions` |
| 7 | Descuentos | `/staff/discounts` | `BadgePercent` | `discounts.view` | `GET /api/businesses/{businessId}/discounts` |
| 8 | Productos | `/staff/products` | `Package` | `products.view` | `GET /api/businesses/{businessId}/products` |
| 9 | Ads | `/staff/ads` | `RectangleHorizontal` | `ads.view` | `GET /api/businesses/{businessId}/ads/campaigns` |

Reglas:

- Si no tiene permisos visibles, mostrar: "No tienes modulos asignados. Solicita permisos al dueño del negocio."
- No mostrar modulos sin `*.view`.
- No mostrar botones crear sin `*.create`.
- No mostrar botones editar/eliminar/cambiar estado sin `*.edit`.
- Staff no puede aprobar, rechazar, suspender, crear negocios, gestionar dueños ni gestionar staff.
- Staff solo opera dentro de su `businessId`.
- El `businessId` debe venir del login, no de seleccion manual.

## 7. Dashboard Staff

Ruta:

```txt
/staff
```

Debe mostrar:

- nombre del usuario
- negocio asignado
- `businessId`
- modulos disponibles
- accesos rapidos a modulos permitidos
- resumen simple de reservas/servicios/eventos si los permisos lo permiten

Reglas por permiso:

- Si tiene `bookings.view`, mostrar reservas recientes desde `GET /api/bookings/by-business/{businessId}`.
- Si tiene `services.view`, mostrar servicios recientes desde `GET /api/businesses/{businessId}/services`.
- Si tiene `events.view`, mostrar eventos proximos desde `GET /api/events?clubId={businessId}`.
- Si tiene `payments.view`, mostrar pagos recientes desde `GET /api/businesses/{businessId}/payments/transactions`.

Si un endpoint responde 403:

- ocultar ese bloque
- mostrar mensaje local: "No tienes permiso para ver esta informacion."
- no cerrar sesion salvo que tambien exista 401

Accesos rapidos:

- Solo mostrar accesos a modulos donde tenga `*.view`.
- Solo mostrar boton crear dentro del acceso rapido si tiene `*.create`.

## 8. Estados visuales globales

| Estado backend | Label UI | Color sugerido | Uso |
| --- | --- | --- | --- |
| `PendingApproval` / `approvalStatus = 1` | Pendiente de aprobacion | amarillo | contenido creado esperando revision |
| `Approved` / `approvalStatus = 2` | Aprobado | verde | autorizado por SuperAdmin |
| `Rejected` / `approvalStatus = 3` | Rechazado | rojo | no aprobado |
| `Suspended` / `approvalStatus = 4` | Suspendido | gris oscuro | bloqueado por administracion |
| `statusId = 1` / `Active` | Activo | verde | registro operativo |
| `statusId = 0` / `Inactive` | Inactivo | gris | registro no operativo |
| `isVisibleToClient = true` | Visible al cliente | azul | puede mostrarse publicamente si tambien cumple aprobacion/activo |
| `isVisibleToClient = false` | No visible | naranja | oculto para clientes |

Reglas:

- Mostrar al menos dos badges cuando aplique: aprobacion y visibilidad.
- No reemplazar aprobacion por estado operativo; son conceptos distintos.
- En Ads, mostrar estado de campaña y aprobacion por separado.

## 9. Reglas comunes de botones

### Botones SuperAdmin

Puede ver:

- Ver detalle
- Aprobar
- Rechazar
- Suspender
- Habilitar
- Inhabilitar
- Filtrar
- Ver auditoria relacionada

Reglas:

- Rechazar y suspender deben solicitar motivo cuando el endpoint lo acepte.
- Aprobar debe pedir confirmacion si el contenido se volvera visible al cliente.
- Despues de aprobar, rechazar, suspender o cambiar estado, recargar lista.

### Botones Dueño

Puede ver:

- Crear
- Editar
- Eliminar o inhabilitar si aplica
- Ver estado
- Subir archivos
- Gestionar staff
- Ver pagos
- Ver reservas

No puede ver:

- Aprobar
- Rechazar
- Suspender
- Crear SuperAdmin
- Crear otro Dueño desde Staff

Reglas:

- Despues de crear o editar contenido, mostrar mensaje de pendiente de aprobacion.
- No mostrar "publicado" si `isVisibleToClient = false`.
- Deshabilitar crear negocio al llegar a 3 negocios.

### Botones Staff

Dependen 100% de permisos:

- `*.view`: ver/listar
- `*.create`: crear
- `*.edit`: editar, eliminar, cambiar estado o cancelar segun modulo

No puede ver:

- Aprobar
- Rechazar
- Suspender
- Crear negocios
- Gestionar staff
- Gestionar dueños

Reglas:

- Si no tiene `*.create`, ocultar boton Crear.
- Si no tiene `*.edit`, ocultar Editar, Eliminar, Cambiar estado, Publicar o Cancelar.
- Si una accion falla con 403, ocultar accion y mostrar mensaje de permiso.

## 10. Tablas mock por modulo

### Negocios

| Columna | Campo esperado | Tipo visual | Observacion |
| --- | --- | --- | --- |
| ID | `id` | texto | identificador |
| Nombre | `name` | texto | nombre del negocio |
| Dueño | `ownerName` | texto | principal owner activo |
| Ciudad | `city` | texto | ubicacion |
| Pais | `country` | texto | ubicacion |
| Categoria | `category` | texto/badge | depende catalogo UI |
| Estado operativo | `statusId` | badge | usar tabla global |
| Estado aprobacion | `approvalStatus` | badge | usar tabla global |
| Visible | `isVisibleToClient` | badge | visible/no visible |
| Creacion | `creationDate` | fecha | formato local |
| Acciones | `actions` | botones | segun rol/permisos |

### Servicios

| Columna | Campo esperado | Tipo visual | Observacion |
| --- | --- | --- | --- |
| ID | `id` | texto | identificador |
| Nombre | `name` | texto | servicio |
| Negocio | `businessName` | texto | global admin |
| Precio | `basePrice` | moneda | usar moneda |
| Moneda | `currency` | texto | COP por defecto |
| Estado operativo | `status` / `isActive` | badge | activo/inactivo |
| Estado aprobacion | `approvalStatus` | badge | usar tabla global |
| Visible | `isVisibleToClient` | badge | visible/no visible |
| Acciones | `actions` | botones | segun rol/permisos |

### Eventos

| Columna | Campo esperado | Tipo visual | Observacion |
| --- | --- | --- | --- |
| ID | `id` | texto | identificador |
| Titulo | `title` / `name` | texto | depende endpoint |
| Negocio | `businessName` | texto | global admin |
| Inicio | `startDate` / `startsAt` | fecha | fecha/hora |
| Fin | `endDate` / `endsAt` | fecha | fecha/hora |
| Estado operativo | `statusId` | badge | activo/cancelado si aplica |
| Estado aprobacion | `approvalStatus` | badge | usar tabla global |
| Visible | `isVisibleToClient` | badge | visible/no visible |
| Acciones | `actions` | botones | segun rol/permisos |

### Productos

| Columna | Campo esperado | Tipo visual | Observacion |
| --- | --- | --- | --- |
| ID | `id` | texto | identificador |
| Nombre | `name` | texto | producto |
| Categoria | `category` | texto/badge | categoria interna |
| Precio | `price` | moneda | usar `currency` |
| Stock | `stockQuantity` | numero | puede ser null |
| Disponible | `isAvailable` | badge | disponible/no disponible |
| Estado operativo | `isActive` | badge | activo/inactivo |
| Estado aprobacion | `approvalStatus` | badge | usar tabla global |
| Visible | `isVisibleToClient` | badge | visible/no visible |
| Acciones | `actions` | botones | segun rol/permisos |

### Promociones

| Columna | Campo esperado | Tipo visual | Observacion |
| --- | --- | --- | --- |
| ID | `id` | texto | identificador |
| Titulo | `title` / `name` | texto | promocion |
| Tipo | `promotionType` | texto/badge | tipo promocion |
| Ciudad | `city` | texto | puede ser null |
| Destacada | `isHighlighted` | badge | si/no |
| Inicio | `startsAt` | fecha | vigencia |
| Fin | `endsAt` | fecha | vigencia |
| Estado aprobacion | `approvalStatus` | badge | usar tabla global |
| Visible | `isVisibleToClient` | badge | visible/no visible |
| Acciones | `actions` | botones | segun rol/permisos |

### Descuentos

| Columna | Campo esperado | Tipo visual | Observacion |
| --- | --- | --- | --- |
| ID | `id` | texto | identificador |
| Titulo | `title` / `name` | texto | descuento |
| Tipo | `discountType` | texto/badge | porcentaje/fijo |
| Valor | `value` | numero/moneda | depende tipo |
| Inicio | `startsAt` | fecha | vigencia |
| Fin | `endsAt` | fecha | vigencia |
| Estado aprobacion | `approvalStatus` | badge | usar tabla global |
| Visible | `isVisibleToClient` | badge | visible/no visible |
| Acciones | `actions` | botones | segun rol/permisos |

### Ads

| Columna | Campo esperado | Tipo visual | Observacion |
| --- | --- | --- | --- |
| ID | `id` | texto | campaña |
| Nombre | `name` | texto | campaña |
| Negocio | `businessName` | texto | global admin |
| Inicio | `startsAt` | fecha | vigencia |
| Fin | `endsAt` | fecha | vigencia |
| Estado campaña | `status` | badge | draft/active/suspended segun mapeo UI |
| Estado aprobacion | `approvalStatus` | badge | pending/approved/rejected/suspended |
| Visible | `isVisibleToClient` | badge | visible/no visible |
| Acciones | `actions` | botones | segun rol/permisos |

### Reservas

| Columna | Campo esperado | Tipo visual | Observacion |
| --- | --- | --- | --- |
| ID | `id` | texto | identificador |
| Negocio | `businessName` | texto | global admin |
| Cliente | `clientName` | texto | cliente |
| Servicio | `serviceName` | texto | servicio |
| Evento | `eventId` | texto | opcional |
| Fecha reserva | `bookingDate` | fecha | fecha/hora |
| Personas | `peopleNumber` | numero | cantidad |
| Estado | `statusId` | badge | segun catalogo UI |
| Acciones | `actions` | botones | segun rol/permisos |

### Pagos

| Columna | Campo esperado | Tipo visual | Observacion |
| --- | --- | --- | --- |
| ID | `id` | texto | identificador |
| Usuario | `userId` / `clientName` | texto | depende DTO |
| Negocio | `businessId` / `businessName` | texto | si aplica |
| Monto | `amount` | moneda | usar currency |
| Moneda | `currency` | texto | COP por defecto |
| Estado | `status` | badge | estado pago |
| Referencia | `reference` | texto | provider/reference |
| Fecha | `createdAt` | fecha | creacion |

### Staff

| Columna | Campo esperado | Tipo visual | Observacion |
| --- | --- | --- | --- |
| ID | `id` | texto | usuario |
| Nombre | `name` | texto | empleado |
| Apellido | `lastname` | texto | empleado |
| Email | `email` | texto | contacto |
| Telefono | `phone` | texto | contacto |
| Estado | `statusId` | badge | activo/inactivo |
| Activo negocio | `isActiveInBusiness` | badge | relacion MANAGE |
| Permisos | `permissions` | chips | catalogo cerrado |
| Acciones | `actions` | botones | dueño/admin |

### Usuarios

| Columna | Campo esperado | Tipo visual | Observacion |
| --- | --- | --- | --- |
| ID | `id` | texto | usuario |
| Nombre | `name` | texto | nombre |
| Apellido | `lastname` | texto | apellido |
| Email | `email` | texto | contacto |
| Telefono | `phone` | texto | contacto |
| Rol | `roleId` / `roleName` | badge | mapear UI |
| Estado | `statusId` | badge | activo/inactivo |
| Creacion | `creationDate` | fecha | fecha |
| Acciones | `actions` | botones | SuperAdmin |

### Dueños

| Columna | Campo esperado | Tipo visual | Observacion |
| --- | --- | --- | --- |
| ID | `id` | texto | CLUB_USER |
| Nombre | `name` | texto | dueño |
| Apellido | `lastname` | texto | dueño |
| Email | `email` | texto | contacto |
| Telefono | `phone` | texto | contacto |
| Estado | `statusId` | badge | activo/inactivo |
| Negocios | `businesses` | chips/lista | negocios asociados |
| Creacion | `creationDate` | fecha | fecha |
| Acciones | `actions` | botones | SuperAdmin |

### Auditoria

| Columna | Campo esperado | Tipo visual | Observacion |
| --- | --- | --- | --- |
| ID | `id` | texto | auditoria |
| Fecha | `createdAt` | fecha | fecha/hora |
| Actor | `actorUserId` | texto | usuario |
| Rol actor | `actorRoleId` | badge | rol |
| Accion | `action` | texto/badge | accion ejecutada |
| Recurso | `resourceType` | texto | entidad |
| Recurso ID | `resourceId` | texto | identificador |
| Metadata | `metadata` | texto expandible | detalle |

## 11. Reglas de carga y errores

El frontend debe:

- Mostrar loading por vista.
- Mostrar skeleton o spinner en tablas grandes.
- Mostrar empty state cuando no hay datos.
- Mostrar error si `status = false`.
- No asumir exito solo por HTTP 200.
- Manejar `401` cerrando sesion.
- Manejar `403` mostrando "No tienes permiso para esta accion."
- Manejar `400` mostrando mensaje del backend.
- Recargar la lista despues de crear, editar, aprobar, rechazar, suspender o cambiar estado.
- Mantener filtros visibles despues de recargar, si es posible.
- Deshabilitar botones mientras una accion esta en progreso.
- Mostrar confirmacion antes de acciones destructivas, suspender, rechazar o inhabilitar.

Mensajes comunes:

- Loading: "Cargando informacion..."
- Empty state: "No hay datos para mostrar."
- Error 400: usar mensaje del backend.
- Error 401: "Tu sesion expiro. Inicia sesion nuevamente."
- Error 403: "No tienes permiso para esta accion."
- Error generico: "No se pudo completar la accion. Intenta nuevamente."
- Exito pendiente: "Guardado. Queda pendiente de aprobacion."

## 12. Resultado esperado

Este documento debe permitir que frontend implemente:

- menu lateral por rol
- dashboards iniciales por rol
- rutas base
- reglas de visibilidad de modulos
- reglas de botones por rol/permisos
- badges globales de estado
- tablas base por modulo
- manejo comun de carga, empty states y errores

No se modifican endpoints, backend ni migraciones desde este documento.

## Dudas o inconsistencias encontradas

- `BUSINESS_OWNER_FRONT_SPEC.md` no incluye `/owner/dashboard` en su seccion inicial de rutas sugeridas, pero este documento lo define como dashboard principal del Dueño.
- El dashboard Dueño requiere metricas como reservas del mes, ingresos o campañas pendientes; actualmente se calculan combinando endpoints por negocio, no hay endpoint unico de resumen para Dueño documentado.
- El dashboard Staff requiere resumen por permisos; actualmente se calcula llamando endpoints modulares segun `permissions`, no hay endpoint unico de resumen Staff documentado.
- El mapeo visual exacto de estados numericos de Ads `status` debe confirmarse con backend o definirse en frontend.
- El payload exacto de cambios de estado de reservas y negocios sigue como duda en los specs existentes.
