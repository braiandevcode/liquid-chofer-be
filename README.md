# liquid-chofer-be

API del panel de Liquid Chofer: sesión con Firebase, ajustes, jornadas, borrador, papelera y asistente de IA.

## Requisitos

- Node.js `^22.13.0 || >=24.11.0` (declarado en `engines`)
- pnpm
- MySQL 8+

## Configuración

Copiar `.env.example` a `.env` y completar los valores. Los secretos no se versionan.

Variables principales: `NODE_ENV`, `CORS_ORIGIN`, `PORT`, `DB_*`, `FIREBASE_*`, `JWT_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `JWT_EXPIRES_IN`, `MAX_AGE`, `CLOUDINARY_*`, `IA_*`, `URL_IA`, `AI_DAILY_LIMIT`, `TIME_PURGE_RF_TOKEN`, `BATCH_SIZE`, `RETENTION_DAYS`, `DAY_MS`.

En producción, `NODE_ENV=production` y `CORS_ORIGIN` son obligatorios (orígenes explícitos separados por coma, sin `*`). Si `NODE_ENV` no está definido, la app se comporta como producción: cookies `Secure` y sin sentencias SQL múltiples.

## Seguridad de la API

- El servidor valida el encabezado `Origin` contra `CORS_ORIGIN` antes de procesar la request (403 si no coincide; se permite ausencia de `Origin` para clientes no navegador).
- En producción, los errores de validación de DTO responden `400` con un mensaje genérico (`Datos inválidos. Revisá los campos enviados.`); en `development`/`test` se devuelve el detalle completo de los campos.
- Además del límite por usuario autenticado, existe un límite por IP compartido (60 req/min) aplicado antes de verificar el JWT, que responde `429` frente a tokens inválidos o peticiones sin sesión.
- El primer middleware rechaza con `403` (`"Acceso denegado."`) cualquier request cuya IP resuelta (`req.ip`, con `trust proxy = 1`) sea un nodo de salida de Tor. La lista oficial `https://check.torproject.org/torbulkexitlist` se refresca cada hora en memoria vía `@nestjs/schedule`; si la descarga falla o devuelve una lista vacía, se conserva la lista anterior (fail-open). El bloqueo de la carga estática del frontend se aplica por separado en Vercel (`middleware.ts`).

## Comandos

```bash
pnpm install
pnpm start:dev      # desarrollo
pnpm build && pnpm start:prod
pnpm lint
pnpm test           # tests unitarios
pnpm test:cov       # unitarios con coverage
pnpm test:e2e       # health endpoint (sin BD ni Firebase)
pnpm migration:run  # migraciones en desarrollo
```

## Deploy

1. `pnpm build`
2. `pnpm release` (ejecuta las migraciones desde `dist`)
3. `pnpm start:prod`

Healthcheck: `GET /api/v1/health` → `{ "status": "ok" }`. Ejemplo: `curl http://localhost:3000/api/v1/health`.

## Endpoints

Base `/api/v1`. Módulos: `auth`, `settings`, `journeys`, `journey-draft`, `verify`, `ai` y `health`. Las rutas están centralizadas en `src/core/config/config.endpoints.ts`.

## Documentación

- [Reglas del proyecto](./.agent/AGENTS.md)
- [Guía de documentación](./.agent/skills/documentation.md)

## Licencia

Uso privado. El `package.json` declara `"license": "UNLICENSED"`.
