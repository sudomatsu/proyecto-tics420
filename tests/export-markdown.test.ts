import { describe, expect, it } from "vitest";
import { generateApiSpec } from "@/lib/apispec/generate";
import { generateArchitectureSpec } from "@/lib/architecture/generate";
import { generateDataModel } from "@/lib/datamodel/generate";
import { EMPTY_SECTIONS } from "@/lib/definition/schema";
import { clipList, clipText } from "@/lib/export/markdown-compact";
import { generateArchitectureMarkdown } from "@/lib/export/markdown-architecture";
import { generateSpecificationMarkdown } from "@/lib/export/markdown-specification";
import { generateFrontendSpec } from "@/lib/frontend/generate";
import type { UnitTestCase } from "@/lib/export/unit-tests-schema";

const sections = {
  ...EMPTY_SECTIONS,
  problema: "Equipos pierden contexto al pasar de idea a spec implementable",
  contexto: "Startups early-stage y cursos de ingeniería",
  situacionActual: "Notas dispersas",
  necesidad: "Convertir idea informal en especificación accionable",
  resultadosEsperados: "Una IA externa implementa solo con Markdown",
  tiposUsuario: ["Owner", "Editor"],
  mvpIncluye: ["Definición", "Export"],
  mvpExcluye: ["Billing"],
  recorridoPrincipal: "Crear → definir → aprobar → exportar",
  esMultiUsuario: "si" as const,
  requisitosFuncionales: ["Auth Clerk", "RBAC", "Export con gate"],
  seguridad: ["Auth", "Anti-IDOR"],
  casosBorde: {
    faltaInformacion: "Bloquear READY",
    accionFallida: "Reintento",
    permisosInsuficientes: "403",
    recursoInexistente: "404",
    datosInvalidos: "400",
    dependenciaExterna: "Degradar",
  },
};

describe("markdown-compact", () => {
  it("clipText recorta con ellipsis", () => {
    expect(clipText("corto", 20)).toBe("corto");
    const long = "x".repeat(50);
    const clipped = clipText(long, 20);
    expect(clipped.endsWith("…")).toBe(true);
    expect(clipped.length).toBe(20);
  });

  it("clipList limita y anuncia omitidos", () => {
    const items = Array.from({ length: 15 }, (_, i) => `item-${i}`);
    const clipped = clipList(items, 5);
    expect(clipped).toHaveLength(6);
    expect(clipped.at(-1)).toMatch(/\+10 ítems omitidos/);
  });
});

describe("generateSpecificationMarkdown", () => {
  it("emite secciones 1–8 compactas con unit tests", () => {
    const dataModel = generateDataModel(sections);
    const apiSpec = generateApiSpec(dataModel, sections);
    const frontend = generateFrontendSpec(dataModel, apiSpec, sections);
    const unitTests: UnitTestCase[] = [
      {
        id: "ut_1",
        title: "GET /api/me sin sesión → 401",
        description: "Protege el endpoint de identidad",
        focus: "auth",
        source: "suggested",
      },
    ];

    const md = generateSpecificationMarkdown({
      projectName: "Ensayo",
      sections,
      dataModel,
      apiSpec,
      frontend,
      unitTests,
    });

    for (let i = 1; i <= 8; i++) {
      expect(md).toContain(`## ${i}.`);
    }
    expect(md).toContain("## 8. Pruebas unitarias sugeridas");
    expect(md).toContain("GET /api/me sin sesión → 401");
    expect(md.length).toBeGreaterThan(800);
    expect(md.length).toBeLessThan(200_000);
  });

  it("sin unit tests deja placeholder en §8", () => {
    const dataModel = generateDataModel(sections);
    const apiSpec = generateApiSpec(dataModel, sections);
    const frontend = generateFrontendSpec(dataModel, apiSpec, sections);
    const md = generateSpecificationMarkdown({
      projectName: "Ensayo",
      sections,
      dataModel,
      apiSpec,
      frontend,
    });
    expect(md).toContain("## 8. Pruebas unitarias sugeridas");
    expect(md).toMatch(/Sin casos cargados/i);
  });
});

describe("generateArchitectureMarkdown", () => {
  it("mantiene secciones 1–6 sin relleno excesivo", () => {
    const dataModel = generateDataModel(sections);
    const apiSpec = generateApiSpec(dataModel, sections);
    const frontend = generateFrontendSpec(dataModel, apiSpec, sections);
    const architecture = generateArchitectureSpec(
      sections,
      dataModel.entities.length,
      apiSpec.endpoints.length,
      frontend.screens.length,
    );
    const md = generateArchitectureMarkdown({
      projectName: "Ensayo",
      architecture,
    });
    expect(md).toContain("## 1. Arquitectura seleccionada");
    expect(md).toContain("## 6. Observabilidad");
    expect(md.length).toBeGreaterThan(400);
    expect(md.length).toBeLessThan(100_000);
  });
});
