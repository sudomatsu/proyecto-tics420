import {
  isArchitectureOptionId,
  type ArchitectureSpecDocument,
} from "./schema";

export type ValidationIssue = {
  code: string;
  message: string;
};

export function validateArchitectureSpec(
  doc: ArchitectureSpecDocument,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!doc.explanation.trim()) {
    issues.push({
      code: "explanation_empty",
      message: "La explicación de arquitectura es obligatoria",
    });
  }

  if (doc.catalog.length !== 5) {
    issues.push({
      code: "catalog_size",
      message: "El catálogo debe contener exactamente cinco arquitecturas",
    });
  }

  const baseCount = doc.catalog.filter((o) => o.origin === "base").length;
  const teamCount = doc.catalog.filter((o) => o.origin === "team").length;
  if (baseCount !== 4 || teamCount !== 1) {
    issues.push({
      code: "catalog_origins",
      message: "Se requieren 4 opciones base y 1 incorporada por el equipo",
    });
  }

  if (!isArchitectureOptionId(doc.selectedId)) {
    issues.push({
      code: "selected_invalid",
      message: "La arquitectura seleccionada es inválida",
    });
  } else if (!doc.catalog.some((o) => o.id === doc.selectedId)) {
    issues.push({
      code: "selected_missing",
      message: "La selección no está en el catálogo",
    });
  }

  for (const option of doc.catalog) {
    if (!option.name.trim() || !option.persistence.trim()) {
      issues.push({
        code: "option_incomplete",
        message: `Opción ${option.id} incompleta`,
      });
    }
    if (!option.pros.length || !option.cons.length) {
      issues.push({
        code: "option_tradeoffs",
        message: `${option.name} debe declarar pros y límites`,
      });
    }
  }

  const stack = doc.stack;
  if (
    !stack.persistence.trim() ||
    !stack.backend.trim() ||
    !stack.frontend.trim() ||
    !stack.docker.trim() ||
    !stack.communication.trim()
  ) {
    issues.push({
      code: "stack_incomplete",
      message: "Faltan persistencia, backend, frontend, comunicación o Docker",
    });
  }

  if (stack.environments.length < 2) {
    issues.push({
      code: "envs_missing",
      message: "Documenta al menos local y production",
    });
  }

  if (!stack.envVars.some((v) => v.secret) || !stack.envVars.some((v) => !v.secret)) {
    issues.push({
      code: "env_vars",
      message: "Debe haber variables secretas y no secretas documentadas (sin valores)",
    });
  }

  if (stack.components.length < 2) {
    issues.push({
      code: "components_missing",
      message: "Define al menos dos componentes de la solución",
    });
  }

  const obs = doc.observability;
  if (
    !obs.logging.trim() ||
    !obs.metrics.trim() ||
    !obs.healthChecks.length
  ) {
    issues.push({
      code: "observability_incomplete",
      message: "Observabilidad incompleta (logging, métricas, health checks)",
    });
  }

  const sec = doc.security;
  if (
    !sec.identity.trim() ||
    !sec.sessionOrToken.trim() ||
    !sec.projectAuthorization.trim()
  ) {
    issues.push({
      code: "security_incomplete",
      message: "Seguridad incompleta (identidad, token/sesión, authz de proyecto)",
    });
  }

  if (!/401|403|permis|membership|anti-?idor|autoriz/i.test(sec.projectAuthorization)) {
    issues.push({
      code: "security_authz_weak",
      message: "La authz de proyecto debe explicar permisos (401/403 o membership)",
    });
  }

  return issues;
}
