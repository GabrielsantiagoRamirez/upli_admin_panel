# Ciervo Front — Overview de la aplicación

Documento maestro de qué hace el frontend admin de **Ciervo Club**, qué paneles existen, quién tiene acceso a todo y dónde está el detalle técnico.

> Fuente de verdad del menú lateral: `src/app/pages/admin/admin-layout/admin-layout.component.ts`  
> Rutas: `src/app/app.routes.ts`  
> Última revisión: 2026-07-13

---

## 1. Qué es la app

**Ciervo-front** es el panel administrativo web (Angular) de la plataforma Ciervo Club: entretenimiento, clubes, bares, hoteles y eventos.

No es la app del cliente final. Sirve para que:

| Rol | Propósito |
| --- | --- |
| **SuperAdmin** (`PlatformAdmin`) | Gobernar la plataforma: usuarios, negocios, aprobaciones, finanzas, auditoría, configuración global |
| **Dueño de negocio** (`BusinessOwner`) | Operar sus comercios: catálogo, reservas, pagos, staff, chat, QR, pedidos, etc. |
| **Staff** (`BusinessStaff`) | Operar el negocio asignado según permisos granulares |

Flujos públicos relacionados:

- Login admin (`/login`, `/admin/login`)
- Registro de comercio (`/register-business`) con documentos legales por país
- Confirmación / verificación de email y códigos (páginas de soporte al alta)

---

## 2. Identificación de roles (no usar solo `roleId`)

| Rol | Cómo se identifica | Layout / prefijo |
| --- | --- | --- |
| SuperAdmin | `accountKind = PlatformAdmin`, `roleName = SuperAdmin` | `/admin/*` |
| Dueño | `accountKind = BusinessOwner`, `roleName = BusinessOwner`, `businessRoleId = 1` | `/owner/*` |
| Staff | `accountKind = BusinessStaff`, `roleName = Staff`, `businessRoleId = 2`, `businessId` obligatorio | `/staff/*` |

Dueño y Staff pueden compartir `roleId = 2`; la navegación debe usar `accountKind`, `roleName` y `businessRoleId`.

Reglas globales:

- Sin token → login
- `401` → cerrar sesión
- `403` → “No tienes permiso para esta acción”
- Staff sin `businessId` → panel bloqueado
- Dueño sin negocio seleccionado → módulos operativos deshabilitados hasta elegir negocio
- Staff: menú filtrado por `permissions` + features del plan/membresía
- Dueño: menú filtrado por features del plan/membresía (`featureKey`)

---

## 3. Quién tiene acceso a todo dentro de los paneles

| Alcance | Quién tiene acceso completo | Limitaciones |
| --- | --- | --- |
| **Toda la plataforma** | Solo **SuperAdmin** | Ninguna a nivel de menú admin; ve y opera módulos globales |
| **Todo el negocio propio** | **Dueño** (sobre sus negocios activos) | No aprueba/rechaza/suspende contenido de plataforma; máximo inicial de negocios; módulos sujetos al plan |
| **Módulos del negocio asignado** | **Staff** solo si el dueño le dio los permisos | Sin crear negocios, sin gestionar staff/dueños, sin aprobar contenido; menú dinámico |

**Conclusión:** el único rol con acceso a **todo** el panel administrativo de plataforma es **SuperAdmin**. El Dueño tiene acceso completo operativo a **su** negocio (según plan). El Staff nunca tiene “acceso a todo” por defecto.

Documentación detallada de cada panel:

- SuperAdmin (acceso completo plataforma): [`docs/frontend/SUPERADMIN_FRONT_SPEC.md`](frontend/SUPERADMIN_FRONT_SPEC.md)
- Dueño: [`docs/frontend/BUSINESS_OWNER_FRONT_SPEC.md`](frontend/BUSINESS_OWNER_FRONT_SPEC.md)
- Staff + matriz de permisos: [`docs/frontend/STAFF_FRONT_SPEC.md`](frontend/STAFF_FRONT_SPEC.md)
- Menú, dashboards y visibilidad por rol: [`docs/frontend/MENU_AND_NAVIGATION_SPEC.md`](frontend/MENU_AND_NAVIGATION_SPEC.md)

---

## 4. Paneles y módulos (implementados)

### 4.1 SuperAdmin — `/admin`

Acceso completo a la plataforma.

| Módulo | Ruta | Qué hace |
| --- | --- | --- |
| Inicio | `/admin/dashboard` | Resumen global de plataforma |
| Notificaciones | `/admin/notifications` | Centro de notificaciones |
| Membresías | `/admin/memberships` | Planes / membresías comerciales |
| Usuarios | `/admin/users` | Gestión de usuarios |
| Solicitudes comercios | `/admin/business-registrations` | Revisión de altas de comercios y documentos |
| Negocios | `/admin/businesses` | Listado y gestión global de negocios |
| Aprobaciones | `/admin/approvals` | Cola de contenido pendiente |
| Auditoría de contenido | `/admin/content-audit` | Revisión de contenido |
| Moderación reseñas | `/admin/reviews` | Moderación de reseñas |
| Auto-publicaciones | `/admin/auto-publications` | Reglas de auto-publicación |
| Payment Intents | `/admin/payment-intents` | Intenciones de pago |
| Monetización | `/admin/monetization` | Configuración de monetización |
| Comisiones productos | `/admin/product-commissions` | Comisiones por productos |
| Servicios / Eventos / Productos | `/admin/services`, `/events`, `/products` | Catálogo global |
| Promociones / Descuentos / Ads | `/admin/promotions`, `/discounts`, `/ads` | Campañas y ofertas globales |
| Bonos / Favoritos | `/admin/bonuses`, `/favorite-stats` | Bonos y estadísticas |
| Reservas | `/admin/bookings` | Reservas globales |
| Pagos y finanzas | `/admin/payments`, kids/family payments, recibos, historial, etc. | Operación financiera de plataforma |
| Vakuply / Envíos seguros | `/admin/vakupli`, `/secure-shipments` | Flujos de envío / producto especial |
| Config. delivery / Domiciliarios | `/admin/delivery-config`, `/delivery` | Logística |
| Chat / Botones chat | `/admin/chat`, `/chat-buttons` | Mensajería y botones configurables |
| QR | `/admin/qr-scanner`, `/qr-generator` | Escaneo y generación |
| No financieros | `/admin/non-financial` | Cupones / beneficios no monetarios |
| Auditoría | `/admin/audit` | Logs de auditoría del sistema |
| Mi perfil | `/admin/profile` | Perfil del admin |

### 4.2 Dueño — `/owner`

Opera sus negocios. Muchos ítems requieren negocio activo y feature del plan.

| Módulo | Qué hace |
| --- | --- |
| Inicio | Dashboard del dueño |
| Mi membresía | Estado del plan (si enforcement está activo) |
| Notificaciones | Avisos del negocio |
| Mis negocios / Crear negocio | Alta y selección de comercios (límite inicial tipicamente 3) |
| Personal | Gestión de staff y permisos |
| Servicios, Eventos, Productos | Catálogo del negocio (queda pendiente de aprobación) |
| Reservas, Pagos, Cobrar NFC | Operación comercial |
| Chat, Pedidos, QR | Atención y validación en local |
| Promociones, Descuentos, Ads, Bonos | Marketing del negocio |
| No financieros | Cupones / beneficios |
| Reportes, Reseñas, Analítica | Insights del negocio |
| Mi perfil | Perfil del dueño |

### 4.3 Staff — `/staff`

Mismo tipo de módulos operativos que el dueño (servicios, eventos, reservas, pagos, NFC, chat, pedidos, QR, promos, etc.), pero:

- Solo el negocio del login
- Solo ítems con `*.view` (u otros permisos listados en el menú)
- Sin gestión de negocios ni de personal
- Sin acciones de aprobación de plataforma

---

## 5. Documentos legales en registro de comercio

Al registrar un comercio, el frontend exige documentos según país (`src/app/shared/data/business-registration-requirements.ts`):

| País | Documentos requeridos |
| --- | --- |
| **CO** | NIT/RUT, Cámara de comercio, ID representante legal, Documento titular bancario (PDF) |
| **CL** | RUT, ID representante legal, Documento titular bancario (PDF) |

Tipos conocidos: `nit`, `rut`, `camaraComercio`, `identificacionRepresentante`, `documentoTitular`, `certificado`, `logoComercio`, `otro`.

El SuperAdmin revisa estas solicitudes en **Solicitudes comercios** (`/admin/business-registrations`).

---

## 6. Flujo de contenido (aprobaciones)

1. Dueño o Staff crea/edita contenido (servicio, evento, producto, promo, etc.).
2. Queda **pendiente de aprobación** y no se muestra como visible al cliente.
3. Solo **SuperAdmin** puede aprobar, rechazar o suspender.
4. Estados UI habituales: Pendiente / Aprobado / Rechazado / Suspendido + Visible / No visible + Activo / Inactivo.

---

## 7. Índice de documentación del repo

### Funcional / paneles

| Documento | Contenido |
| --- | --- |
| **Este archivo** (`APP-OVERVIEW.md`) | Visión global de la app y acceso a paneles |
| [`frontend/MENU_AND_NAVIGATION_SPEC.md`](frontend/MENU_AND_NAVIGATION_SPEC.md) | Menús, dashboards, badges, tablas, errores |
| [`frontend/SUPERADMIN_FRONT_SPEC.md`](frontend/SUPERADMIN_FRONT_SPEC.md) | Spec SuperAdmin (acceso completo plataforma) |
| [`frontend/BUSINESS_OWNER_FRONT_SPEC.md`](frontend/BUSINESS_OWNER_FRONT_SPEC.md) | Spec Dueño |
| [`frontend/STAFF_FRONT_SPEC.md`](frontend/STAFF_FRONT_SPEC.md) | Spec Staff y permisos |

### API / contratos

| Documento | Contenido |
| --- | --- |
| [`admin-panel-api-contract.md`](admin-panel-api-contract.md) | Contrato API del panel |
| [`ADMIN-FRONTEND-ENDPOINTS.md`](ADMIN-FRONTEND-ENDPOINTS.md) | Endpoints usados por el front |
| [`MVP-API-FINAL-BACKEND.md`](MVP-API-FINAL-BACKEND.md) | API MVP backend |
| [`PAYMENTS-API-CONTRACT.md`](PAYMENTS-API-CONTRACT.md) | Pagos |
| [`QR-API-CONTRACT.md`](QR-API-CONTRACT.md) | QR |
| [`ADMIN-CHAT-FRONTEND.md`](ADMIN-CHAT-FRONTEND.md) | Chat y pagos en front |
| [`ADMIN-MEMBERSHIP-GATING-CHECKLIST.md`](ADMIN-MEMBERSHIP-GATING-CHECKLIST.md) | Gating por membresía |

### Deploy / implementación

| Documento | Contenido |
| --- | --- |
| [`DEPLOY-ADMIN-NETLIFY.md`](DEPLOY-ADMIN-NETLIFY.md) | Deploy admin en Netlify |
| [`ADMIN-FULL-IMPLEMENTATION-PROMPT.md`](ADMIN-FULL-IMPLEMENTATION-PROMPT.md) | Prompt / guía de implementación completa |

---

## 8. Nota sobre divergencia specs vs código

Los specs en `docs/frontend/` describen el diseño funcional original. El menú real en `admin-layout` incluye módulos adicionales (membresías, finanzas extendidas, envíos seguros, NFC, delivery, QR, etc.).

**Para “qué hay hoy en la UI”**, priorizar este overview + el menú en código.  
**Para reglas de negocio y endpoints por vista**, usar los specs y contratos API.

---

## 9. Resultado esperado de este documento

Con este archivo se puede responder:

- Qué hace la app Ciervo-front
- Qué paneles existen y para quién
- Quién tiene acceso a todo (SuperAdmin) y qué docs lo detallan
- Qué módulos hay por panel según la implementación actual
- Dónde seguir leyendo (specs, contratos, deploy)
