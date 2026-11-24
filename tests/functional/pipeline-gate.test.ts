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
import { evaluateExportGate } from "@/lib/export/gate";
import { generateArchitectureMarkdown } from "@/lib/export/markdown-architecture";
import { generateSpecificationMarkdown } from "@/lib/export/markdown-specification";
import { generateFrontendSpec } from "@/lib/frontend/generate";

function evaluationReadySections(): DefinitionSections {
  return {
    ...EMPTY_SECTIONS,
    problema:
      "Equipos pierden contexto al pasar de una idea informal a una spec implementable",
    contexto: "Startups early-stage y cursos de ingeniería de software",
    situacionActual: "Notas dispersas en chats y documentos sueltos",
    necesidad:
      "Convertir una idea en especificación accionable con roles y export Markdown",
    featuresPropuestas: "Wizard, pipeline, export",
    resultadosEsperados:
      "Una IA externa puede implementar el producto solo con los dos Markdown",
    tiposUsuario: ["Owner", "Editor", "Viewer"],
    mvpIncluye: ["Definición guiada", "Modelo", "API", "Export"],
    mvpExcluye: ["Billing", "Generación de código"],
    recorridoPrincipal:
      "Crear proyecto → definir → aprobar etapas → consistencia → exportar Markdown",
    esMultiUsuario: "si",
    requisitosFuncionales: [
      "Auth con Clerk",
      "RBAC por proyecto",
      "Export con gate",
    ],
    reglasNegocio: ["Solo miembros ven el proyecto", "Gate bloquea export inválido"],
    restricciones: ["MVP web", "Postgres"],
    integraciones: ["Clerk"],
    seguridad: ["Auth obligatoria", "Anti-IDOR", "Roles owner/editor/viewer"],
    casosBorde: {
      faltaInformacion: "Bloquear READY y pedir aclaración",
      accionFallida: "Mostrar error y reintento",
      permisosInsuficientes: "403",
      recursoInexistente: "404",
      datosInvalidos: "400",
      dependenciaExterna: "Degradar con aviso",
    },
  };
}

describe("flujo funcional pipeline → export", () => {
  it("definición sustancial puede marcarse lista", () => {
    const evaluation = evaluateDefinition(evaluationReadySections());
    expect(evaluation.canMarkReady).toBe(true);
    expect(evaluation.openBlockingCount).toBe(0);
  });

  it("pipeline determinista + consistencia limpia habilita gate y Markdown", () => {
    const sections = evaluationReadySections();
    const dataModel = generateDataModel(sections);
    const apiSpec = generateApiSpec(dataModel, sections);
    const frontend = generateFrontendSpec(dataModel, apiSpec, sections);
    const architecture = generateArchitectureSpec(
      sections,
      dataModel.entities.length,
      apiSpec.endpoints.length,
      frontend.screens.length,
    );
    const consistency = analyzeConsistency({
      definitionReady: true,
      dataModelApproved: true,
      apiSpecApproved: true,
      frontendApproved: true,
      architectureApproved: true,
      sections,
      dataModel,
      apiSpec,
      frontend,
      architecture,
    });

    expect(openBlockingCount(consistency.findings)).toBe(0);
    expect(deriveConsistencyStatus(consistency.findings)).toBe("PASSED");

    const gate = evaluateExportGate({
      projectId: "proj_demo",
      definitionStatus: "READY",
      dataModelStatus: "APPROVED",
      apiSpecStatus: "APPROVED",
      frontendStatus: "APPROVED",
      architectureStatus: "APPROVED",
      consistencyStatus: "PASSED",
      openBlockingFindings: 0,
      openDefinitionBlockers: 0,
    });
    expect(gate.canExport).toBe(true);

    const specMd = generateSpecificationMarkdown({
      projectName: "Ensayo Ideator",
      sections,
      dataModel,
      apiSpec,
      frontend,
    });
    const archMd = generateArchitectureMarkdown({
      projectName: "Ensayo Ideator",
      architecture,
    });

    expect(specMd).toContain("## 1. Problema y contexto");
    expect(specMd).toContain("## 7. Interfaz");
    expect(archMd).toContain("## 1. Arquitectura seleccionada");
    expect(archMd).toContain("## 6. Observabilidad");
    expect(specMd.length).toBeGreaterThan(500);
    expect(specMd.length).toBeLessThan(200_000);
  });

  it("gate bloquea si consistencia no está PASSED", () => {
    const gate = evaluateExportGate({
      projectId: "proj_demo",
      definitionStatus: "READY",
      dataModelStatus: "APPROVED",
      apiSpecStatus: "APPROVED",
      frontendStatus: "APPROVED",
      architectureStatus: "APPROVED",
      consistencyStatus: "BLOCKED",
      openBlockingFindings: 1,
      openDefinitionBlockers: 0,
    });
    expect(gate.canExport).toBe(false);
    expect(gate.blockers.some((b) => b.href.includes("/consistency"))).toBe(
      true,
    );
  });

  it("reabrir una etapa (p. ej. API DRAFT) bloquea el export", () => {
    const gate = evaluateExportGate({
      projectId: "proj_demo",
      definitionStatus: "READY",
      dataModelStatus: "APPROVED",
      apiSpecStatus: "DRAFT",
      frontendStatus: "APPROVED",
      architectureStatus: "APPROVED",
      consistencyStatus: "PASSED",
      openBlockingFindings: 0,
      openDefinitionBlockers: 0,
    });
    expect(gate.canExport).toBe(false);
    expect(gate.blockers.some((b) => b.href.includes("/apispec"))).toBe(true);
  });

  it("etapa sin prerequisito (definición no READY) bloquea el export", () => {
    const gate = evaluateExportGate({
      projectId: "proj_demo",
      definitionStatus: "BLOCKED",
      dataModelStatus: "APPROVED",
      apiSpecStatus: "APPROVED",
      frontendStatus: "APPROVED",
      architectureStatus: "APPROVED",
      consistencyStatus: "PASSED",
      openBlockingFindings: 0,
      openDefinitionBlockers: 2,
    });
    expect(gate.canExport).toBe(false);
    expect(gate.blockers.some((b) => b.href.includes("/definition"))).toBe(
      true,
    );
  });
});
