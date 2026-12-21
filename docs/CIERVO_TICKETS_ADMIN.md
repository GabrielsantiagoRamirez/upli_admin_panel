# CIERVO Tickets — panel admin / organizador

Base: `https://api.ciervo.club`  
Auth: JWT Business o Admin (`BusinessOrAdmin`).  
Respuesta: `Response<T>`.

## Organizers API

```http
POST   /api/v1/organizers/events
PUT    /api/v1/organizers/events/{eventId}
DELETE /api/v1/organizers/events/{eventId}
POST   /api/v1/organizers/events/{eventId}/publish
GET    /api/v1/organizers/events/{eventId}/sales
GET    /api/v1/organizers/events/{eventId}/attendance
```

### Crear / actualizar

```json
{
  "businessId": 10,
  "title": "Noche en vivo",
  "description": "...",
  "startsAt": "2026-08-10T22:00:00Z",
  "endsAt": "2026-08-11T01:00:00Z",
  "category": "concerts",
  "ticketPrice": 45000,
  "ticketCapacity": 200,
  "currency": "COP",
  "isKidsEvent": false
}
```

`eventId` en rutas: `event-{id}` o id numérico.

- Create: evento en borrador/pendiente según reglas de aprobación del negocio.
- Publish: marca visible/aprobado cuando el actor tiene permiso.
- Movies: administración de cine/showtimes sigue en Movie admin (`/api/v1/movie/...`); el catálogo Tickets lee showtimes OnSale.

## Validación en puerta

```http
POST /api/v1/tickets/validate
{ "qr": "CIERVO-TICKET-TK..." }
```

Respuesta útil: `valid`, `ticketId`, `holder`, `status` (`USED`/`PAID`/`INVALID`), `entryTime`.

También acepta token QR de Movie.

## Loyalty / club

```http
POST /api/v1/club/cashback
POST /api/v1/club/reward
{
  "userId": 1,
  "points": 100,
  "cashbackAmount": null,
  "reason": "tickets-promo",
  "idempotencyKey": "..."
}
```

Delega a Rewards/Loyalty existentes.

## Cine: ciudad / geo

Al crear/actualizar cinema admin, si no vienen `city`/`address`/`latitude`/`longitude`, se sincronizan desde el `Club` del negocio.  
Migración `CiervoTicketsModule` backfillea cines existentes.

## Reportes

- **sales**: vendidos / usados / cancelados + gross.
- **attendance**: capacity / checkedIn / pending.

## Alcance front (panel)

Rutas:
- `/admin/organizer-tickets`
- `/owner/businesses/:businessId/organizer-tickets`
- `/staff/organizer-tickets`

Servicio: `AdminOrganizerTicketsService` (`src/app/core/admin-api/admin-organizer-tickets.service.ts`).

Validación en puerta (escáner QR): modo **Ticket CIERVO (puerta)** → `POST /api/v1/tickets/validate`.

Incluido: CRUD básico organizador, publish, sales/attendance, validate puerta, cashback/reward.  
Fuera o degradado: NFC, pagos CARD/BANK completos, media video, combos merch.
