import type { DefinitionSections } from "@/lib/definition/schema";
import type { DataModelDocument } from "@/lib/datamodel/schema";
import type { ApiSpecDocument } from "@/lib/apispec/schema";
import {
  isUiRole,
  type ActionMatrixRow,
  type FrontendSpecDocument,
  type MockupBlock,
  type MockupBlockType,
  type MockupState,
  type MockupStateId,
  type ScreenKind,
  type ScreenMockup,
  type UiNavigation,
  type UiRole,
  type UiScreen,
} from "@/lib/frontend/schema";
import {
  extractHtmlDocument,
  ensureMockupHtmlPreviews,
} from "@/lib/frontend/html-mockup";
import { validateFrontendSpec } from "@/lib/frontend/validate";
import { completeJson, completeText } from "./claude";
import {
  compactApiSpec,
  compactDataModel,
  compactDefinition,
  toCompactJson,
} from "./compact";
import { asRecord, asString } from "./parse";
import { frontendPrompt, htmlMockupPrompt } from "./prompts";

const SCREEN_KINDS: ScreenKind[] = [
  "auth",
  "home",
  "list",
  "detail",
  "form",
  "settings",
];
const BLOCK_TYPES: MockupBlockType[] = [
  "header",
  "nav",
  "content",
  "form",
  "list",
  "actions",
  "status",
];
const STATE_IDS: MockupStateId[] = [
  "default",
  "empty",
  "loading",
  "error",
  "success",
];

function parseRoles(raw: unknown): UiRole[] {
  if (!Array.isArray(raw)) return ["viewer"];
  const roles = raw
    .map((r) => asString(r))
    .filter((r): r is UiRole => isUiRole(r));
  return roles.length > 0 ? roles : ["viewer"];
}

function parseScreen(raw: unknown, index: number): UiScreen | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const kind = asString(obj.kind) as ScreenKind;
  if (!SCREEN_KINDS.includes(kind)) return null;
  return {
    id: asString(obj.id) || `screen_${index}`,
    name: asString(obj.name) || `Pantalla ${index + 1}`,
    route: asString(obj.route) || `/${index}`,
    kind,
    purpose: asString(obj.purpose) || "",
    mvpSource: asString(obj.mvpSource) || "MVP",
    rolesAllowed: parseRoles(obj.rolesAllowed),
    relatedEntityIds: Array.isArray(obj.relatedEntityIds)
      ? obj.relatedEntityIds.map((id) => asString(id)).filter(Boolean)
      : [],
  };
}

function parseNav(raw: unknown, index: number): UiNavigation | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const fromScreenId = asString(obj.fromScreenId);
  const toScreenId = asString(obj.toScreenId);
  if (!fromScreenId || !toScreenId) return null;
  return {
    id: asString(obj.id) || `nav_${index}`,
    fromScreenId,
    toScreenId,
    label: asString(obj.label) || "Ir",
    trigger: asString(obj.trigger) || "click",
  };
}

function parseMockup(raw: unknown): ScreenMockup | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const screenId = asString(obj.screenId);
  if (!screenId) return null;
  const layout = (Array.isArray(obj.layout) ? obj.layout : [])
    .map((block, i): MockupBlock | null => {
      if (!block || typeof block !== "object") return null;
      const b = block as Record<string, unknown>;
      const type = asString(b.type) as MockupBlockType;
      if (!BLOCK_TYPES.includes(type)) return null;
      return {
        id: asString(b.id) || `block_${i}`,
        type,
        label: asString(b.label) || type,
        contents: Array.isArray(b.contents)
          ? b.contents.map((c) => asString(c)).filter(Boolean)
          : [],
      };
    })
    .filter((b): b is MockupBlock => Boolean(b));
  const states = (Array.isArray(obj.states) ? obj.states : [])
    .map((state): MockupState | null => {
      if (!state || typeof state !== "object") return null;
      const s = state as Record<string, unknown>;
      const id = asString(s.id) as MockupStateId;
      if (!STATE_IDS.includes(id)) return null;
      return {
        id,
        name: asString(s.name) || id,
        description: asString(s.description) || "",
      };
    })
    .filter((s): s is MockupState => Boolean(s));
  const htmlPreview = asString(obj.htmlPreview) || undefined;
  return {
    screenId,
    title: asString(obj.title) || screenId,
    layout,
    states:
      states.length > 0
        ? states
        : [{ id: "default", name: "Default", description: "Estado base" }],
    ...(htmlPreview ? { htmlPreview } : {}),
  };
}

function parseMatrixRow(raw: unknown, index: number): ActionMatrixRow | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const screenId = asString(obj.screenId);
  if (!screenId) return null;
  return {
    id: asString(obj.id) || `action_${index}`,
    screenId,
    actionLabel: asString(obj.actionLabel) || "Acción",
    endpointId: obj.endpointId == null ? null : asString(obj.endpointId),
    endpointMethod:
      obj.endpointMethod == null ? null : asString(obj.endpointMethod),
    endpointPath: obj.endpointPath == null ? null : asString(obj.endpointPath),
    rolesAllowed: parseRoles(obj.rolesAllowed),
    mvpSource: asString(obj.mvpSource) || "MVP",
  };
}

export function normalizeAiFrontendSpec(raw: unknown): FrontendSpecDocument {
  const obj = asRecord(raw);
  return {
    explanation:
      asString(obj.explanation) ||
      "Frontend propuesto con asistencia de Claude.",
    screens: (Array.isArray(obj.screens) ? obj.screens : [])
      .map(parseScreen)
      .filter((s): s is UiScreen => Boolean(s)),
    navigations: (Array.isArray(obj.navigations) ? obj.navigations : [])
      .map(parseNav)
      .filter((n): n is UiNavigation => Boolean(n)),
    mockups: (Array.isArray(obj.mockups) ? obj.mockups : [])
      .map(parseMockup)
      .filter((m): m is ScreenMockup => Boolean(m)),
    actionMatrix: (Array.isArray(obj.actionMatrix) ? obj.actionMatrix : [])
      .map(parseMatrixRow)
      .filter((r): r is ActionMatrixRow => Boolean(r)),
  };
}

export async function generateFrontendWithClaude(
  sections: DefinitionSections,
  dataModel: DataModelDocument,
  apiSpec: ApiSpecDocument,
  modifications?: string,
): Promise<FrontendSpecDocument> {
  const prompt = frontendPrompt(
    toCompactJson(compactDefinition(sections)),
    toCompactJson(compactDataModel(dataModel)),
    toCompactJson(compactApiSpec(apiSpec)),
    modifications,
  );
  const raw = await completeJson<unknown>({
    ...prompt,
    maxTokens: 5000,
    timeoutMs: 35_000,
    label: "frontend",
  });
  const document = normalizeAiFrontendSpec(raw);
  document.mockups = ensureMockupHtmlPreviews(
    document.mockups,
    document.screens,
  );
  const issues = validateFrontendSpec(document, apiSpec);
  if (issues.length > 0) {
    throw new Error(issues[0]?.message ?? "Frontend Claude inválido");
  }
  return document;
}

export async function generateHtmlMockupWithClaude(input: {
  productName: string;
  screen: UiScreen;
  mockup: ScreenMockup;
  modifications?: string;
}): Promise<string> {
  // No enviar "states": Claude los pintaba como panel de documentación.
  const prompt = htmlMockupPrompt({
    productName: input.productName.slice(0, 80),
    screen: toCompactJson({
      name: input.screen.name,
      route: input.screen.route,
      kind: input.screen.kind,
      purpose: (input.screen.purpose || "").slice(0, 120),
      rolesAllowed: input.screen.rolesAllowed,
    }),
    mockup: toCompactJson({
      title: input.mockup.title,
      layout: input.mockup.layout.map((b) => ({
        type: b.type,
        label: b.label,
        contents: b.contents.slice(0, 4),
      })),
    }),
    modifications: input.modifications,
  });
  const raw = await completeText({
    ...prompt,
    maxTokens: 2500,
    timeoutMs: 30_000,
    label: "mockup-html",
  });
  const html = extractHtmlDocument(raw);
  if (!html.includes("<") || html.length < 80) {
    throw new Error("Claude no devolvió HTML usable");
  }
  return html;
}
