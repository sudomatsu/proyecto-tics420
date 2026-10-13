# Ideator

Aplicación multiusuario para transformar una idea informal en una especificación de software clara, consistente y utilizable por una IA externa.

Stack: **Next.js 16**, **Clerk**, **Postgres + Prisma**.

## Requisitos

- Node.js 20+
- Cuenta Clerk
- Postgres accesible vía `DATABASE_URL`

## Instalación

```bash
npm install
cp .env.example .env.local
```

Completa en `.env.local`:

```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/dashboard
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard
DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DATABASE?sslmode=require
```

Aplica migraciones:

```bash
npm run db:migrate
```

## Ejecutar en local

```bash
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

## Scripts

| Comando | Descripción |
|---------|-------------|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | `prisma generate` + build Next |
| `npm start` | Servidor de producción |
| `npm run lint` | ESLint |
| `npm test` | Vitest |
| `npm run db:generate` | Genera Prisma Client |
| `npm run db:migrate` | Migra schema a Postgres |
| `npm run db:studio` | Prisma Studio |

## Autenticación (Sprint 1)

- `/sign-in`, `/sign-up` — Clerk (password, Google, passkeys en development)
- `/dashboard` — área privada
- `GET /api/health` — público
- `GET /api/me` — `401` / `200 { userId }`

## Proyectos y colaboración (Sprint 2)

Proyectos **privados por defecto**. La autorización se valida siempre en backend (anti-IDOR).

### UI

- `/dashboard` — listar/crear proyectos + aceptar invitaciones
- `/dashboard/projects/[id]` — editar nombre (con `version`), invitar, miembros, auditoría

### API

| Método | Ruta | Notas |
|--------|------|-------|
| `GET/POST` | `/api/projects` | Solo proyectos del usuario / crear como OWNER |
| `GET/PATCH` | `/api/projects/[id]` | 401/403/404; PATCH requiere `version` (409 si conflicto) |
| `GET` | `/api/projects/[id]/members` | Miembros |
| `POST` | `/api/projects/[id]/invitations` | Invite por email (`EDITOR`/`VIEWER`) |
| `GET` | `/api/projects/[id]/audit` | Eventos recientes |
| `GET` | `/api/invitations` | Pendientes del email del usuario |
| `POST` | `/api/invitations/[id]/accept` | Aceptar invitación |

Roles: `OWNER` | `EDITOR` | `VIEWER`. Solo OWNER/EDITOR editan e invitan.

### Checklist manual Sprint 2

1. Crear proyecto A como usuario 1 → aparece en su lista
2. Usuario 2 no ve el proyecto A en `GET /api/projects` ni en UI
3. `GET /api/projects/<id-de-A>` como usuario 2 → `403`
4. Sin sesión → `401`
5. Invitar email de usuario 2 → aceptar desde dashboard → acceso OK
6. Editar nombre con `version` vieja → `409`

## Estructura

```
app/
  api/projects|invitations|health|me
  dashboard/projects/[id]
  sign-in|sign-up
lib/
  auth.ts
  db.ts
  projects/     # ensureUser, access, service, audit
prisma/
  schema.prisma
  migrations/
generated/prisma/  # cliente generado (gitignore)
tests/
proxy.ts
```

## Seguridad

- Nunca commits de `.env.local` ni secretos
- Listados y detalle de proyectos solo con membership
- Distinción 401 (sin sesión) vs 403 (sin permiso)
