# SKILL 01 — Auditoría y planificación del frontend admin Ciervo

Actúa como arquitecto frontend senior Angular.

Contexto:
El proyecto es una app Angular 19 existente. Actualmente tiene funcionalidades públicas, cliente y club. A partir de ahora la app debe quedar enfocada únicamente como panel administrativo para Ciervo Club.

Nueva identidad visual:
- Marca: CIERVO
- Estilo: premium, elegante, nocturno
- Colores principales:
  - Fondo principal: #050505 / #0A0A0A
  - Negro secundario: #111111
  - Dorado principal: #D4AF37
  - Dorado claro: #F5D77A
  - Texto principal: #F8F5EC
  - Texto secundario: #B8B8B8
  - Bordes: rgba(212, 175, 55, 0.25)
- El diseño debe sentirse como un panel administrativo profesional para entretenimiento, clubes, bares, hoteles y eventos.

Objetivo de esta fase:
Auditar el proyecto SIN modificar archivos todavía.

Tareas:
1. Revisar estructura de carpetas, rutas, guards, servicios, componentes y environments.
2. Identificar todo lo que pertenece a:
   - landing pública
   - cliente
   - registro cliente
   - perfil cliente
   - reservas cliente
   - login/registro club actual
   - panel club actual
3. Identificar qué puede eliminarse, qué puede reutilizarse y qué debe refactorizarse.
4. Identificar todos los servicios HTTP existentes y endpoints que consumen.
5. Identificar errores actuales como:
   - endpoints hardcodeados
   - uso inconsistente de environment.apiUrl
   - rutas mal construidas
   - mezcla de sesiones cliente/club/admin
   - guards o roles inconsistentes
6. Proponer nueva arquitectura del frontend solo admin:
   - auth admin
   - layout admin
   - dashboard
   - negocios
   - ads/campaigns/banners
   - productos
   - servicios
   - descuentos
   - promociones
   - eventos
   - reservas
   - reseñas/moderación
   - usuarios/admin si aplica
7. Entregar un reporte en markdown con:
   - archivos actuales importantes
   - rutas actuales
   - rutas que deberían eliminarse
   - rutas nuevas propuestas
   - servicios actuales
   - servicios nuevos propuestos
   - riesgos antes de modificar

Restricciones:
- No modificar código todavía.
- No borrar archivos todavía.
- No crear componentes todavía.
- No inventar endpoints.
- Basarse únicamente en lo que existe en el proyecto y en los endpoints documentados.