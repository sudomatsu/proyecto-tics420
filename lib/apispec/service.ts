import type { ApiSpec, User } from "@/generated/prisma/client";
import { Prisma } from "@/generated/prisma/client";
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
  generateApiSpecWithClaude,
  isAiConfigured,
  normalizeModifications,
} from "@/lib/ai";
import { generateApiSpec } from "./generate";
import {
  type ApiEndpoint,
  type ApiSpecDocument,
} from "./schema";
import { validateApiSpec } from "./validate";

export type ApiSpecPayload = {
  apiSpec: ApiSpec | null;
  document: ApiSpecDocument | null;
  definitionReady: boolean;
  definitionStatus: string | null;
  dataModelApproved: boolean;
  dataModelStatus: string | null;
};

function asJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

function parseDocument(spec: ApiSpec): ApiSpecDocument {
  const endpoints = Array.isArray(spec.endpoints)
    ? (spec.endpoints as unknown as ApiEndpoint[])
    : [];
  return {
    explanation: spec.explanation,
    endpoints,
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

async function getContext(projectId: string) {
  const [definition, dataModel] = await Promise.all([
    prisma.productDefinition.findUnique({ where: { projectId } }),
    prisma.dataModel.findUnique({ where: { projectId } }),
  ]);

  return {
    definition,
    dataModel,
    definitionReady: definition?.status === "READY",
    definitionStatus: definition?.status ?? null,
    dataModelApproved: dataModel?.status === "APPROVED",
    dataModelStatus: dataModel?.status ?? null,
    sections: definition
      ? normalizeSections(definition.sections as Partial<DefinitionSections>)
      : null,
    dataDocument: dataModel ? parseDataModelDocument(dataModel) : null,
  };
}

function toPayload(
  spec: ApiSpec | null,
  ctx: Awaited<ReturnType<typeof getContext>>,
): ApiSpecPayload {
  return {
    apiSpec: spec,
    document: spec ? parseDocument(spec) : null,
    definitionReady: ctx.definitionReady,
    definitionStatus: ctx.definitionStatus,
    dataModelApproved: ctx.dataModelApproved,
    dataModelStatus: ctx.dataModelStatus,
  };
}

export async function getApiSpec(
  user: User,
  projectId: string,
): Promise<ApiSpecPayload> {
  await assertCanView(projectId, user);
  const ctx = await getContext(projectId);
  const spec = await prisma.apiSpec.findUnique({ where: { projectId } });
  return toPayload(spec, ctx);
}

export async function generateOrRegenerateApiSpec(
  user: User,
  projectId: string,
  options?: { modifications?: string },
): Promise<ApiSpecPayload> {
  const modifications = normalizeModifications(options?.modifications);
  await assertCanEdit(projectId, user);
  const ctx = await getContext(projectId);

  if (!ctx.definitionReady || !ctx.sections) {
    throw unprocessable(
      "La definición del producto debe estar READY antes de generar la API",
    );
  }
  if (!ctx.dataModelApproved || !ctx.dataDocument) {
    throw unprocessable(
      "El modelo de datos debe estar APPROVED antes de generar la API",
    );
  }

  const existing = await prisma.apiSpec.findUnique({ where: { projectId } });
  if (existing?.status === "APPROVED") {
    throw unprocessable(
      "La especificación API está aprobada. Reábrela antes de regenerar.",
    );
  }

  let document: ApiSpecDocument;
  if (isAiConfigured()) {
    try {
      document = await generateApiSpecWithClaude(
        ctx.sections,
        ctx.dataDocument,
        modifications,
      );
    } catch (err) {
      console.warn(
        "[apispec] Claude falló, usando generador determinista:",
        err instanceof Error ? err.message : err,
      );
      document = generateApiSpec(ctx.dataDocument, ctx.sections);
    }
  } else {
    document = generateApiSpec(ctx.dataDocument, ctx.sections);
  }
  const issues = validateApiSpec(document, ctx.dataDocument);
  if (issues.length > 0) {
    throw validation(issues[0]?.message ?? "API generada inválida");
  }

  // After a long Claude call the pool may be cold — warm before the tx.
  await prisma.$queryRaw`SELECT 1`;

  const spec = await runTransaction(async (tx) => {
    let saved: ApiSpec;
    if (existing) {
      const updated = await tx.apiSpec.updateMany({
        where: { id: existing.id, version: existing.version, status: "DRAFT" },
        data: {
          explanation: document.explanation,
          endpoints: asJson(document.endpoints),
          version: { increment: 1 },
        },
      });
      if (updated.count === 0) {
        throw conflict(
          "La especificación fue modificada por otro usuario. Recarga e intenta de nuevo.",
        );
      }
      saved = await tx.apiSpec.findUniqueOrThrow({ where: { id: existing.id } });
    } else {
      saved = await tx.apiSpec.create({
        data: {
          projectId,
          status: "DRAFT",
          explanation: document.explanation,
          endpoints: asJson(document.endpoints),
        },
      });
    }

    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "apispec.generated",
        summary: existing
          ? "Especificación API regenerada"
          : "Especificación API generada desde el modelo aprobado",
      },
    });

    return saved;
  });

  return toPayload(spec, ctx);
}

export async function updateApiSpec(
  user: User,
  projectId: string,
  patch: Partial<ApiSpecDocument>,
  version: number,
): Promise<ApiSpecPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getContext(projectId);

  const existing = await prisma.apiSpec.findUnique({ where: { projectId } });
  if (!existing) {
    throw notFound("API spec not found");
  }
  if (existing.status === "APPROVED") {
    throw unprocessable(
      "La especificación API está aprobada. Reábrela antes de editarla.",
    );
  }
  if (existing.version !== version) {
    throw conflict(
      "La especificación fue modificada por otro usuario. Recarga e intenta de nuevo.",
    );
  }

  const current = parseDocument(existing);
  const next: ApiSpecDocument = {
    explanation: patch.explanation ?? current.explanation,
    endpoints: patch.endpoints ?? current.endpoints,
  };

  const issues = validateApiSpec(next, ctx.dataDocument);
  if (issues.length > 0) {
    throw validation(issues.map((i) => i.message).join(" · "));
  }

  const spec = await runTransaction(async (tx) => {
    const updated = await tx.apiSpec.updateMany({
      where: { id: existing.id, version, status: "DRAFT" },
      data: {
        explanation: next.explanation,
        endpoints: asJson(next.endpoints),
        version: { increment: 1 },
      },
    });
    if (updated.count === 0) {
      throw conflict(
        "La especificación fue modificada por otro usuario. Recarga e intenta de nuevo.",
      );
    }
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "apispec.updated",
        summary: "Especificación API actualizada",
      },
    });
    return tx.apiSpec.findUniqueOrThrow({ where: { id: existing.id } });
  });

  return toPayload(spec, ctx);
}

export async function approveApiSpec(
  user: User,
  projectId: string,
): Promise<ApiSpecPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getContext(projectId);

  const existing = await prisma.apiSpec.findUnique({ where: { projectId } });
  if (!existing) {
    throw notFound("API spec not found");
  }
  if (existing.status === "APPROVED") {
    return toPayload(existing, ctx);
  }

  const document = parseDocument(existing);
  const issues = validateApiSpec(document, ctx.dataDocument);
  if (issues.length > 0) {
    throw unprocessable(
      `No se puede aprobar: ${issues.map((i) => i.message).join(" · ")}`,
    );
  }

  const spec = await runTransaction(async (tx) => {
    const updated = await tx.apiSpec.updateMany({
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
        "La especificación fue modificada por otro usuario. Recarga e intenta de nuevo.",
      );
    }
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "apispec.approved",
        summary: "Especificación API aprobada como referencia",
      },
    });
    return tx.apiSpec.findUniqueOrThrow({ where: { id: existing.id } });
  });

  return toPayload(spec, ctx);
}

export async function reopenApiSpec(
  user: User,
  projectId: string,
): Promise<ApiSpecPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getContext(projectId);

  const existing = await prisma.apiSpec.findUnique({ where: { projectId } });
  if (!existing) {
    throw notFound("API spec not found");
  }
  if (existing.status !== "APPROVED") {
    throw validation("Solo se puede reabrir una especificación aprobada");
  }

  const spec = await runTransaction(async (tx) => {
    const updated = await tx.apiSpec.updateMany({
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
        "La especificación fue modificada por otro usuario. Recarga e intenta de nuevo.",
      );
    }
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "apispec.reopened",
        summary: "Especificación API reabierta para edición",
      },
    });
    return tx.apiSpec.findUniqueOrThrow({ where: { id: existing.id } });
  });

  return toPayload(spec, ctx);
}
