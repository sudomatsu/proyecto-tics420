import { describe, expect, it } from "vitest";
import { evaluateDefinition } from "@/lib/definition/evaluate";
import {
  EMPTY_SECTIONS,
  type DefinitionSections,
} from "@/lib/definition/schema";

function completeSections(
  overrides: Partial<DefinitionSections> = {},
): DefinitionSections {
  return {
    ...EMPTY_SECTIONS,
    problema: "Equipos pierden tiempo aclarando ideas vagas",
    contexto: "Startups y cursos de ingeniería de software",
    situacionActual: "Documentos dispersos en chats y wikis",
    necesidad: "Convertir una idea informal en especificación usable",
    featuresPropuestas: "Wizard y export markdown",
    resultadosEsperados: "Una IA externa puede implementar sin reinventar alcance",
    tiposUsuario: ["Product owner", "Desarrollador"],
    mvpIncluye: ["Definición guiada", "Bloqueos"],
    mvpExcluye: ["Generación de código"],
    recorridoPrincipal: "Crear proyecto → completar definición → marcar lista",
    esMultiUsuario: "si",
    requisitosFuncionales: ["Guardar secciones", "Resolver bloqueos"],
    reglasNegocio: ["Solo editores modifican"],
    restricciones: ["Postgres"],
    integraciones: ["Clerk"],
    seguridad: ["Auth obligatoria", "Anti-IDOR"],
    casosBorde: {
      faltaInformacion: "Pedir aclaración y no avanzar",
      accionFallida: "Mostrar error y permitir reintento",
      permisosInsuficientes: "Responder 403",
      recursoInexistente: "Responder 404",
      datosInvalidos: "Validar y devolver 400",
      dependenciaExterna: "Informar indisponibilidad",
    },
    ...overrides,
  };
}

describe("evaluateDefinition", () => {
  it("marca blockers BLOCKING cuando la definición está vacía", () => {
    const result = evaluateDefinition(EMPTY_SECTIONS);
    expect(result.canMarkReady).toBe(false);
    expect(result.openBlockingCount).toBeGreaterThan(0);
    expect(result.blockers.some((b) => b.code === "problema_vacio")).toBe(true);
    expect(result.suggestedStatus).toBe("BLOCKED");
  });

  it("trata situacion actual y mvp excluye como OPEN (no bloquean ready si el resto está)", () => {
    const result = evaluateDefinition(
      completeSections({
        situacionActual: "",
        mvpExcluye: [],
        reglasNegocio: [],
      }),
    );
    expect(result.canMarkReady).toBe(true);
    expect(
      result.blockers
        .filter((b) => b.severity === "OPEN")
        .map((b) => b.code)
        .sort(),
    ).toEqual(["mvp_excluye_vacio", "reglas_vacias", "situacion_actual_vacia"]);
  });

  it("bloquea si hay features pero no necesidad", () => {
    const result = evaluateDefinition(
      completeSections({
        necesidad: "",
        featuresPropuestas: "Chat, tablero, IA",
      }),
    );
    expect(result.canMarkReady).toBe(false);
    expect(result.blockers.some((b) => b.code === "necesidad_vacia")).toBe(true);
  });

  it("bloquea si falta la decisión multi-usuario", () => {
    const result = evaluateDefinition(
      completeSections({
        esMultiUsuario: "",
      }),
    );
    expect(result.canMarkReady).toBe(false);
    expect(
      result.blockers.some((b) => b.code === "multi_usuario_indefinido"),
    ).toBe(true);
  });

  it("permite marcar ready con definición completa", () => {
    const result = evaluateDefinition(completeSections());
    expect(result.canMarkReady).toBe(true);
    expect(result.openBlockingCount).toBe(0);
    expect(result.completeness.every((section) => section.complete)).toBe(true);
  });

  it("bloquea textos demasiado vagos aunque no estén vacíos", () => {
    const result = evaluateDefinition(
      completeSections({
        problema: "Mal UX",
        necesidad: "Mejorar",
        recorridoPrincipal: "Usar app",
      }),
    );
    expect(result.canMarkReady).toBe(false);
    expect(result.blockers.some((b) => b.code === "problema_vago")).toBe(true);
    expect(result.blockers.some((b) => b.code === "necesidad_vaga")).toBe(true);
    expect(result.blockers.some((b) => b.code === "recorrido_vago")).toBe(true);
  });
});

