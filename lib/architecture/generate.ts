import type { DefinitionSections } from "@/lib/definition/schema";
import {
  buildCatalog,
  deriveSignals,
  pickRecommended,
  type ArchitectureSignals,
} from "./catalog";
import type {
  ArchitectureOption,
  ArchitectureOptionId,
  ArchitectureSpecDocument,
  ArchitectureStack,
  ObservabilityPlan,
  SecurityPlan,
} from "./schema";

function stackFor(
  selected: ArchitectureOption,
  signals: ArchitectureSignals,
): ArchitectureStack {
  const envVars = [
    {
      name: "DATABASE_URL",
      purpose: "Conexión a Postgres (sin secretos en el repo)",
      environments: ["local", "staging", "production"] as const,
      secret: true,
    },
    {
      name: "AUTH_SECRET_OR_CLERK_KEYS",
      purpose: "Identidad / sesión o claves del proveedor de auth",
      environments: ["local", "staging", "production"] as const,
      secret: true,
    },
    {
      name: "APP_BASE_URL",
      purpose: "URL pública del frontend/BFF por ambiente",
      environments: ["local", "staging", "production"] as const,
      secret: false,
    },
    {
      name: "LOG_LEVEL",
      purpose: "Nivel de logging (debug en local, info/warn en prod)",
      environments: ["local", "staging", "production"] as const,
      secret: false,
    },
  ];

  if (selected.id === "bff-docker-redis" || selected.id === "microservices") {
    envVars.push({
      name: "REDIS_URL",
      purpose: "Caché / cola auxiliar",
      environments: ["local", "staging", "production"] as const,
      secret: true,
    });
  }

  const docker =
    selected.id === "serverless-baas"
      ? "Docker opcional solo para Postgres local; runtime managed en cloud (justificado por BaaS)."
      : selected.id === "microservices"
        ? "Docker Compose/K8s: gateway, servicios de dominio, postgres; cada servicio con healthcheck."
        : selected.id === "bff-docker-redis"
          ? "Docker Compose: app (Next BFF), postgres, redis. Misma imagen etiquetada por ambiente."
          : selected.id === "spa-api-pg"
            ? "Compose: web (SPA estático/nginx), api, postgres."
            : "Compose mínimo: app Next + postgres; alternativa managed DB sin contenedor de app en prod.";

  const communication =
    selected.id === "spa-api-pg" || selected.id === "microservices"
      ? "HTTPS JSON REST; el frontend solo habla con API/gateway documentada."
      : "HTTP(S) same-origin o BFF: el browser no accede a la DB; contrata la API interna del producto.";

  return {
    persistence: selected.persistence,
    backend: selected.backend,
    frontend: selected.frontend,
    communication,
    docker,
    environments: [
      {
        name: "local",
        purpose: "Desarrollo y demos del MVP",
        notes: "Secrets en .env.local; DB y dependencias vía Compose o managed de desarrollo",
      },
      {
        name: "staging",
        purpose: "Validación pre-producción y QA",
        notes: "Mismas variables que prod con valores no productivos; datos sintéticos",
      },
      {
        name: "production",
        purpose: "Usuarios reales",
        notes: "Secrets en vault/plataforma; backups de Postgres; sin debug verbose",
      },
    ],
    envVars: envVars.map((v) => ({
      ...v,
      environments: [...v.environments],
    })),
    components: [
      {
        id: "cmp_client",
        name: "Cliente web",
        role: `UI del mapa de pantallas (${signals.screenCount} pantallas estimadas)`,
      },
      {
        id: "cmp_app",
        name: selected.id === "spa-api-pg" ? "API" : "BFF / App",
        role: "Autenticación, autorización por proyecto y orquestación de casos de uso",
      },
      {
        id: "cmp_db",
        name: "Postgres",
        role: `Persistencia del modelo aprobado (${signals.entityCount} entidades)`,
      },
      ...(selected.id === "bff-docker-redis"
        ? [
            {
              id: "cmp_redis",
              name: "Redis",
              role: "Caché de lecturas frecuentes y apoyo a rate-limit/sesión auxiliar",
            },
          ]
        : []),
      ...(selected.id === "microservices"
        ? [
            {
              id: "cmp_gateway",
              name: "API Gateway",
              role: "Enrutamiento, authn edge y límites por servicio",
            },
          ]
        : []),
    ],
  };
}

function observabilityFor(
  selected: ArchitectureOption,
): ObservabilityPlan {
  return {
    logging:
      "Logs estructurados JSON (requestId, userId, projectId, route, status) sin PII sensible.",
    metrics:
      selected.id === "serverless-baas"
        ? "Métricas de plataforma (invocaciones, errores, latencia p95) + contadores de negocio básicos."
        : "Métricas HTTP (latencia, 4xx/5xx), DB pool y, si aplica, hit-rate de caché.",
    tracing:
      selected.id === "microservices" || selected.id === "bff-docker-redis"
        ? "OpenTelemetry / trace-id propagado entre BFF, DB y Redis."
        : "Correlation-id por request en monolito/API; spans opcionales en puntos críticos.",
    monitoring:
      "Alertas por error rate y healthcheck fallido; dashboard de uptime por ambiente.",
    healthChecks: [
      "GET /api/health → proceso vivo",
      "Chequeo de conectividad a Postgres (y Redis si aplica)",
      "Readiness distinto de liveness en contenedores",
    ],
  };
}

function securityFor(
  selected: ArchitectureOption,
  sections: DefinitionSections,
  signals: ArchitectureSignals,
): SecurityPlan {
  const identity =
    selected.id === "serverless-baas"
      ? "Identidad managed del BaaS o proveedor OIDC (Clerk/Auth0) con JWT validado en edge/functions."
      : "Proveedor de identidad (p.ej. Clerk/OIDC): el backend valida la sesión o Bearer token en cada request.";

  return {
    identity,
    sessionOrToken:
      "Sesión httpOnly o JWT de corta vida; refresh controlado; nunca secretos en el cliente.",
    sso: sections.seguridad.some((s) => /sso|saml|oidc/i.test(s))
      ? "SSO corporativo vía OIDC/SAML del IdP, mapeado a usuarios locales del producto."
      : "SSO opcional vía OIDC del IdP; login password/social según MVP.",
    projectAuthorization: signals.multiUser
      ? "El backend resuelve membership del usuario sobre el recurso/proyecto (anti-IDOR): 401 sin identidad, 403 sin permiso. VIEWER lectura; EDITOR/OWNER mutaciones."
      : "Autorización por dueño del recurso; toda consulta filtra por actor autenticado.",
    threats: [
      "IDOR / acceso cruzado entre proyectos",
      "Fuga de secretos en repositorio o logs",
      "Escalada de privilegios en roles",
      ...(signals.securityHeavy
        ? ["Abuso de tokens robados", "Enumeración de recursos"]
        : []),
    ],
  };
}

export function generateArchitectureSpec(
  sections: DefinitionSections,
  entityCount: number,
  endpointCount: number,
  screenCount: number,
  preferredId?: ArchitectureOptionId,
): ArchitectureSpecDocument {
  const signals = deriveSignals(
    sections,
    entityCount,
    endpointCount,
    screenCount,
  );
  const catalog = buildCatalog(signals);
  const selectedId =
    preferredId && catalog.some((o) => o.id === preferredId)
      ? preferredId
      : pickRecommended(catalog);
  const selected = catalog.find((o) => o.id === selectedId)!;

  const stack = stackFor(selected, signals);
  const observability = observabilityFor(selected);
  const security = securityFor(selected, sections, signals);

  const explanation = [
    "Arquitectura tecnológica generada de forma determinista a partir de la definición, el modelo, la API y el frontend aprobados.",
    `Se catalogan 4 escenarios base + 1 opción de equipo (${catalog.filter((c) => c.origin === "team").map((c) => c.name).join(", ")}).`,
    `Recomendación: ${selected.name} (score ${selected.fitScore}). ${selected.fitReason}.`,
    `Señales: multi-usuario=${signals.multiUser}, entidades=${signals.entityCount}, endpoints=${signals.endpointCount}, pantallas=${signals.screenCount}.`,
    "Incluye persistencia, componentes, Docker/ambientes, observabilidad y seguridad/autorización por proyecto.",
  ].join(" ");

  return {
    explanation,
    catalog,
    selectedId,
    stack,
    observability,
    security,
  };
}

export function rebuildWithSelection(
  document: ArchitectureSpecDocument,
  selectedId: ArchitectureOptionId,
  sections: DefinitionSections,
  entityCount: number,
  endpointCount: number,
  screenCount: number,
): ArchitectureSpecDocument {
  return generateArchitectureSpec(
    sections,
    entityCount,
    endpointCount,
    screenCount,
    selectedId,
  );
}
