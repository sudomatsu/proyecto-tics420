import type { ApiSpecDocument } from "@/lib/apispec/schema";
import { isUiRole, type FrontendSpecDocument } from "./schema";

export type ValidationIssue = {
  code: string;
  message: string;
};

export function validateFrontendSpec(
  doc: FrontendSpecDocument,
  apiSpec?: ApiSpecDocument | null,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!doc.explanation.trim()) {
    issues.push({
      code: "explanation_empty",
      message: "La explicación del frontend es obligatoria",
    });
  }

  if (doc.screens.length === 0) {
    issues.push({
      code: "screens_empty",
      message: "El mapa debe incluir al menos una pantalla",
    });
    return issues;
  }

  const screenIds = new Set(doc.screens.map((s) => s.id));
  const endpointIds = new Set(
    (apiSpec?.endpoints ?? []).map((endpoint) => endpoint.id),
  );

  for (const screen of doc.screens) {
    if (!screen.name.trim() || !screen.route.trim()) {
      issues.push({
        code: "screen_incomplete",
        message: `Pantalla ${screen.id} sin nombre o ruta`,
      });
    }
    if (!screen.mvpSource.trim()) {
      issues.push({
        code: "screen_mvp_empty",
        message: `${screen.name || screen.id} debe citar origen MVP`,
      });
    }
    if (screen.rolesAllowed.length === 0) {
      issues.push({
        code: "screen_roles_empty",
        message: `${screen.name || screen.id} sin roles permitidos`,
      });
    }
    for (const role of screen.rolesAllowed) {
      if (!isUiRole(role)) {
        issues.push({
          code: "screen_role_invalid",
          message: `${screen.name}: rol inválido ${role}`,
        });
      }
    }
  }

  for (const edge of doc.navigations) {
    if (!screenIds.has(edge.fromScreenId) || !screenIds.has(edge.toScreenId)) {
      issues.push({
        code: "nav_orphan",
        message: `Navegación ${edge.id} apunta a pantallas inexistentes`,
      });
    }
  }

  if (doc.mockups.length === 0) {
    issues.push({
      code: "mockups_empty",
      message: "Debe existir al menos un mockup",
    });
  }

  for (const mockup of doc.mockups) {
    if (!screenIds.has(mockup.screenId)) {
      issues.push({
        code: "mockup_orphan",
        message: `Mockup ${mockup.screenId} sin pantalla`,
      });
    }
    if (mockup.layout.length === 0) {
      issues.push({
        code: "mockup_layout_empty",
        message: `Mockup de ${mockup.title} sin bloques de layout`,
      });
    }
  }

  const mockupScreens = new Set(doc.mockups.map((m) => m.screenId));
  for (const screen of doc.screens) {
    if (!mockupScreens.has(screen.id)) {
      issues.push({
        code: "mockup_missing",
        message: `Falta mockup para la pantalla ${screen.name}`,
      });
    }
  }

  if (doc.actionMatrix.length === 0) {
    issues.push({
      code: "matrix_empty",
      message: "La matriz de acciones no puede estar vacía",
    });
  }

  for (const row of doc.actionMatrix) {
    if (!screenIds.has(row.screenId)) {
      issues.push({
        code: "matrix_screen_missing",
        message: `Acción ${row.actionLabel} referencia pantalla inexistente`,
      });
    }
    if (row.endpointId && apiSpec && !endpointIds.has(row.endpointId)) {
      issues.push({
        code: "matrix_endpoint_missing",
        message: `${row.actionLabel} referencia endpoint inexistente ${row.endpointId}`,
      });
    }
    if (row.rolesAllowed.length === 0) {
      issues.push({
        code: "matrix_roles_empty",
        message: `${row.actionLabel} sin roles`,
      });
    }
    for (const role of row.rolesAllowed) {
      if (!isUiRole(role)) {
        issues.push({
          code: "matrix_role_invalid",
          message: `${row.actionLabel}: rol inválido ${role}`,
        });
      }
    }
  }

  const linkedEndpointIds = new Set(
    doc.actionMatrix
      .map((row) => row.endpointId)
      .filter((id): id is string => Boolean(id)),
  );
  if (apiSpec) {
    const domainEndpoints = apiSpec.endpoints.filter(
      (ep) => ep.requiresProjectAccess,
    );
    for (const ep of domainEndpoints) {
      if (!linkedEndpointIds.has(ep.id)) {
        issues.push({
          code: "endpoint_without_ui",
          message: `Endpoint de dominio sin pantalla/acción: ${ep.method} ${ep.path}`,
        });
      }
    }
  }

  return issues;
}
