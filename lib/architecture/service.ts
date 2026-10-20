import type { ArchitectureSpec, User } from "@/generated/prisma/client";
import { Prisma } from "@/generated/prisma/client";
import type { ApiEndpoint } from "@/lib/apispec/schema";
import {
  normalizeSections,
  type DefinitionSections,
} from "@/lib/definition/schema";
import type { UiScreen } from "@/lib/frontend/schema";
import { prisma, runTransaction } from "@/lib/db";
import { assertCanEdit, assertCanView } from "@/lib/projects/access";
import {
  conflict,
  notFound,
  unprocessable,
  validation,
} from "@/lib/projects/errors";
import {
  generateArchitectureWithClaude,
  isAiConfigured,
  isAiStageEnabled,
  normalizeModifications,
} from "@/lib/ai";
import type { ApiSpecDocument } from "@/lib/apispec/schema";
import type {
  DataEntity,
  DataModelDocument,
  DataRelation,
} from "@/lib/datamodel/schema";
import type {
  ActionMatrixRow,
  FrontendSpecDocument,
  ScreenMockup,
  UiNavigation,
} from "@/lib/frontend/schema";
import { generateArchitectureSpec, rebuildWithSelection } from "./generate";
import {
  isArchitectureOptionId,
  type ArchitectureOption,
  type ArchitectureOptionId,
  type ArchitectureSpecDocument,
  type ArchitectureStack,
  type ObservabilityPlan,
  type SecurityPlan,
} from "./schema";
import { validateArchitectureSpec } from "./validate";

export type ArchitectureSpecPayload = {
  architectureSpec: ArchitectureSpec | null;
  document: ArchitectureSpecDocument | null;
  definitionReady: boolean;
  definitionStatus: string | null;
  dataModelApproved: boolean;
  dataModelStatus: string | null;
  apiSpecApproved: boolean;
  apiSpecStatus: string | null;
  frontendApproved: boolean;
  frontendStatus: string | null;
};

function asJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

function parseDocument(spec: ArchitectureSpec): ArchitectureSpecDocument {
  const stack =
    spec.stack && typeof spec.stack === "object" && !Array.isArray(spec.stack)
      ? (spec.stack as unknown as ArchitectureStack)
      : {
          persistence: "",
          backend: "",
          frontend: "",
          communication: "",
          docker: "",
          environments: [],
          envVars: [],
          components: [],
        };
  const observability =
    spec.observability &&
    typeof spec.observability === "object" &&
    !Array.isArray(spec.observability)
      ? (spec.observability as unknown as ObservabilityPlan)
      : {
          logging: "",
          metrics: "",
          tracing: "",
          monitoring: "",
          healthChecks: [],
        };
  const security =
    spec.security &&
    typeof spec.security === "object" &&
    !Array.isArray(spec.security)
      ? (spec.security as unknown as SecurityPlan)
      : {
          identity: "",
          sessionOrToken: "",
          sso: "",
          projectAuthorization: "",
          threats: [],
        };

  return {
    explanation: spec.explanation,
    catalog: Array.isArray(spec.catalog)
      ? (spec.catalog as unknown as ArchitectureOption[])
      : [],
    selectedId: isArchitectureOptionId(spec.selectedId)
      ? spec.selectedId
      : "bff-docker-redis",
    stack,
    observability,
    security,
  };
}

async function getContext(projectId: string) {
  const [definition, dataModel, apiSpec, frontendSpec] = await Promise.all([
    prisma.productDefinition.findUnique({ where: { projectId } }),
    prisma.dataModel.findUnique({ where: { projectId } }),
    prisma.apiSpec.findUnique({ where: { projectId } }),
    prisma.frontendSpec.findUnique({ where: { projectId } }),
  ]);

  const entities = Array.isArray(dataModel?.entities)
    ? (dataModel!.entities as unknown[])
    : [];
  const endpoints = Array.isArray(apiSpec?.endpoints)
    ? (apiSpec!.endpoints as unknown as ApiEndpoint[])
    : [];
  const screens = Array.isArray(frontendSpec?.screens)
    ? (frontendSpec!.screens as unknown as UiScreen[])
    : [];

  return {
    definition,
    dataModel,
    apiSpec,
    frontendSpec,
    definitionReady: definition?.status === "READY",
    definitionStatus: definition?.status ?? null,
    dataModelApproved: dataModel?.status === "APPROVED",
    dataModelStatus: dataModel?.status ?? null,
    apiSpecApproved: apiSpec?.status === "APPROVED",
    apiSpecStatus: apiSpec?.status ?? null,
    frontendApproved: frontendSpec?.status === "APPROVED",
    frontendStatus: frontendSpec?.status ?? null,
    sections: definition
      ? normalizeSections(definition.sections as Partial<DefinitionSections>)
      : null,
    entityCount: entities.length,
    endpointCount: endpoints.length,
    screenCount: screens.length,
  };
}

function toPayload(
  spec: ArchitectureSpec | null,
  ctx: Awaited<ReturnType<typeof getContext>>,
): ArchitectureSpecPayload {
  return {
    architectureSpec: spec,
    document: spec ? parseDocument(spec) : null,
    definitionReady: ctx.definitionReady,
    definitionStatus: ctx.definitionStatus,
    dataModelApproved: ctx.dataModelApproved,
    dataModelStatus: ctx.dataModelStatus,
    apiSpecApproved: ctx.apiSpecApproved,
    apiSpecStatus: ctx.apiSpecStatus,
    frontendApproved: ctx.frontendApproved,
    frontendStatus: ctx.frontendStatus,
  };
}

function persistFields(document: ArchitectureSpecDocument) {
  return {
    explanation: document.explanation,
    catalog: asJson(document.catalog),
    selectedId: document.selectedId,
    stack: asJson(document.stack),
    observability: asJson(document.observability),
    security: asJson(document.security),
  };
}

export async function getArchitectureSpec(
  user: User,
  projectId: string,
): Promise<ArchitectureSpecPayload> {
  await assertCanView(projectId, user);
  const ctx = await getContext(projectId);
  const spec = await prisma.architectureSpec.findUnique({
    where: { projectId },
  });
  return toPayload(spec, ctx);
}

export async function generateOrRegenerateArchitectureSpec(
  user: User,
  projectId: string,
  options?: { modifications?: string },
): Promise<ArchitectureSpecPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getContext(projectId);
  const modifications = normalizeModifications(options?.modifications);

  if (!ctx.definitionReady || !ctx.sections) {
    throw unprocessable(
      "La definición del producto debe estar READY antes de generar la arquitectura",
    );
  }
  if (!ctx.dataModelApproved) {
    throw unprocessable(
      "El modelo de datos debe estar APPROVED antes de generar la arquitectura",
    );
  }
  if (!ctx.apiSpecApproved) {
    throw unprocessable(
      "La especificación API debe estar APPROVED antes de generar la arquitectura",
    );
  }
  if (!ctx.frontendApproved) {
    throw unprocessable(
      "El frontend debe estar APPROVED antes de generar la arquitectura",
    );
  }

  const existing = await prisma.architectureSpec.findUnique({
    where: { projectId },
  });
  if (existing?.status === "APPROVED") {
    throw unprocessable(
      "La arquitectura está aprobada. Reábrela antes de regenerar.",
    );
  }

  let document: ArchitectureSpecDocument;
  // Architecture Claude regenerates a full 5-option catalog — opt-in (cost).
  if (
    isAiConfigured() &&
    isAiStageEnabled("architecture") &&
    ctx.dataModel &&
    ctx.apiSpec &&
    ctx.frontendSpec
  ) {
    try {
      const dataDocument: DataModelDocument = {
        explanation: ctx.dataModel.explanation,
        entities: Array.isArray(ctx.dataModel.entities)
          ? (ctx.dataModel.entities as unknown as DataEntity[])
          : [],
        relations: Array.isArray(ctx.dataModel.relations)
          ? (ctx.dataModel.relations as unknown as DataRelation[])
          : [],
      };
      const apiDocument: ApiSpecDocument = {
        explanation: ctx.apiSpec.explanation,
        endpoints: Array.isArray(ctx.apiSpec.endpoints)
          ? (ctx.apiSpec.endpoints as unknown as ApiEndpoint[])
          : [],
      };
      const frontendDocument: FrontendSpecDocument = {
        explanation: ctx.frontendSpec.explanation,
        screens: Array.isArray(ctx.frontendSpec.screens)
          ? (ctx.frontendSpec.screens as unknown as UiScreen[])
          : [],
        navigations: Array.isArray(ctx.frontendSpec.navigations)
          ? (ctx.frontendSpec.navigations as unknown as UiNavigation[])
          : [],
        mockups: Array.isArray(ctx.frontendSpec.mockups)
          ? (ctx.frontendSpec.mockups as unknown as ScreenMockup[])
          : [],
        actionMatrix: Array.isArray(ctx.frontendSpec.actionMatrix)
          ? (ctx.frontendSpec.actionMatrix as unknown as ActionMatrixRow[])
          : [],
      };
      document = await generateArchitectureWithClaude(
        ctx.sections,
        dataDocument,
        apiDocument,
        frontendDocument,
        modifications,
      );
    } catch (err) {
      console.warn(
        "[architecture] Claude falló, usando generador determinista:",
        err instanceof Error ? err.message : err,
      );
      document = generateArchitectureSpec(
        ctx.sections,
        ctx.entityCount,
        ctx.endpointCount,
        ctx.screenCount,
      );
    }
  } else {
    document = generateArchitectureSpec(
      ctx.sections,
      ctx.entityCount,
      ctx.endpointCount,
      ctx.screenCount,
    );
  }
  const issues = validateArchitectureSpec(document);
  if (issues.length > 0) {
    throw validation(issues[0]?.message ?? "Arquitectura generada inválida");
  }

  const spec = await runTransaction(async (tx) => {
    let saved: ArchitectureSpec;
    if (existing) {
      const updated = await tx.architectureSpec.updateMany({
        where: {
          id: existing.id,
          version: existing.version,
          status: "DRAFT",
        },
        data: {
          ...persistFields(document),
          version: { increment: 1 },
        },
      });
      if (updated.count === 0) {
        throw conflict(
          "La arquitectura fue modificada por otro usuario. Recarga e intenta de nuevo.",
        );
      }
      saved = await tx.architectureSpec.findUniqueOrThrow({
        where: { id: existing.id },
      });
    } else {
      saved = await tx.architectureSpec.create({
        data: {
          projectId,
          status: "DRAFT",
          ...persistFields(document),
        },
      });
    }

    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "architecture.generated",
        summary: existing
          ? "Arquitectura regenerada"
          : "Arquitectura generada desde frontend aprobado",
      },
    });

    return saved;
  });

  return toPayload(spec, ctx);
}

export async function updateArchitectureSpec(
  user: User,
  projectId: string,
  patch: Partial<ArchitectureSpecDocument> & { selectedId?: string },
  version: number,
): Promise<ArchitectureSpecPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getContext(projectId);

  const existing = await prisma.architectureSpec.findUnique({
    where: { projectId },
  });
  if (!existing) {
    throw notFound("Architecture spec not found");
  }
  if (existing.status === "APPROVED") {
    throw unprocessable(
      "La arquitectura está aprobada. Reábrela antes de editarla.",
    );
  }
  if (existing.version !== version) {
    throw conflict(
      "La arquitectura fue modificada por otro usuario. Recarga e intenta de nuevo.",
    );
  }
  if (!ctx.sections) {
    throw unprocessable("Definición no disponible");
  }

  const current = parseDocument(existing);
  let next: ArchitectureSpecDocument;

  if (patch.selectedId && patch.selectedId !== current.selectedId) {
    if (!isArchitectureOptionId(patch.selectedId)) {
      throw validation("selectedId inválido");
    }
    next = rebuildWithSelection(
      current,
      patch.selectedId as ArchitectureOptionId,
      ctx.sections,
      ctx.entityCount,
      ctx.endpointCount,
      ctx.screenCount,
    );
  } else {
    next = {
      explanation: patch.explanation ?? current.explanation,
      catalog: patch.catalog ?? current.catalog,
      selectedId: current.selectedId,
      stack: patch.stack ?? current.stack,
      observability: patch.observability ?? current.observability,
      security: patch.security ?? current.security,
    };
  }

  const issues = validateArchitectureSpec(next);
  if (issues.length > 0) {
    throw validation(issues.map((i) => i.message).join(" · "));
  }

  const spec = await runTransaction(async (tx) => {
    const updated = await tx.architectureSpec.updateMany({
      where: { id: existing.id, version, status: "DRAFT" },
      data: {
        ...persistFields(next),
        version: { increment: 1 },
      },
    });
    if (updated.count === 0) {
      throw conflict(
        "La arquitectura fue modificada por otro usuario. Recarga e intenta de nuevo.",
      );
    }
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "architecture.updated",
        summary: "Arquitectura actualizada",
      },
    });
    return tx.architectureSpec.findUniqueOrThrow({
      where: { id: existing.id },
    });
  });

  return toPayload(spec, ctx);
}

export async function approveArchitectureSpec(
  user: User,
  projectId: string,
): Promise<ArchitectureSpecPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getContext(projectId);

  const existing = await prisma.architectureSpec.findUnique({
    where: { projectId },
  });
  if (!existing) {
    throw notFound("Architecture spec not found");
  }
  if (existing.status === "APPROVED") {
    return toPayload(existing, ctx);
  }

  const document = parseDocument(existing);
  const issues = validateArchitectureSpec(document);
  if (issues.length > 0) {
    throw unprocessable(
      `No se puede aprobar: ${issues.map((i) => i.message).join(" · ")}`,
    );
  }

  const spec = await runTransaction(async (tx) => {
    const updated = await tx.architectureSpec.updateMany({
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
        "La arquitectura fue modificada por otro usuario. Recarga e intenta de nuevo.",
      );
    }
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "architecture.approved",
        summary: "Arquitectura aprobada como referencia",
      },
    });
    return tx.architectureSpec.findUniqueOrThrow({
      where: { id: existing.id },
    });
  });

  return toPayload(spec, ctx);
}

export async function reopenArchitectureSpec(
  user: User,
  projectId: string,
): Promise<ArchitectureSpecPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getContext(projectId);

  const existing = await prisma.architectureSpec.findUnique({
    where: { projectId },
  });
  if (!existing) {
    throw notFound("Architecture spec not found");
  }
  if (existing.status !== "APPROVED") {
    throw validation("Solo se puede reabrir una arquitectura aprobada");
  }

  const spec = await runTransaction(async (tx) => {
    const updated = await tx.architectureSpec.updateMany({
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
        "La arquitectura fue modificada por otro usuario. Recarga e intenta de nuevo.",
      );
    }
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "architecture.reopened",
        summary: "Arquitectura reabierta para edición",
      },
    });
    return tx.architectureSpec.findUniqueOrThrow({
      where: { id: existing.id },
    });
  });

  return toPayload(spec, ctx);
}
