import { describe, expect, it } from "vitest";
import { generateApiSpec } from "@/lib/apispec/generate";
import { generateArchitectureSpec } from "@/lib/architecture/generate";
import { toMermaidComponents } from "@/lib/architecture/mermaid";
import { validateArchitectureSpec } from "@/lib/architecture/validate";
import { generateDataModel } from "@/lib/datamodel/generate";
import { EMPTY_SECTIONS } from "@/lib/definition/schema";
import { generateFrontendSpec } from "@/lib/frontend/generate";

const sections = {
  ...EMPTY_SECTIONS,
  problema: "Ideas vagas",
  contexto: "Equipos",
  situacionActual: "Docs",
  necesidad: "Especificar",
  resultadosEsperados: "Spec usable",
  tiposUsuario: ["PO", "Editor"],
  mvpIncluye: ["Wizard", "Export"],
  mvpExcluye: [],
  recorridoPrincipal: "Definir y exportar",
  esMultiUsuario: "si" as const,
  requisitosFuncionales: ["Guardar"],
  seguridad: ["Auth", "RBAC por proyecto"],
  integraciones: [],
  casosBorde: {
    faltaInformacion: "x",
    accionFallida: "x",
    permisosInsuficientes: "x",
    recursoInexistente: "x",
    datosInvalidos: "x",
    dependenciaExterna: "x",
  },
};

describe("generateArchitectureSpec", () => {
  it("cataloga 4 base + 1 equipo y documenta stack/obs/seguridad", () => {
    const dataModel = generateDataModel(sections);
    const apiSpec = generateApiSpec(dataModel, sections);
    const frontend = generateFrontendSpec(dataModel, apiSpec, sections);

    const arch = generateArchitectureSpec(
      sections,
      dataModel.entities.length,
      apiSpec.endpoints.length,
      frontend.screens.length,
    );

    expect(arch.catalog).toHaveLength(5);
    expect(arch.catalog.filter((o) => o.origin === "base")).toHaveLength(4);
    expect(arch.catalog.filter((o) => o.origin === "team")).toHaveLength(1);
    expect(arch.catalog.some((o) => o.id === arch.selectedId)).toBe(true);
    expect(arch.stack.environments.length).toBeGreaterThanOrEqual(2);
    expect(arch.stack.envVars.some((v) => v.secret)).toBe(true);
    expect(arch.observability.healthChecks.length).toBeGreaterThan(0);
    expect(arch.security.projectAuthorization).toMatch(/401|403|membership/i);
    expect(validateArchitectureSpec(arch)).toEqual([]);

    const mermaid = toMermaidComponents(arch);
    expect(mermaid.startsWith("flowchart LR")).toBe(true);
  });

  it("prioriza microservicios con muchas integraciones", () => {
    const dataModel = generateDataModel(sections);
    const apiSpec = generateApiSpec(dataModel, sections);
    const arch = generateArchitectureSpec(
      {
        ...sections,
        integraciones: ["ERP", "CRM", "Billing"],
      },
      Math.max(dataModel.entities.length, 12),
      Math.max(apiSpec.endpoints.length, 25),
      10,
    );
    expect(arch.selectedId).toBe("microservices");
  });
});

describe("validateArchitectureSpec", () => {
  it("falla si faltan opciones del equipo", () => {
    const dataModel = generateDataModel(sections);
    const apiSpec = generateApiSpec(dataModel, sections);
    const frontend = generateFrontendSpec(dataModel, apiSpec, sections);
    const arch = generateArchitectureSpec(
      sections,
      dataModel.entities.length,
      apiSpec.endpoints.length,
      frontend.screens.length,
    );
    arch.catalog = arch.catalog.filter((o) => o.origin === "base");
    const issues = validateArchitectureSpec(arch);
    expect(issues.some((i) => i.code === "catalog_size" || i.code === "catalog_origins")).toBe(
      true,
    );
  });
});
