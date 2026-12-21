# SKILL 05 — Conexión funcional de módulos admin

Actúa como frontend senior Angular.

Objetivo:
Conectar cada pantalla administrativa con su servicio correspondiente.

Tareas por módulo:

Dashboard:
- Consumir summary, activity, events y vakupli.
- Mostrar loading, error y empty states.

Businesses:
- Crear/editar negocio.
- Actualizar estado.
- Subir fotos/documentos.
- Marcar destacado si el usuario es SuperAdmin.

Ads/Banners:
- Listar campañas.
- Crear campaña.
- Editar campaña.
- Eliminar campaña.
- Ver banners por campaña.
- Crear/editar/eliminar banners.
- SuperAdmin puede aprobar, rechazar o suspender campañas.

Catalog:
- Productos: crear/editar/eliminar.
- Servicios: crear/editar/eliminar.
- Descuentos: crear/editar/eliminar.
- Promociones: crear/editar/eliminar.

Eventos:
- Crear/editar evento.
- Publicar evento.
- Cancelar evento.
- Aprobar/rechazar acceso kids event.
- Ver asistentes kids event.

Bookings:
- Listar reservas por negocio.
- Cambiar estado de reserva.

Reviews:
- Moderar reseñas.

Restricciones:
- No inventar endpoints.
- Si falta endpoint de listado, mostrar aviso técnico temporal y dejar TODO.
- Cada pantalla debe tener loading/error/empty states.
- No usar subscribe anidados si puede resolverse con RxJS limpio.
- No mezclar lógica de API dentro del HTML.
- Mantener código legible y escalable.