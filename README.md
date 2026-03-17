# AeroBitacora

Bitacora de vuelo digital para pilotos colombianos, basada en el formato OACI de 33 columnas. Aplicacion web con backend SQLite, diseñada para registrar horas de vuelo, aterrizajes, condiciones IFR, travesias y mas.

**Demo en vivo:** [aerobitacora.giaanc.cl](https://aerobitacora.giaanc.cl)

## Arquitectura

```
apps/web      → Next.js 16 (frontend web)
apps/api      → NestJS (backend REST + sync API)
apps/mobile   → Expo React Native (iOS/Android, en desarrollo)
packages/shared → Dominio, schemas Zod, utilidades compartidas
packages/config → Configuracion ESLint compartida
```

## Stack tecnico

| Capa | Tecnologia |
|------|-----------|
| Frontend | Next.js 16, React 19, CSS puro (sin Tailwind) |
| Backend | NestJS 11, Prisma 7, SQLite |
| Auth | JWT (httpOnly cookies web, Bearer token mobile) |
| Seguridad | Helmet, rate limiting, bcrypt, ValidationPipe |
| Testing | Playwright E2E, Vitest (mobile) |
| Infra | Vultr VPS, PM2, Nginx, Cloudflare DNS |
| Monorepo | pnpm workspaces, Turborepo |

## Inicio rapido

```bash
# Instalar dependencias
pnpm install

# Levantar web + API (SQLite se crea automaticamente)
pnpm dev:web

# O levantar solo la API
pnpm dev:api
```

La API crea automaticamente el archivo SQLite (`apps/api/aerobitacora.db`) y ejecuta las migraciones al arrancar. No necesitas configurar nada.

### Cuenta demo

```bash
# Crear la cuenta demo con datos de ejemplo
cd apps/api
pnpm run db:seed
```

Credenciales: `demo@aerobitacora.com` / `demo1234`

## Comandos

| Comando | Descripcion |
|---------|------------|
| `pnpm dev:web` | Levanta web (3100) + API (3001) en paralelo |
| `pnpm dev:api` | Solo la API NestJS |
| `pnpm build` | Build de todo el monorepo |
| `pnpm lint` | ESLint en todos los paquetes |
| `pnpm typecheck` | TypeScript check en todos los paquetes |
| `pnpm test:web` | E2E tests con Playwright |

## Base de datos

SQLite via Prisma. El archivo de base de datos se crea en `apps/api/aerobitacora.db`.

```bash
# Aplicar migraciones (se hace automaticamente al arrancar)
pnpm --filter @aerobitacora/api exec prisma migrate deploy

# Seed con datos demo
pnpm --filter @aerobitacora/api run db:seed

# Abrir Prisma Studio (explorador visual)
pnpm --filter @aerobitacora/api exec prisma studio
```

### Schema

- **pilots** — Usuarios con email, password (bcrypt), licencia
- **logbooks** — Bitacoras por piloto
- **stored_pages** — Hojas de vuelo con entries como JSON
- **sync_changelog** — Log de cambios para sincronizacion
- **sync_revision** — Contador global de revisiones

## API Endpoints

| Metodo | Ruta | Descripcion |
|--------|------|------------|
| POST | `/v1/auth/register` | Registro de piloto |
| POST | `/v1/auth/login` | Login (retorna JWT) |
| GET | `/v1/auth/me` | Perfil del piloto autenticado |
| GET | `/v1/pages` | Listar hojas del piloto |
| GET | `/v1/pages/:id` | Obtener hoja completa |
| POST | `/v1/pages` | Crear/actualizar hoja |
| DELETE | `/v1/pages/:id` | Eliminar hoja |
| GET | `/v1/logbooks` | Listar bitacoras |
| POST | `/v1/logbooks` | Crear bitacora |
| POST | `/v1/sync` | Sincronizacion (mobile offline-first) |

Todos los endpoints (excepto auth) requieren JWT.

## Seguridad

- Contraseñas hasheadas con **bcrypt** (salt rounds 10)
- JWT con secret obligatorio en produccion
- **Helmet** para headers HTTP de seguridad
- **Rate limiting**: 20 req/min global, 5/min registro, 10/min login
- **ValidationPipe** con DTOs (class-validator)
- CORS configurado con origen restringido

## Deploy

El deploy se hace via GitHub Actions al hacer push a `main`:

1. CI valida build + lint + typecheck
2. CD conecta por SSH al VPS y ejecuta pull + build + PM2 reload

```bash
# Deploy manual al VPS
ssh root@64.176.15.110
cd /opt/aerobitacora
git pull origin main
pnpm install --frozen-lockfile
pnpm build
pm2 reload ecosystem.config.cjs
```

## Referencia

La imagen `logbook-page.png` en la raiz del repositorio es la referencia visual de la bitacora OACI colombiana con las 33 columnas.

## Licencia

Privado. Todos los derechos reservados.
