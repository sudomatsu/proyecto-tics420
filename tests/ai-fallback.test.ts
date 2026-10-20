import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/claude", () => ({
  isAiConfigured: vi.fn(() => true),
  isAiStageEnabled: vi.fn(() => false),
  getAnthropicModel: vi.fn(() => "claude-test"),
  completeJson: vi.fn(),
  completeText: vi.fn(),
}));

import { completeJson, isAiConfigured } from "@/lib/ai/claude";
import { generateDataModelWithClaude } from "@/lib/ai/datamodel";
import { generateDataModel } from "@/lib/datamodel/generate";
import { EMPTY_SECTIONS, type DefinitionSections } from "@/lib/definition/schema";

const sections: DefinitionSections = {
  ...EMPTY_SECTIONS,
  problema: "Equipos pierden contexto al pasar de idea a specs",
  contexto: "Startups early-stage",
  situacionActual: "Docs sueltos en Notion",
  necesidad: "Convertir ideas en especificación accionable",
  resultadosEsperados: "Specs listas para construir",
  tiposUsuario: ["Founder", "Dev"],
  mvpIncluye: ["Wizard", "Export"],
  mvpExcluye: ["Billing"],
  recorridoPrincipal: "Crear proyecto → definir → exportar",
  esMultiUsuario: "si",
  requisitosFuncionales: ["Auth", "Proyectos"],
  reglasNegocio: ["Solo miembros ven el proyecto"],
  restricciones: ["MVP web"],
  integraciones: ["Clerk"],
  seguridad: ["RBAC por proyecto"],
  casosBorde: {
    faltaInformacion: "Pedir datos faltantes",
    accionFallida: "Mostrar error y reintento",
    permisosInsuficientes: "403",
    recursoInexistente: "404",
    datosInvalidos: "400",
    dependenciaExterna: "Degradar con aviso",
  },
};

describe("Claude fallback path", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(isAiConfigured).mockReturnValue(true);
  });

  it("falla si Claude devuelve JSON inválido para datamodel", async () => {
    vi.mocked(completeJson).mockResolvedValue({
      explanation: "",
      entities: [],
      relations: [],
    });

    await expect(generateDataModelWithClaude(sections)).rejects.toThrow();
  });

  it("el generador determinista sigue disponible como fallback", () => {
    const doc = generateDataModel(sections);
    expect(doc.entities.length).toBeGreaterThan(0);
    expect(doc.explanation.length).toBeGreaterThan(0);
  });
});
