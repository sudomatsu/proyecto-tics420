import { describe, expect, it } from "vitest";
import { generateApiSpec } from "@/lib/apispec/generate";
import { generateArchitectureSpec } from "@/lib/architecture/generate";
import { analyzeConsistency } from "@/lib/consistency/analyze";
import {
  deriveConsistencyStatus,
  openBlockingCount,
} from "@/lib/consistency/schema";
import { generateDataModel } from "@/lib/datamodel/generate";
import { evaluateDefinition } from "@/lib/definition/evaluate";
import {
  EMPTY_SECTIONS,
  type DefinitionSections,
} from "@/lib/definition/schema";
import { generateFrontendSpec } from "@/lib/frontend/generate";
import { canEditRole } from "@/lib/projects/roles";

const sections: DefinitionSections = {
  ...EMPTY_SECTIONS,
  problema: "Equipos pierden contexto al pasar de ideas informales a specs",
  contexto: "Equipos de producto y cursos de ingeniería de software",
  situacionActual: "Documentos sueltos en chats y wikis",
  necesidad: "Convertir una idea informal en especificación usable por IA",
  resultadosEsperados: "Spec Markdown autocontenida lista para implementar",
  tiposUsuario: ["PO", "Editor"],
  mvpIncluye: ["Wizard", "Export", "Colaboración"],
  mvpExcluye: [],
  recorridoPrincipal: "Crear proyecto, definir, validar consistencia y exportar",
  esMultiUsuario: "si",
  requisitosFuncionales: ["Guardar definición", "Invitar miembros"],
  seguridad: ["Auth", "RBAC por proyecto"],
  casosBorde: {
    faltaInformacion: "x",
    accionFallida: "x",
    permisosInsuficientes: "x",
    recursoInexistente: "x",
    datosInvalidos: "x",
    dependenciaExterna: "x",
  },
};

function buildPipeline(overrides: Partial<DefinitionSections> = {}) {
  const secs = { ...sections, ...overrides };
  const dataModel = generateDataModel(secs);
  const apiSpec = generateApiSpec(dataModel, secs);
  const frontend = generateFrontendSpec(dataModel, apiSpec, secs);
  const architecture = generateArchitectureSpec(
    secs,
    dataModel.entities.length,
    apiSpec.endpoints.length,
    frontend.screens.length,
  );
  return { secs, dataModel, apiSpec, frontend, architecture };
}

describe("analyzeConsistency", () => {
  it("pasa el pipeline saludable sin bloqueos abiertos", () => {
    const { secs, dataModel, apiSpec, frontend, architecture } =
      buildPipeline();

    const doc = analyzeConsistency({
      definitionReady: true,
      dataModelApproved: true,
      apiSpecApproved: true,
      frontendApproved: true,
      architectureApproved: true,
      sections: secs,
      dataModel,
      apiSpec,
      frontend,
      architecture,
    });

    expect(openBlockingCount(doc.findings)).toBe(0);
    expect(deriveConsistencyStatus(doc.findings)).toBe("PASSED");
  });

  it("bloquea si faltan etapas aprobadas", () => {
    const doc = analyzeConsistency({
      definitionReady: false,
      dataModelApproved: false,
      apiSpecApproved: false,
      frontendApproved: false,
      architectureApproved: false,
      sections: null,
      dataModel: null,
      apiSpec: null,
      frontend: null,
      architecture: null,
    });

    expect(doc.findings.some((f) => f.code === "definition_not_ready")).toBe(
      true,
    );
    expect(deriveConsistencyStatus(doc.findings)).toBe("BLOCKED");
  });

  it("detecta contradicción MVP excluye DELETE vs API con DELETE", () => {
    const { secs, dataModel, apiSpec, frontend, architecture } = buildPipeline({
      mvpExcluye: ["Eliminación de registros"],
    });
    // Force DELETE back into API to create contradiction
    const withDelete = {
      ...apiSpec,
      endpoints: [
        ...apiSpec.endpoints,
        {
          id: "ep_forced_delete",
          method: "DELETE" as const,
          path: "/api/things/{id}",
          operation: "deleteThing",
          summary: "Eliminar",
          requiresAuth: true,
          requiresProjectAccess: true,
          relatedEntityIds: [dataModel.entities[0]!.id],
          mvpSource: "test",
          params: [],
          responses: [
            { status: 204, description: "ok" },
            { status: 401, description: "unauth" },
            { status: 403, description: "forbidden" },
          ],
        },
      ],
    };

    const doc = analyzeConsistency({
      definitionReady: true,
      dataModelApproved: true,
      apiSpecApproved: true,
      frontendApproved: true,
      architectureApproved: true,
      sections: secs,
      dataModel,
      apiSpec: withDelete,
      frontend,
      architecture,
    });

    expect(
      doc.findings.some(
        (f) => f.code === "mvp_excludes_delete_but_api_has_delete",
      ),
    ).toBe(true);
  });

  it("detecta endpoint de dominio sin acción UI", () => {
    const { secs, dataModel, apiSpec, frontend, architecture } =
      buildPipeline();
    const stripped = {
      ...frontend,
      actionMatrix: frontend.actionMatrix.filter(
        (row) => row.endpointMethod !== "POST",
      ),
    };

    const doc = analyzeConsistency({
      definitionReady: true,
      dataModelApproved: true,
      apiSpecApproved: true,
      frontendApproved: true,
      architectureApproved: true,
      sections: secs,
      dataModel,
      apiSpec,
      frontend: stripped,
      architecture,
    });

    expect(doc.findings.some((f) => f.code.startsWith("api_without_ui_"))).toBe(
      true,
    );
  });

  it("preserva resoluciones previas al reanalizar", () => {
    const doc = analyzeConsistency({
      definitionReady: false,
      dataModelApproved: true,
      apiSpecApproved: true,
      frontendApproved: true,
      architectureApproved: true,
      sections: null,
      dataModel: null,
      apiSpec: null,
      frontend: null,
      architecture: null,
      previousResolutions: {
        definition_not_ready: "Se marcará READY en la siguiente iteración",
      },
    });

    const finding = doc.findings.find((f) => f.code === "definition_not_ready");
    expect(finding?.status).toBe("RESOLVED");
    expect(finding?.resolution).toContain("READY");
  });
});

describe("lógica crítica adyacente (SCRUM-40)", () => {
  it("evaluateDefinition bloquea incompleto y permite marcar ready si no hay BLOCKING", () => {
    const incomplete = evaluateDefinition(EMPTY_SECTIONS);
    expect(incomplete.canMarkReady).toBe(false);
    expect(incomplete.openBlockingCount).toBeGreaterThan(0);
    expect(incomplete.suggestedStatus).toBe("BLOCKED");

    const complete = evaluateDefinition(sections);
    expect(complete.canMarkReady).toBe(true);
    expect(complete.openBlockingCount).toBe(0);
  });

  it("canEditRole distingue permisos", () => {
    expect(canEditRole("OWNER")).toBe(true);
    expect(canEditRole("EDITOR")).toBe(true);
    expect(canEditRole("VIEWER")).toBe(false);
  });
});
