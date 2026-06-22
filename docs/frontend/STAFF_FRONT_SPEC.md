# Staff Front Spec

Documento funcional para construir el panel Staff. La navegacion debe activarse cuando el login devuelva `accountKind = "BusinessStaff"`, `roleName = "Staff"`, `businessRoleId = 2` y `businessId` con valor.

## Rutas sugeridas

Las rutas deben construirse con el `businessId` del login.

```txt
/staff
/staff/services
/staff/events
/staff/bookings
/staff/payments
/staff/promotions
/staff/discounts
/staff/products
/staff/ads
/staff/chat
```

## Modulos visibles

El menu Staff debe ser dinamico segun `permissions`.

```txt
services.view      -> mostrar Servicios
events.view        -> mostrar Eventos
bookings.view      -> mostrar Reservas
payments.view      -> mostrar Pagos
promotions.view    -> mostrar Promociones
discounts.view     -> mostrar Descuentos
products.view      -> mostrar Productos
ads.view           -> mostrar Ads
chat.view/chat.edit -> mostrar Chat
```

Si el Staff no tiene ningun permiso visible, mostrar:

"No tienes modulos asignados. Solicita permisos al dueño del negocio."

## Reglas generales

- Staff no puede crear negocios.
- Staff no puede gestionar dueños.
- Staff no puede gestionar otros staff.
- Staff no puede aprobar, rechazar ni suspender contenido.
- Staff solo opera dentro de su `businessId`.
- Staff solo ve botones si tiene el permiso correspondiente.
- El backend valida permisos; el frontend debe ocultar acciones, pero tambien manejar `403 Forbidden`.
- Todo lo que Staff cree o edite queda pendiente de aprobacion y no visible al cliente.

## Datos de sesion que debe usar frontend

Del login:

```json
{
  "roleId": 2,
  "roleName": "Staff",
  "accountKind": "BusinessStaff",
  "businessRoleId": 2,
  "businessId": 10,
  "permissions": ["services.view", "bookings.edit"]
}
```

Reglas:

- Si `businessId` viene `null`, no permitir entrar al panel Staff.
- Si `permissions` viene vacio, mostrar pantalla sin modulos asignados.
- No usar `roleId` como unica condicion porque Dueño y Staff comparten `roleId = 2`.

## Matriz de permisos

```txt
services.view       -> listar/ver servicios
services.create     -> crear servicios
services.edit       -> editar/eliminar servicios

events.view         -> listar/ver eventos
events.create       -> crear eventos
events.edit         -> editar/publicar/cancelar eventos

bookings.view       -> listar/ver reservas
bookings.edit       -> cambiar estado de reservas

payments.view       -> ver pagos

promotions.view     -> listar/ver promociones
promotions.create   -> crear promociones
promotions.edit     -> editar/eliminar promociones

discounts.view      -> listar/ver descuentos
discounts.create    -> crear descuentos
discounts.edit      -> editar/eliminar descuentos

products.view       -> listar/ver productos
products.create     -> crear productos
products.edit       -> editar/eliminar productos

ads.view            -> listar/ver campañas y banners
ads.create          -> crear campañas y banners
ads.edit            -> editar/eliminar campañas y banners
```

## Estados que debe pintar

- Pendiente de aprobacion
- Aprobado
- Rechazado
- Suspendido
- Activo
- Inactivo
- Visible al cliente
- No visible al cliente

Mensajes recomendados:

- "Guardado. Queda pendiente de aprobacion del SuperAdmin."
- "No tienes permiso para realizar esta accion."
- "Este contenido aun no es visible para clientes."
- "Accion no disponible para tu perfil."

## Vista Staff - Inicio

Debe mostrar:

- nombre del usuario
- negocio asignado: `businessId`
- resumen de modulos disponibles
- accesos rapidos solo a modulos con permiso `*.view`

Endpoint opcional para cargar negocio:

```http
GET /api/businesses/{businessId}
```

Regla:

Staff solo debe ver informacion del negocio asignado. Si backend responde 403, cerrar acceso a esa vista y mostrar mensaje.

## Vista Staff - Servicios

Visible si tiene:

```txt
services.view
```

Debe mostrar:

- ID
- nombre
- descripcion
- precio base
- moneda
- estado operativo
- estado de aprobacion
- visible al cliente
- fecha creacion

Endpoint listado:

```http
GET /api/businesses/{businessId}/services
```

Botones:

- Ver detalle: requiere `services.view`
- Crear: requiere `services.create`
- Editar: requiere `services.edit`
- Eliminar: requiere `services.edit`

Endpoint crear:

```http
POST /api/businesses/{businessId}/services
```

Formulario:

- nombre
- descripcion
- precio base
- moneda
- activo

Endpoint editar:

```http
PUT /api/businesses/{businessId}/services/{serviceId}
```

Endpoint eliminar:

```http
DELETE /api/businesses/{businessId}/services/{serviceId}
```

Regla:

Crear o editar deja el servicio pendiente y no visible.

## Vista Staff - Eventos

Visible si tiene:

```txt
events.view
```

Debe mostrar:

- ID
- titulo
- descripcion
- fecha inicio
- fecha fin
- estado operativo
- estado de aprobacion
- visible al cliente

Endpoint listado:

```http
GET /api/events?clubId={businessId}
```

Botones:

- Ver detalle: requiere `events.view`
- Crear: requiere `events.create`
- Editar: requiere `events.edit`
- Publicar: requiere `events.edit`
- Cancelar: requiere `events.edit`

Endpoint crear:

```http
POST /api/events
```

Payload minimo esperado:

```json
{
  "clubId": 10,
  "title": "Evento demo",
  "description": "Descripcion",
  "startDate": "2026-06-17T20:00:00",
  "endDate": "2026-06-17T23:00:00"
}
```

Endpoints editar/publicar/cancelar:

```http
PUT /api/events/{id}
PUT /api/events/{id}/publish
PUT /api/events/{id}/cancel
```

Regla:

Publicar no significa visible al cliente si el evento no esta aprobado.

## Vista Staff - Reservas

Visible si tiene:

```txt
bookings.view
```

Debe mostrar:

- ID
- cliente
- servicio
- evento si aplica
- fecha reserva
- numero de personas
- estado
- notas

Endpoint listado:

```http
GET /api/bookings/by-business/{businessId}
```

Botones:

- Ver detalle: requiere `bookings.view`
- Cambiar estado: requiere `bookings.edit`

Endpoint cambiar estado:

```http
PUT /api/bookings/{id}/status
```

Validaciones:

- confirmar antes de cambiar estado
- no mostrar boton si no tiene `bookings.edit`

## Vista Staff - Pagos

Visible si tiene:

```txt
payments.view
```

Debe mostrar:

- ID
- cliente
- monto
- moneda
- estado
- referencia
- fecha

Endpoints:

```http
GET /api/businesses/{businessId}/payments/intents
GET /api/businesses/{businessId}/payments/transactions
```

Acciones:

- ver listado
- ver detalle si la respuesta lo permite
- filtrar localmente por fecha/estado

Regla:

Staff sin `payments.view` no debe ver menu Pagos ni llamar endpoints de pagos.

## Vista Staff - Promociones

Visible si tiene:

```txt
promotions.view
```

Debe mostrar:

- ID
- titulo
- descripcion
- tipo
- ciudad
- destacada
- fecha inicio
- fecha fin
- estado operativo
- estado de aprobacion
- visible al cliente

Endpoints:

```http
GET    /api/businesses/{businessId}/promotions
POST   /api/businesses/{businessId}/promotions
PUT    /api/businesses/{businessId}/promotions/{promotionId}
DELETE /api/businesses/{businessId}/promotions/{promotionId}
```

Botones:

- Crear: requiere `promotions.create`
- Editar: requiere `promotions.edit`
- Eliminar: requiere `promotions.edit`

Formulario:

- titulo
- descripcion
- tipo de promocion
- fecha inicio
- fecha fin
- ciudad
- destacada
- activo

## Vista Staff - Descuentos

Visible si tiene:

```txt
discounts.view
```

Debe mostrar:

- ID
- titulo
- descripcion
- tipo
- valor
- fecha inicio
- fecha fin
- estado operativo
- estado de aprobacion
- visible al cliente

Endpoints:

```http
GET    /api/businesses/{businessId}/discounts
POST   /api/businesses/{businessId}/discounts
PUT    /api/businesses/{businessId}/discounts/{discountId}
DELETE /api/businesses/{businessId}/discounts/{discountId}
```

Botones:

- Crear: requiere `discounts.create`
- Editar: requiere `discounts.edit`
- Eliminar: requiere `discounts.edit`

Formulario:

- titulo
- descripcion
- tipo de descuento
- valor
- fecha inicio
- fecha fin
- activo

## Vista Staff - Productos

Visible si tiene:

```txt
products.view
```

Debe mostrar:

- ID
- nombre
- descripcion
- categoria
- precio
- moneda
- stock
- disponible
- restriccion de edad
- estado operativo
- estado de aprobacion
- visible al cliente

Endpoints:

```http
GET    /api/businesses/{businessId}/products
POST   /api/businesses/{businessId}/products
PUT    /api/businesses/{businessId}/products/{productId}
DELETE /api/businesses/{businessId}/products/{productId}
```

Botones:

- Crear: requiere `products.create`
- Editar: requiere `products.edit`
- Eliminar: requiere `products.edit`

Formulario:

- nombre
- descripcion
- categoria
- precio
- moneda
- cantidad en stock
- disponible
- restringido por edad
- activo

## Vista Staff - Ads

Visible si tiene:

```txt
ads.view
```

Debe mostrar campañas:

- ID
- nombre
- descripcion
- fecha inicio
- fecha fin
- estado campaña
- estado aprobacion
- visible al cliente

Endpoints campañas:

```http
GET    /api/businesses/{businessId}/ads/campaigns
POST   /api/businesses/{businessId}/ads/campaigns
GET    /api/businesses/{businessId}/ads/campaigns/{campaignId}
PUT    /api/businesses/{businessId}/ads/campaigns/{campaignId}
DELETE /api/businesses/{businessId}/ads/campaigns/{campaignId}
```

Botones campaña:

- Crear: requiere `ads.create`
- Editar: requiere `ads.edit`
- Eliminar: requiere `ads.edit`

Formulario campaña:

- nombre
- descripcion
- fecha inicio
- fecha fin
- activa

Debe mostrar banners:

- ID
- titulo
- imagen
- URL destino
- CTA
- placement
- ciudad
- categoria
- estado

Endpoints banners:

```http
POST   /api/businesses/{businessId}/ads/campaigns/{campaignId}/banners
GET    /api/businesses/{businessId}/ads/campaigns/{campaignId}/banners
PUT    /api/businesses/{businessId}/ads/campaigns/{campaignId}/banners/{bannerId}
DELETE /api/businesses/{businessId}/ads/campaigns/{campaignId}/banners/{bannerId}
```

Botones banner:

- Crear: requiere `ads.create`
- Editar: requiere `ads.edit`
- Eliminar: requiere `ads.edit`

Regla:

Staff no aprueba ads. Una campaña creada queda pendiente/draft hasta SuperAdmin.

## Reglas de visibilidad de botones

Para cada modulo:

- Si no tiene `*.view`, no mostrar modulo.
- Si tiene `*.view` pero no `*.create`, mostrar listado sin boton Crear.
- Si tiene `*.view` pero no `*.edit`, mostrar detalle sin botones Editar/Eliminar/Cambiar estado.
- Si backend responde 403, ocultar la accion que fallo y mostrar mensaje.

## Validaciones basicas

- No enviar requests si falta `businessId`.
- No permitir fechas fin menores a fechas inicio.
- No permitir precios negativos.
- No permitir valores de descuento negativos.
- No permitir formularios sin nombre/titulo requerido.
- Confirmar acciones destructivas o de cancelacion.
- Validar archivos/imagenes de Ads si el formulario los usa.

## Respuesta esperada resumida

Exito:

```json
{
  "status": true,
  "value": {}
}
```

Sin permiso:

```http
403 Forbidden
```

Error funcional:

```json
{
  "status": false,
  "message": "Mensaje del backend"
}
```

El frontend debe validar `status` o `success`, no solo HTTP 200.

## Mensajes recomendados

- "No tienes permiso para ver este modulo."
- "No tienes permiso para crear en este modulo."
- "No tienes permiso para editar este registro."
- "Contenido guardado. Queda pendiente de aprobacion."
- "El registro no sera visible al cliente hasta aprobacion del SuperAdmin."
- "Tu sesion no tiene negocio asignado. Contacta al dueño."

## Endpoints faltantes o dudas para backend

- Confirmar payload exacto de `PUT /api/bookings/{id}/status`.
- Confirmar payload exacto para banners con imagen: si usa URL, asset ID o multipart.
- Confirmar si Staff puede consultar `GET /api/businesses/{businessId}` para pintar encabezado del negocio o si debe obtener el nombre desde otro endpoint.
- Confirmar si eliminar servicios/promociones/descuentos/productos/ads es baja logica y que estado debe mostrar frontend despues de eliminar.
