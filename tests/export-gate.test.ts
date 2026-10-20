import { describe, expect, it } from "vitest";
import { generateApiSpec } from "@/lib/apispec/generate";
import { generateArchitectureSpec } from "@/lib/architecture/generate";
import { generateDataModel } from "@/lib/datamodel/generate";
import { EMPTY_SECTIONS } from "@/lib/definition/schema";
import { evaluateExportGate } from "@/lib/export/gate";
import { generateArchitectureMarkdown } from "@/lib/export/markdown-architecture";
import { generateSpecificationMarkdown } from "@/lib/export/markdown-specification";
import { generateFrontendSpec } from "@/lib/frontend/generate";

const sections = {
  ...EMPTY_SECTIONS,
  problema: "Ideas vagas",
  contexto: "Equipos",
  situacionActual: "Docs",
  necesidad: "Especificar",
  resultadosEsperados: "Spec usable",
  tiposUsuario: ["PO"],
  mvpIncluye: ["Wizard"],
  mvpExcluye: [],
  recorridoPrincipal: "Definir y exportar",
  esMultiUsuario: "si" as const,
  requisitosFuncionales: ["Guardar"],
  seguridad: ["Auth", "RBAC"],
  casosBorde: {
    faltaInformacion: "x",
    accionFallida: "x",
    permisosInsuficientes: "x",
    recursoInexistente: "x",
    datosInvalidos: "x",
    dependenciaExterna: "x",
  },
};

describe("evaluateExportGate", () => {
  it("bloquea cuando faltan etapas o hay hallazgos", () => {
    const gate = evaluateExportGate({
      projectId: "proj_1",
      definitionStatus: "BLOCKED",
      dataModelStatus: null,
      apiSpecStatus: null,
      frontendStatus: null,
      architectureStatus: null,
      consistencyStatus: null,
      openBlockingFindings: 2,
      openDefinitionBlockers: 3,
    });
    expect(gate.canExport).toBe(false);
    expect(gate.blockers.length).toBeGreaterThan(3);
    expect(gate.blockers.every((b) => b.href.includes("/dashboard/projects/proj_1/"))).toBe(
      true,
    );
  });

  it("habilita exportación con pipeline válido", () => {
    const gate = evaluateExportGate({
      projectId: "proj_1",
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
    expect(gate.blockers).toEqual([]);
  });
});

describe("markdown generators", () => {
  it("genera especificación y arquitectura autocontenidas", () => {
    const dataModel = generateDataModel(sections);
    const apiSpec = generateApiSpec(dataModel, sections);
    const frontend = generateFrontendSpec(dataModel, apiSpec, sections);
    const architecture = generateArchitectureSpec(
      sections,
      dataModel.entities.length,
      apiSpec.endpoints.length,
      frontend.screens.length,
    );

    const specMd = generateSpecificationMarkdown({
      projectName: "Demo Ideator",
      sections,
      dataModel,
      apiSpec,
      frontend,
    });
    const archMd = generateArchitectureMarkdown({
      projectName: "Demo Ideator",
      architecture,
    });

    expect(specMd).toContain("# Especificación del producto: Demo Ideator");
    expect(specMd).toContain("## 5. Modelo de datos");
    expect(specMd).toContain("## 6. Servicios / API");
    expect(specMd).toContain("```mermaid");
    expect(specMd).toContain(sections.problema);

    expect(archMd).toContain("# Arquitectura tecnológica: Demo Ideator");
    expect(archMd).toContain("## 3. Stack operable");
    expect(archMd).toContain("## 5. Identidad, autorización");
    expect(archMd).toContain("Variables de entorno");
    expect(archMd).not.toMatch(/sk_live|password\s*=/i);
  });
});
