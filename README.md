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
pnpm dev:stack
pnpm build
pnpm typecheck
pnpm test:web
pnpm dev:web
pnpm dev:web:only
pnpm dev:mobile
pnpm dev:api
```

- `pnpm dev:web`: levanta la web y la API en paralelo. Es el comando recomendado para probar login, registro, sync y exportacion.
- `pnpm dev:stack`: prepara `apps/api/.env` si falta, verifica PostgreSQL, aplica migraciones Prisma y luego levanta `web + api`.
- `pnpm dev:web:only`: levanta solo Next.js. Si usas este modo, auth/sync/export fallaran mientras la API no este disponible en `http://localhost:3001`.
- `pnpm dev:api`: levanta solo NestJS en `http://localhost:3001`.

## Persistencia local de cuentas y sync

- Si `apps/api` arranca **sin** `DATABASE_URL`, Nest usa stores en memoria para auth y sync.
- En ese modo, las cuentas creadas por registro y los datos remotos desaparecen al reiniciar `apps/api`.
- La persistencia SQL del backend ya contempla `pilots`, `logbooks`, `stored_pages`, `sync_changelog` y `sync_revision` via Prisma/PostgreSQL.
- Para persistencia local real:

```bash
copy apps\\api\\.env.example apps\\api\\.env
pnpm --filter @aerobitacora/api db:migrate
pnpm dev:web
```

- Despues de eso, `apps/api/.env` debe apuntar a una instancia PostgreSQL valida y las cuentas dejaran de perderse al reiniciar `apps/api`.
- Si quieres hacerlo en una sola orden desde Windows, usa `pnpm dev:stack`.
- `pnpm dev:stack` no usa Docker: espera una instancia PostgreSQL nativa o remota segun `DATABASE_URL`.

## E2E web

```bash
pnpm --filter @aerobitacora/web exec playwright install chromium
pnpm test:web
```

La suite E2E levanta `apps/web` en modo productivo sobre un puerto local fijo para reducir flakes.

## Referencia funcional

La imagen `logbook-page.png` en la raiz se usa como referencia para la primera version digital de la hoja.
