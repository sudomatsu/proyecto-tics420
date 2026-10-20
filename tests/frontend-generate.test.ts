import { describe, expect, it } from "vitest";
import { generateApiSpec } from "@/lib/apispec/generate";
import { generateDataModel } from "@/lib/datamodel/generate";
import { EMPTY_SECTIONS } from "@/lib/definition/schema";
import { generateFrontendSpec } from "@/lib/frontend/generate";
import { toMermaidScreenMap } from "@/lib/frontend/mermaid";
import { validateFrontendSpec } from "@/lib/frontend/validate";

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
  seguridad: ["Auth"],
  casosBorde: {
    faltaInformacion: "x",
    accionFallida: "x",
    permisosInsuficientes: "x",
    recursoInexistente: "x",
    datosInvalidos: "x",
    dependenciaExterna: "x",
  },
};

describe("generateFrontendSpec", () => {
  it("genera mapa, mockups y matriz alineada a la API", () => {
    const dataModel = generateDataModel(sections);
    const apiSpec = generateApiSpec(dataModel, sections);
    const frontend = generateFrontendSpec(dataModel, apiSpec, sections);

    expect(frontend.screens.some((s) => s.kind === "auth")).toBe(true);
    expect(frontend.screens.some((s) => s.kind === "home")).toBe(true);
    expect(frontend.screens.some((s) => s.kind === "settings")).toBe(true);
    expect(frontend.mockups.length).toBe(frontend.screens.length);
    expect(frontend.navigations.length).toBeGreaterThan(0);

    const write = frontend.actionMatrix.find(
      (row) => row.endpointMethod === "POST",
    );
    expect(write).toBeTruthy();
    expect(write!.rolesAllowed).toEqual(["editor", "owner"]);

    const read = frontend.actionMatrix.find(
      (row) => row.endpointMethod === "GET" && row.endpointPath?.includes("{id}"),
    );
    expect(read?.rolesAllowed).toContain("viewer");

    expect(validateFrontendSpec(frontend, apiSpec)).toEqual([]);

    const mermaid = toMermaidScreenMap(frontend);
    expect(mermaid.startsWith("flowchart TD")).toBe(true);
    expect(mermaid).toContain("scr_login");
  });

  it("omite pantallas de settings si no es multi-usuario", () => {
    const dataModel = generateDataModel(sections);
    const apiSpec = generateApiSpec(dataModel, sections);
    const frontend = generateFrontendSpec(dataModel, apiSpec, {
      ...sections,
      esMultiUsuario: "no",
    });
    expect(frontend.screens.every((s) => s.kind !== "settings")).toBe(true);
  });
});

describe("validateFrontendSpec", () => {
  it("falla si un endpoint de dominio no tiene acción UI", () => {
    const dataModel = generateDataModel(sections);
    const apiSpec = generateApiSpec(dataModel, sections);
    const frontend = generateFrontendSpec(dataModel, apiSpec, sections);
    frontend.actionMatrix = frontend.actionMatrix.filter(
      (row) => row.endpointMethod !== "DELETE",
    );
    const issues = validateFrontendSpec(frontend, apiSpec);
    expect(issues.some((i) => i.code === "endpoint_without_ui")).toBe(true);
  });
});
