# Ideator

Aplicación multiusuario para transformar una idea informal en una especificación de software clara, consistente y utilizable por una IA externa.

Stack actual (Sprint 1): **Next.js 16**, **Clerk** (email/password, Google OAuth, passkeys).

## Requisitos

- Node.js 20+
- Cuenta Clerk (o keys de desarrollo generadas por `clerk init`)

## Instalación

```bash
npm install
cp .env.example .env.local
```

Si aún no tienes keys, ejecuta:

```bash
npx clerk@latest init
```

Eso escribe `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` y `CLERK_SECRET_KEY` en `.env.local`.

Asegura estas rutas en `.env.local`:

```env
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/dashboard
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard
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
| `npm run build` | Build de producción |
| `npm start` | Servidor de producción |
| `npm run lint` | ESLint |
| `npm test` | Vitest (health + `/api/me`) |

## Autenticación (Clerk)

### Pantallas

- `/sign-in` — login (email/password, Google, passkeys)
- `/sign-up` — registro
- `/dashboard` — área privada (requiere sesión)
- `GET /api/health` — público
- `GET /api/me` — `401` sin sesión, `200` con `userId`

### Habilitar Google OAuth y passkeys

La app accountless de desarrollo suele traer email/password. Para Google y passkeys:

1. Reclama la aplicación: `npx clerk@latest auth login`
2. En [Clerk Dashboard](https://dashboard.clerk.com) → **User & authentication**:
   - Password: ON
   - Passkeys: ON
3. En **SSO connections** → agrega **Google**
4. Reinicia `npm run dev` y verifica el botón Google en `/sign-in` y `/sign-up`

Tras el primer login, crea una passkey desde el menú de usuario (`UserButton` → Manage account).

### Checklist manual de login

1. Abrir `/sign-up`, crear cuenta con email/password → llega a `/dashboard`
2. Cerrar sesión desde `UserButton`
3. Entrar en `/sign-in` con password → `/dashboard`
4. Entrar con Google (si está habilitado) → mismo flujo, sin sesión parcial al cancelar
5. Crear passkey en el perfil y volver a entrar con passkey
6. Sin sesión, `/dashboard` y `/api/me` deben redirigir / responder `401`

## Estructura

```
app/
  api/health     # health check público
  api/me         # identidad autenticada
  components/    # header y UI compartida
  dashboard/     # área privada
  sign-in/       # login Clerk
  sign-up/       # registro Clerk
lib/             # helpers de auth
tests/           # Vitest
proxy.ts         # clerkMiddleware (Next.js 16)
```

## Seguridad

- Nunca commits de `.env.local` ni secretos
- Usa `.env.example` solo como plantilla
- La autorización de proyectos se validará siempre en backend (sprints siguientes)
