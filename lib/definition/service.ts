import type {
  BlockingQuestion,
  ProductDefinition,
  User,
} from "@/generated/prisma/client";
import { Prisma } from "@/generated/prisma/client";
import { prisma, runTransaction } from "@/lib/db";
import { assertCanEdit, assertCanView } from "@/lib/projects/access";
import {
  generateDefinitionFromIdea,
  isAiConfigured,
  normalizeModifications,
} from "@/lib/ai";
import {
  conflict,
  notFound,
  serviceUnavailable,
  unprocessable,
  validation,
} from "@/lib/projects/errors";
import { evaluateDefinition } from "./evaluate";
import {
  EMPTY_SECTIONS,
  mergeSections,
  normalizeSections,
  type DefinitionSections,
} from "./schema";

export type DefinitionPayload = {
  definition: ProductDefinition;
  sections: DefinitionSections;
  blockers: BlockingQuestion[];
  evaluation: ReturnType<typeof evaluateDefinition>;
};

function parseSections(value: Prisma.JsonValue): DefinitionSections {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return normalizeSections(EMPTY_SECTIONS);
  }
  return normalizeSections(value as Partial<DefinitionSections>);
}

async function syncBlockers(
  tx: Prisma.TransactionClient,
  definitionId: string,
  evaluation: ReturnType<typeof evaluateDefinition>,
) {
  const existing = await tx.blockingQuestion.findMany({
    where: { definitionId },
  });
  const byCode = new Map(existing.map((item) => [item.code, item]));
  const keepCodes = new Set(evaluation.blockers.map((b) => b.code));

  const toCreate = evaluation.blockers.filter((b) => !byCode.has(b.code));
  const toUpdate = evaluation.blockers.filter((b) => byCode.has(b.code));
  const toResolve = existing.filter(
    (item) => !keepCodes.has(item.code) && item.status === "OPEN",
  );

  if (toCreate.length > 0) {
    await tx.blockingQuestion.createMany({
      data: toCreate.map((blocker) => ({
        definitionId,
        code: blocker.code,
        section: blocker.section,
        question: blocker.question,
        reason: blocker.reason,
        severity: blocker.severity,
        status: "OPEN" as const,
      })),
    });
  }

  if (toUpdate.length > 0) {
    await Promise.all(
      toUpdate.map((blocker) => {
        const current = byCode.get(blocker.code)!;
        return tx.blockingQuestion.update({
          where: { id: current.id },
          data: {
            question: blocker.question,
            reason: blocker.reason,
            severity: blocker.severity,
            section: blocker.section,
            status: "OPEN",
            answer: null,
          },
        });
      }),
    );
  }

  if (toResolve.length > 0) {
    await Promise.all(
      toResolve.map((item) =>
        tx.blockingQuestion.update({
          where: { id: item.id },
          data: {
            status: "RESOLVED",
            answer: item.answer ?? "(auto-resuelto)",
          },
        }),
      ),
    );
  }
}

async function loadDefinitionPayload(
  definition: ProductDefinition,
): Promise<DefinitionPayload> {
  const sections = parseSections(definition.sections);
  const evaluation = evaluateDefinition(sections);
  const blockers = await prisma.blockingQuestion.findMany({
    where: { definitionId: definition.id },
    orderBy: [{ severity: "asc" }, { createdAt: "asc" }],
  });

  return { definition, sections, blockers, evaluation };
}

export async function getOrCreateDefinition(
  user: User,
  projectId: string,
): Promise<DefinitionPayload> {
  await assertCanView(projectId, user);

  let definition = await prisma.productDefinition.findUnique({
    where: { projectId },
  });

  if (!definition) {
    const evaluation = evaluateDefinition(EMPTY_SECTIONS);
    definition = await runTransaction(async (tx) => {
      const created = await tx.productDefinition.create({
        data: {
          projectId,
          status: evaluation.suggestedStatus,
          sections: EMPTY_SECTIONS as unknown as Prisma.InputJsonValue,
        },
      });
      await syncBlockers(tx, created.id, evaluation);
      await tx.auditEvent.create({
        data: {
          projectId,
          actorUserId: user.id,
          action: "definition.created",
          summary: "Definición inicial del producto creada",
        },
      });
      return created;
    });
  }

  return loadDefinitionPayload(definition);
}

export async function assistDefinitionWithClaude(
  user: User,
  projectId: string,
  idea: string,
  version: number,
  modifications?: string,
): Promise<DefinitionPayload> {
  await assertCanEdit(projectId, user);

  if (!isAiConfigured()) {
    throw serviceUnavailable(
      "ANTHROPIC_API_KEY no configurada. Agrégala en .env.local para usar Claude.",
    );
  }

  const trimmed = idea.trim();
  if (trimmed.length < 20) {
    throw validation("La idea debe tener al menos 20 caracteres");
  }

  // Ensure definition row exists before updating
  const current = await getOrCreateDefinition(user, projectId);

  let sections: DefinitionSections;
  try {
    sections = await generateDefinitionFromIdea(
      trimmed,
      normalizeModifications(modifications),
    );
  } catch (err) {
    throw validation(
      err instanceof Error
        ? `Claude no pudo generar la definición: ${err.message}`
        : "Claude no pudo generar la definición",
    );
  }

  return updateDefinition(
    user,
    projectId,
    sections,
    version || current.definition.version,
  );
}

export async function updateDefinition(
  user: User,
  projectId: string,
  partialSections: Partial<DefinitionSections>,
  version: number,
): Promise<DefinitionPayload> {
  await assertCanEdit(projectId, user);

  const current = await prisma.productDefinition.findUnique({
    where: { projectId },
  });
  if (!current) {
    throw notFound("Definition not found");
  }
  if (current.version !== version) {
    throw conflict(
      "La definición fue modificada por otro usuario. Recarga e intenta de nuevo.",
    );
  }

  const nextSections = mergeSections(
    parseSections(current.sections),
    partialSections,
  );
  const evaluation = evaluateDefinition(nextSections);
  const nextStatus =
    current.status === "READY" && evaluation.canMarkReady
      ? "READY"
      : evaluation.suggestedStatus;

  const updated = await runTransaction(async (tx) => {
    const result = await tx.productDefinition.updateMany({
      where: { id: current.id, version },
      data: {
        sections: nextSections as unknown as Prisma.InputJsonValue,
        status: nextStatus,
        version: { increment: 1 },
      },
    });
    if (result.count === 0) {
      throw conflict(
        "La definición fue modificada por otro usuario. Recarga e intenta de nuevo.",
      );
    }

    await syncBlockers(tx, current.id, evaluation);
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "definition.updated",
        summary: "Definición del producto actualizada",
      },
    });

    return tx.productDefinition.findUniqueOrThrow({ where: { id: current.id } });
  });

  return loadDefinitionPayload(updated);
}

export async function resolveBlocker(
  user: User,
  projectId: string,
  blockerId: string,
  answer: string,
): Promise<DefinitionPayload> {
  await assertCanEdit(projectId, user);

  const trimmed = answer.trim();
  if (!trimmed) {
    throw validation("La respuesta del bloqueo es obligatoria");
  }

  const definition = await prisma.productDefinition.findUnique({
    where: { projectId },
  });
  if (!definition) {
    throw notFound("Definition not found");
  }

  const blocker = await prisma.blockingQuestion.findFirst({
    where: { id: blockerId, definitionId: definition.id },
  });
  if (!blocker) {
    throw notFound("Blocking question not found");
  }

  const sections = parseSections(definition.sections);
  const patched = applyBlockerAnswer(sections, blocker.code, trimmed);
  const evaluation = evaluateDefinition(patched);

  const updated = await runTransaction(async (tx) => {
    await tx.blockingQuestion.update({
      where: { id: blocker.id },
      data: {
        status: "RESOLVED",
        answer: trimmed,
      },
    });

    const result = await tx.productDefinition.updateMany({
      where: { id: definition.id, version: definition.version },
      data: {
        sections: patched as unknown as Prisma.InputJsonValue,
        status:
          definition.status === "READY" && evaluation.canMarkReady
            ? "READY"
            : evaluation.suggestedStatus,
        version: { increment: 1 },
      },
    });
    if (result.count === 0) {
      throw conflict(
        "La definición fue modificada por otro usuario. Recarga e intenta de nuevo.",
      );
    }

    await syncBlockers(tx, definition.id, evaluation);
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "definition.blocker_resolved",
        summary: `Bloqueo resuelto: ${blocker.code}`,
      },
    });

    return tx.productDefinition.findUniqueOrThrow({
      where: { id: definition.id },
    });
  });

  return loadDefinitionPayload(updated);
}

export async function markDefinitionReady(
  user: User,
  projectId: string,
): Promise<DefinitionPayload> {
  await assertCanEdit(projectId, user);

  const definition = await prisma.productDefinition.findUnique({
    where: { projectId },
  });
  if (!definition) {
    throw notFound("Definition not found");
  }

  const sections = parseSections(definition.sections);
  const evaluation = evaluateDefinition(sections);

  if (!evaluation.canMarkReady) {
    const pending = evaluation.blockers
      .filter((b) => b.severity === "BLOCKING")
      .map((b) => b.question)
      .slice(0, 5)
      .join(" · ");
    throw unprocessable(
      `No se puede marcar como lista. Faltan decisiones bloqueantes: ${pending}`,
    );
  }

  const updated = await runTransaction(async (tx) => {
    const result = await tx.productDefinition.updateMany({
      where: { id: definition.id, version: definition.version },
      data: {
        status: "READY",
        version: { increment: 1 },
      },
    });
    if (result.count === 0) {
      throw conflict(
        "La definición fue modificada por otro usuario. Recarga e intenta de nuevo.",
      );
    }

    await syncBlockers(tx, definition.id, evaluation);
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "definition.marked_ready",
        summary: "Definición marcada como lista para la siguiente etapa",
      },
    });

    return tx.productDefinition.findUniqueOrThrow({
      where: { id: definition.id },
    });
  });

  return loadDefinitionPayload(updated);
}

function applyBlockerAnswer(
  sections: DefinitionSections,
  code: string,
  answer: string,
): DefinitionSections {
  const next = { ...sections, casosBorde: { ...sections.casosBorde } };

  switch (code) {
    case "problema_vacio":
      next.problema = answer;
      break;
    case "contexto_vacio":
      next.contexto = answer;
      break;
    case "situacion_actual_vacia":
      next.situacionActual = answer;
      break;
    case "necesidad_vacia":
      next.necesidad = answer;
      break;
    case "resultados_vacios":
      next.resultadosEsperados = answer;
      break;
    case "usuarios_vacios":
      next.tiposUsuario = answer.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
      break;
    case "mvp_incluye_vacio":
      next.mvpIncluye = answer.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
      break;
    case "mvp_excluye_vacio":
      next.mvpExcluye = answer.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
      break;
    case "recorrido_vacio":
      next.recorridoPrincipal = answer;
      break;
    case "multi_usuario_indefinido": {
      const normalized = answer.trim().toLowerCase();
      next.esMultiUsuario =
        normalized.startsWith("s") || normalized.includes("si")
          ? "si"
          : normalized.startsWith("n")
            ? "no"
            : sections.esMultiUsuario;
      if (!next.esMultiUsuario) {
        next.esMultiUsuario = "si";
      }
      break;
    }
    case "requisitos_vacios":
      next.requisitosFuncionales = answer
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      break;
    case "seguridad_vacia":
      next.seguridad = answer.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
      break;
    case "reglas_vacias":
      next.reglasNegocio = answer
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      break;
    default: {
      if (code.startsWith("borde_")) {
        const key = code.replace("borde_", "") as keyof typeof next.casosBorde;
        next.casosBorde[key] = answer;
      }
      break;
    }
  }

  return normalizeSections(next);
}
