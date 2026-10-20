import { describe, expect, it } from "vitest";
import {
  modificationsPromptBlock,
  normalizeModifications,
} from "@/lib/ai/modifications";
import { dataModelPrompt } from "@/lib/ai/prompts";

describe("modifications for Claude prompts", () => {
  it("normaliza y recorta texto vacío", () => {
    expect(normalizeModifications("   ")).toBeUndefined();
    expect(normalizeModifications(null)).toBeUndefined();
    expect(normalizeModifications("  quita X  ")).toBe("quita X");
  });

  it("agrega bloque prioritario en el prompt", () => {
    const block = modificationsPromptBlock("agrega entidad Invoice");
    expect(block).toContain("Modificaciones / correcciones del usuario");
    expect(block).toContain("agrega entidad Invoice");
  });

  it("incluye modificaciones en dataModelPrompt", () => {
    const prompt = dataModelPrompt('{"problema":"x"}', "sin entidad Foo");
    expect(prompt.user).toContain("sin entidad Foo");
    expect(prompt.user).toContain("OBLIGATORIO respetar");
  });
});
