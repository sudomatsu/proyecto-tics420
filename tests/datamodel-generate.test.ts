import { describe, expect, it } from "vitest";
import { generateDataModel } from "@/lib/datamodel/generate";
import { toMermaidEr } from "@/lib/datamodel/mermaid";
import { validateDataModel } from "@/lib/datamodel/validate";
import { EMPTY_SECTIONS } from "@/lib/definition/schema";

const readySections = {
  ...EMPTY_SECTIONS,
  problema: "Ideas vagas",
  contexto: "Equipos de producto",
  situacionActual: "Docs dispersos",
  necesidad: "Especificar productos",
  resultadosEsperados: "Spec usable por IA",
  tiposUsuario: ["Product owner", "Dev"],
  mvpIncluye: ["Wizard definicion", "Export markdown"],
  mvpExcluye: ["Codigo"],
  recorridoPrincipal: "Definir y exportar",
  esMultiUsuario: "si" as const,
  requisitosFuncionales: ["Guardar secciones", "Aprobar modelo"],
  seguridad: ["Auth"],
  casosBorde: {
    faltaInformacion: "Pedir aclaracion",
    accionFallida: "Reintentar",
    permisosInsuficientes: "403",
    recursoInexistente: "404",
    datosInvalidos: "400",
    dependenciaExterna: "Avisar",
  },
};

describe("generateDataModel", () => {
  it("incluye Role/Membership cuando es multi-usuario", () => {
    const doc = generateDataModel(readySections);
    const names = doc.entities.map((e) => e.name);
    expect(names).toContain("User");
    expect(names).toContain("Role");
    expect(names).toContain("Membership");
    expect(doc.entities.every((e) => e.justification.trim().length > 0)).toBe(
      true,
    );
    expect(
      doc.entities.every((e) => e.attributes.filter((a) => a.isPk).length === 1),
    ).toBe(true);
  });

  it("genera mermaid y pasa validación estructural", () => {
    const doc = generateDataModel(readySections);
    expect(validateDataModel(doc)).toEqual([]);
    const mermaid = toMermaidEr(doc);
    expect(mermaid).toContain("erDiagram");
    expect(mermaid).toContain("User");
  });

  it("omite Role si no es multi-usuario", () => {
    const doc = generateDataModel({
      ...readySections,
      esMultiUsuario: "no",
    });
    expect(doc.entities.map((e) => e.name)).not.toContain("Role");
  });
});

describe("validateDataModel", () => {
  it("detecta entidad sin PK", () => {
    const doc = generateDataModel(readySections);
    doc.entities[0]!.attributes = doc.entities[0]!.attributes.map((a) => ({
      ...a,
      isPk: false,
    }));
    const issues = validateDataModel(doc);
    expect(issues.some((i) => i.code === "pk_count")).toBe(true);
  });
});
