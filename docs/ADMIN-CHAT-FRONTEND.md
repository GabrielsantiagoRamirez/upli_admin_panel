# Documentación técnica — Admin Chat & Pagos (Frontend)

> **Repo:** Ciervo-front · **Backend prod:** `https://ciervo-backend-613568140358.southamerica-east1.run.app/api`  
> **Fuentes backend:** `ADMIN-CHAT-IMPLEMENTATION.md`, `ADMIN-CHAT-FRONTEND-PROMPT.md`, `CHAT-CIERVO-API-CONTRACT.md`

## Checklist P0

| Ítem | Ruta / pantalla | Estado |
|------|-----------------|--------|
| Vakupli ops (grupos + contribuciones) | `/admin/vakupli` | ✅ `GET admin/vakupli/groups`, `GET .../contributions` |
| Chat Explorer tipo **Direct** | `/admin/chat` | ✅ Filtro `type=Direct`, KPI, `peerUserId` |
| Moderación mensajes | `/admin/chat` | ✅ `POST admin/chat/messages/{id}/moderate` |
| Auditoría pagos chat | `/admin/financial-audit` | ✅ Presets + enlaces a chat/payments/receipts/pay-for-me |
| Playbook «Mis planes» | `/admin/vakupli` | ✅ Nota + filtro `createdByUserId` / `code` |
| Smoke E2E | `scripts/admin-chat-smoke.mjs` | ✅ |

## Módulos y archivos clave

### Chat admin (`/admin/chat`)

| Archivo | Rol |
|---------|-----|
| `src/app/pages/admin/chat/chat.component.ts/html` | Explorador, KPIs operaciones, moderación |
| `src/app/core/admin-api/admin-chat.service.ts` | API conversaciones/mensajes/moderate |
| `src/app/core/admin-api/admin-chat.models.ts` | Tipos incl. `Direct`, `peerUserId` |
| `src/app/core/admin-api/chat-message.util.ts` | Parseo Text/Payment/Gift/Share/Location/System |

**SuperAdmin — Explorador**

- Filtros: `businessId`, `userId`, `status`, `type` (`Business` \| `Delivery` \| `Family` \| `Support` \| **`Direct`**), fechas locales.
- Deep-link: `?conversationId={id}` abre la conversación al cargar.
- Mensajes: badges por tipo, enlaces a payment intent / recibo, botón **Moderar** (elimina vía API).

**SuperAdmin — Operaciones (KPIs)**

- Contadores de conversaciones abiertas por tipo (incl. Direct).
- Enlaces rápidos: pay-for-me, aprobaciones tutor, Vakuply, auditoría financiera, botones chat.

### Vakuply admin (`/admin/vakupli`)

| Endpoint | Uso |
|----------|-----|
| `GET /api/admin/vakupli/groups?page&pageSize&status` | Lista paginada; respuesta `{ status, value: [...], total }` |
| `GET /api/admin/vakupli/groups/{id}/contributions` | Contribuciones del grupo |

**Playbook soporte — «Mis planes»**

1. Usuario en app: `GET /api/vakupli/groups` (sus planes).
2. Admin: pedir **ID de usuario** o **código de grupo** al cliente.
3. En `/admin/vakupli`, filtrar por creador/código (client-side sobre la página API).
4. Abrir contribuciones; filas **Pagado** (status `5`) enlazan a pagos y auditoría.

Estados grupo: `0` Borrador … `4` Cancelado. Contribución pagada: **`5`**.

### Auditoría financiera (`/admin/financial-audit`)

| Preset | `eventType` |
|--------|-------------|
| Chat P2P | `chat_pay_p2p` |
| Chat comercio | `chat_pay_business` |
| Pay-for-me audit | `payment_request_pay_for_me` |
| Recarga ID | `wallet_recharge_by_ciervo_id` |
| Vakuply paid | `vakupli_contribution_paid` |
| Vakuply settlement | `vakupli_settlement` |

Utilidad: `src/app/core/admin-api/chat-audit.util.ts` — extrae `conversationId`, `paymentIntentId`, `paymentReceiptId` desde log o metadata.

**Enlaces cruzados en tabla y detalle:**

- PaymentIntent → `/admin/payments`
- Recibo → `/admin/receipts`
- Conversación → `/admin/chat?conversationId=`
- PaymentRequest → `/admin/pay-for-me`

Correlacionar con **payment-requests**: `/admin/payment-requests` y `/admin/pay-for-me`.

### Integraciones relacionadas

| Pantalla | Enlace chat |
|----------|-------------|
| `pay-for-me` | `conversationId` → chat |
| `payment-approvals` | `conversationId` → chat |
| `payments` | preset canal Vakuply / referencias chat |

## Tipos de conversación (enum backend)

| Valor API | Label UI |
|-----------|----------|
| Business | Negocio |
| Delivery | Domicilios |
| Family | Familia |
| Support | Soporte |
| **Direct** (5) | Directo P2P — incluye `peerUserId` |

## Smoke tests

```bash
# Chat + Vakuply + auditoría (requiere red)
node scripts/admin-chat-smoke.mjs

# Pagos / Kids / Vakuply presets
node scripts/admin-payments-smoke.mjs
```

Credenciales smoke: ver script (`admin.panel@ciervoclub.test`).

## Build

```bash
npm run build
```

Presupuesto estilos chat elevado en `angular.json` (componente > 6 kB).

## P1 (pendiente backend / siguiente iteración)

- Filtro server-side Vakuply por `createdByUserId` / `code`
- Export CSV auditoría chat
- Métricas tiempo real (WebSocket) en dashboard operaciones
