# Contrato e integración Movie cliente

## Rutas permitidas por `Admin_Update.md`

La superficie cliente se limita a las rutas exactas publicadas:

- aliases Chat/Movie: `POST /api/v1/chat/movie/request|requests`;
- detalle: `GET /api/v1/chat/movie/request/{id}|requests/{id}`;
- decisiones: `POST` approve/reject/cancel sobre esos aliases;
- historial personal: `GET /api/v1/movie/history`;
- eventos personales: `GET /api/v1/movie/events`;
- SSE personal: `GET /api/v1/movie/events/stream`;
- consumo BusinessOrAdmin: `POST /api/v1/movie/qr/consume`.

`MasterMovieService` ya contenía history/events antes de este cambio y `AdminMovieService.consumeAdmission` ya contenía el consumo QR.

## Imposibilidad contractual actual

El documento menciona estados de catálogo, función, reserva, asientos, pago y emisión de QR, pero no publica rutas cliente exactas para:

- catálogo Movie;
- funciones de una película;
- inventario/asientos de una función;
- creación de reserva;
- selección/hold de asientos;
- pago de reserva;
- emisión de QR de admisión.

Por ello, la UI no llama ni simula esas operaciones. La pantalla solicita un `showtimeId` obtenido desde otra superficie contractual para crear el request Chat/Movie. Para completar reserva y pago se necesita una actualización documental que publique rutas, verbos y DTO exactos. Cuando exista, Movie seguirá limitado a `WALLET = 1` e idempotencia de 8..100 por intención.

## Integración aplicada

`MasterMovieClientComponent` está registrado en `/master/movie` bajo `masterGuard`. `MovieQrScannerComponent` está disponible para Admin, Owner y Staff Business mediante rutas separadas, sin exigir ownership ni permisos de CRUD Movie.

`resolveMovieScannerAccess` admite Admin y Business staff para scanner. `resolveMovieBusinessScope` mantiene bloqueado el CRUD Movie para staff no-owner. El backend conserva la validación final de que el actor Business administra el comercio del cine.
