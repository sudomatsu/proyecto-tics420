import { describe, expect, it } from "vitest";
import { generateApiSpec } from "@/lib/apispec/generate";
import { generateDataModel } from "@/lib/datamodel/generate";
import { EMPTY_SECTIONS } from "@/lib/definition/schema";
import { suggestUnitTests } from "@/lib/export/suggest-unit-tests";
import {
  mergeUnitTests,
  normalizeUnitTestInput,
  type UnitTestCase,
} from "@/lib/export/unit-tests-schema";

const sections = {
  ...EMPTY_SECTIONS,
  problema: "Ideas vagas dificultan implementar",
  contexto: "Equipos pequeños",
  necesidad: "Especificación clara",
  resultadosEsperados: "Markdown usable",
  tiposUsuario: ["Owner"],
  mvpIncluye: ["Export"],
  recorridoPrincipal: "Definir y exportar",
  esMultiUsuario: "si" as const,
  requisitosFuncionales: ["Auth", "RBAC de proyecto"],
  seguridad: ["Auth obligatoria", "Anti-IDOR"],
  casosBorde: {
    faltaInformacion: "x",
    accionFallida: "x",
    permisosInsuficientes: "403",
    recursoInexistente: "404",
    datosInvalidos: "400",
    dependenciaExterna: "x",
  },
};

describe("suggestUnitTests", () => {
  it("sugiere happy path y auth por endpoint más dominio", () => {
    const dataModel = generateDataModel(sections);
    const apiSpec = generateApiSpec(dataModel, sections);
    const suggested = suggestUnitTests({ sections, apiSpec });
    expect(suggested.length).toBeGreaterThan(3);
    expect(suggested.every((t) => t.source === "suggested")).toBe(true);
    expect(suggested.some((t) => t.focus === "api")).toBe(true);
    expect(suggested.some((t) => t.focus === "auth")).toBe(true);
    expect(suggested.some((t) => t.focus === "domain")).toBe(true);
  });

  it("mergeUnitTests no duplica por título", () => {
    const a: UnitTestCase = {
      id: "1",
      title: "Caso A",
      description: "desc",
      focus: "api",
      source: "manual",
    };
    const b: UnitTestCase = {
      id: "2",
      title: "caso a",
      description: "otra",
      focus: "api",
      source: "suggested",
    };
    const c: UnitTestCase = {
      id: "3",
      title: "Caso B",
      description: "desc",
      focus: "ui",
      source: "suggested",
    };
    const merged = mergeUnitTests([a], [b, c]);
    expect(merged).toHaveLength(2);
    expect(merged.map((t) => t.id).sort()).toEqual(["1", "3"]);
  });

  it("normalizeUnitTestInput descarta filas inválidas", () => {
    const normalized = normalizeUnitTestInput([
      { title: "Ok", description: "Desc", focus: "api" },
      { title: "", description: "x", focus: "api" },
      { title: "Bad", description: "x", focus: "nope" },
    ]);
    expect(normalized).toHaveLength(1);
    expect(normalized[0]?.source).toBe("manual");
  });
});
