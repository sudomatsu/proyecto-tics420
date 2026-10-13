import type { DataModelDocument } from "@/lib/datamodel/schema";
import { isHttpMethod, type ApiSpecDocument } from "./schema";

export type ValidationIssue = {
  code: string;
  message: string;
};

export function validateApiSpec(
  doc: ApiSpecDocument,
  dataModel?: DataModelDocument | null,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!doc.explanation.trim()) {
    issues.push({
      code: "explanation_empty",
      message: "La explicación general de la API es obligatoria",
    });
  }

  if (doc.endpoints.length === 0) {
    issues.push({
      code: "endpoints_empty",
      message: "El inventario debe incluir al menos un endpoint",
    });
    return issues;
  }

  const entityIds = new Set(
    (dataModel?.entities ?? []).map((entity) => entity.id),
  );
  const seen = new Set<string>();

  for (const endpoint of doc.endpoints) {
    if (!isHttpMethod(endpoint.method)) {
      issues.push({
        code: "method_invalid",
        message: `Método inválido en ${endpoint.operation}`,
      });
    }
    if (!endpoint.path.startsWith("/")) {
      issues.push({
        code: "path_invalid",
        message: `La ruta de ${endpoint.operation} debe empezar con /`,
      });
    }
    if (!endpoint.operation.trim()) {
      issues.push({
        code: "operation_empty",
        message: `Endpoint ${endpoint.id} sin nombre de operación`,
      });
    }

    const key = `${endpoint.method} ${endpoint.path}`;
    if (seen.has(key)) {
      issues.push({
        code: "route_duplicate",
        message: `Ruta duplicada: ${key}`,
      });
    }
    seen.add(key);

    if (endpoint.path.includes("{id}")) {
      const hasPathId = endpoint.params.some(
        (param) => param.in === "path" && param.name === "id" && param.required,
      );
      if (!hasPathId) {
        issues.push({
          code: "path_param_missing",
          message: `${endpoint.method} ${endpoint.path} requiere path param id`,
        });
      }
    }

    if (endpoint.requiresAuth) {
      const has401 = endpoint.responses.some((r) => r.status === 401);
      if (!has401) {
        issues.push({
          code: "missing_401",
          message: `${endpoint.operation} autenticado debe declarar 401`,
        });
      }
    }

    if (endpoint.requiresProjectAccess) {
      const has401 = endpoint.responses.some((r) => r.status === 401);
      const has403 = endpoint.responses.some((r) => r.status === 403);
      if (!has401 || !has403) {
        issues.push({
          code: "missing_401_403",
          message: `${endpoint.operation} de proyecto debe declarar 401 y 403`,
        });
      }
    }

    for (const entityId of endpoint.relatedEntityIds) {
      if (dataModel && !entityIds.has(entityId)) {
        issues.push({
          code: "entity_missing",
          message: `${endpoint.operation} referencia entidad inexistente ${entityId}`,
        });
      }
    }

    if (!endpoint.mvpSource.trim()) {
      issues.push({
        code: "mvp_source_empty",
        message: `${endpoint.operation} debe citar origen MVP/recorrido`,
      });
    }
  }

  return issues;
}
