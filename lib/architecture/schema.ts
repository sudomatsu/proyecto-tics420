export type ArchitectureOptionId =
  | "monolith-next-pg"
  | "spa-api-pg"
  | "serverless-baas"
  | "microservices"
  | "bff-docker-redis";

export type ArchitectureOption = {
  id: ArchitectureOptionId;
  name: string;
  origin: "base" | "team";
  persistence: string;
  backend: string;
  frontend: string;
  infrastructure: string;
  operation: string;
  pros: string[];
  cons: string[];
  fitScore: number;
  fitReason: string;
};

export type EnvVarDoc = {
  name: string;
  purpose: string;
  environments: Array<"local" | "staging" | "production">;
  secret: boolean;
};

export type ArchitectureStack = {
  persistence: string;
  backend: string;
  frontend: string;
  communication: string;
  docker: string;
  environments: Array<{
    name: "local" | "staging" | "production";
    purpose: string;
    notes: string;
  }>;
  envVars: EnvVarDoc[];
  components: Array<{
    id: string;
    name: string;
    role: string;
  }>;
};

export type ObservabilityPlan = {
  logging: string;
  metrics: string;
  tracing: string;
  monitoring: string;
  healthChecks: string[];
};

export type SecurityPlan = {
  identity: string;
  sessionOrToken: string;
  sso: string;
  projectAuthorization: string;
  threats: string[];
};

export type ArchitectureSpecDocument = {
  explanation: string;
  catalog: ArchitectureOption[];
  selectedId: ArchitectureOptionId;
  stack: ArchitectureStack;
  observability: ObservabilityPlan;
  security: SecurityPlan;
};

export function isArchitectureOptionId(
  value: string,
): value is ArchitectureOptionId {
  return (
    value === "monolith-next-pg" ||
    value === "spa-api-pg" ||
    value === "serverless-baas" ||
    value === "microservices" ||
    value === "bff-docker-redis"
  );
}
