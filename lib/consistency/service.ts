import type { ConsistencyReport, User } from "@/generated/prisma/client";
import { Prisma } from "@/generated/prisma/client";
import type { ApiEndpoint, ApiSpecDocument } from "@/lib/apispec/schema";
import type {
  ArchitectureOption,
  ArchitectureSpecDocument,
  ArchitectureStack,
  ObservabilityPlan,
  SecurityPlan,
} from "@/lib/architecture/schema";
import { isArchitectureOptionId } from "@/lib/architecture/schema";
import type {
  DataEntity,
  DataModelDocument,
  DataRelation,
} from "@/lib/datamodel/schema";
import {
  normalizeSections,
  type DefinitionSections,
} from "@/lib/definition/schema";
import type {
  ActionMatrixRow,
  FrontendSpecDocument,
  ScreenMockup,
  UiNavigation,
  UiScreen,
} from "@/lib/frontend/schema";
import { prisma } from "@/lib/db";
import { assertCanEdit, assertCanView } from "@/lib/projects/access";
import {
  conflict,
  notFound,
  unprocessable,
  validation,
} from "@/lib/projects/errors";
import { analyzeConsistency } from "./analyze";
import {
  deriveConsistencyStatus,
  openBlockingCount,
  type ConsistencyDocument,
  type ConsistencyFinding,
} from "./schema";

export type ConsistencyPayload = {
  consistencyReport: ConsistencyReport | null;
  document: ConsistencyDocument | null;
  definitionReady: boolean;
  definitionStatus: string | null;
  dataModelApproved: boolean;
  dataModelStatus: string | null;
  apiSpecApproved: boolean;
  apiSpecStatus: string | null;
  frontendApproved: boolean;
  frontendStatus: string | null;
  architectureApproved: boolean;
  architectureStatus: string | null;
  openBlocking: number;
};

function asJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

function parseDocument(report: ConsistencyReport): ConsistencyDocument {
  return {
    summary: report.summary,
    findings: Array.isArray(report.findings)
      ? (report.findings as unknown as ConsistencyFinding[])
      : [],
  };
}

function parseDataModel(model: {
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

function parseApi(spec: {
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

function parseFrontend(spec: {
  explanation: string;
  screens: Prisma.JsonValue;
  navigations: Prisma.JsonValue;
  mockups: Prisma.JsonValue;
  actionMatrix: Prisma.JsonValue;
}): FrontendSpecDocument {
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

function parseArchitecture(spec: {
  explanation: string;
  catalog: Prisma.JsonValue;
  selectedId: string;
  stack: Prisma.JsonValue;
  observability: Prisma.JsonValue;
  security: Prisma.JsonValue;
}): ArchitectureSpecDocument {
  return {
    explanation: spec.explanation,
    catalog: Array.isArray(spec.catalog)
      ? (spec.catalog as unknown as ArchitectureOption[])
      : [],
    selectedId: isArchitectureOptionId(spec.selectedId)
      ? spec.selectedId
      : "bff-docker-redis",
    stack:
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
          },
    observability:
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
          },
    security:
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
          },
  };
}

async function getContext(projectId: string) {
  const [definition, dataModel, apiSpec, frontendSpec, architectureSpec] =
    await Promise.all([
      prisma.productDefinition.findUnique({ where: { projectId } }),
      prisma.dataModel.findUnique({ where: { projectId } }),
      prisma.apiSpec.findUnique({ where: { projectId } }),
      prisma.frontendSpec.findUnique({ where: { projectId } }),
      prisma.architectureSpec.findUnique({ where: { projectId } }),
    ]);

  return {
    definition,
    dataModel,
    apiSpec,
    frontendSpec,
    architectureSpec,
    definitionReady: definition?.status === "READY",
    definitionStatus: definition?.status ?? null,
    dataModelApproved: dataModel?.status === "APPROVED",
    dataModelStatus: dataModel?.status ?? null,
    apiSpecApproved: apiSpec?.status === "APPROVED",
    apiSpecStatus: apiSpec?.status ?? null,
    frontendApproved: frontendSpec?.status === "APPROVED",
    frontendStatus: frontendSpec?.status ?? null,
    architectureApproved: architectureSpec?.status === "APPROVED",
    architectureStatus: architectureSpec?.status ?? null,
    sections: definition
      ? normalizeSections(definition.sections as Partial<DefinitionSections>)
      : null,
    dataDocument: dataModel ? parseDataModel(dataModel) : null,
    apiDocument: apiSpec ? parseApi(apiSpec) : null,
    frontendDocument: frontendSpec ? parseFrontend(frontendSpec) : null,
    architectureDocument: architectureSpec
      ? parseArchitecture(architectureSpec)
      : null,
  };
}

function toPayload(
  report: ConsistencyReport | null,
  ctx: Awaited<ReturnType<typeof getContext>>,
): ConsistencyPayload {
  const document = report ? parseDocument(report) : null;
  return {
    consistencyReport: report,
    document,
    definitionReady: ctx.definitionReady,
    definitionStatus: ctx.definitionStatus,
    dataModelApproved: ctx.dataModelApproved,
    dataModelStatus: ctx.dataModelStatus,
    apiSpecApproved: ctx.apiSpecApproved,
    apiSpecStatus: ctx.apiSpecStatus,
    frontendApproved: ctx.frontendApproved,
    frontendStatus: ctx.frontendStatus,
    architectureApproved: ctx.architectureApproved,
    architectureStatus: ctx.architectureStatus,
    openBlocking: document ? openBlockingCount(document.findings) : 0,
  };
}

function previousResolutions(findings: ConsistencyFinding[]) {
  const map: Record<string, string> = {};
  for (const f of findings) {
    if (f.status === "RESOLVED" && f.resolution) {
      map[f.code] = f.resolution;
    }
  }
  return map;
}

export async function getConsistencyReport(
  user: User,
  projectId: string,
): Promise<ConsistencyPayload> {
  await assertCanView(projectId, user);
  const ctx = await getContext(projectId);
  const report = await prisma.consistencyReport.findUnique({
    where: { projectId },
  });
  return toPayload(report, ctx);
}

export async function generateOrRegenerateConsistency(
  user: User,
  projectId: string,
): Promise<ConsistencyPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getContext(projectId);

  const existing = await prisma.consistencyReport.findUnique({
    where: { projectId },
  });
  if (existing?.status === "PASSED") {
    throw unprocessable(
      "La consistencia está PASSED. Reábrela antes de regenerar.",
    );
  }

  const prev = existing
    ? previousResolutions(parseDocument(existing).findings)
    : {};

  const document = analyzeConsistency({
    definitionReady: ctx.definitionReady,
    dataModelApproved: ctx.dataModelApproved,
    apiSpecApproved: ctx.apiSpecApproved,
    frontendApproved: ctx.frontendApproved,
    architectureApproved: ctx.architectureApproved,
    sections: ctx.sections,
    dataModel: ctx.dataDocument,
    apiSpec: ctx.apiDocument,
    frontend: ctx.frontendDocument,
    architecture: ctx.architectureDocument,
    previousResolutions: prev,
  });

  const nextStatus = deriveConsistencyStatus(document.findings);

  const report = await prisma.$transaction(async (tx) => {
    let saved: ConsistencyReport;
    if (existing) {
      const updated = await tx.consistencyReport.updateMany({
        where: {
          id: existing.id,
          version: existing.version,
          status: { in: ["DRAFT", "BLOCKED"] },
        },
        data: {
          summary: document.summary,
          findings: asJson(document.findings),
          status: nextStatus,
          version: { increment: 1 },
        },
      });
      if (updated.count === 0) {
        throw conflict(
          "El informe fue modificado por otro usuario. Recarga e intenta de nuevo.",
        );
      }
      saved = await tx.consistencyReport.findUniqueOrThrow({
        where: { id: existing.id },
      });
    } else {
      saved = await tx.consistencyReport.create({
        data: {
          projectId,
          status: nextStatus,
          summary: document.summary,
          findings: asJson(document.findings),
        },
      });
    }

    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "consistency.generated",
        summary: existing
          ? `Consistencia regenerada (${nextStatus})`
          : `Consistencia evaluada (${nextStatus})`,
      },
    });

    return saved;
  });

  return toPayload(report, ctx);
}

export async function resolveConsistencyFinding(
  user: User,
  projectId: string,
  findingId: string,
  resolution: string,
  version: number,
): Promise<ConsistencyPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getContext(projectId);

  if (!resolution.trim()) {
    throw validation("La resolución es obligatoria");
  }

  const existing = await prisma.consistencyReport.findUnique({
    where: { projectId },
  });
  if (!existing) {
    throw notFound("Consistency report not found");
  }
  if (existing.status === "PASSED") {
    throw unprocessable(
      "La consistencia está PASSED. Reábrela antes de resolver hallazgos.",
    );
  }
  if (existing.version !== version) {
    throw conflict(
      "El informe fue modificado por otro usuario. Recarga e intenta de nuevo.",
    );
  }

  const current = parseDocument(existing);
  const target = current.findings.find(
    (f) => f.id === findingId || f.code === findingId,
  );
  if (!target) {
    throw notFound("Finding not found");
  }

  const findings = current.findings.map((f) =>
    f.id === target.id || f.code === target.code
      ? {
          ...f,
          status: "RESOLVED" as const,
          resolution: resolution.trim(),
        }
      : f,
  );

  // Re-run analysis preserving resolutions so fixed structural issues stay resolved
  // only if the rule still fires — structural re-check:
  const resolutions = previousResolutions(findings);
  const reanalyzed = analyzeConsistency({
    definitionReady: ctx.definitionReady,
    dataModelApproved: ctx.dataModelApproved,
    apiSpecApproved: ctx.apiSpecApproved,
    frontendApproved: ctx.frontendApproved,
    architectureApproved: ctx.architectureApproved,
    sections: ctx.sections,
    dataModel: ctx.dataDocument,
    apiSpec: ctx.apiDocument,
    frontend: ctx.frontendDocument,
    architecture: ctx.architectureDocument,
    previousResolutions: resolutions,
  });

  const nextStatus = deriveConsistencyStatus(reanalyzed.findings);

  const report = await prisma.$transaction(async (tx) => {
    const updated = await tx.consistencyReport.updateMany({
      where: {
        id: existing.id,
        version,
        status: { in: ["DRAFT", "BLOCKED"] },
      },
      data: {
        summary: reanalyzed.summary,
        findings: asJson(reanalyzed.findings),
        status: nextStatus,
        version: { increment: 1 },
      },
    });
    if (updated.count === 0) {
      throw conflict(
        "El informe fue modificado por otro usuario. Recarga e intenta de nuevo.",
      );
    }
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "consistency.resolved",
        summary: `Hallazgo resuelto: ${target.code}`,
      },
    });
    return tx.consistencyReport.findUniqueOrThrow({
      where: { id: existing.id },
    });
  });

  return toPayload(report, ctx);
}

export async function approveConsistency(
  user: User,
  projectId: string,
): Promise<ConsistencyPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getContext(projectId);

  const existing = await prisma.consistencyReport.findUnique({
    where: { projectId },
  });
  if (!existing) {
    throw notFound("Consistency report not found");
  }
  if (existing.status === "PASSED") {
    return toPayload(existing, ctx);
  }

  const document = parseDocument(existing);
  if (openBlockingCount(document.findings) > 0) {
    throw unprocessable(
      "No se puede aprobar: hay hallazgos BLOCKING abiertos. Resuélvelos o regenera tras corregir etapas.",
    );
  }

  const report = await prisma.$transaction(async (tx) => {
    const updated = await tx.consistencyReport.updateMany({
      where: {
        id: existing.id,
        version: existing.version,
        status: { in: ["DRAFT", "BLOCKED"] },
      },
      data: {
        status: "PASSED",
        approvedAt: new Date(),
        approvedById: user.id,
        version: { increment: 1 },
      },
    });
    if (updated.count === 0) {
      throw conflict(
        "El informe fue modificado por otro usuario. Recarga e intenta de nuevo.",
      );
    }
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "consistency.approved",
        summary: "Consistencia aprobada (PASSED) — gate de exportación",
      },
    });
    return tx.consistencyReport.findUniqueOrThrow({
      where: { id: existing.id },
    });
  });

  return toPayload(report, ctx);
}

export async function reopenConsistency(
  user: User,
  projectId: string,
): Promise<ConsistencyPayload> {
  await assertCanEdit(projectId, user);
  const ctx = await getContext(projectId);

  const existing = await prisma.consistencyReport.findUnique({
    where: { projectId },
  });
  if (!existing) {
    throw notFound("Consistency report not found");
  }
  if (existing.status !== "PASSED") {
    throw validation("Solo se puede reabrir un informe PASSED");
  }

  const report = await prisma.$transaction(async (tx) => {
    const updated = await tx.consistencyReport.updateMany({
      where: {
        id: existing.id,
        version: existing.version,
        status: "PASSED",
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
        "El informe fue modificado por otro usuario. Recarga e intenta de nuevo.",
      );
    }
    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "consistency.reopened",
        summary: "Consistencia reabierta para revalidación",
      },
    });
    return tx.consistencyReport.findUniqueOrThrow({
      where: { id: existing.id },
    });
  });

  return toPayload(report, ctx);
}
