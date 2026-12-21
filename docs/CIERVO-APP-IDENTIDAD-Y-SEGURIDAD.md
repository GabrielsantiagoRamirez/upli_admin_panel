# Ciervo — identidad global, privacidad y seguridad

**Audiencia:** app **Ciervo** (Flutter)  
**Base:** `https://api.ciervo.club`  
**Envelope:** `{ status, value, msg, errorCode }` · JWT Bearer  

Ubitt y Ciervo son dos apps. La identidad es **una**: `CLIENT.ID` = `globalUserId`. El `@usuario` es único en toda la red. No existe un CiervoUserID distinto del de Ubitt.

No copies el contenido privado de un chat de Ubitt a Ciervo. El aviso de riesgo viaja por `globalUserId`, no por el texto de la otra app.

---

## Identidad

| Campo | Significado |
|--------|-------------|
| `globalUserId` | `CLIENT.ID` |
| `username` | `@usuario` único (Ubitt y Ciervo) |
| `ciervoUserCode` | ID operativo Ciervo (mismo usuario) |
| `platforms` | siempre `["ciervo","ubitt"]` si la cuenta existe |

`GET /api/identity/me`

Búsqueda (desde Ciervo puedes encontrar a alguien que usa Ubitt):

`GET /api/users/search?q=@maria23`

Cada ítem incluye `userId`, `globalUserId` (igual), `username`, `displayName`, `platforms`, `canStartConversation`, `canAddFriend`.

Registro: el `@usuario` se reserva en el mismo `CLIENT`. Si ya existe en la red, no se puede repetir en la otra app.

---

## Privacidad (antes de contactar)

Privacidad ≠ seguridad. Un perfil privado puede estar limpio.

`POST /api/identity/privacy-check`

```json
{ "peerUserId": 927381, "intent": "message", "app": "ciervo" }
```

`intent`: `message` | `call` | `video`  
`decision`: `allowed` | `request` | `blocked`

Si `request`, usa amigos: `POST /api/friends` y espera aceptación. El chat Direct **sigue exigiendo amistad aceptada**.

Ajustes: `GET/PUT /api/friends/settings` (`whoCanContact`, `allowStrangerSearch`, …). El `app` del settings puede ser `Ciervo` o `Ubitt`; el bloqueo de usuario es **global**.

---

## Conversación central

La conversación es del backend, no de Ciervo.

`POST /api/chat/conversations` `{ "type": "Direct", "targetUserId": <globalUserId> }`  
Participantes: `globalUserId` + el cliente indica desde qué app escribe (JWT). El hilo es el mismo si el otro está en Ubitt.

Mensajes: `POST /api/chat/conversations/{id}/messages`

El mensaje pasa por el motor de señales (diccionario + reglas combinadas + score). **No se bloquea** por una palabra suelta (`transferencia`).  
Acciones: `ALLOW` / `LOG` / `WARN` / `LIMIT` / `BLOCK_REVIEW` / `BLOCK`.

Si hay `WARN` o superior (sin retener):

- `value.safetyWarning` y `metadataJson.safetyWarning`
- push/inbox `security_warning` al peer (texto genérico, **sin** copiar el chat de la otra app)

Si `errorCode=SECURITY_BLOCK`, no se entregó. Revisión humana / apelación.

---

## Seguridad y riesgo

El score 0–100 **no se muestra** al usuario. Muestra: `NORMAL` | `CAUTION` | `HIGH` | `RESTRICTED`.

`GET /api/identity/peers/{peerUserId}/security`  
Respuesta: `{ globalUserId, level, message }` — solo aviso permitido, nunca el historial de la otra app.

Restricciones (cuando el perfil llega a crítico) aplican al **mismo** `globalUserId` en Ciervo y Ubitt, por ejemplo `NO_PAYMENT_REQUESTS`, `NO_NEW_CONTACTS`, `NO_OUTBOUND_CALLS`.

IA + reglas + revisión + apelación. Una frase aislada no marca a la persona como “inadecuada”.

`POST /api/security/appeals` `{ "message": "..." }`

---

## Bloqueo y reporte

Bloqueo: `POST /api/users/{id}/block` (o el endpoint de blocks ya usado). Es **global**: chat, llamada, video y solicitud desde ambas apps.

Reportar: `POST /api/reports`

```json
{
  "targetType": "User",
  "reportedUserId": 829173,
  "reason": "Scam",
  "description": "opcional salvo Other"
}
```

Motivos: `Spam`, `Harassment`, `Scam` (fraude/extorsión), `FakeProfile` (suplantación), `SexualContent`, `Violence` (amenazas), `Illegal`, `Other`.  
Alias aceptados: `fraude`, `acoso`, `amenazas`, `suplantacion`.

Chat: `POST /api/chat/conversations/{id}/report`.

---

## Llamadas y video (Ciervo)

Señalización existente:

- `POST /api/chat/calls/sessions` `{ conversationId, targetUserId, callType: "audio"|"video" }`
- `GET /api/chat/calls/sessions/{id}`
- `POST /api/chat/calls/sessions/{id}/end`

Antes de crear: privacy + bloqueo + restricciones. El medio WebRTC sigue en el cliente; el backend autoriza y guarda estado.

Push de llamada: tipos `CALL` / `VIDEO_CALL` cuando el flujo de notificación ya los emita; el incoming debe mostrar nombre, `@usuario` y **Desde Ubitt** si el origen de sesión lo indica el cliente (el ID es el mismo).

Estados útiles para UI: `RequiresProvider` (actual), y al colgar `Ended`. Completar RINGING/CONNECTED cuando el proveedor de señalización lo persista.

---

## Notificaciones comunes

Mismo inbox. Tipos nuevos / relevantes:

| type | grupo |
|------|--------|
| `security_warning` | seguridad |
| `payment_warning` | seguridad / pagos |
| `friend_request` | chat |
| mensajes / llamadas | chat |

No reenvíes el cuerpo del chat de Ubitt. Solo el aviso.

---

## Kids (Ciervo Club)

El niño se identifica con el **mismo** `globalUserId` / `@usuario`. No le muestres credenciales de pago del Master.

`GET /api/identity/kids/services?service=ciervo_club`

Servicios: `ubitt_transport`, `ciervo_club`, `purchases`, `premium`.

| permission | App |
|------------|-----|
| `allowed` | puede usar; cobro al Master si aplica |
| `requires_approval` | pedir al Master |
| `denied` | mostrar “Se notificará al Master” |

Permisos finos del tutor: `ChildPermission` (`permissionType` = código de servicio, `status` Approved) y pagos `commerce_payment`.  
Por defecto, club y transporte Kids quedan `allowed` si hay cuenta Kids activa; compras requieren permiso financiero.

Escaneo en local: validar membresía + este endpoint. El comercio **no** ve datos bancarios del Master.

Flujo: identidad → autorización → servicio → cobro Master → notificación → auditoría (permisos, límites y wallet Kids ya existentes).

---

## Contratos que no cambian

- Login/JWT único (`/api/auth/*`).
- Amigos `/api/friends/*`.
- Chat `/api/chat/*`.
- Wallet / NFC / payment engine.

Detalle amigos: `docs/CIERVO-APP-CHAT-AMIGOS-TURISMO.md`.  
Chat media: `docs/CIERVO-APP-CHAT-RICH-MEDIA.md`.
