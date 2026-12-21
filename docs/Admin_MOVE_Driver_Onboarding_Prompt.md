# Prompt final para Angular/Admin — revisión y operación MOVE Driver Onboarding v2

## Mandato

Implementa **exclusivamente el frontend Angular del panel administrativo** para revisar y operar el onboarding de conductores CIERVO MOVE v2 contra el backend existente. No edites ni generes backend, migraciones o datos; no inventes endpoints, campos, previews, auditorías ni transiciones.

El conductor es siempre un `Client` existente (rol numérico `1`) que crea un perfil MOVE. Usa `/api/auth/user/login` o Firebase Client en la app móvil. **No existe rol/login Driver ni `/master/login`**. Password y OTP están fuera del onboarding. El actor siempre lo determina el JWT; `driverId` solo selecciona el recurso y no concede autoridad.

El operador de estas rutas usa JWT de Admin (`role=3` o `accountKind=PlatformAdmin`) y policy `AdminOnly`. El login administrativo existente es `POST /api/auth/admin/login`, no `/master/login`.

## 1. Base, headers, respuestas y errores

- Producción: `https://api.ciervo.club`; desarrollo: `https://localhost:7150`.
- Configurar host por environment y no duplicar `/api`.
- Todos los endpoints descritos son autenticados.

```http
Authorization: Bearer <admin-access-token>
Accept: application/json
Content-Type: application/json
```

`Idempotency-Key` se exige **solo** en mutaciones móviles v2 (`identity`, `license`, `vehicle`, `operations`, `submit`), como header, máximo 120. Los endpoints admin de review no leen ese header: usan `rowVersion` en el body para concurrencia optimista. El panel puede propagar correlation IDs, pero no debe enviar una idempotency key como sustituto de rowVersion.

Contrato común `Response<T>`:

```json
{
  "status": true,
  "value": {},
  "msg": "OK",
  "errorCode": null
}
```

Evaluar HTTP y `status`; errores de validación/middleware también pueden llegar como Problem Details.

- `400`: DTO, acción, vigencia, gate o transición inválida.
- `401`: JWT ausente/vencido; refresh una vez y cerrar sesión si falla.
- `403`: no es Admin/ownership media; no reintentar.
- `404`: conductor, identidad, licencia, documento, vehículo o media no encontrado.
- `409`: rowVersion inválido/stale, concurrencia o conflicto; recargar detalle completo.
- `429`: rate limit; backoff y respeto de espera.
- `5xx`: mostrar mensaje seguro/correlationId y recargar antes de mutar.

## 2. Inventario exacto de APIs administrativas

### 2.1 Cola y detalle legacy-compatible enriquecido con v2

Base: `/api/v1/admin/move/drivers`, `AdminOnly`.

- `GET /api/v1/admin/move/drivers?status=&countryCode=&city=&page=1&pageSize=30`
  - `status` acepta nombre case-insensitive de `MoveDriverStatus`;
  - `countryCode` se normaliza a mayúsculas;
  - `city` es coincidencia exacta;
  - si `page<1`, usa 1; si `pageSize` no está entre 1 y 100, usa 30;
  - devuelve `Response<PagedResponse<MoveDriverProfileDto>>`.
- `GET /api/v1/admin/move/drivers/{driverId}`
  - devuelve `Response<MoveDriverProfileDto>`;
  - cuando el servicio v2 está registrado, incluye `onboarding`.
- `POST /api/v1/admin/move/drivers/{driverId}/review`
  - DTO legacy-compatible `MoveAdminDriverReviewRequest`;
  - para perfiles v2, `approve|reject|suspend|reactivate` delegan al gate v2 y exigen `rowVersion`;
  - `block` usa la ruta legacy pero en perfil v2 también exige rowVersion.
- `POST /api/v1/admin/move/drivers/{driverId}/kids-eligibility`
  - DTO `MoveDriverKidsEligibilityRequest`;
  - solo puede habilitarse si el perfil está `Approved`.
- `POST /api/v1/admin/move/drivers/documents/{documentId}/review`
  - **solo documento legacy `MoveDriverDocument`**, no documento v2 del vehículo.
- `POST /api/v1/admin/move/drivers/vehicles/{vehicleId}/review`
  - para vehículo v2 delega al review v2 y exige `rowVersion`.

No hay otro alias de lista/detail MOVE v2. Usar esta lista para la cola.

### 2.2 Detalle y revisiones canónicas de onboarding v2

Base: `/api/v1/admin/move/drivers/{driverId}/onboarding`, `AdminOnly`.

- `GET /api/v1/admin/move/drivers/{driverId}/onboarding`
- `POST /api/v1/admin/move/drivers/{driverId}/onboarding/identity/review`
- `POST /api/v1/admin/move/drivers/{driverId}/onboarding/licenses/{licenseId}/review`
- `POST /api/v1/admin/move/drivers/{driverId}/onboarding/documents/{documentId}/review`
- `POST /api/v1/admin/move/drivers/{driverId}/onboarding/vehicles/{vehicleId}/review`
- `POST /api/v1/admin/move/drivers/{driverId}/onboarding/profile/review`

Todos devuelven `Response<MoveDriverOnboardingStatusDto>`.

Usar los IDs y rowVersions devueltos por el status:

- licencia: `currentLicenseId` + `licenseRowVersion`;
- vehículo: `vehicleId` + `vehicleRowVersion`;
- documento: cada `vehicleDocuments[].id/rowVersion`;
- identidad: `identityRowVersion`;
- perfil: `profileRowVersion`.

No reutilizar rowVersion después de una mutación. Sustituir el estado por la respuesta o volver a hacer GET.

### 2.3 Media real para preview seguro

Rutas autenticadas:

- `GET /api/media/{mediaAssetId}` — metadata; Admin puede consultar cualquier asset existente.
- `GET /api/media/{mediaAssetId}/download` — stream privado, `Cache-Control: private, max-age=300`; Admin puede descargar.
- `GET /api/media/{mediaAssetId}/thumbnail` — hoy delega en download.

El panel debe obtener blobs con Bearer, crear object URL efímera, validar `Content-Type`, renderizar imagen/PDF solo en sandbox seguro y revocar la URL al cerrar. No usar `publicUrl` para documentos sensibles ni abrir `storagePath`.

**Brecha contractual actual:** `MoveDriverOnboardingStatusDto` y `MoveDriverProfileDto` no exponen `selfieMediaAssetId`, IDs de frente/reverso de licencia ni IDs de las cinco fotos/documentos; `vehicleDocuments` expone el ID de la fila `MoveVehicleDocumentV2`, no su `mediaAssetId`. Por eso, con las APIs actuales el panel no puede resolver los IDs necesarios para previsualizar media v2. No inferirlos, no consultar bucket y no confundir `documentId` con `mediaAssetId`. Implementar el componente de preview preparado para recibir un mediaAssetId real, pero mostrar “Vista no disponible por contrato actual” mientras el detalle no lo entregue.

No existe endpoint de antivirus/cuarentena y el backend no realiza reconocimiento facial automático.

### 2.4 APIs móviles que el admin debe conocer, pero no ejecutar

`ClientOnly`, base `/api/v1/move/driver/onboarding`:

- `GET /status`
- `PUT /identity`
- `PUT /license`
- `PUT /vehicle`
- `PUT /operations`
- `POST /submit`

Las mutaciones exigen `Authorization` Client e `Idempotency-Key`. El panel Admin no debe usar estas rutas para “corregir” datos del conductor.

Compatibilidad móvil existente:

- `/api/v1/move/driver/apply`
- `/registration/basic-profile`
- `/me`
- `/vehicles`, `/registration/vehicle`, `/vehicles/{vehicleId}`
- `/documents`, `/registration/driver-license`
- `/registration/review`
- `/online`, `/location`

No mezclar entidades de documento legacy con `MoveVehicleDocumentV2`.

## 3. DTOs exactos de onboarding

JSON usa camelCase; `?` es opcional/null. Estos DTO móviles deben modelarse en Admin para presentar el contrato y validar respuestas, pero el panel no debe enviarlos.

### `MoveIdentityOnboardingRequest`

```json
{
  "firstNames": "Ana María",
  "lastNames": "Pérez Soto",
  "documentType": "CC",
  "documentNumber": "DEMO0001",
  "countryCode": "CO",
  "city": "Bogotá",
  "email": "persona@example.invalid",
  "phone": null,
  "birthDate": "1990-05-20",
  "selfieMediaAssetId": 101,
  "acceptMoveTerms": true,
  "termsVersion": "release-terms-version",
  "termsContentHash": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
}
```

Restricciones: nombres/apellidos 2..80; tipo 2..20 y `^[A-Za-z0-9_-]+$`; número 4..40; país exactamente 2 y solo CO/CL; ciudad 2..80; email máximo 254; teléfono máximo 30; adulto de 18 años; selfie ID positivo; términos aceptados, versión máxima 40 y hash SHA-256 hex de 64.

### `MoveLicenseOnboardingRequest`

```json
{
  "number": "LIC-DEMO-0001",
  "class": "B1",
  "expiresAt": "2030-12-31T23:59:59Z",
  "frontMediaAssetId": 102,
  "backMediaAssetId": 103,
  "experienceYears": 5
}
```

Número 4..40, clase 1..20, expiración futura, frente positivo, reverso opcional según país, experiencia 0..80.

### `MoveVehicleDocumentInputV2`

```json
{ "type": 1, "mediaAssetId": 104, "expiresAt": null }
```

Tipo 1..4, media ID positivo.

### `MoveVehiclePhotoInput`

```json
{ "type": 1, "mediaAssetId": 108 }
```

Tipo 1..5, media ID positivo.

### `MoveVehicleOnboardingRequest`

```json
{
  "physicalType": 1,
  "serviceCategory": 1,
  "brand": "Marca demo",
  "model": "Modelo demo",
  "year": 2024,
  "color": "Blanco",
  "plate": "ABC123",
  "passengerCapacity": 4,
  "vin": "1HGCM82633A000001",
  "documents": [
    { "type": 1, "mediaAssetId": 104, "expiresAt": null },
    { "type": 2, "mediaAssetId": 105, "expiresAt": "2027-12-31T23:59:59Z" }
  ],
  "photos": [
    { "type": 1, "mediaAssetId": 108 },
    { "type": 2, "mediaAssetId": 109 },
    { "type": 3, "mediaAssetId": 110 },
    { "type": 4, "mediaAssetId": 111 },
    { "type": 5, "mediaAssetId": 112 }
  ]
}
```

Tipo físico 1..5; categoría 1..4; marca/modelo máximo 60; año 1950..2100 y máximo año UTC+1; color máximo 40; placa máximo 16; capacidad 1..20; VIN opcional de 17 sin I/O/Q; documentos 2..4; exactamente cinco fotos/tipos/assets.

### `MoveOperationsOnboardingRequest`

```json
{
  "payoutMethod": 1,
  "externalProviderToken": null,
  "bank": null,
  "accountType": null,
  "accountLast4": null,
  "emergencyName": "Contacto Demo",
  "emergencyPhone": "+573000000001",
  "emergencyRelationship": "Familiar",
  "languages": ["es"],
  "accessible": false,
  "pets": true,
  "airConditioning": true,
  "luggage": true,
  "isAvailableNow": false,
  "scheduleJson": "{\"timezone\":\"America/Bogota\",\"windows\":[]}",
  "radiusKm": 20.0,
  "maxDistanceKm": 100.0,
  "services": [1, 7]
}
```

Payout 1..2; token máximo 1000; banco 2..80; tipo 2..40; last4 cuatro dígitos; emergencia completa; hasta 10 idiomas; `scheduleJson` es string de objeto JSON máximo 2000; radio 0.1..200; distancia 0.1..1000; 1..11 servicios.

### `MoveAdminOnboardingReviewRequest`

```json
{
  "action": "request-correction",
  "reason": "La imagen no permite verificar la vigencia.",
  "correctionFields": ["license.frontMediaAssetId"],
  "rowVersion": "AAAAAAAAAAE="
}
```

- `action` requerido por DTO y servicio: `approve|reject|request-correction|suspend|reactivate`.
- `reason?` máximo 600, obligatorio para `reject|request-correction|suspend`.
- `correctionFields[]`, obligatorio y no vacío para `request-correction`.
- `rowVersion` máximo 64 y, en práctica, obligatorio: base64 válido de exactamente 8 bytes.

Acciones válidas por sujeto:

- identidad/licencia/documento/vehículo: solo `approve|reject|request-correction`; `suspend|reactivate` resultan inválidas.
- perfil: `approve`, `reject`, `request-correction`, `suspend`, `reactivate` según transición.

### DTOs legacy de operación

`MoveAdminDriverReviewRequest`:

```json
{
  "action": "suspend",
  "reason": "Revisión operativa requerida.",
  "rowVersion": "AAAAAAAAAAE="
}
```

Acciones: `approve|reject|suspend|block|reactivate`; v2 exige rowVersion.

`MoveDriverKidsEligibilityRequest`:

```json
{
  "isKidsEligible": true,
  "reason": "Verificación reforzada completada."
}
```

`MoveAdminItemReviewRequest` legacy:

```json
{
  "action": "approve",
  "notes": null,
  "rowVersion": "AAAAAAAAAAE="
}
```

## 4. Respuestas exactas para cola/detalle

`MoveDriverProfileDto`:

- `id`, `publicId`, `userId`;
- `fullName?`, `phone?`, `countryCode`, `city?`;
- `status` numérico, `statusName`, `statusReason?`;
- `isKidsEligible`, `ratingAvg`, `ratingCount`, `tripsCompleted`;
- `isOnline`, `currentLat?`, `currentLng?`, `locationUpdatedAt?`;
- `vehicles[]`, `documents[]` legacy;
- `onboarding?`.

`MoveDriverOnboardingStatusDto`:

```json
{
  "driverId": 25,
  "status": "PendingReview",
  "percentage": 100,
  "canSubmit": false,
  "canGoOnline": false,
  "maskedDocument": "***0001",
  "maskedLicense": "***0001",
  "maskedPlate": "AB***3",
  "vinLast4": "0001",
  "payoutLast4": null,
  "currentLicenseId": 8,
  "vehicleId": 15,
  "profileRowVersion": "AAAAAAAAAAE=",
  "identityRowVersion": "AAAAAAAAAAI=",
  "licenseRowVersion": "AAAAAAAAAAM=",
  "vehicleRowVersion": "AAAAAAAAAAQ=",
  "vehicleDocuments": [
    {
      "id": 31,
      "type": 1,
      "status": 1,
      "expiresAt": null,
      "rowVersion": "AAAAAAAAAAU="
    }
  ],
  "stages": [
    {
      "stage": 1,
      "name": "Identity",
      "complete": true,
      "percentage": 100,
      "missing": [],
      "reasons": []
    }
  ],
  "missing": [],
  "reasons": []
}
```

`MoveOnboardingStageDto`: `stage`, `name`, `complete`, `percentage`, `missing[]`, `reasons[]`.  
`MoveOnboardingReviewItemDto`: `id`, `type`, `status`, `expiresAt?`, `rowVersion?`.

La API admin v2 devuelve máscaras, no documento/licencia/placa completos, y no devuelve nombre, fecha de nacimiento, contacto, clases de licencia, datos completos de operations, servicios, fotos ni media IDs. No llenar esos datos desde fuentes no autorizadas.

También existe una brecha de estado: la respuesta expone el status string del **perfil** y el status numérico de `vehicleDocuments`, pero no expone explícitamente `identity.verificationStatus`, `license.status` ni `vehicle.status`. `stage.complete`/`missing` significa completitud documental, no aprobación administrativa. No pintar esos tres sujetos como aprobados/rechazados por inferencia ni habilitar acciones según un estado ficticio; el backend seguirá validando cada comando. Presentar “estado de revisión no expuesto” y refrescar tras cada acción.

## 5. Enums y estados

De `MoveOnboardingEnums.cs`:

- identidad: `1 Pending`, `2 Verified`, `3 Rejected`;
- licencia: `1 Pending`, `2 Approved`, `3 Rejected`, `4 Expired`;
- etapa: `1 Identity`, `2 License`, `3 VehicleAndOperations`;
- payout: `1 Wallet`, `2 ExternalPayout`;
- tipo físico: `1 Car`, `2 Motorcycle`, `3 Suv`, `4 Van`, `5 Pickup`;
- foto: `1 Front`, `2 Rear`, `3 Left`, `4 Right`, `5 Interior`;
- servicio: `1 Economy`, `2 Taxi`, `3 Executive`, `4 SUV`, `5 Van`, `6 Tourism`, `7 Airport`, `8 Corporate`, `9 Courier`, `10 Delivery`, `11 Errands`;
- documento vehículo: `1 Registration`, `2 Insurance`, `3 TechnicalInspection`, `4 TaxiAuthorization`;
- sujeto review: `1 Identity`, `2 License`, `3 VehicleDocument`, `4 Vehicle`, `5 Profile`, `6 KidsEligibility`.

Relacionados:

- `MoveDriverStatus`: `0 Draft`, `1 PendingReview`, `2 Approved`, `3 Rejected`, `4 Suspended`, `5 Blocked`.
- `MoveDocumentStatus`: `1 Pending`, `2 Approved`, `3 Rejected`, `4 Expired`.
- `MoveVehicleStatus`: `1 PendingReview`, `2 Active`, `3 Rejected`, `4 Inactive`.
- `MoveVehicleCategory`: `1 Economy`, `2 Standard`, `3 Premium`, `4 Corporate`.

El campo `onboarding.status` llega como nombre string; `profile.status` llega numérico con `statusName`. Implementar parser tolerante a valor desconocido.

## 6. Reglas CO/CL y gate administrativo

Configuración backend:

- CO: reverso de licencia obligatorio, registro y seguro, inspección técnica desde 6 años.
- CL: reverso no obligatorio, registro y seguro, inspección técnica desde 1 año.
- solo CO/CL;
- mínimo 18 años;
- licencia y documentos con expiración deben estar vigentes;
- `Taxi=2` requiere `TaxiAuthorization=4`;
- `Insurance`, `TechnicalInspection` y `TaxiAuthorization` requieren expiración futura;
- cinco fotos exactas: Front/Rear/Left/Right/Interior;
- contacto de emergencia, al menos un servicio y Wallet activa;
- Wallet es payout default. Externo requiere token de proveedor + banco/tipo + last4; nunca cuenta completa.

Términos:

- backend valida `CurrentTermsVersion` y `CurrentTermsContentHash` por país;
- no hay endpoint público/admin específico para consultarlos;
- valores versionados están vacíos y se suministrarán server-side al desplegar;
- el panel no debe inventar catálogo ni permitir editar términos. Puede mostrar “consentimiento vigente/sin vigencia” solo a partir de `missing=current_move_terms`; versión/hash no están expuestos.

Gate de aprobación:

1. revisar y aprobar identidad;
2. revisar y aprobar licencia vigente;
3. revisar cada documento requerido y vigente;
4. aprobar vehículo; falla si identidad/licencia/documentos no cumplen;
5. aprobar perfil únicamente si está `PendingReview`, `missing` vacío, identidad/licencia/documentos aprobados/vigentes y vehículo activo;
6. `Approved` habilita potencialmente `canGoOnline`;
7. Kids eligibility se decide después y solo para perfil `Approved`.

No activar Kids eligibility automáticamente con la aprobación general. No existe verificación reforzada detallada en el DTO; el admin registra boolean + reason.

## 7. Flujo Angular/Admin

### Cola

- Ruta sugerida: `/admin/move/drivers`.
- Consultar lista paginada y ofrecer filtros backend: status, countryCode, city, page/pageSize.
- Chips: Draft, PendingReview, Approved, Rejected, Suspended, Blocked.
- Columnas solo con datos contractuales: publicId, nombre si existe, país/ciudad, status, progreso, canGoOnline, Kids eligibility, created ordering implícito. No mostrar documento completo.
- Priorizar `PendingReview`, pero no afirmar orden de prioridad backend: la API ordena por creación descendente.

### Detalle

- Ruta sugerida: `/admin/move/drivers/:driverId/onboarding`.
- Cargar `GET /{driverId}` y `GET /{driverId}/onboarding` en paralelo; tolerar que `onboarding` también venga embebido.
- Tabs:
  - resumen/perfil;
  - identidad;
  - licencia;
  - vehículo;
  - documentos;
  - operations/Wallet (solo resumen disponible);
  - Kids eligibility;
  - auditoría (solo si otra API real del sistema la provee).
- Mostrar máscaras, status, vigencias, missing/reasons y rowVersion nunca como texto al operador.
- Preview seguro solo si llega un `mediaAssetId`; actualmente mostrar indisponibilidad contractual.

### Revisión

- Acciones por ítem: aprobar, rechazar, pedir corrección.
- Razón obligatoria donde corresponde; selector de `correctionFields` con claves técnicas conocidas, sin permitir HTML.
- Antes de enviar, usar la rowVersion del último GET.
- Deshabilitar doble submit; tras éxito reemplazar detalle por respuesta.
- En `409`, descartar formulario de concurrencia, recargar y pedir al operador revisar cambios.
- Aprobar perfil al final, nunca optimista.
- Suspender solo perfil Approved; reactivate solo Suspended; ambos mediante profile review o review compatible.
- Block está disponible solo en `POST /{driverId}/review`, no en `profile/review`.

### Expiración y operación

El worker backend marca licencias/documentos vencidos como `Expired`, fuerza `isOnline=false`, establece razón y emite evento. No hay botón admin específico “expirar”; mostrar vencido al refrescar. No ofrecer override.

Kids eligibility:

- habilitar/deshabilitar con confirmación;
- habilitar solo Approved;
- mostrar razón y advertir que no reemplaza la aprobación de identidad/licencia/documentos.

Auditoría:

- las revisiones escriben `MoveDriverReviewHistory` y `AuditLogs`;
- **no existe endpoint específico en estos controladores para listar el historial MOVE completo**;
- no inventar `/onboarding/audit`. Si el dashboard general muestra auditoría agregada, no presentarla como historial exhaustivo del conductor.

## 8. Arquitectura Angular solicitada

Implementar:

- modelos TypeScript exactos para `Response<T>`, `PagedResponse<T>`, Problem Details, perfil, status, stages, review items, requests y enums;
- `MoveDriversAdminApi`: list/detail/review/kids eligibility;
- `MoveOnboardingAdminApi`: detail y reviews de los cinco sujetos;
- `SecureMediaApi`: metadata/download/thumbnail por media ID;
- interceptor Bearer, refresh single-flight y redacción;
- store con estado de lista separado del detalle y rowVersions solo en memoria;
- guards de `AdminOnly` por claims para UX, manteniendo backend como autoridad;
- componentes reutilizables: status chip, progress, missing/reasons, expiry badge, review dialog, correction field selector, secure media viewer, conflict banner.

Estados UI: `initial/loading/empty/success/forbidden/notFound/conflict/validation/rateLimited/offline/error`. Mutaciones no deben aplicar transición irreversible hasta respuesta exitosa.

Navegación/deep links/notificaciones:

- `/admin/move/drivers`;
- `/admin/move/drivers/:driverId/onboarding`;
- query/tab opcional para `identity|license|documents|vehicle|profile|kids`;
- validar `driverId` entero y volver a consultar backend;
- notificaciones del conductor usan eventos `move.driver.*`, pero no hay deep link admin específico garantizado. Resolver solo payloads conocidos y autorizados; no confiar en metadata.

## 9. Seguridad

- Mostrar documento, licencia, placa, VIN y payout solo enmascarados/last4.
- Nunca solicitar ni renderizar cuenta bancaria completa, contraseña, OTP, provider token ni claves.
- Backend aplica HMAC-SHA256 a identificadores y AES-GCM a payout/teléfono de emergencia; no replicar ni exponer secretos.
- Wallet es default; payout externo depende de proveedor/token no expuesto.
- Tratar razones, correctionFields, nombres y metadata como texto no confiable; escapar HTML.
- No loguear JWT, refresh, rowVersion, PII, hashes, media, URLs blob, payloads de review ni IDs sensibles innecesarios.
- Media ownership la valida backend; Admin tiene lectura global de media, por lo que la UI debe limitar acceso al caso de revisión y no cachear públicamente.
- Object URLs efímeras, CSP estricta, PDF en sandbox, no `innerHTML`, no descarga automática.
- No hay reconocimiento facial automático; revisión de selfie es humana.
- No hay antivirus/cuarentena. No mostrar sellos de seguridad inexistentes.
- No exportar PII ni habilitar copy por defecto.

## 10. Pruebas

Unitarias:

- serializers/parsers de DTO/enums;
- filtros/paginación;
- matriz acción/sujeto/estado;
- gate de aprobación;
- rowVersion obligatorio y reemplazo tras respuesta;
- CO/CL, Taxi, vigencias y Kids eligibility;
- redacción de logs y sanitización de razones.

Componentes:

- lista vacía/error;
- detalle con máscaras;
- missing/reasons;
- preview sin media ID;
- viewer seguro con blob simulado;
- review approve/reject/request-correction;
- diálogo de suspensión/reactivación/block/Kids;
- conflicto concurrente.

Integración/contract:

- `400/401/403/404/409/429/5xx`;
- filtros de cola y límite de página;
- secuencia identity/license/docs/vehicle/profile;
- licencia/documento vencido no aprobable;
- aprobación fuera de `PendingReview`;
- suspensión/reactivación;
- Kids eligibility antes/después de Approved;
- rowVersion stale;
- no uso accidental de documento legacy para v2.

Usar exclusivamente fixtures ficticios.

## 11. Limitaciones de despliegue y alcance

- Migración `EnterpriseMoveDriverOnboardingV2` y secretos aún no desplegados.
- HMAC/AES backend y términos CO/CL deben configurarse antes de habilitar producción.
- No hay endpoint de catálogo de términos.
- No hay SMS propio; móvil usa Firebase Phone Auth.
- No hay biometría/reconocimiento facial automático.
- No hay antivirus/cuarentena de media.
- Upload móvil actual solo admite imágenes de 5 MiB; registro externo no sirve para onboarding v2.
- Media IDs v2 no están expuestos al detalle admin: preview no es completables con el contrato actual.
- Operations/servicios/contacto tampoco se detallan al admin; solo missing/máscaras/gates.
- Los estados de review de identidad/licencia/vehículo no están en el DTO; solo perfil y documentos son observables.
- Payout externo depende de proveedor/token no expuesto; Wallet default.
- No hay endpoint específico de historial/auditoría MOVE por conductor.
- La expiración la ejecuta worker; no hay comando manual.
- No hacer commit, push ni deploy desde esta implementación frontend.

## 12. Checklist de aceptación

- [ ] Se implementó Angular/admin, no backend.
- [ ] Conductor modelado como Client; no login/rol Driver ni `/master/login`.
- [ ] Admin usa JWT Admin y rutas `AdminOnly`.
- [ ] Lista/filtros/paginación y detalle usan endpoints reales.
- [ ] Reviews v2 usan IDs y rowVersion correctos.
- [ ] `Idempotency-Key` no sustituye rowVersion.
- [ ] DTOs/enums/estados exactos.
- [ ] Datos sensibles siempre enmascarados.
- [ ] Preview solo por media API autenticada y solo con media ID real.
- [ ] Brecha de media visible, sin inferencias ni acceso a bucket.
- [ ] No se infiere estado de identity/license/vehicle desde `stage.complete`.
- [ ] Identity/license/docs/vehicle/profile siguen el gate.
- [ ] Correcciones requieren razón/campos.
- [ ] Expiry fuerza lectura/refresh y no override.
- [ ] Kids eligibility solo después de Approved.
- [ ] Auditoría no se inventa.
- [ ] Errores `400/401/403/404/409/429` y offline tienen UX.
- [ ] Deep links revalidan actor/recurso.
- [ ] Ningún token, PII, rowVersion o media se registra.
- [ ] Limitaciones de release están detrás de feature flag.

## Fuentes contractuales auditadas

- `WebApi/Controllers/MoveDriverOnboardingController.cs`
- `WebApi/Controllers/MoveDriversController.cs`
- `WebApi/Controllers/MediaController.cs`
- `WebApi/Controllers/AuthController.cs`
- `DTO/MoveOnboardingDtos.cs`
- `DTO/MoveDtos.cs`
- `DTO/MediaDtos.cs`
- `DTO/AuthDtos.cs`
- `Models/Enums/MoveOnboardingEnums.cs`
- `Models/Enums/MoveEnums.cs`
- `Models/Enums/MediaEnums.cs`
- `Models/MoveOnboardingSettings.cs`
- `Business/Services/MoveDriverOnboardingService.cs`
- `Business/Services/MoveDriverService.cs`
- `Business/Services/MediaService.cs`
- `WebApi/appsettings.json`

