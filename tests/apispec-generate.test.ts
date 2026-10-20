import { describe, expect, it } from "vitest";
import { generateApiSpec } from "@/lib/apispec/generate";
import { validateApiSpec } from "@/lib/apispec/validate";
import { generateDataModel } from "@/lib/datamodel/generate";
import { EMPTY_SECTIONS } from "@/lib/definition/schema";

const sections = {
  ...EMPTY_SECTIONS,
  problema: "Ideas vagas",
  contexto: "Equipos",
  situacionActual: "Docs",
  necesidad: "Especificar",
  resultadosEsperados: "Spec usable",
  tiposUsuario: ["PO"],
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

describe("generateApiSpec", () => {
  it("genera CRUD por entidad y authz 401/403 en recursos de dominio", () => {
    const dataModel = generateDataModel(sections);
    const spec = generateApiSpec(dataModel, sections);

    expect(spec.endpoints.length).toBeGreaterThan(5);
    expect(spec.endpoints.some((e) => e.path === "/api/health")).toBe(true);

    const domain = spec.endpoints.find(
      (e) => e.requiresProjectAccess && e.method === "GET",
    );
    expect(domain).toBeTruthy();
    expect(domain!.responses.some((r) => r.status === 401)).toBe(true);
    expect(domain!.responses.some((r) => r.status === 403)).toBe(true);
    expect(domain!.relatedEntityIds.length).toBeGreaterThan(0);

    expect(validateApiSpec(spec, dataModel)).toEqual([]);
  });

  it("omite DELETE si MVP excluye eliminación", () => {
    const dataModel = generateDataModel(sections);
    const spec = generateApiSpec(dataModel, {
      ...sections,
      mvpExcluye: ["Eliminación de registros"],
    });
    expect(spec.endpoints.every((e) => e.method !== "DELETE")).toBe(true);
  });
});

describe("validateApiSpec", () => {
  it("falla si un endpoint de proyecto no declara 403", () => {
    const dataModel = generateDataModel(sections);
    const spec = generateApiSpec(dataModel, sections);
    const target = spec.endpoints.find((e) => e.requiresProjectAccess)!;
    target.responses = target.responses.filter((r) => r.status !== 403);
    const issues = validateApiSpec(spec, dataModel);
    expect(issues.some((i) => i.code === "missing_401_403")).toBe(true);
  });
});
