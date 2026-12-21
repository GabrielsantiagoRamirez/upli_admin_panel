# Despliegue del panel admin — Netlify

## Arquitectura

| Superficie | URL | Proyecto |
|---|---|---|
| Landing pública | https://ciervo.club | Netlify (landing, no tocar) |
| Panel administrativo | https://admin.ciervo.club | Netlify **independiente** (este repo) |
| Backend API | https://api.ciervo.club | Cloud Run / DNS propio |

## Build local

```bash
npm ci
npm run build -- --configuration production
```

Salida: `dist/client/browser`

## Crear proyecto Netlify (primera vez)

1. En Netlify: **Add new site → Import an existing project** (o Deploy manually).
2. Conectar el repo `Ciervo-front` **o** desplegar la carpeta `dist/client/browser`.
3. Configuración (también está en `netlify.toml`):
   - Build command: `npm ci && npm run build -- --configuration production`
   - Publish directory: `dist/client/browser`
   - Node: `20`
4. **No** usar el sitio de la landing (`ciervo.club` / `ciervo.netlify.app`).

## Dominio personalizado

1. En el sitio Netlify del admin: **Domain management → Add custom domain** → `admin.ciervo.club`.
2. Anotar el subdominio asignado, por ejemplo: `algo-random-123.netlify.app`.
3. En Hostinger (DNS), crear **solo** este CNAME:

| Tipo | Nombre | Destino | TTL |
|---|---|---|---|
| CNAME | `admin` | `<subdominio-del-proyecto-admin>.netlify.app` | Automático |

**No modificar:** registros A de `@`, CNAME de `www`, MX, SPF, DKIM, DMARC, ni registros de `api`.

4. Esperar propagación DNS y dejar que Netlify emita el certificado SSL automático para `admin.ciervo.club`.

## CORS (backend) — ACCIÓN REQUERIDA

Validación contra Cloud Run actual (`ciervo-backend-...run.app`):

| Origin | Access-Control-Allow-Origin |
|---|---|
| `http://localhost:4200` | permitido |
| `https://ciervoclub-70a3c.web.app` | permitido |
| `https://ciervo.club` | **no permitido** |
| `https://admin.ciervo.club` | **no permitido** |

Antes de usar el panel en producción, el backend debe agregar a la lista CORS:

- `https://admin.ciervo.club`
- (opcional) `https://ciervo.club`

También debe existir DNS para `api.ciervo.club` apuntando al backend.

No resolver CORS con proxies inseguros en el frontend de producción.

## Despliegues futuros

```bash
npm ci
npm run build -- --configuration production
# Opción A: git push a la rama conectada a Netlify (deploy automático)
# Opción B: netlify deploy --prod --dir=dist/client/browser
```

## Rollback

1. En Netlify → **Deploys** → seleccionar deploy anterior estable → **Publish deploy**.
2. Alternativa: revertir el commit en git y volver a desplegar.

## Variables de entorno del frontend

La base URL de producción está en `src/environments/environment.production.ts`:

- `apiUrl` / `apiBaseUrl`: `https://api.ciervo.club`
- `landingUrl`: `https://ciervo.club`
- `adminUrl`: `https://admin.ciervo.club`

No hay secretos de Mercado Pago ni webhooks en el frontend.
