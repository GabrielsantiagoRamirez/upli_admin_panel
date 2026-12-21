# Business Owner Front Spec

Documento funcional para construir el panel del Dueño de negocio. La navegacion debe activarse cuando el login devuelva `accountKind = "BusinessOwner"`, `roleName = "BusinessOwner"` y `businessRoleId = 1`.

## Rutas sugeridas

```txt
/owner/businesses
/owner/businesses/new
/owner/businesses/:businessId
/owner/businesses/:businessId/edit
/owner/businesses/:businessId/photos
/owner/businesses/:businessId/documents
/owner/businesses/:businessId/staff
/owner/businesses/:businessId/services
/owner/businesses/:businessId/events
/owner/businesses/:businessId/bookings
/owner/businesses/:businessId/payments
/owner/businesses/:businessId/promotions
/owner/businesses/:businessId/discounts
/owner/businesses/:businessId/products
/owner/businesses/:businessId/ads
```

## Modulos visibles

- Mis negocios
- Crear negocio
- Staff
- Servicios
- Eventos
- Reservas
- Pagos
- Promociones
- Descuentos
- Productos
- Ads

## Reglas generales

- El Dueño puede tener varios negocios.
- En login `businessId` puede venir `null`; el frontend debe cargar `GET /api/businesses` y permitir seleccionar negocio activo.
- El Dueño puede crear maximo 3 negocios inicialmente.
- El Dueño solo puede operar negocios donde es owner activo en backend.
- Todo lo creado o modificado por Dueño debe quedar pendiente de aprobacion y no visible al cliente.
- El Dueño no puede aprobar, rechazar ni suspender contenido.
- El Dueño debe poder ver el estado de aprobacion de todo lo que crea.

## Estados que debe pintar

- Pendiente de aprobacion
- Aprobado
- Rechazado
- Suspendido
- Activo
- Inactivo
- Visible al cliente
- No visible al cliente

Mensajes de estado recomendados:

- Pendiente: "Pendiente de aprobacion por SuperAdmin."
- Aprobado visible: "Visible para clientes."
- Aprobado no visible: "Aprobado, pero aun no visible por estado operativo."
- Rechazado: "Rechazado. Revisa el motivo y edita para reenviar."
- Suspendido: "Suspendido por administracion."

## Vista Dueño - Mis negocios

Debe mostrar:

- ID
- nombre
- ciudad
- pais
- categoria
- estado operativo
- estado de aprobacion
- visible al cliente
- dueño activo
- fecha de creacion

Acciones:

- seleccionar negocio activo
- ver detalle
- editar
- subir fotos
- subir documentos
- crear negocio si tiene menos de 3

Endpoint:

```http
GET /api/businesses
```

Reglas de UI:

- Si hay 0 negocios, mostrar CTA "Crear mi primer negocio".
- Si hay 3 negocios, ocultar o deshabilitar "Crear negocio" con mensaje "Alcanzaste el limite inicial de 3 negocios."
- No asumir que el primer negocio es el activo sin confirmacion visual.

## Vista Dueño - Crear negocio

Formulario:

- nombre
- descripcion
- telefono
- whatsapp
- horario
- direccion
- ciudad
- departamento / region
- pais
- latitud
- longitud
- categoria
- documento del negocio si aplica

Endpoint:

```http
POST /api/businesses
```

Payload esperado aproximado:

```json
{
  "name": "Negocio Demo",
  "description": "Descripcion del negocio",
  "phone": "3001112233",
  "whatsapp": "3001112233",
  "schedule": "Lunes a sabado",
  "address": "Calle 1 # 2-3",
  "city": "Bogota",
  "state": "Cundinamarca",
  "country": "Colombia",
  "category": 1,
  "identityDocument": "900000000"
}
```

Respuesta esperada:

```json
{
  "status": true,
  "value": {
    "id": 5,
    "approvalStatus": 1,
    "isVisibleToClient": false
  }
}
```

Mensajes:

- Exito: "Negocio creado. Queda pendiente de aprobacion antes de ser visible."
- Limite: "Solo puedes crear hasta 3 negocios inicialmente."
- Error: usar `message` o `msg` del backend.

Validaciones:

- nombre requerido
- ciudad requerida
- pais requerido
- categoria requerida
- telefono o whatsapp recomendado
- direccion requerida si aplica mapa

## Vista Dueño - Editar negocio

Debe mostrar formulario con los mismos campos de creacion.

Endpoint:

```http
PUT /api/businesses/{id}
```

Regla:

Si cambia informacion publica o sensible, el negocio puede volver a pendiente y `isVisibleToClient = false`.

Mensajes:

- "Cambios guardados. Si modificaste informacion publica, el negocio puede requerir nueva aprobacion."

## Vista Dueño - Fotos y documentos

Fotos:

```http
POST /api/businesses/{id}/photos
```

Documentos:

```http
POST /api/businesses/{id}/documents
```

Reglas:

- Subir fotos/documentos requiere ser dueño activo.
- Documentos o informacion sensible no deben asumirse como publicos hasta aprobacion.

Validaciones:

- archivo requerido
- tipo permitido
- tamaño maximo segun configuracion frontend
- mostrar progreso de carga

## Vista Dueño - Staff

Debe mostrar:

- ID
- nombre
- apellido
- email
- telefono
- estado
- activo en negocio
- permisos asignados

Endpoint listado:

```http
GET /api/admin/businesses/{businessId}/staff
```

Acciones:

- crear empleado
- editar datos
- activar / inhabilitar
- editar permisos
- ver permisos

Endpoint crear:

```http
POST /api/admin/businesses/{businessId}/staff
```

Formulario crear/editar:

- nombre
- apellido
- email
- telefono
- password al crear
- permisos

Antes de renderizar selector de permisos:

```http
GET /api/permissions/staff-catalog
```

Payload recomendado:

```json
{
  "name": "Empleado",
  "lastname": "Demo",
  "email": "staff@test.com",
  "phone": "3001112233",
  "password": "Password123",
  "permissions": ["services.view", "events.create"],
  "permissionsJson": "[\"services.view\",\"events.create\"]"
}
```

Endpoint editar:

```http
PUT /api/admin/businesses/{businessId}/staff/{userId}
```

Endpoint estado:

```http
PUT /api/admin/businesses/{businessId}/staff/{userId}/status
```

Payload:

```json
{
  "statusId": 1
}
```

Endpoint permisos:

```http
PUT /api/admin/businesses/{businessId}/staff/{userId}/permissions
```

Payload permitido:

```json
["services.view", "services.edit", "bookings.view"]
```

Reglas:

- El Dueño no puede crear otro Dueño desde esta pantalla.
- El Dueño no puede crear SuperAdmin.
- No permitir escribir permisos libres manualmente.
- Si backend responde 400 por permiso invalido, mostrar "Permiso no valido. Actualiza el catalogo e intenta de nuevo."

## Vista Dueño - Servicios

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

Endpoints:

```http
GET    /api/businesses/{businessId}/services
POST   /api/businesses/{businessId}/services
PUT    /api/businesses/{businessId}/services/{serviceId}
DELETE /api/businesses/{businessId}/services/{serviceId}
```

Formulario:

- nombre
- descripcion
- precio base
- moneda
- activo

Regla:

Crear o editar servicio lo deja pendiente y no visible hasta aprobacion.

Mensaje:

- "Servicio guardado. Queda pendiente de aprobacion."

## Vista Dueño - Eventos

Debe mostrar:

- ID
- titulo
- descripcion
- fecha inicio
- fecha fin
- estado operativo
- estado de aprobacion
- visible al cliente

Endpoints:

```http
GET /api/events?clubId={businessId}
POST /api/events
PUT /api/events/{id}
PUT /api/events/{id}/publish
PUT /api/events/{id}/cancel
```

Formulario:

- titulo
- descripcion
- fecha inicio
- fecha fin
- negocio
- rango de edad si aplica evento infantil

Reglas:

- Publicar no debe prometer visibilidad publica si no esta aprobado.
- Cancelar debe mostrar estado cancelado/inactivo.

Mensaje:

- "Evento guardado. Debe ser aprobado antes de mostrarse al cliente."

## Vista Dueño - Reservas

Debe mostrar:

- ID
- cliente
- servicio
- evento si aplica
- fecha reserva
- numero de personas
- estado
- notas

Endpoints:

```http
GET /api/bookings/by-business/{businessId}
PUT /api/bookings/{id}/status
```

Acciones:

- ver detalle
- cambiar estado operativo de reserva

Validaciones:

- no permitir cambiar estado sin confirmacion
- mostrar error si backend responde 403

## Vista Dueño - Pagos

Debe mostrar pestañas:

- Intenciones de pago
- Transacciones

Endpoints:

```http
GET /api/businesses/{businessId}/payments/intents
GET /api/businesses/{businessId}/payments/transactions
```

Campos:

- ID
- cliente
- monto
- moneda
- estado
- referencia
- fecha

Regla:

El Dueño solo ve pagos de sus negocios.

## Vista Dueño - Promociones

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

Formulario:

- titulo
- descripcion
- tipo de promocion
- fecha inicio
- fecha fin
- ciudad
- destacada
- activo

Mensaje:

- "Promocion guardada. Queda pendiente de aprobacion."

## Vista Dueño - Descuentos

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

Formulario:

- titulo
- descripcion
- tipo de descuento
- valor
- fecha inicio
- fecha fin
- activo

## Vista Dueño - Productos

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

Mensaje:

- "Producto guardado. Sera visible cuando SuperAdmin lo apruebe."

## Vista Dueño - Ads

Debe mostrar campañas:

- ID
- nombre
- descripcion
- fecha inicio
- fecha fin
- estado de campaña
- estado de aprobacion
- visible al cliente

Endpoints campañas:

```http
GET    /api/businesses/{businessId}/ads/campaigns
POST   /api/businesses/{businessId}/ads/campaigns
GET    /api/businesses/{businessId}/ads/campaigns/{campaignId}
PUT    /api/businesses/{businessId}/ads/campaigns/{campaignId}
DELETE /api/businesses/{businessId}/ads/campaigns/{campaignId}
```

Formulario campaña:

- nombre
- descripcion
- fecha inicio
- fecha fin
- activa

Debe mostrar banners por campaña:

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

Regla:

La campaña queda pendiente/draft. No mostrar texto tipo "publicada" hasta aprobacion de SuperAdmin.

## Respuesta esperada resumida

Exito:

```json
{
  "status": true,
  "value": {}
}
```

Error funcional:

```json
{
  "status": false,
  "message": "Mensaje del backend"
}
```

Regla frontend:

No mostrar "creado" o "guardado" solo por HTTP 200. Validar `status` o `success`.

## Endpoints faltantes o dudas para backend

- Confirmar payload exacto de `POST /api/businesses/{id}/photos` y `POST /api/businesses/{id}/documents`: multipart, nombre de campo y respuesta.
- Confirmar payload exacto de `PUT /api/bookings/{id}/status`.
- Confirmar si `GET /api/businesses` para Dueño devuelve solo negocios propios siempre que el token sea BusinessOwner.
- Confirmar si hay endpoint especifico para obtener motivo de rechazo por modulo cuando aplica.
