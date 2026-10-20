import type { FrontendSpec, User } from "@/generated/prisma/client";
import { Prisma } from "@/generated/prisma/client";
import type { ApiEndpoint, ApiSpecDocument } from "@/lib/apispec/schema";
import {
  normalizeSections,
  type DefinitionSections,
} from "@/lib/definition/schema";
import type {
  DataEntity,
  DataModelDocument,
  DataRelation,
} from "@/lib/datamodel/schema";
import { prisma, runTransaction } from "@/lib/db";
import { assertCanEdit, assertCanView } from "@/lib/projects/access";
import {
  conflict,
  notFound,
  unprocessable,
  validation,
} from "@/lib/projects/errors";
import {
  generateFrontendWithClaude,
  generateHtmlMockupWithClaude,
  isAiConfigured,
  normalizeModifications,
} from "@/lib/ai";
import { generateFrontendSpec } from "./generate";
import {
  ensureMockupHtmlPreviews,
  renderMockupHtml,
} from "./html-mockup";
import type {
  ActionMatrixRow,
  FrontendSpecDocument,
  ScreenMockup,
  UiNavigation,
  UiScreen,
} from "./schema";
import { validateFrontendSpec } from "./validate";

export type FrontendSpecPayload = {
  frontendSpec: FrontendSpec | null;
  document: FrontendSpecDocument | null;
  definitionReady: boolean;
  definitionStatus: string | null;
  dataModelApproved: boolean;
  dataModelStatus: string | null;
  apiSpecApproved: boolean;
  apiSpecStatus: string | null;
};

function asJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

function parseDocument(spec: FrontendSpec): FrontendSpecDocument {
  return {
    explanation: spec.explanation,
    screens: Array.isArray(spec.screens)
      ? (spec.screens as unknown as UiScreen[])
      : [],
    navigations: Array.isArray(spec.navigations)
      ? (spec.navigations as unknown as UiNavigation[])
      : [],
    mockups: Array.isArray(spec.mockups)
      ? (spec.mockups as unknown as ScreenMockup[])
      : [],
    actionMatrix: Array.isArray(spec.actionMatrix)
      ? (spec.actionMatrix as unknown as ActionMatrixRow[])
      : [],
  };
}

function parseDataModelDocument(model: {
  explanation: string;
  entities: Prisma.JsonValue;
  relations: Prisma.JsonValue;
}): DataModelDocument {
  return {
    explanation: model.explanation,
    entities: Array.isArray(model.entities)
      ? (model.entities as unknown as DataEntity[])
      : [],
    relations: Array.isArray(model.relations)
      ? (model.relations as unknown as DataRelation[])
      : [],
  };
}

function parseApiDocument(spec: {
  explanation: string;
  endpoints: Prisma.JsonValue;
}): ApiSpecDocument {
  return {
    explanation: spec.explanation,
    endpoints: Array.isArray(spec.endpoints)
      ? (spec.endpoints as unknown as ApiEndpoint[])
      : [],
  };
}

async function getContext(projectId: string) {
  const [definition, dataModel, apiSpec] = await Promise.all([
    prisma.productDefinition.findUnique({ where: { projectId } }),
    prisma.dataModel.findUnique({ where: { projectId } }),
    prisma.apiSpec.findUnique({ where: { projectId } }),
  ]);

  return {
    definition,
    dataModel,
    apiSpec,
    definitionReady: definition?.status === "READY",
    definitionStatus: definition?.status ?? null,
    dataModelApproved: dataModel?.status === "APPROVED",
    dataModelStatus: dataModel?.status ?? null,
    apiSpecApproved: apiSpec?.status === "APPROVED",
    apiSpecStatus: apiSpec?.status ?? null,
    sections: definition
      ? normalizeSections(definition.sections as Partial<DefinitionSections>)
      : null,
    dataDocument: dataModel ? parseDataModelDocument(dataModel) : null,
    apiDocument: apiSpec ? parseApiDocument(apiSpec) : null,
  };
}

function toPayload(
  spec: FrontendSpec | null,
  ctx: Awaited<ReturnType<typeof getContext>>,
): FrontendSpecPayload {
  return {
    frontendSpec: spec,
    document: spec ? parseDocument(spec) : null,
    definitionReady: ctx.definitionReady,
    definitionStatus: ctx.definitionStatus,
    dataModelApproved: ctx.dataModelApproved,
    dataModelStatus: ctx.dataModelStatus,
    apiSpecApproved: ctx.apiSpecApproved,
    apiSpecStatus: ctx.apiSpecStatus,
  };
}

export async function getFrontendSpec(
  user: User,
  projectId: string,
): Promise<FrontendSpecPayload> {
  await assertCanView(projectId, user);
  const ctx = await getContext(projectId);
  const spec = await prisma.frontendSpec.findUnique({ where: { projectId } });
  return toPayload(spec, ctx);
}

export async function generateOrRegenerateFrontendSpec(
  user: User,
  projectId: string,
  options?: { modifications?: string },
): Promise<FrontendSpecPayload> {
  const modifications = normalizeModifications(options?.modifications);
  await assertCanEdit(projectId, user);
  const ctx = await getContext(projectId);

  if (!ctx.definitionReady || !ctx.sections) {
    throw unprocessable(
      "La definición del producto debe estar READY antes de generar el frontend",
    );
  }
  if (!ctx.dataModelApproved || !ctx.dataDocument) {
    throw unprocessable(
      "El modelo de datos debe estar APPROVED antes de generar el frontend",
    );
  }
  if (!ctx.apiSpecApproved || !ctx.apiDocument) {
    throw unprocessable(
      "La especificación API debe estar APPROVED antes de generar el frontend",
    );
  }

  const existing = await prisma.frontendSpec.findUnique({
    where: { projectId },
  });
  if (existing?.status === "APPROVED") {
    throw unprocessable(
      "El frontend está aprobado. Reábrelo antes de regenerar.",
    );
  }

  let document: FrontendSpecDocument;
  if (isAiConfigured()) {
    try {
      document = await generateFrontendWithClaude(
        ctx.sections,
        ctx.dataDocument,
        ctx.apiDocument,
        modifications,
      );
    } catch (err) {
      console.warn(
        "[frontend] Claude falló, usando generador determinista:",
        err instanceof Error ? err.message : err,
      );
      document = generateFrontendSpec(
        ctx.dataDocument,
        ctx.apiDocument,
        ctx.sections,
      );
    }
  } else {
    document = generateFrontendSpec(
      ctx.dataDocument,
      ctx.apiDocument,
      ctx.sections,
    );
  }
  document.mockups = ensureMockupHtmlPreviews(
    document.mockups,
    document.screens,
  );
  const issues = validateFrontendSpec(document, ctx.apiDocument);
  if (issues.length > 0) {
    throw validation(issues[0]?.message ?? "Frontend generado inválido");
  }

  await prisma.$queryRaw`SELECT 1`;

  const spec = await runTransaction(async (tx) => {
    let saved: FrontendSpec;
    if (existing) {
      const updated = await tx.frontendSpec.updateMany({
        where: {
          id: existing.id,
          version: existing.version,
          status: "DRAFT",
        },
        data: {
          explanation: document.explanation,
          screens: asJson(document.screens),
          navigations: asJson(document.navigations),
          mockups: asJson(document.mockups),
          actionMatrix: asJson(document.actionMatrix),
          version: { increment: 1 },
        },
      });
      if (updated.count === 0) {
        throw conflict(
          "El frontend fue modificado por otro usuario. Recarga e intenta de nuevo.",
        );
      }
      saved = await tx.frontendSpec.findUniqueOrThrow({
        where: { id: existing.id },
      });
    } else {
      saved = await tx.frontendSpec.create({
        data: {
          projectId,
          status: "DRAFT",
          explanation: document.explanation,
          screens: asJson(document.screens),
          navigations: asJson(document.navigations),
          mockups: asJson(document.mockups),
          actionMatrix: asJson(document.actionMatrix),
        },
      });
    }

    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "frontend.generated",
        summary: existing
          ? "Frontend regenerado"
          : "Frontend generado desde API aprobada",
      },
    });

    return saved;
  });

  return toPayload(spec, ctx);
}

export async function updateFrontendSpec(
  user: User,
  projectId: string,
  patch: Partial<FrontendSpecDocument>,
  version: number,
): Promise<FrontendSpecPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getContext(projectId);

  const existing = await prisma.frontendSpec.findUnique({
    where: { projectId },
  });
  if (!existing) {
    throw notFound("Frontend spec not found");
  }
  if (existing.status === "APPROVED") {
    throw unprocessable(
      "El frontend está aprobado. Reábrelo antes de editarlo.",
    );
  }
  if (existing.version !== version) {
    throw conflict(
      "El frontend fue modificado por otro usuario. Recarga e intenta de nuevo.",
    );
  }

  const current = parseDocument(existing);
  const next: FrontendSpecDocument = {
    explanation: patch.explanation ?? current.explanation,
    screens: patch.screens ?? current.screens,
    navigations: patch.navigations ?? current.navigations,
    mockups: patch.mockups ?? current.mockups,
    actionMatrix: patch.actionMatrix ?? current.actionMatrix,
  };

  const issues = validateFrontendSpec(next, ctx.apiDocument);
  if (issues.length > 0) {
    throw validation(issues.map((i) => i.message).join(" · "));
  }

  const spec = await runTransaction(async (tx) => {
    const updated = await tx.frontendSpec.updateMany({
      where: { id: existing.id, version, status: "DRAFT" },
      data: {
        explanation: next.explanation,
        screens: asJson(next.screens),
        navigations: asJson(next.navigations),
        mockups: asJson(next.mockups),
        actionMatrix: asJson(next.actionMatrix),
        version: { increment: 1 },
      },
    });
    if (updated.count === 0) {
      throw conflict(
        "El frontend fue modificado por otro usuario. Recarga e intenta de nuevo.",
      );
    }
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "frontend.updated",
        summary: "Frontend actualizado",
      },
    });
    return tx.frontendSpec.findUniqueOrThrow({ where: { id: existing.id } });
  });

  return toPayload(spec, ctx);
}

export async function approveFrontendSpec(
  user: User,
  projectId: string,
): Promise<FrontendSpecPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getContext(projectId);

  const existing = await prisma.frontendSpec.findUnique({
    where: { projectId },
  });
  if (!existing) {
    throw notFound("Frontend spec not found");
  }
  if (existing.status === "APPROVED") {
    return toPayload(existing, ctx);
  }

  const document = parseDocument(existing);
  const issues = validateFrontendSpec(document, ctx.apiDocument);
  if (issues.length > 0) {
    throw unprocessable(
      `No se puede aprobar: ${issues.map((i) => i.message).join(" · ")}`,
    );
  }

  const spec = await runTransaction(async (tx) => {
    const updated = await tx.frontendSpec.updateMany({
      where: { id: existing.id, version: existing.version, status: "DRAFT" },
      data: {
        status: "APPROVED",
        approvedAt: new Date(),
        approvedById: user.id,
        version: { increment: 1 },
      },
    });
    if (updated.count === 0) {
      throw conflict(
        "El frontend fue modificado por otro usuario. Recarga e intenta de nuevo.",
      );
    }
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "frontend.approved",
        summary: "Frontend aprobado como referencia",
      },
    });
    return tx.frontendSpec.findUniqueOrThrow({ where: { id: existing.id } });
  });

  return toPayload(spec, ctx);
}

export async function reopenFrontendSpec(
  user: User,
  projectId: string,
): Promise<FrontendSpecPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getContext(projectId);

  const existing = await prisma.frontendSpec.findUnique({
    where: { projectId },
  });
  if (!existing) {
    throw notFound("Frontend spec not found");
  }
  if (existing.status !== "APPROVED") {
    throw validation("Solo se puede reabrir un frontend aprobado");
  }

  const spec = await runTransaction(async (tx) => {
    const updated = await tx.frontendSpec.updateMany({
      where: {
        id: existing.id,
        version: existing.version,
        status: "APPROVED",
      },
      data: {
        status: "DRAFT",
        approvedAt: null,
        approvedById: null,
        version: { increment: 1 },
      },
    });
    if (updated.count === 0) {
      throw conflict(
        "El frontend fue modificado por otro usuario. Recarga e intenta de nuevo.",
      );
    }
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "frontend.reopened",
        summary: "Frontend reabierto para edición",
      },
    });
    return tx.frontendSpec.findUniqueOrThrow({ where: { id: existing.id } });
  });

  return toPayload(spec, ctx);
}

/**
 * Builds / refreshes the HTML preview for one screen mockup.
 * Prefers Claude; falls back to the deterministic wireframe renderer.
 */
export async function enrichMockupHtmlPreview(
  user: User,
  projectId: string,
  screenId: string,
  options?: { useClaude?: boolean; modifications?: string },
): Promise<FrontendSpecPayload> {
  const modifications = normalizeModifications(options?.modifications);
  await assertCanEdit(projectId, user);
  const ctx = await getContext(projectId);

  const existing = await prisma.frontendSpec.findUnique({
    where: { projectId },
  });
  if (!existing) {
    throw notFound("Frontend spec not found");
  }
  if (existing.status === "APPROVED") {
    throw unprocessable(
      "El frontend está aprobado. Reábrelo antes de regenerar mockups.",
    );
  }

  const document = parseDocument(existing);
  const mockupIndex = document.mockups.findIndex((m) => m.screenId === screenId);
  if (mockupIndex < 0) {
    throw notFound("Mockup no encontrado para esa pantalla");
  }
  const mockup = document.mockups[mockupIndex]!;
  const safeScreen: UiScreen = document.screens.find((s) => s.id === screenId) ?? {
    id: screenId,
    name: mockup.title,
    route: "/",
    kind: "home",
    purpose: mockup.title,
    mvpSource: "MVP",
    rolesAllowed: ["viewer"],
    relatedEntityIds: [],
  };

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { name: true },
  });
  const productName = project?.name ?? "Producto";

  const preferClaude = options?.useClaude !== false && isAiConfigured();
  let html: string;
  let source: "claude" | "deterministic" = "deterministic";
  if (preferClaude) {
    try {
      html = await generateHtmlMockupWithClaude({
        productName,
        screen: safeScreen,
        mockup,
        modifications,
      });
      source = "claude";
    } catch (err) {
      console.warn(
        "[frontend] HTML Claude falló, usando wireframe:",
        err instanceof Error ? err.message : err,
      );
      html = renderMockupHtml(mockup, safeScreen);
    }
  } else {
    html = renderMockupHtml(mockup, safeScreen);
  }

  const nextMockups = document.mockups.map((m, i) =>
    i === mockupIndex ? { ...m, htmlPreview: html } : m,
  );

  await prisma.$queryRaw`SELECT 1`;
  const spec = await runTransaction(async (tx) => {
    const updated = await tx.frontendSpec.updateMany({
      where: {
        id: existing.id,
        version: existing.version,
        status: "DRAFT",
      },
      data: {
        mockups: asJson(nextMockups),
        version: { increment: 1 },
      },
    });
    if (updated.count === 0) {
      throw conflict(
        "El frontend fue modificado por otro usuario. Recarga e intenta de nuevo.",
      );
    }
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "frontend.mockup_html",
        summary:
          source === "claude"
            ? `Mockup HTML con Claude: ${safeScreen.name}`
            : `Mockup HTML wireframe: ${safeScreen.name}`,
      },
    });
    return tx.frontendSpec.findUniqueOrThrow({ where: { id: existing.id } });
  });

  return toPayload(spec, ctx);
}
