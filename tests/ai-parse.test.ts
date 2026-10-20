import { describe, expect, it } from "vitest";
import { asRecord, asStringArray, extractJson } from "@/lib/ai/parse";
import { normalizeAiDataModel } from "@/lib/ai/datamodel";

describe("extractJson", () => {
  it("parsea JSON plano", () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
  });

  it("parsea JSON en fence markdown", () => {
    expect(extractJson('```json\n{"ok":true}\n```')).toEqual({ ok: true });
  });

  it("extrae objeto embebido en prosa", () => {
    expect(extractJson('Aquí va: {"x":"y"} listo')).toEqual({ x: "y" });
  });

  it("falla si no hay JSON", () => {
    expect(() => extractJson("sin json")).toThrow(/JSON/);
  });
});

describe("asRecord / asStringArray", () => {
  it("valida objetos", () => {
    expect(asRecord({ a: 1 })).toEqual({ a: 1 });
    expect(() => asRecord([])).toThrow();
  });

  it("normaliza arrays de strings", () => {
    expect(asStringArray([" a ", "", 2])).toEqual(["a", "2"]);
  });
});

describe("normalizeAiDataModel fallback shape", () => {
  it("rechaza modelo vacío vía validate en generate path shape", () => {
    const doc = normalizeAiDataModel({
      explanation: "demo",
      entities: [],
      relations: [],
    });
    expect(doc.entities).toEqual([]);
    expect(doc.explanation).toBe("demo");
  });

  it("acepta entidad mínima", () => {
    const doc = normalizeAiDataModel({
      explanation: "Modelo demo",
      entities: [
        {
          id: "ent_user",
          name: "User",
          justification: "Usuario",
          attributes: [
            {
              name: "id",
              type: "uuid",
              isPk: true,
              isFk: false,
              required: true,
              unique: true,
              indexed: true,
            },
          ],
        },
      ],
      relations: [],
    });
    expect(doc.entities).toHaveLength(1);
    expect(doc.entities[0]?.attributes[0]?.type).toBe("uuid");
  });
});
