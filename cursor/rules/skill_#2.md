# SKILL 02 — Convertir frontend en panel solo administrador CIERVO

Actúa como arquitecto frontend senior Angular 19.

Contexto:
Ya se ejecutó la auditoría Skill 01. El proyecto actualmente tiene landing pública, cliente, club y algunos componentes admin no conectados al router.

Objetivo:
Convertir la app en un frontend exclusivamente administrativo para CIERVO, sin romper compilación.

IMPORTANTE:
En esta fase NO conectes todavía todos los endpoints nuevos.
En esta fase NO hagas todavía el rediseño visual completo.
Primero deja la estructura limpia de panel admin.

Tareas:

1. Refactorizar rutas en `src/app/app.routes.ts` para dejar solo:
   - `/admin/login`
   - `/admin`
   - `/admin/dashboard`
   - `/admin/businesses`
   - `/admin/services`
   - `/admin/events`
   - `/admin/bookings`
   - `/admin/moderation`
   - fallback `**` hacia `/admin/login`

2. Si existe un componente admin actual en:
   - `src/app/pages/admin/admin.component.ts`
   - `src/app/pages/admin/login/login.component.ts`
   - `src/app/pages/admin/club-list/club-list.component.ts`

   Reutilízalos si sirven, pero ordénalos dentro del flujo admin.

3. Crear o ajustar un `AdminLayoutComponent` con:
   - sidebar
   - topbar
   - router-outlet interno
   - navegación básica hacia dashboard, negocios, servicios, eventos, reservas y moderación.

4. Desactivar del router las rutas públicas, cliente y club:
   - `/`
   - `/about`
   - `/terms-and-conditions`
   - `/privacy-policy`
   - `/profile`
   - `/booking/:id`
   - `/client-register`
   - `/client-profile`
   - `/club-login`
   - `/club-register`
   - `/club`
   - `/club-profile`
   - `/club-services/:clubId`
   - `/club-events`
   - `/club-bookings/:clubId`
   - `/club-create`
   - `/confirm-email/:email`
   - `/verificar-correo`

5. No borrar carpetas físicas todavía, salvo que sea estrictamente seguro.
   Si hay duda, solo déjalas fuera de rutas/imports.

6. Corregir inconsistencias mínimas necesarias:
   - fallback debe ir a `/admin/login`
   - si el guard redirige a `login-club`, cambiarlo al nuevo login admin
   - evitar loops de navegación
   - `canLoad` no debe devolver `true` siempre si se sigue usando

7. Crear una sesión admin básica:
   - usar una sola clave de localStorage para admin
   - por ejemplo: `ciervo_admin_session`
   - no mezclar `customer`, `clubUser` y `user` en el nuevo flujo admin

8. Mantener compilación limpia:
   - ejecutar revisión de imports
   - eliminar imports rotos
   - no dejar rutas apuntando a componentes inexistentes

Restricciones:
- No inventes endpoints.
- No conectes todavía ads, banners, productos, descuentos o promociones.
- No hagas rediseño visual completo todavía.
- No elimines servicios existentes si otros archivos todavía dependen de ellos.
- No cambies estructura de backend.
- Al final entrega un resumen de:
  - archivos modificados
  - rutas finales
  - qué quedó pendiente para Skill 03