import type { DefinitionSections } from "@/lib/definition/schema";
import type { DataModelDocument } from "@/lib/datamodel/schema";
import type { ApiSpecDocument } from "@/lib/apispec/schema";
import type { FrontendSpecDocument } from "@/lib/frontend/schema";
import {
  isArchitectureOptionId,
  type ArchitectureOption,
  type ArchitectureOptionId,
  type ArchitectureSpecDocument,
  type ArchitectureStack,
  type EnvVarDoc,
  type ObservabilityPlan,
  type SecurityPlan,
} from "@/lib/architecture/schema";
import { validateArchitectureSpec } from "@/lib/architecture/validate";
import { completeJson } from "./claude";
import {
  compactApiSpec,
  compactDataModel,
  compactDefinition,
  compactFrontend,
  toCompactJson,
} from "./compact";
import { asRecord, asString, asStringArray } from "./parse";
import { architecturePrompt } from "./prompts";

function parseOption(raw: unknown): ArchitectureOption | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const id = asString(obj.id);
  if (!isArchitectureOptionId(id)) return null;
  const origin = asString(obj.origin) === "team" ? "team" : "base";
  return {
    id,
    name: asString(obj.name) || id,
    origin,
    persistence: asString(obj.persistence),
    backend: asString(obj.backend),
    frontend: asString(obj.frontend),
    infrastructure: asString(obj.infrastructure),
    operation: asString(obj.operation),
    pros: asStringArray(obj.pros),
    cons: asStringArray(obj.cons),
    fitScore: Number(obj.fitScore) || 0,
    fitReason: asString(obj.fitReason),
  };
}

function parseStack(raw: unknown): ArchitectureStack {
  const obj = asRecord(raw ?? {});
  const environments = (
    Array.isArray(obj.environments) ? obj.environments : []
  ).map((env) => {
    const e = asRecord(env ?? {});
    const name = asString(e.name) as "local" | "staging" | "production";
    return {
      name:
        name === "staging" || name === "production" ? name : ("local" as const),
      purpose: asString(e.purpose),
      notes: asString(e.notes),
    };
  });
  const envVars: EnvVarDoc[] = (
    Array.isArray(obj.envVars) ? obj.envVars : []
  ).map((row) => {
    const r = asRecord(row ?? {});
    const envs = Array.isArray(r.environments)
      ? r.environments
          .map((x) => asString(x))
          .filter(
            (x): x is "local" | "staging" | "production" =>
              x === "local" || x === "staging" || x === "production",
          )
      : (["local", "staging", "production"] as const);
    return {
      name: asString(r.name) || "VAR",
      purpose: asString(r.purpose),
      environments: [...envs],
      secret: Boolean(r.secret),
    };
  });
  const components = (Array.isArray(obj.components) ? obj.components : []).map(
    (c, i) => {
      const row = asRecord(c ?? {});
      return {
        id: asString(row.id) || `cmp_${i}`,
        name: asString(row.name) || `Component ${i + 1}`,
        role: asString(row.role),
      };
    },
  );

  return {
    persistence: asString(obj.persistence) || "Postgres",
    backend: asString(obj.backend) || "Next.js Route Handlers",
    frontend: asString(obj.frontend) || "Next.js App Router",
    communication: asString(obj.communication) || "HTTPS/JSON",
    docker: asString(obj.docker) || "Dockerfile multi-stage",
    environments:
      environments.length > 0
        ? environments
        : [
            {
              name: "local",
              purpose: "Desarrollo",
              notes: "Docker Compose opcional",
            },
          ],
    envVars,
    components,
  };
}

function parseObservability(raw: unknown): ObservabilityPlan {
  const obj = asRecord(raw ?? {});
  return {
    logging: asString(obj.logging) || "Logs estructurados JSON",
    metrics: asString(obj.metrics) || "Métricas HTTP y latencia",
    tracing: asString(obj.tracing) || "Trace IDs por request",
    monitoring: asString(obj.monitoring) || "Alertas de error rate",
    healthChecks: asStringArray(obj.healthChecks),
  };
}

function parseSecurity(raw: unknown): SecurityPlan {
  const obj = asRecord(raw ?? {});
  return {
    identity: asString(obj.identity) || "Clerk",
    sessionOrToken: asString(obj.sessionOrToken) || "Sesión Clerk",
    sso: asString(obj.sso) || "OAuth providers vía Clerk",
    projectAuthorization:
      asString(obj.projectAuthorization) || "RBAC por proyecto anti-IDOR",
    threats: asStringArray(obj.threats),
  };
}

export function normalizeAiArchitectureSpec(
  raw: unknown,
): ArchitectureSpecDocument {
  const obj = asRecord(raw);
  const catalog = (Array.isArray(obj.catalog) ? obj.catalog : [])
    .map(parseOption)
    .filter((o): o is ArchitectureOption => Boolean(o));
  let selectedId = asString(obj.selectedId) as ArchitectureOptionId;
  if (!isArchitectureOptionId(selectedId)) {
    selectedId = catalog[0]?.id ?? "monolith-next-pg";
  }
  return {
    explanation:
      asString(obj.explanation) ||
      "Arquitectura propuesta con asistencia de Claude.",
    catalog,
    selectedId,
    stack: parseStack(obj.stack),
    observability: parseObservability(obj.observability),
    security: parseSecurity(obj.security),
  };
}

export async function generateArchitectureWithClaude(
  sections: DefinitionSections,
  dataModel: DataModelDocument,
  apiSpec: ApiSpecDocument,
  frontend: FrontendSpecDocument,
  modifications?: string,
): Promise<ArchitectureSpecDocument> {
  const prompt = architecturePrompt(
    toCompactJson(compactDefinition(sections)),
    toCompactJson(compactDataModel(dataModel)),
    toCompactJson(compactApiSpec(apiSpec)),
    toCompactJson(compactFrontend(frontend)),
    modifications,
  );
  const raw = await completeJson<unknown>({
    ...prompt,
    maxTokens: 4000,
    timeoutMs: 35_000,
    label: "architecture",
  });
  const document = normalizeAiArchitectureSpec(raw);
  const issues = validateArchitectureSpec(document);
  if (issues.length > 0) {
    throw new Error(issues[0]?.message ?? "Arquitectura Claude inválida");
  }
  return document;
}
