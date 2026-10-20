import type { DefinitionSections } from "@/lib/definition/schema";
import type { DataModelDocument } from "@/lib/datamodel/schema";
import {
  isHttpMethod,
  type ApiEndpoint,
  type ApiParam,
  type ApiResponse,
  type ApiSpecDocument,
  type ApiParamLocation,
} from "@/lib/apispec/schema";
import { validateApiSpec } from "@/lib/apispec/validate";
import { completeJson } from "./claude";
import {
  compactDataModel,
  compactDefinition,
  toCompactJson,
} from "./compact";
import { asRecord, asString } from "./parse";
import { apiSpecPrompt } from "./prompts";

function parseParam(raw: unknown): ApiParam | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const loc = asString(obj.in) as ApiParamLocation;
  if (!["path", "query", "header", "body"].includes(loc)) return null;
  return {
    name: asString(obj.name) || "param",
    in: loc,
    type: asString(obj.type) || "string",
    required: Boolean(obj.required),
    validation: asString(obj.validation) || undefined,
  };
}

function parseResponse(raw: unknown): ApiResponse | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const status = Number(obj.status);
  if (!Number.isFinite(status)) return null;
  return {
    status,
    description: asString(obj.description) || `HTTP ${status}`,
    bodySchema: asString(obj.bodySchema) || undefined,
  };
}

function parseEndpoint(raw: unknown, index: number): ApiEndpoint | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const method = asString(obj.method).toUpperCase();
  if (!isHttpMethod(method)) return null;
  const path = asString(obj.path);
  if (!path.startsWith("/")) return null;
  const params = (Array.isArray(obj.params) ? obj.params : [])
    .map(parseParam)
    .filter((p): p is ApiParam => Boolean(p));
  const responses = (Array.isArray(obj.responses) ? obj.responses : [])
    .map(parseResponse)
    .filter((r): r is ApiResponse => Boolean(r));
  if (responses.length === 0) {
    responses.push({ status: 200, description: "OK" });
  }
  return {
    id: asString(obj.id) || `ep_${index}`,
    method,
    path,
    operation: asString(obj.operation) || `operation${index}`,
    summary: asString(obj.summary) || path,
    requiresAuth: obj.requiresAuth !== false,
    requiresProjectAccess: Boolean(obj.requiresProjectAccess),
    relatedEntityIds: Array.isArray(obj.relatedEntityIds)
      ? obj.relatedEntityIds.map((id) => asString(id)).filter(Boolean)
      : [],
    mvpSource: asString(obj.mvpSource) || "MVP",
    params,
    requestBody: asString(obj.requestBody) || undefined,
    responses,
  };
}

export function normalizeAiApiSpec(raw: unknown): ApiSpecDocument {
  const obj = asRecord(raw);
  const endpoints = (Array.isArray(obj.endpoints) ? obj.endpoints : [])
    .map(parseEndpoint)
    .filter((e): e is ApiEndpoint => Boolean(e));
  return {
    explanation:
      asString(obj.explanation) ||
      "Especificación API propuesta con asistencia de Claude.",
    endpoints,
  };
}

export async function generateApiSpecWithClaude(
  sections: DefinitionSections,
  dataModel: DataModelDocument,
  modifications?: string,
): Promise<ApiSpecDocument> {
  const prompt = apiSpecPrompt(
    toCompactJson(compactDefinition(sections)),
    toCompactJson(compactDataModel(dataModel)),
    modifications,
  );
  const raw = await completeJson<unknown>({
    ...prompt,
    maxTokens: 4500,
    timeoutMs: 35_000,
    label: "apispec",
  });
  const document = normalizeAiApiSpec(raw);
  const issues = validateApiSpec(document, dataModel);
  if (issues.length > 0) {
    throw new Error(issues[0]?.message ?? "API Claude inválida");
  }
  return document;
}
