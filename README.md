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

Recursos: D1 `fa-textil`, R2 `fa-textil`, Workers `fa-textil-api` y
`fa-textil-web`. Completar el `database_id` en `apps/api/wrangler.toml` y los
orígenes CORS (`WEB_ORIGIN`/`CMS_ORIGIN`) con las URLs `*.workers.dev` /
`*.pages.dev`. Luego: `make secrets`, `make db-migrate-remote`,
`make db-seed-remote`, `make create-owner-remote ...` y `make deploy-api`.
