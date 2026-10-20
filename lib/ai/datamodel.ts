import type { DefinitionSections } from "@/lib/definition/schema";
import {
  isSqlType,
  slugId,
  type DataAttribute,
  type DataEntity,
  type DataModelDocument,
  type DataRelation,
  type Cardinality,
} from "@/lib/datamodel/schema";
import { validateDataModel } from "@/lib/datamodel/validate";
import { completeJson } from "./claude";
import { compactDefinition, toCompactJson } from "./compact";
import { asRecord, asString } from "./parse";
import { dataModelPrompt } from "./prompts";

function parseAttribute(raw: unknown): DataAttribute | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const type = asString(obj.type, "text");
  if (!isSqlType(type)) return null;
  return {
    name: asString(obj.name) || "field",
    type,
    isPk: Boolean(obj.isPk),
    isFk: Boolean(obj.isFk),
    required: obj.required !== false,
    unique: Boolean(obj.unique),
    indexed: Boolean(obj.indexed),
    referencesEntity: asString(obj.referencesEntity) || undefined,
    referencesAttr: asString(obj.referencesAttr) || undefined,
  };
}

function parseEntity(raw: unknown, index: number): DataEntity | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const name = asString(obj.name) || `Entity${index + 1}`;
  const attrsRaw = Array.isArray(obj.attributes) ? obj.attributes : [];
  const attributes = attrsRaw
    .map(parseAttribute)
    .filter((a): a is DataAttribute => Boolean(a));
  if (attributes.length === 0) return null;
  return {
    id: asString(obj.id) || slugId("ent", name),
    name,
    justification: asString(obj.justification) || `Entidad ${name}`,
    attributes,
  };
}

function parseRelation(raw: unknown, index: number): DataRelation | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const cardinality = asString(obj.cardinality) as Cardinality;
  if (!["1:1", "1:N", "N:M"].includes(cardinality)) return null;
  const fromEntityId = asString(obj.fromEntityId);
  const toEntityId = asString(obj.toEntityId);
  if (!fromEntityId || !toEntityId) return null;
  return {
    id: asString(obj.id) || `rel_${index}`,
    fromEntityId,
    toEntityId,
    cardinality,
    label: asString(obj.label) || "relaciona",
  };
}

export function normalizeAiDataModel(raw: unknown): DataModelDocument {
  const obj = asRecord(raw);
  const entities = (Array.isArray(obj.entities) ? obj.entities : [])
    .map(parseEntity)
    .filter((e): e is DataEntity => Boolean(e));
  const relations = (Array.isArray(obj.relations) ? obj.relations : [])
    .map(parseRelation)
    .filter((r): r is DataRelation => Boolean(r));

  return {
    explanation:
      asString(obj.explanation) ||
      "Modelo de datos propuesto con asistencia de Claude.",
    entities,
    relations,
  };
}

export async function generateDataModelWithClaude(
  sections: DefinitionSections,
  modifications?: string,
): Promise<DataModelDocument> {
  const prompt = dataModelPrompt(
    toCompactJson(compactDefinition(sections)),
    modifications,
  );
  const raw = await completeJson<unknown>({
    ...prompt,
    maxTokens: 3500,
    timeoutMs: 35_000,
    label: "datamodel",
  });
  const document = normalizeAiDataModel(raw);
  const issues = validateDataModel(document);
  if (issues.length > 0) {
    throw new Error(issues[0]?.message ?? "Modelo Claude inválido");
  }
  return document;
}
