# SKILL 03 — Capa API administrativa CIERVO

Actúa como frontend senior Angular 19 especializado en integración API.

Contexto:
Ya se ejecutó la Skill #2. La app quedó como panel solo admin con estas rutas:
- /admin/login
- /admin
- /admin/dashboard
- /admin/businesses
- /admin/services
- /admin/events
- /admin/bookings
- /admin/moderation

Objetivo:
Crear una capa API administrativa limpia, centralizada y mantenible para conectar el panel admin con el backend.

IMPORTANTE:
En esta fase NO rediseñes visualmente.
En esta fase NO conectes todavía todas las pantallas con UI final.
Primero crea servicios, interfaces, sesión e interceptor de forma ordenada.

Base URL:
Usar siempre `environment.apiUrl`.
No usar URLs hardcodeadas.

Endpoints administrativos conocidos:

Auth:
POST /api/auth/admin/login

Super Admin:
POST /api/admin/ads/campaigns/{campaignId}/approve
POST /api/admin/ads/campaigns/{campaignId}/reject?note=...
POST /api/admin/ads/campaigns/{campaignId}/suspend?note=...
PUT /api/businesses/{id}/highlight?highlighted=true|false
POST /api/reviews/{id}/moderate

Dashboard:
GET /api/dashboard/summary?businessId=...
GET /api/dashboard/activity?businessId=...&take=10
GET /api/dashboard/events?businessId=...
GET /api/dashboard/vakupli?businessId=...

Ads / Banners:
POST /api/businesses/{businessId}/ads/campaigns
GET /api/businesses/{businessId}/ads/campaigns
GET /api/businesses/{businessId}/ads/campaigns/{campaignId}
PUT /api/businesses/{businessId}/ads/campaigns/{campaignId}
DELETE /api/businesses/{businessId}/ads/campaigns/{campaignId}
POST /api/businesses/{businessId}/ads/campaigns/{campaignId}/banners
GET /api/businesses/{businessId}/ads/campaigns/{campaignId}/banners
PUT /api/businesses/{businessId}/ads/campaigns/{campaignId}/banners/{bannerId}
DELETE /api/businesses/{businessId}/ads/campaigns/{campaignId}/banners/{bannerId}

Negocios:
POST /api/businesses
PUT /api/businesses/{id}
PUT /api/businesses/{id}/highlight?highlighted=true|false
POST /api/businesses/{id}/photos
POST /api/businesses/{id}/documents
PUT /api/businesses/{id}/status

Productos:
POST /api/businesses/{businessId}/products
PUT /api/businesses/{businessId}/products/{productId}
DELETE /api/businesses/{businessId}/products/{productId}

Servicios:
POST /api/businesses/{businessId}/services
PUT /api/businesses/{businessId}/services/{serviceId}
DELETE /api/businesses/{businessId}/services/{serviceId}

Descuentos:
POST /api/businesses/{businessId}/discounts
PUT /api/businesses/{businessId}/discounts/{discountId}
DELETE /api/businesses/{businessId}/discounts/{discountId}

Promociones:
POST /api/businesses/{businessId}/promotions
PUT /api/businesses/{businessId}/promotions/{promotionId}
DELETE /api/businesses/{businessId}/promotions/{promotionId}

Eventos:
POST /api/events
PUT /api/events/{id}
PUT /api/events/{id}/publish
PUT /api/events/{id}/cancel

Kids Events:
POST /api/kids-events/{eventId}/approve-access
POST /api/kids-events/{eventId}/reject-access
GET /api/kids-events/{eventId}/attendees

Bookings:
GET /api/bookings/by-business/{businessId}
PUT /api/bookings/{id}/status

Tareas:

1. Crear carpeta:
   `src/app/core/admin-api/`

2. Crear modelos/interfaces TypeScript:
   - admin-auth.models.ts
   - admin-dashboard.models.ts
   - admin-business.models.ts
   - admin-ads.models.ts
   - admin-catalog.models.ts
   - admin-events.models.ts
   - admin-bookings.models.ts
   - admin-reviews.models.ts
   - api-response.models.ts

3. Crear servicios:
   - admin-auth.service.ts
   - admin-session.service.ts
   - admin-dashboard.service.ts
   - admin-businesses.service.ts
   - admin-ads.service.ts
   - admin-catalog.service.ts
   - admin-events.service.ts
   - admin-bookings.service.ts
   - admin-reviews.service.ts
   - api-error.service.ts

4. Crear o ajustar interceptor:
   - debe leer token desde `ciervo_admin_session`
   - debe agregar `Authorization: Bearer <token>`
   - no debe agregar token si no existe
   - no debe romper requests públicos como login

5. AdminAuthService:
   - debe consumir `POST /api/auth/admin/login`
   - debe guardar sesión usando AdminSessionService
   - debe exponer logout()
   - debe exponer isAuthenticated()

6. AdminSessionService:
   - usar solamente localStorage key `ciervo_admin_session`
   - métodos:
     - setSession()
     - getSession()
     - getToken()
     - getRole()
     - clearSession()
     - isAuthenticated()
     - isSuperAdmin()
     - isBusinessAdmin()

7. AdminDashboardService:
   - getSummary(businessId?: number | string)
   - getActivity(businessId?: number | string, take?: number)
   - getEvents(businessId?: number | string)
   - getVakupli(businessId?: number | string)

8. AdminBusinessesService:
   - createBusiness()
   - updateBusiness()
   - highlightBusiness()
   - uploadPhoto()
   - uploadDocument()
   - updateStatus()

9. AdminAdsService:
   - createCampaign()
   - getCampaigns()
   - getCampaignById()
   - updateCampaign()
   - deleteCampaign()
   - createBanner()
   - getBanners()
   - updateBanner()
   - deleteBanner()
   - approveCampaign()
   - rejectCampaign()
   - suspendCampaign()

10. AdminCatalogService:
   - createProduct()
   - updateProduct()
   - deleteProduct()
   - createService()
   - updateService()
   - deleteService()
   - createDiscount()
   - updateDiscount()
   - deleteDiscount()
   - createPromotion()
   - updatePromotion()
   - deletePromotion()

11. AdminEventsService:
   - createEvent()
   - updateEvent()
   - publishEvent()
   - cancelEvent()
   - approveKidsAccess()
   - rejectKidsAccess()
   - getKidsAttendees()

12. AdminBookingsService:
   - getBookingsByBusiness()
   - updateBookingStatus()

13. AdminReviewsService:
   - moderateReview()

14. Manejo de endpoints:
   - No duplicar `/api` si `environment.apiUrl` ya termina en `/api/`.
   - Crear helper privado para normalizar URLs si hace falta.
   - Si el proyecto usa environment.apiUrl = `http://localhost:5298/api/`, entonces los servicios deben construir rutas tipo:
     `this.http.get(`${this.apiUrl}dashboard/summary`)`
     y NO:
     `this.http.get(`${this.apiUrl}/api/dashboard/summary`)`

15. Validar que todo compile:
   - ejecutar `ng build`
   - corregir errores de imports/tipos

Restricciones:
- No inventar endpoints GET que no estén listados.
- No usar datos mock permanentes.
- No conectar todavía los placeholders de UI si no es necesario.
- No hacer rediseño visual en esta fase.
- No borrar servicios legacy todavía.
- Al final entregar resumen de:
  - archivos creados
  - archivos modificados
  - servicios creados
  - métodos disponibles
  - problemas encontrados
  - qué queda pendiente para Skill #4