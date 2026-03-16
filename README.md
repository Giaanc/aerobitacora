# AeroBitacora

Monorepo inicial para una bitacora de vuelo offline-first con web, mobile y API.

## Stack

- `apps/web`: Next.js + TypeScript
- `apps/mobile`: Expo React Native + TypeScript
- `apps/api`: NestJS + TypeScript
- `packages/shared`: dominio, zod, helpers de tiempo y contratos de sync
- `packages/config`: configuracion compartida

## Primer objetivo

Dejar `pnpm turbo run build` en verde sin bloquear el avance por Android SDK, Cloudflare o VPS.

## Comandos

```bash
pnpm install
pnpm build
pnpm typecheck
pnpm test:web
pnpm dev:web
pnpm dev:mobile
pnpm dev:api
```

## E2E web

```bash
pnpm --filter @aerobitacora/web exec playwright install chromium
pnpm test:web
```

La suite E2E levanta `apps/web` en modo productivo sobre un puerto local fijo para reducir flakes.

## Referencia funcional

La imagen `logbook-page.png` en la raiz se usa como referencia para la primera version digital de la hoja.
