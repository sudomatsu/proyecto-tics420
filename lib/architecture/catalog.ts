import type { DefinitionSections } from "@/lib/definition/schema";
import type { ArchitectureOption, ArchitectureOptionId } from "./schema";

export type ArchitectureSignals = {
  multiUser: boolean;
  entityCount: number;
  endpointCount: number;
  screenCount: number;
  securityHeavy: boolean;
  manyIntegrations: boolean;
};

export function deriveSignals(
  sections: DefinitionSections,
  entityCount: number,
  endpointCount: number,
  screenCount: number,
): ArchitectureSignals {
  return {
    multiUser: sections.esMultiUsuario === "si",
    entityCount,
    endpointCount,
    screenCount,
    securityHeavy: sections.seguridad.some((item) =>
      /auth|sso|rbac|permis|token|sesi/i.test(item),
    ),
    manyIntegrations: sections.integraciones.filter((i) => i.trim()).length >= 2,
  };
}

function scoreOption(
  id: ArchitectureOptionId,
  signals: ArchitectureSignals,
): { score: number; reason: string } {
  let score = 50;
  const reasons: string[] = [];

  switch (id) {
    case "monolith-next-pg":
      score += signals.entityCount <= 8 ? 20 : 5;
      score += signals.multiUser ? 10 : 5;
      score += signals.manyIntegrations ? -10 : 10;
      reasons.push(
        signals.entityCount <= 8
          ? "Dominio compacto apto para monolito"
          : "Dominio amplio: monolito viable pero más acoplado",
      );
      break;
    case "spa-api-pg":
      score += signals.screenCount >= 6 ? 15 : 5;
      score += signals.multiUser ? 10 : 5;
      reasons.push("Separación FE/BE útil con muchas pantallas y API explícita");
      break;
    case "serverless-baas":
      score += signals.entityCount <= 6 ? 15 : -5;
      score += signals.manyIntegrations ? -5 : 10;
      reasons.push(
        signals.entityCount <= 6
          ? "Carga variable y dominio acotado favorecen serverless"
          : "Muchas entidades aumentan fricción serverless",
      );
      break;
    case "microservices":
      score += signals.manyIntegrations ? 25 : -15;
      score += signals.endpointCount >= 20 ? 15 : -10;
      score += signals.entityCount >= 10 ? 10 : -5;
      reasons.push(
        signals.manyIntegrations || signals.endpointCount >= 20
          ? "Integraciones/API extensas justifican servicios independientes"
          : "Complejidad operativa alta para el tamaño actual del MVP",
      );
      break;
    case "bff-docker-redis":
      score += signals.multiUser ? 20 : 10;
      score += signals.securityHeavy ? 15 : 5;
      score += 10; // team option bonus for operable Docker story
      reasons.push(
        "BFF + Docker + caché equilibra MVP multi-usuario, authz y operación reproducible",
      );
      break;
  }

  return { score, reason: reasons.join(". ") };
}

const BASE_OPTIONS: Omit<ArchitectureOption, "fitScore" | "fitReason">[] = [
  {
    id: "monolith-next-pg",
    name: "Monolito Next.js + Postgres",
    origin: "base",
    persistence: "PostgreSQL (Prisma/ORM)",
    backend: "Route Handlers / Server Actions en Next.js",
    frontend: "Next.js App Router (SSR/CSR híbrido)",
    infrastructure: "Un único servicio web + DB gestionada",
    operation: "Deploy único; migraciones acopladas al release",
    pros: [
      "Poca latencia de coordinación entre capas",
      "Menor costo operativo para MVP",
      "Contratos API y UI en el mismo repo",
    ],
    cons: [
      "Escalado vertical primero",
      "Acoplamiento FE/BE si crece el dominio",
    ],
  },
  {
    id: "spa-api-pg",
    name: "SPA + API REST + Postgres",
    origin: "base",
    persistence: "PostgreSQL",
    backend: "API REST (Nest/Express/Fastify)",
    frontend: "SPA (React/Vite) consumiendo API",
    infrastructure: "Dos servicios (web + API) + DB",
    operation: "Deploys independientes FE/BE; versionado de API",
    pros: [
      "Contratos API explícitos",
      "Escalado independiente de UI y API",
    ],
    cons: [
      "Más latencia de red y CORS",
      "Duplicación de validaciones FE/BE",
    ],
  },
  {
    id: "serverless-baas",
    name: "Serverless + BaaS",
    origin: "base",
    persistence: "Postgres managed / BaaS (p.ej. Neon/Supabase)",
    backend: "Functions serverless + auth managed",
    frontend: "Next/Remix en edge o hosting estático+SSR",
    infrastructure: "Plataforma managed sin VMs propias",
    operation: "Pay-per-use; cold starts; límites de ejecución",
    pros: [
      "Time-to-market alto",
      "Menos ops de infraestructura",
    ],
    cons: [
      "Límites de runtime y vendor lock-in",
      "Observabilidad y authz fina más difíciles",
    ],
  },
  {
    id: "microservices",
    name: "Microservicios + API Gateway",
    origin: "base",
    persistence: "Postgres por servicio o compartido con límites claros",
    backend: "Servicios de dominio + gateway",
    frontend: "SPA o BFF liviano",
    infrastructure: "Orquestación (K8s/Compose) y red de servicios",
    operation: "CI/CD por servicio; tracing distribuido obligatorio",
    pros: [
      "Aislamiento de fallos e integraciones",
      "Escalado por dominio",
    ],
    cons: [
      "Complejidad operativa alta para MVP",
      "Consistencia y latencia entre servicios",
    ],
  },
  {
    id: "bff-docker-redis",
    name: "BFF Next.js + Postgres + Redis (Docker)",
    origin: "team",
    persistence: "PostgreSQL + Redis (caché/sesiones auxiliares)",
    backend: "BFF/API en Next.js (capa de aplicación)",
    frontend: "Next.js App Router alineado al mapa de pantallas",
    infrastructure: "Docker Compose: app, postgres, redis; staging/prod containerizados",
    operation: "Misma imagen en ambientes; healthchecks; secrets por entorno",
    pros: [
      "Reproduce local≈staging≈prod",
      "Authz de proyecto centralizada en BFF",
      "Caché para lecturas frecuentes del MVP",
    ],
    cons: [
      "Más piezas que un monolito mínimo",
      "Hay que cuidar invalidación de caché",
    ],
  },
];

export function buildCatalog(signals: ArchitectureSignals): ArchitectureOption[] {
  return BASE_OPTIONS.map((option) => {
    const { score, reason } = scoreOption(option.id, signals);
    return {
      ...option,
      fitScore: score,
      fitReason: reason,
    };
  }).sort((a, b) => b.fitScore - a.fitScore);
}

export function pickRecommended(
  catalog: ArchitectureOption[],
): ArchitectureOptionId {
  return catalog[0]?.id ?? "bff-docker-redis";
}
