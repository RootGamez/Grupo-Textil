# F&A Grupo Textil

Plataforma de F&A Grupo Textil (Pisco, Ica): ropa y servicios de bordado y
sublimado. POS multi-puesto, inventario, pedidos con abonos y cotizador web
por WhatsApp. Monorepo pnpm.

## Estructura

```
apps/
  web/      → sitio público (Next.js 15, export estático) + Worker de vista previa OG
  api/      → Worker Hono + D1 + R2 (migraciones en apps/api/migrations)
  cms/      → panel de administración y POS (React + Vite)
packages/
  shared/   → @fa/shared: tipos, DTOs y lógica de dominio compartida
```

## Arranque

```bash
pnpm install
make init         # deps + .env/.dev.vars + D1 local con migraciones y seed
make create-owner EMAIL=tu@email.com PASSWORD=algo NAME="Tu Nombre"
make dev          # api (:8787) + web (:3000) + cms (:5174)
```

## Comandos

```bash
make help         # lista todos los comandos
make api|web|cms  # levanta cada app por separado
make typecheck    # tsc --noEmit en todos los paquetes
make lint         # eslint en todo el repo
make build        # compila todas las apps
make e2e-cms      # Playwright del CMS
make clean        # borra node_modules, dist, out, .next, .wrangler
```

## Despliegue (Cloudflare)

Recursos: D1 `fa-textil`, R2 `fa-textil` y tres Workers: `fa-textil-api`,
`fa-textil-web` y `fa-textil-cms`.

**Cada push a `main` despliega solo** vía GitHub Actions
([.github/workflows/deploy.yml](.github/workflows/deploy.yml)): typecheck +
lint + tests → migraciones D1 pendientes → API → web → CMS → smoke test. Los
pull requests solo verifican.

Configuración del repo en GitHub (Settings → Secrets and variables → Actions):

| Tipo     | Nombre                  | Valor                                        |
|----------|-------------------------|----------------------------------------------|
| Secret   | `CLOUDFLARE_API_TOKEN`  | token con Workers Scripts, D1 y R2 en Edit   |
| Variable | `CLOUDFLARE_ACCOUNT_ID` | id de la cuenta de Cloudflare                |
| Variable | `API_URL`               | URL pública del Worker `fa-textil-api`       |
| Variable | `WEB_URL`               | URL pública del Worker `fa-textil-web`       |
| Variable | `CMS_URL`               | URL pública del Worker `fa-textil-cms`       |

Las URLs no están en el código: para pasar a un dominio propio basta con
cambiar esas variables y relanzar el workflow.

Una sola vez, a mano: `make secrets` (JWT_SECRET) y
`make create-owner-remote EMAIL=.. PASSWORD=.. NAME=..` (primer usuario del CMS).
`make db-seed-remote` carga datos de **ejemplo**; no usarlo en producción real.
