import type { ExportArtifact, User } from "@/generated/prisma/client";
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
import {
  openBlockingCount,
  type ConsistencyFinding,
} from "@/lib/consistency/schema";
import type {
  DataEntity,
  DataModelDocument,
  DataRelation,
} from "@/lib/datamodel/schema";
import { evaluateDefinition } from "@/lib/definition/evaluate";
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
import { prisma, runTransaction } from "@/lib/db";
import { assertCanEdit, assertCanView } from "@/lib/projects/access";
import { notFound, unprocessable } from "@/lib/projects/errors";
import { evaluateExportGate, type ExportGateResult } from "./gate";
import { generateArchitectureMarkdown } from "./markdown-architecture";
import { generateSpecificationMarkdown } from "./markdown-specification";
import { suggestUnitTests } from "./suggest-unit-tests";
import {
  mergeUnitTests,
  normalizeUnitTestInput,
  parseUnitTests,
  type UnitTestCase,
} from "./unit-tests-schema";

export type StageSnapshot = {
  id: string;
  label: string;
  href: string;
  status: string | null;
  ready: boolean;
};

export type ExportReviewPayload = {
  project: { id: string; name: string };
  stages: StageSnapshot[];
  gate: ExportGateResult;
  exportArtifact: {
    id: string;
    status: "EMPTY" | "GENERATED";
    version: number;
    generatedAt: string | null;
    hasSpecification: boolean;
    hasArchitecture: boolean;
  } | null;
  unitTests: UnitTestCase[];
  consistencySummary: string | null;
  openBlockingFindings: number;
};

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

async function loadBundle(projectId: string) {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) throw notFound("Project not found");

  const [
    definition,
    dataModel,
    apiSpec,
    frontendSpec,
    architectureSpec,
    consistencyReport,
    exportArtifact,
  ] = await Promise.all([
    prisma.productDefinition.findUnique({ where: { projectId } }),
    prisma.dataModel.findUnique({ where: { projectId } }),
    prisma.apiSpec.findUnique({ where: { projectId } }),
    prisma.frontendSpec.findUnique({ where: { projectId } }),
    prisma.architectureSpec.findUnique({ where: { projectId } }),
    prisma.consistencyReport.findUnique({ where: { projectId } }),
    prisma.exportArtifact.findUnique({ where: { projectId } }),
  ]);

  const sections = definition
    ? normalizeSections(definition.sections as Partial<DefinitionSections>)
    : null;
  const evaluation = sections ? evaluateDefinition(sections) : null;
  const findings = Array.isArray(consistencyReport?.findings)
    ? (consistencyReport!.findings as unknown as ConsistencyFinding[])
    : [];

  return {
    project,
    definition,
    dataModel,
    apiSpec,
    frontendSpec,
    architectureSpec,
    consistencyReport,
    exportArtifact,
    sections,
    openDefinitionBlockers: evaluation?.openBlockingCount ?? 0,
    openBlockingFindings: openBlockingCount(findings),
    consistencySummary: consistencyReport?.summary ?? null,
  };
}

function buildGate(bundle: Awaited<ReturnType<typeof loadBundle>>) {
  return evaluateExportGate({
    projectId: bundle.project.id,
    definitionStatus: bundle.definition?.status ?? null,
    dataModelStatus: bundle.dataModel?.status ?? null,
    apiSpecStatus: bundle.apiSpec?.status ?? null,
    frontendStatus: bundle.frontendSpec?.status ?? null,
    architectureStatus: bundle.architectureSpec?.status ?? null,
    consistencyStatus: bundle.consistencyReport?.status ?? null,
    openBlockingFindings: bundle.openBlockingFindings,
    openDefinitionBlockers: bundle.openDefinitionBlockers,
  });
}

function toReview(bundle: Awaited<ReturnType<typeof loadBundle>>): ExportReviewPayload {
  const id = bundle.project.id;
  const gate = buildGate(bundle);
  const stages: StageSnapshot[] = [
    {
      id: "definition",
      label: "Definición",
      href: `/dashboard/projects/${id}/definition`,
      status: bundle.definition?.status ?? null,
      ready: bundle.definition?.status === "READY",
    },
    {
      id: "datamodel",
      label: "Modelo de datos",
      href: `/dashboard/projects/${id}/datamodel`,
      status: bundle.dataModel?.status ?? null,
      ready: bundle.dataModel?.status === "APPROVED",
    },
    {
      id: "apispec",
      label: "API",
      href: `/dashboard/projects/${id}/apispec`,
      status: bundle.apiSpec?.status ?? null,
      ready: bundle.apiSpec?.status === "APPROVED",
    },
    {
      id: "frontend",
      label: "Frontend",
      href: `/dashboard/projects/${id}/frontend`,
      status: bundle.frontendSpec?.status ?? null,
      ready: bundle.frontendSpec?.status === "APPROVED",
    },
    {
      id: "architecture",
      label: "Arquitectura",
      href: `/dashboard/projects/${id}/architecture`,
      status: bundle.architectureSpec?.status ?? null,
      ready: bundle.architectureSpec?.status === "APPROVED",
    },
    {
      id: "consistency",
      label: "Consistencia",
      href: `/dashboard/projects/${id}/consistency`,
      status: bundle.consistencyReport?.status ?? null,
      ready: bundle.consistencyReport?.status === "PASSED",
    },
  ];

  return {
    project: { id: bundle.project.id, name: bundle.project.name },
    stages,
    gate,
    exportArtifact: bundle.exportArtifact
      ? {
          id: bundle.exportArtifact.id,
          status: bundle.exportArtifact.status,
          version: bundle.exportArtifact.version,
          generatedAt: bundle.exportArtifact.generatedAt?.toISOString() ?? null,
          hasSpecification: Boolean(bundle.exportArtifact.specificationMd),
          hasArchitecture: Boolean(bundle.exportArtifact.architectureMd),
        }
      : null,
    unitTests: parseUnitTests(bundle.exportArtifact?.unitTests),
    consistencySummary: bundle.consistencySummary,
    openBlockingFindings: bundle.openBlockingFindings,
  };
}

export async function getExportReview(
  user: User,
  projectId: string,
): Promise<ExportReviewPayload> {
  await assertCanView(projectId, user);
  const bundle = await loadBundle(projectId);
  return toReview(bundle);
}

export async function generateExportArtifacts(
  user: User,
  projectId: string,
): Promise<ExportReviewPayload> {
  await assertCanEdit(projectId, user);
  const bundle = await loadBundle(projectId);
  const gate = buildGate(bundle);

  if (!gate.canExport) {
    throw unprocessable(
      `Exportación bloqueada: ${gate.blockers.map((b) => b.message).join(" · ")}`,
    );
  }

  if (
    !bundle.sections ||
    !bundle.dataModel ||
    !bundle.apiSpec ||
    !bundle.frontendSpec ||
    !bundle.architectureSpec
  ) {
    throw unprocessable("Faltan artefactos aprobados para exportar");
  }

  const unitTests = parseUnitTests(bundle.exportArtifact?.unitTests);
  const specificationMd = generateSpecificationMarkdown({
    projectName: bundle.project.name,
    sections: bundle.sections,
    dataModel: parseDataModel(bundle.dataModel),
    apiSpec: parseApi(bundle.apiSpec),
    frontend: parseFrontend(bundle.frontendSpec),
    unitTests,
  });
  const architectureMd = generateArchitectureMarkdown({
    projectName: bundle.project.name,
    architecture: parseArchitecture(bundle.architectureSpec),
  });

  await runTransaction(async (tx) => {
    const existing = bundle.exportArtifact;
    let saved: ExportArtifact;
    if (existing) {
      saved = await tx.exportArtifact.update({
        where: { id: existing.id },
        data: {
          status: "GENERATED",
          specificationMd,
          architectureMd,
          generatedAt: new Date(),
          generatedById: user.id,
          version: { increment: 1 },
        },
      });
    } else {
      saved = await tx.exportArtifact.create({
        data: {
          projectId,
          status: "GENERATED",
          specificationMd,
          architectureMd,
          unitTests: [],
          generatedAt: new Date(),
          generatedById: user.id,
        },
      });
    }

    await tx.auditEvent.create({
      data: {
        projectId,
        actorUserId: user.id,
        action: "export.generated",
        summary: `Markdown de especificación y arquitectura generados (v${saved.version})`,
      },
    });
  });

  const refreshed = await loadBundle(projectId);
  return toReview(refreshed);
}

async function ensureExportArtifact(
  projectId: string,
): Promise<ExportArtifact> {
  const existing = await prisma.exportArtifact.findUnique({
    where: { projectId },
  });
  if (existing) return existing;
  return prisma.exportArtifact.create({
    data: { projectId, status: "EMPTY", unitTests: [] },
  });
}

export async function listUnitTests(
  user: User,
  projectId: string,
): Promise<{ unitTests: UnitTestCase[] }> {
  await assertCanView(projectId, user);
  const artifact = await prisma.exportArtifact.findUnique({
    where: { projectId },
  });
  return { unitTests: parseUnitTests(artifact?.unitTests) };
}

export async function replaceUnitTests(
  user: User,
  projectId: string,
  items: unknown,
): Promise<{ unitTests: UnitTestCase[] }> {
  await assertCanEdit(projectId, user);
  await loadBundle(projectId);
  const unitTests = normalizeUnitTestInput(items, "manual");
  const artifact = await ensureExportArtifact(projectId);
  await prisma.exportArtifact.update({
    where: { id: artifact.id },
    data: { unitTests },
  });
  await prisma.auditEvent.create({
    data: {
      projectId,
      actorUserId: user.id,
      action: "export.unit_tests_updated",
      summary: `Pruebas unitarias actualizadas (${unitTests.length})`,
    },
  });
  return { unitTests };
}

export async function suggestAndMergeUnitTests(
  user: User,
  projectId: string,
): Promise<{ unitTests: UnitTestCase[]; added: number }> {
  await assertCanEdit(projectId, user);
  const bundle = await loadBundle(projectId);
  const existing = parseUnitTests(bundle.exportArtifact?.unitTests);
  const suggested = suggestUnitTests({
    sections: bundle.sections,
    apiSpec: bundle.apiSpec ? parseApi(bundle.apiSpec) : null,
  });
  const merged = mergeUnitTests(existing, suggested);
  const added = merged.length - existing.length;
  const artifact = await ensureExportArtifact(projectId);
  await prisma.exportArtifact.update({
    where: { id: artifact.id },
    data: { unitTests: merged },
  });
  await prisma.auditEvent.create({
    data: {
      projectId,
      actorUserId: user.id,
      action: "export.unit_tests_suggested",
      summary: `Sugerencias de pruebas unitarias (+${added}, total ${merged.length})`,
    },
  });
  return { unitTests: merged, added };
}

export async function getExportMarkdown(
  user: User,
  projectId: string,
  kind: "specification" | "architecture",
): Promise<{ filename: string; markdown: string }> {
  await assertCanView(projectId, user);
  const bundle = await loadBundle(projectId);
  const gate = buildGate(bundle);

  if (!gate.canExport) {
    throw unprocessable(
      `Descarga bloqueada: el proyecto no es válido. ${gate.blockers[0]?.message ?? ""}`,
    );
  }

  const artifact = bundle.exportArtifact;
  if (!artifact || artifact.status !== "GENERATED") {
    throw unprocessable(
      "Aún no hay exportación GENERATED. Genera los Markdown primero.",
    );
  }

  const slug = bundle.project.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "proyecto";

  if (kind === "specification") {
    if (!artifact.specificationMd.trim()) {
      throw notFound("Specification markdown not found");
    }
    return {
      filename: `${slug}-especificacion.md`,
      markdown: artifact.specificationMd,
    };
  }

  if (!artifact.architectureMd.trim()) {
    throw notFound("Architecture markdown not found");
  }
  return {
    filename: `${slug}-arquitectura.md`,
    markdown: artifact.architectureMd,
  };
}
