import type { DataModel, User } from "@/generated/prisma/client";
import { Prisma } from "@/generated/prisma/client";
import { normalizeSections, type DefinitionSections } from "@/lib/definition/schema";
import { prisma, runTransaction } from "@/lib/db";
import { assertCanEdit, assertCanView } from "@/lib/projects/access";
import {
  conflict,
  notFound,
  unprocessable,
  validation,
} from "@/lib/projects/errors";
import {
  generateDataModelWithClaude,
  isAiConfigured,
  normalizeModifications,
} from "@/lib/ai";
import { generateDataModel } from "./generate";
import { toMermaidEr } from "./mermaid";
import {
  type DataEntity,
  type DataModelDocument,
  type DataRelation,
} from "./schema";
import { validateDataModel } from "./validate";

export type DataModelPayload = {
  dataModel: DataModel | null;
  document: DataModelDocument | null;
  mermaid: string | null;
  definitionReady: boolean;
  definitionStatus: string | null;
};

function parseDocument(model: DataModel): DataModelDocument {
  const entities = Array.isArray(model.entities)
    ? (model.entities as unknown as DataEntity[])
    : [];
  const relations = Array.isArray(model.relations)
    ? (model.relations as unknown as DataRelation[])
    : [];
  return {
    explanation: model.explanation,
    entities,
    relations,
  };
}

function asJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

async function getDefinitionContext(projectId: string) {
  const definition = await prisma.productDefinition.findUnique({
    where: { projectId },
  });
  return {
    definition,
    definitionReady: definition?.status === "READY",
    definitionStatus: definition?.status ?? null,
    sections: definition
      ? normalizeSections(definition.sections as Partial<DefinitionSections>)
      : null,
  };
}

function toPayload(
  model: DataModel | null,
  definitionReady: boolean,
  definitionStatus: string | null,
): DataModelPayload {
  if (!model) {
    return {
      dataModel: null,
      document: null,
      mermaid: null,
      definitionReady,
      definitionStatus,
    };
  }
  const document = parseDocument(model);
  return {
    dataModel: model,
    document,
    mermaid: toMermaidEr(document),
    definitionReady,
    definitionStatus,
  };
}

export async function getDataModel(
  user: User,
  projectId: string,
): Promise<DataModelPayload> {
  await assertCanView(projectId, user);
  const ctx = await getDefinitionContext(projectId);
  const model = await prisma.dataModel.findUnique({ where: { projectId } });
  return toPayload(model, ctx.definitionReady, ctx.definitionStatus);
}

export async function generateOrRegenerateDataModel(
  user: User,
  projectId: string,
  options?: { modifications?: string },
): Promise<DataModelPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getDefinitionContext(projectId);
  const modifications = normalizeModifications(options?.modifications);

  if (!ctx.definitionReady || !ctx.sections) {
    throw unprocessable(
      "La definición del producto debe estar READY antes de generar el modelo de datos",
    );
  }

  const existing = await prisma.dataModel.findUnique({ where: { projectId } });
  if (existing?.status === "APPROVED") {
    throw unprocessable(
      "El modelo está aprobado. Reábrelo antes de regenerar.",
    );
  }

  let document: DataModelDocument;
  if (isAiConfigured()) {
    try {
      document = await generateDataModelWithClaude(ctx.sections, modifications);
    } catch (err) {
      console.warn(
        "[datamodel] Claude falló, usando generador determinista:",
        err instanceof Error ? err.message : err,
      );
      document = generateDataModel(ctx.sections);
    }
  } else {
    document = generateDataModel(ctx.sections);
  }
  const issues = validateDataModel(document);
  if (issues.length > 0) {
    throw validation(issues[0]?.message ?? "Modelo generado inválido");
  }

  const model = await runTransaction(async (tx) => {
    let saved: DataModel;
    if (existing) {
      const updated = await tx.dataModel.updateMany({
        where: { id: existing.id, version: existing.version, status: "DRAFT" },
        data: {
          explanation: document.explanation,
          entities: asJson(document.entities),
          relations: asJson(document.relations),
          version: { increment: 1 },
        },
      });
      if (updated.count === 0) {
        throw conflict(
          "El modelo fue modificado por otro usuario. Recarga e intenta de nuevo.",
        );
      }
      saved = await tx.dataModel.findUniqueOrThrow({
        where: { id: existing.id },
      });
    } else {
      saved = await tx.dataModel.create({
        data: {
          projectId,
          status: "DRAFT",
          explanation: document.explanation,
          entities: asJson(document.entities),
          relations: asJson(document.relations),
        },
      });
    }

    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "datamodel.generated",
        summary: existing
          ? "Modelo de datos regenerado desde la definición"
          : "Modelo de datos generado desde la definición",
      },
    });

    return saved;
  });

  return toPayload(model, true, "READY");
}

export async function updateDataModel(
  user: User,
  projectId: string,
  patch: Partial<DataModelDocument>,
  version: number,
): Promise<DataModelPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getDefinitionContext(projectId);

  const existing = await prisma.dataModel.findUnique({ where: { projectId } });
  if (!existing) {
    throw notFound("Data model not found");
  }
  if (existing.status === "APPROVED") {
    throw unprocessable(
      "El modelo está aprobado. Reábrelo antes de editarlo.",
    );
  }
  if (existing.version !== version) {
    throw conflict(
      "El modelo fue modificado por otro usuario. Recarga e intenta de nuevo.",
    );
  }

  const current = parseDocument(existing);
  const next: DataModelDocument = {
    explanation: patch.explanation ?? current.explanation,
    entities: patch.entities ?? current.entities,
    relations: patch.relations ?? current.relations,
  };

  const issues = validateDataModel(next);
  if (issues.length > 0) {
    throw validation(issues.map((i) => i.message).join(" · "));
  }

  const model = await runTransaction(async (tx) => {
    const updated = await tx.dataModel.updateMany({
      where: { id: existing.id, version, status: "DRAFT" },
      data: {
        explanation: next.explanation,
        entities: asJson(next.entities),
        relations: asJson(next.relations),
        version: { increment: 1 },
      },
    });
    if (updated.count === 0) {
      throw conflict(
        "El modelo fue modificado por otro usuario. Recarga e intenta de nuevo.",
      );
    }
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "datamodel.updated",
        summary: "Modelo de datos actualizado",
      },
    });
    return tx.dataModel.findUniqueOrThrow({ where: { id: existing.id } });
  });

  return toPayload(model, ctx.definitionReady, ctx.definitionStatus);
}

export async function approveDataModel(
  user: User,
  projectId: string,
): Promise<DataModelPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getDefinitionContext(projectId);

  const existing = await prisma.dataModel.findUnique({ where: { projectId } });
  if (!existing) {
    throw notFound("Data model not found");
  }
  if (existing.status === "APPROVED") {
    return toPayload(existing, ctx.definitionReady, ctx.definitionStatus);
  }

  const document = parseDocument(existing);
  const issues = validateDataModel(document);
  if (issues.length > 0) {
    throw unprocessable(
      `No se puede aprobar: ${issues.map((i) => i.message).join(" · ")}`,
    );
  }

  const model = await runTransaction(async (tx) => {
    const updated = await tx.dataModel.updateMany({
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
        "El modelo fue modificado por otro usuario. Recarga e intenta de nuevo.",
      );
    }
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "datamodel.approved",
        summary: "Modelo de datos aprobado como referencia",
      },
    });
    return tx.dataModel.findUniqueOrThrow({ where: { id: existing.id } });
  });

  return toPayload(model, ctx.definitionReady, ctx.definitionStatus);
}

export async function reopenDataModel(
  user: User,
  projectId: string,
): Promise<DataModelPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getDefinitionContext(projectId);

  const existing = await prisma.dataModel.findUnique({ where: { projectId } });
  if (!existing) {
    throw notFound("Data model not found");
  }
  if (existing.status !== "APPROVED") {
    throw validation("Solo se puede reabrir un modelo aprobado");
  }

  const model = await runTransaction(async (tx) => {
    const updated = await tx.dataModel.updateMany({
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
        "El modelo fue modificado por otro usuario. Recarga e intenta de nuevo.",
      );
    }
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "datamodel.reopened",
        summary: "Modelo de datos reabierto para edición",
      },
    });
    return tx.dataModel.findUniqueOrThrow({ where: { id: existing.id } });
  });

  return toPayload(model, ctx.definitionReady, ctx.definitionStatus);
}
