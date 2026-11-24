# Ideator

Aplicación multiusuario para transformar una idea informal en una especificación de software clara, consistente y utilizable por una IA externa.

Stack: **Next.js 16**, **Clerk**, **Postgres + Prisma**, **Claude (Anthropic)**.

## Requisitos

- Node.js 20+
- Cuenta Clerk
- Postgres accesible vía `DATABASE_URL`
- API key de Anthropic (`ANTHROPIC_API_KEY`) para asistencia LLM

> Claude genera definición desde idea informal y potencia **Generar** en datos, API y frontend (modelo Haiku por defecto). Arquitectura usa el catálogo determinista salvo `ANTHROPIC_ENABLE_ARCHITECTURE=1`. Si Claude falla o no valida, hay fallback determinista. Consistencia y export siguen deterministas.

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
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-haiku-5-5
# Opcional: Claude en arquitectura (off por defecto; usa catálogo determinista)
# ANTHROPIC_ENABLE_ARCHITECTURE=1
```

### Costo de tokens (Claude)

- Modelo por defecto: **Haiku 5.5** (mucho más barato que Sonnet).
- Contextos compactados + `max_tokens` bajos por etapa; logs `[ai] … in=… out=…` en el server.
- Arquitectura: determinista salvo `ANTHROPIC_ENABLE_ARCHITECTURE=1`.
- Mockups HTML con Claude: solo al pedir “diseñar con Claude” (una pantalla).
- Para máxima calidad puntual: `ANTHROPIC_MODEL=claude-sonnet-5-5`.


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
| `npm test` / `npm run test:unit` | Vitest (unitarias + funcionales) |
| `npm run test:e2e` | Playwright (smoke + auth + API funcionales) |
| `npm run test:ci` | lint + unit + e2e (local) |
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

## Definición inicial del producto (Sprint 3)

Wizard guiado por proyecto para transformar una idea informal en una definición funcional. **Generar con Claude** completa las secciones desde un texto libre; el motor de **preguntas bloqueantes** sigue validando localmente: no se puede marcar `READY` si faltan decisiones críticas.

### UI

- `/dashboard/projects/[id]` — enlace a la definición
- `/dashboard/projects/[id]/definition` — wizard (Problema → Usuarios/MVP → Requisitos → Casos de borde → Resumen)

Estados: `DRAFT` | `BLOCKED` | `READY`.

### API

| Método | Ruta | Notas |
|--------|------|-------|
| `GET/PATCH` | `/api/projects/[id]/definition` | GET crea draft; PATCH con `version` (409 si conflicto) |
| `POST` | `/api/projects/[id]/definition/blockers/[blockerId]/resolve` | Responde un bloqueo y actualiza secciones |
| `POST` | `/api/projects/[id]/definition/ready` | Marca READY o `422` con blockers |

VIEWER lee; OWNER/EDITOR editan. Anti-IDOR igual que Sprint 2.

### Checklist manual Sprint 3

1. Abrir un proyecto → “Definición del producto”
2. Guardar secciones incompletas → estado `BLOCKED` y lista de bloqueos
3. Resolver un bloqueo o completar campos → el bloqueo desaparece
4. Intentar “Marcar definición lista” con blockers → `422`
5. Completar mínimos (problema, usuarios, MVP, recorrido, multi-usuario, requisitos, seguridad, casos de borde) → marcar lista → `READY`
6. PATCH con `version` vieja → `409`

## Modelo físico de datos (Sprint 4)

Propuesta automática a partir de una definición `READY` (Claude si hay key; fallback determinista): entidades, atributos (PK/FK/índices), relaciones, diagrama Mermaid, edición colaborativa y aprobación bloqueante.

### UI

- `/dashboard/projects/[id]/datamodel` — generar, editar, aprobar/reabrir
- Enlaces desde el detalle del proyecto y desde la definición lista

Estados: `DRAFT` | `APPROVED`.

### API

| Método | Ruta | Notas |
|--------|------|-------|
| `GET/PATCH` | `/api/projects/[id]/datamodel` | GET puede devolver `null`; PATCH con `version` |
| `POST` | `/api/projects/[id]/datamodel/generate` | Requiere definición READY; no regenera si APPROVED |
| `POST` | `/api/projects/[id]/datamodel/approve` | Valida estructura y bloquea como referencia |
| `POST` | `/api/projects/[id]/datamodel/reopen` | APPROVED → DRAFT |

### Checklist manual Sprint 4

1. Marcar definición READY → abrir Modelo de datos
2. Generar sin READY → `422`
3. Generar con READY → explicación, entidades justificadas y diagrama ER
4. Editar atributo/relación → guardar; versión vieja → `409`
5. Aprobar → no se puede editar/regenerar hasta reabrir
6. Reabrir → vuelve a `DRAFT`

## Especificación API del producto (Sprint 5)

Inventario de endpoints del **producto ideado** (no de Ideator), generado desde definición `READY` + modelo de datos `APPROVED`: CRUD, contratos, matriz 401/403 y aprobación bloqueante.

### UI

- `/dashboard/projects/[id]/apispec` — generar, editar endpoints, aprobar/reabrir
- Enlaces desde el detalle del proyecto y desde el modelo aprobado

Estados: `DRAFT` | `APPROVED`.

### API

| Método | Ruta | Notas |
|--------|------|-------|
| `GET/PATCH` | `/api/projects/[id]/apispec` | GET puede devolver `null`; PATCH con `version` |
| `POST` | `/api/projects/[id]/apispec/generate` | Requiere definición READY + datamodel APPROVED |
| `POST` | `/api/projects/[id]/apispec/approve` | Valida contratos y bloquea como referencia |
| `POST` | `/api/projects/[id]/apispec/reopen` | APPROVED → DRAFT |

### Checklist manual Sprint 5

1. Aprobar modelo de datos → abrir Especificación API
2. Generar sin modelo APPROVED → `422`
3. Generar → inventario CRUD con 401/403 en endpoints de dominio
4. Editar endpoint → guardar; versión vieja → `409`
5. Aprobar → bloquea edición hasta reabrir

## Frontend del producto (Sprint 6)

Mapa de pantallas/navegación, mockups funcionales y matriz pantalla→acción→endpoint→rol, generados desde definición `READY` + modelo `APPROVED` + API `APPROVED`.

### UI

- `/dashboard/projects/[id]/frontend` — generar, revisar mapa/mockups/matriz, aprobar/reabrir
- Enlaces desde el detalle del proyecto y desde la API aprobada

Estados: `DRAFT` | `APPROVED`.

### API

| Método | Ruta | Notas |
|--------|------|-------|
| `GET/PATCH` | `/api/projects/[id]/frontend` | GET puede devolver `null`; PATCH con `version` |
| `POST` | `/api/projects/[id]/frontend/generate` | Requiere definición READY + datamodel + API APPROVED |
| `POST` | `/api/projects/[id]/frontend/approve` | Valida cobertura UI↔API y bloquea |
| `POST` | `/api/projects/[id]/frontend/reopen` | APPROVED → DRAFT |

### Checklist manual Sprint 6

1. Aprobar API → abrir Frontend
2. Generar sin API APPROVED → `422`
3. Generar → pantallas del MVP, mockups con estados y matriz de roles
4. Verificar que endpoints de dominio tienen acción UI; mutaciones solo editor/owner
5. Aprobar → bloquea hasta reabrir

## Arquitectura tecnológica (Sprint 7)

Catálogo de **5** arquitecturas (4 base + 1 del equipo), stack operable (persistencia, componentes, Docker, ambientes sin secretos), observabilidad y seguridad/authz por proyecto. Requiere definición READY + datamodel/API/frontend APPROVED.

### UI

- `/dashboard/projects/[id]/architecture` — generar, seleccionar opción, revisar stack/ops, aprobar/reabrir
- Enlace desde el detalle del proyecto

Estados: `DRAFT` | `APPROVED`.

### API

| Método | Ruta | Notas |
|--------|------|-------|
| `GET/PATCH` | `/api/projects/[id]/architecture` | PATCH con `version`; `selectedId` regenera stack |
| `POST` | `/api/projects/[id]/architecture/generate` | Requiere pipeline hasta frontend APPROVED |
| `POST` | `/api/projects/[id]/architecture/approve` | Valida catálogo/stack/ops y bloquea |
| `POST` | `/api/projects/[id]/architecture/reopen` | APPROVED → DRAFT |

### Checklist manual Sprint 7

1. Aprobar frontend → abrir Arquitectura
2. Generar sin frontend APPROVED → `422`
3. Ver 5 opciones comparables y selección justificada
4. Revisar Docker/ambientes/env vars (sin secretos) + obs/seguridad
5. Cambiar selección → stack se adapta; aprobar bloquea hasta reabrir

## Consistencia transversal (Sprint 8)

Motor determinista de consistencia y contradicciones entre definición, modelo, API, frontend y arquitectura. Hallazgos BLOCKING bloquean el gate `PASSED` (previo a exportar). Incluye resolución/revalidación y suite unitaria en CI.

### UI

- `/dashboard/projects/[id]/consistency` — evaluar, resolver hallazgos, marcar PASSED / reabrir

Estados: `DRAFT` | `BLOCKED` | `PASSED`.

### API

| Método | Ruta | Notas |
|--------|------|-------|
| `GET` | `/api/projects/[id]/consistency` | Informe actual o `null` |
| `POST` | `/api/projects/[id]/consistency/generate` | Evalúa pipeline; preserva resoluciones |
| `POST` | `/api/projects/[id]/consistency/resolve` | `{ findingId, resolution, version }` |
| `POST` | `/api/projects/[id]/consistency/approve` | Solo sin BLOCKING abiertos → PASSED |
| `POST` | `/api/projects/[id]/consistency/reopen` | PASSED → DRAFT |

### Pruebas (SCRUM-40)

```bash
npm test
```

CI: GitHub Actions (`.github/workflows/test.yml`) ejecuta `npm test` en push/PR.

### Checklist manual Sprint 8

1. Completar pipeline hasta arquitectura APPROVED → evaluar consistencia
2. Sin etapas aprobadas → hallazgos BLOCKING de pipeline
3. Contradicción MVP excluye DELETE + API con DELETE → bloqueo
4. Resolver hallazgo → revalida; aprobar con bloqueos → `422`
5. PASSED bloquea regeneración hasta reabrir; `npm test` verde

## Revisión y exportación Markdown (Sprint 9)

Gate de validez previo a exportar, revisión consolidada del proyecto y generación de Markdown autocontenidos de **Especificación** y **Arquitectura**.

### UI

- `/dashboard/projects/[id]/export` — estados por etapa, bloqueos del gate con enlaces, generar/descargar `.md`

### API

| Método | Ruta | Notas |
|--------|------|-------|
| `GET` | `/api/projects/[id]/export` | Revisión + gate + meta del artefacto + unitTests |
| `POST` | `/api/projects/[id]/export/generate` | Requiere gate válido; persiste ambos Markdown (§8 tests) |
| `GET/PUT` | `/api/projects/[id]/export/unit-tests` | Listar / reemplazar casos de prueba |
| `POST` | `/api/projects/[id]/export/unit-tests/suggest` | Sugerir y mergear casos deterministas |
| `GET` | `/api/projects/[id]/export/specification` | Descarga `.md` (bloquea si gate inválido) |
| `GET` | `/api/projects/[id]/export/architecture` | Descarga `.md` (bloquea si gate inválido) |

### Checklist manual Sprint 9

1. Abrir Revisión sin pipeline completo → gate lista bloqueos con enlaces
2. Con consistencia PASSED → generar Markdown
3. Descargar especificación y arquitectura; validar que son autocontenidos
4. Reabrir consistencia → descarga/generación vuelve a `422`
5. Tests de gate y markdown pasan

## Evaluación y calidad (Sprint 10)

Preparación para ensayo con IA externa, suite funcional/E2E y CI anti-regresión.

### Guión de evaluación (demo)

1. **Usuario A (owner):** crea proyecto “Ensayo Ideator”.
2. Idea de ejemplo: *“App para que un equipo de 3–8 personas convierta una idea informal en especificación Markdown lista para una IA externa, con roles owner/editor/viewer y export solo si el pipeline es válido.”*
3. Completa definición (resuelve bloqueantes; evita textos de 1–2 palabras) → **Marcar lista**.
4. Genera y aprueba en orden: Datos → API → Frontend → Arquitectura → Consistencia.
5. En **Revisión/Export**: usa **Sugerir pruebas** (o agrega manualmente), genera Markdown y descarga `especificación.md` + `arquitectura.md` (la especificación incluye §8 con los casos).
6. **Usuario B (editor o viewer):** acepta invitación; confirma que viewer no edita y editor sí (según rol).
7. Criterio “listo para IA externa”: con solo los dos `.md`, un tercero puede implementar sin abrir Ideator.

### Tests y CI

```bash
npm run test:unit    # Vitest
npm run test:e2e     # Playwright (servidor en playwright.config)
npm run test:ci      # lint + unit + e2e
```

CI (`.github/workflows/test.yml`):
- Job `unit`: `lint` + Vitest (incluye `tests/functional/`). Falla en rojo con logs claros.
- Job `e2e`: Postgres + Playwright. Requiere secrets `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` y `CLERK_SECRET_KEY`; si faltan, el job avisa y omite browser (las funcionales del job unit siguen cubriendo gate/pipeline).

E2E usa generadores **deterministas** (`ANTHROPIC_API_KEY` vacío). Auth de browser: redirect a Clerk sin sesión; API 401 vía `request`.

Variables útiles:

| Variable | Uso |
|----------|-----|
| `DATABASE_URL` | Postgres (migrado) para el webServer |
| `NEXT_PUBLIC_CLERK_*` / `CLERK_SECRET_KEY` | Clerk de test |
| `PLAYWRIGHT_BASE_URL` | Si ya hay server (`http://localhost:3000`); evita levantar otro proceso en `:3000` |
| `CLERK_TESTING_TOKEN` | Opcional (Clerk Testing) |
| `E2E_CLERK_USER_EMAIL` / `E2E_CLERK_USER_PASSWORD` | Usuario de prueba para E2E autenticados (dashboard, gate 422) |
| `ANTHROPIC_API_KEY` | Vacío en E2E → sin Claude |

Sin email/password de prueba, Playwright **omite** los specs autenticados (`authenticated`, `export-gate`) y corre smoke/401. En CI del repo propio, los secrets Clerk de app son **obligatorios** (el job E2E falla si faltan).

### Pruebas unitarias en Export

- Panel en `/dashboard/projects/[id]/export`: **Sugerir** (determinista desde API + definición) o **Agregar** manual.
- Persistidas en `ExportArtifact.unitTests`; al regenerar Markdown van a **§8** de la especificación.
- API: `GET/PUT /api/projects/[id]/export/unit-tests`, `POST …/unit-tests/suggest`.

### Checklist Sprint 10

1. Guión de evaluación recorrido de punta a punta con 2 usuarios
2. Definición rechaza textos vagos críticos
3. Markdown export compacto (secciones 1–8 / 1–6) + panel de unit tests
4. `npm run test:unit` y `npm run test:e2e` verdes (auth E2E con `E2E_CLERK_USER_*` si querés gate 422)
5. Push/PR dispara CI verde (secrets Clerk obligatorios en el repo)

## Estructura

```
app/
  api/projects|invitations|health|me
  dashboard/projects/[id]/…|consistency|export
  sign-in|sign-up
lib/
  … consistency/ (Sprint 8)
  export/       # gate, markdown, service (Sprint 9)
prisma/
  schema.prisma
  migrations/
generated/prisma/
tests/
.github/workflows/test.yml
proxy.ts
```

## Seguridad

- Nunca commits de `.env.local` ni secretos
- Listados y detalle de proyectos solo con membership
- Distinción 401 (sin sesión) vs 403 (sin permiso)
- Todas las etapas del pipeline solo con membership del proyecto
- Exportación Markdown solo con gate válido (sin saltos)
