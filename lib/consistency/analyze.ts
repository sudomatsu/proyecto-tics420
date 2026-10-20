import type { ApiSpecDocument } from "@/lib/apispec/schema";
import type { ArchitectureSpecDocument } from "@/lib/architecture/schema";
import type { DataModelDocument } from "@/lib/datamodel/schema";
import type { DefinitionSections } from "@/lib/definition/schema";
import type { FrontendSpecDocument } from "@/lib/frontend/schema";
import {
  deriveConsistencyStatus,
  openBlockingCount,
  type ConsistencyDocument,
  type ConsistencyFinding,
} from "./schema";

export type ConsistencyInput = {
  definitionReady: boolean;
  dataModelApproved: boolean;
  apiSpecApproved: boolean;
  frontendApproved: boolean;
  architectureApproved: boolean;
  sections: DefinitionSections | null;
  dataModel: DataModelDocument | null;
  apiSpec: ApiSpecDocument | null;
  frontend: FrontendSpecDocument | null;
  architecture: ArchitectureSpecDocument | null;
  /** Previous resolutions keyed by finding code (preserve on regenerate) */
  previousResolutions?: Record<string, string>;
};

function finding(
  code: string,
  severity: ConsistencyFinding["severity"],
  stages: ConsistencyFinding["stages"],
  title: string,
  detail: string,
  previousResolutions?: Record<string, string>,
): ConsistencyFinding {
  const resolution = previousResolutions?.[code];
  return {
    id: `find_${code}`,
    code,
    severity,
    status: resolution ? "RESOLVED" : "OPEN",
    stages,
    title,
    detail,
    ...(resolution ? { resolution } : {}),
  };
}

function mentions(haystack: string[], needle: string) {
  const n = needle.toLowerCase();
  return haystack.some((item) => item.toLowerCase().includes(n));
}

export function analyzeConsistency(
  input: ConsistencyInput,
): ConsistencyDocument {
  const findings: ConsistencyFinding[] = [];
  const prev = input.previousResolutions;

  if (!input.definitionReady || !input.sections) {
    findings.push(
      finding(
        "definition_not_ready",
        "BLOCKING",
        ["definition"],
        "Definición no READY",
        "La consistencia requiere una definición marcada READY.",
        prev,
      ),
    );
  }
  if (!input.dataModelApproved || !input.dataModel) {
    findings.push(
      finding(
        "datamodel_not_approved",
        "BLOCKING",
        ["datamodel"],
        "Modelo de datos no APPROVED",
        "Sin modelo aprobado no se pueden validar entidades↔API↔UI.",
        prev,
      ),
    );
  }
  if (!input.apiSpecApproved || !input.apiSpec) {
    findings.push(
      finding(
        "apispec_not_approved",
        "BLOCKING",
        ["apispec"],
        "API no APPROVED",
        "La API aprobada es obligatoria para alinear endpoints y pantallas.",
        prev,
      ),
    );
  }
  if (!input.frontendApproved || !input.frontend) {
    findings.push(
      finding(
        "frontend_not_approved",
        "BLOCKING",
        ["frontend"],
        "Frontend no APPROVED",
        "El mapa de pantallas aprobado es obligatorio para la matriz UI↔API.",
        prev,
      ),
    );
  }
  if (!input.architectureApproved || !input.architecture) {
    findings.push(
      finding(
        "architecture_not_approved",
        "BLOCKING",
        ["architecture"],
        "Arquitectura no APPROVED",
        "La arquitectura debe estar aprobada para cerrar el recorrido extremo a extremo.",
        prev,
      ),
    );
  }

  const sections = input.sections;
  const dataModel = input.dataModel;
  const apiSpec = input.apiSpec;
  const frontend = input.frontend;
  const architecture = input.architecture;

  if (sections && dataModel) {
    const mvpPool = [
      ...sections.mvpIncluye,
      ...sections.requisitosFuncionales,
      sections.recorridoPrincipal,
      sections.necesidad,
      sections.problema,
    ];
    for (const entity of dataModel.entities) {
      if (entity.name === "User") continue;
      const linkedByName = mentions(mvpPool, entity.name);
      const linkedByJustification = mvpPool.some(
        (text) =>
          text.trim().length > 0 &&
          entity.justification.toLowerCase().includes(text.toLowerCase().slice(0, 24)),
      );
      if (!linkedByName && !linkedByJustification && entity.justification.trim().length < 8) {
        findings.push(
          finding(
            `entity_unlinked_${entity.id}`,
            "WARNING",
            ["definition", "datamodel"],
            `Entidad ${entity.name} poco vinculada al MVP`,
            "Falta justificación clara respecto a necesidad/MVP/requisitos.",
            prev,
          ),
        );
      }
    }
  }

  if (dataModel && apiSpec) {
    const entityIds = new Set(dataModel.entities.map((e) => e.id));
    for (const ep of apiSpec.endpoints) {
      for (const entityId of ep.relatedEntityIds) {
        if (!entityIds.has(entityId)) {
          findings.push(
            finding(
              `api_orphan_entity_${ep.id}`,
              "BLOCKING",
              ["datamodel", "apispec"],
              `Endpoint ${ep.operation} referencia entidad inexistente`,
              `${ep.method} ${ep.path} apunta a ${entityId} fuera del modelo aprobado.`,
              prev,
            ),
          );
        }
      }
    }
  }

  if (apiSpec && frontend) {
    const linked = new Set(
      frontend.actionMatrix
        .map((row) => row.endpointId)
        .filter((id): id is string => Boolean(id)),
    );
    for (const ep of apiSpec.endpoints) {
      if (!ep.requiresProjectAccess) continue;
      if (!linked.has(ep.id)) {
        findings.push(
          finding(
            `api_without_ui_${ep.id}`,
            "BLOCKING",
            ["apispec", "frontend"],
            `Endpoint sin acción UI: ${ep.method} ${ep.path}`,
            "Toda operación de dominio debe aparecer en la matriz pantalla→acción→endpoint.",
            prev,
          ),
        );
      }
    }

    for (const row of frontend.actionMatrix) {
      if (!row.endpointId) continue;
      const ep = apiSpec.endpoints.find((e) => e.id === row.endpointId);
      if (!ep) {
        findings.push(
          finding(
            `ui_orphan_endpoint_${row.id}`,
            "BLOCKING",
            ["apispec", "frontend"],
            `Acción UI sin endpoint: ${row.actionLabel}`,
            "La matriz referencia un endpoint que no está en la API aprobada.",
            prev,
          ),
        );
        continue;
      }
      const isWrite = ["POST", "PUT", "PATCH", "DELETE"].includes(ep.method);
      if (isWrite && row.rolesAllowed.includes("viewer") && row.rolesAllowed.length === 1) {
        findings.push(
          finding(
            `role_write_viewer_${row.id}`,
            "BLOCKING",
            ["frontend", "apispec"],
            `Mutación solo visible a viewer: ${row.actionLabel}`,
            "Una acción de escritura no puede quedar restringida únicamente a viewer.",
            prev,
          ),
        );
      }
      if (
        isWrite &&
        row.rolesAllowed.includes("viewer") &&
        !row.rolesAllowed.some((r) => r === "editor" || r === "owner")
      ) {
        findings.push(
          finding(
            `role_write_no_editor_${row.id}`,
            "BLOCKING",
            ["frontend"],
            `Escritura sin rol editor/owner: ${row.actionLabel}`,
            "Las mutaciones deben permitir al menos editor u owner.",
            prev,
          ),
        );
      }
    }
  }

  if (sections && apiSpec) {
    const omitsDelete = sections.mvpExcluye.some((item) =>
      /elimin|borr|delete|destroy/i.test(item),
    );
    if (omitsDelete && apiSpec.endpoints.some((e) => e.method === "DELETE")) {
      findings.push(
        finding(
          "mvp_excludes_delete_but_api_has_delete",
          "BLOCKING",
          ["definition", "apispec"],
          "MVP excluye eliminación pero la API tiene DELETE",
          "Contradicción entre alcance MVP y contratos de API.",
          prev,
        ),
      );
    }
  }

  if (sections && frontend && sections.esMultiUsuario === "si") {
    const writeRestricted = frontend.actionMatrix.some(
      (row) =>
        row.endpointMethod &&
        ["POST", "PATCH", "DELETE"].includes(row.endpointMethod) &&
        !row.rolesAllowed.includes("viewer"),
    );
    if (!writeRestricted) {
      findings.push(
        finding(
          "multiuser_without_role_split",
          "BLOCKING",
          ["definition", "frontend"],
          "Multi-usuario sin diferenciación de roles en UI",
          "La definición indica colaboración, pero las acciones de escritura no distinguen viewer de editor/owner.",
          prev,
        ),
      );
    }
  }

  if (sections && architecture) {
    if (sections.esMultiUsuario === "si") {
      const authz = architecture.security.projectAuthorization;
      if (!/401|403|membership|permis|anti-?idor|autoriz/i.test(authz)) {
        findings.push(
          finding(
            "arch_authz_weak_for_multiuser",
            "BLOCKING",
            ["definition", "architecture"],
            "Arquitectura sin authz de proyecto clara",
            "Producto multi-usuario exige describir cómo el backend determina permisos (401/403).",
            prev,
          ),
        );
      }
    }
    if (
      dataModel &&
      dataModel.entities.length > 0 &&
      !/postgres|sql|persist/i.test(
        `${architecture.stack.persistence} ${architecture.stack.docker}`,
      )
    ) {
      findings.push(
        finding(
          "arch_persistence_mismatch",
          "WARNING",
          ["datamodel", "architecture"],
          "Persistencia poco alineada al modelo",
          "Hay entidades en el modelo pero la arquitectura no menciona claramente un store relacional/persistente.",
          prev,
        ),
      );
    }
  }

  if (frontend && architecture) {
    if (frontend.screens.length === 0) {
      findings.push(
        finding(
          "frontend_empty_screens",
          "BLOCKING",
          ["frontend"],
          "Sin pantallas en el frontend aprobado",
          "No hay recorrido UI que la arquitectura pueda soportar.",
          prev,
        ),
      );
    }
    if (architecture.stack.components.length < 2) {
      findings.push(
        finding(
          "arch_components_thin",
          "BLOCKING",
          ["architecture"],
          "Arquitectura con componentes insuficientes",
          "Se esperan al menos cliente y capa de aplicación/persistencia.",
          prev,
        ),
      );
    }
  }

  const blocking = openBlockingCount(findings);
  const warnings = findings.filter(
    (f) => f.status === "OPEN" && f.severity === "WARNING",
  ).length;
  const status = deriveConsistencyStatus(findings);
  const summary = [
    `Informe de consistencia transversal (${status}).`,
    `${blocking} bloqueo(s) abierto(s), ${warnings} advertencia(s).`,
    "Cubre requisitos↔datos↔API↔pantallas↔arquitectura y contradicciones de roles.",
  ].join(" ");

  return { summary, findings };
}
