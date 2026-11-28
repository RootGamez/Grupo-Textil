# F&A Grupo Textil — sitio web

Next.js 15 + React 19 + TypeScript + Tailwind CSS 4, export estático (`out/`).

```bash
pnpm install
pnpm dev          # http://localhost:3000
pnpm build        # genera out/
```

- Datos del negocio: `lib/siteConfig.ts` (teléfono, dirección y redes son placeholders TODO).
- API: `NEXT_PUBLIC_API_BASE_URL` (ver `.env.example`).
- `worker.ts`: intercepta `/catalogo/p/*` para la vista previa Open Graph de WhatsApp.
- `app/page.tsx` y `app/catalogo/page.tsx` son placeholders: la landing y el catálogo se rediseñan.
