export type ExportGateStage =
  | "definition"
  | "datamodel"
  | "apispec"
  | "frontend"
  | "architecture"
  | "consistency";

export type ExportGateBlocker = {
  stage: ExportGateStage;
  href: string;
  message: string;
};

export type ExportGateInput = {
  projectId: string;
  definitionStatus: string | null;
  dataModelStatus: string | null;
  apiSpecStatus: string | null;
  frontendStatus: string | null;
  architectureStatus: string | null;
  consistencyStatus: string | null;
  openBlockingFindings: number;
  openDefinitionBlockers: number;
};

export type ExportGateResult = {
  canExport: boolean;
  blockers: ExportGateBlocker[];
};

export function evaluateExportGate(input: ExportGateInput): ExportGateResult {
  const blockers: ExportGateBlocker[] = [];
  const base = `/dashboard/projects/${input.projectId}`;

  if (input.definitionStatus !== "READY") {
    blockers.push({
      stage: "definition",
      href: `${base}/definition`,
      message: `Definición debe estar READY (actual: ${input.definitionStatus ?? "sin definición"})`,
    });
  }
  if (input.openDefinitionBlockers > 0) {
    blockers.push({
      stage: "definition",
      href: `${base}/definition`,
      message: `Hay ${input.openDefinitionBlockers} pregunta(s) bloqueante(s) abiertas`,
    });
  }
  if (input.dataModelStatus !== "APPROVED") {
    blockers.push({
      stage: "datamodel",
      href: `${base}/datamodel`,
      message: `Modelo de datos debe estar APPROVED (actual: ${input.dataModelStatus ?? "sin modelo"})`,
    });
  }
  if (input.apiSpecStatus !== "APPROVED") {
    blockers.push({
      stage: "apispec",
      href: `${base}/apispec`,
      message: `API debe estar APPROVED (actual: ${input.apiSpecStatus ?? "sin API"})`,
    });
  }
  if (input.frontendStatus !== "APPROVED") {
    blockers.push({
      stage: "frontend",
      href: `${base}/frontend`,
      message: `Frontend debe estar APPROVED (actual: ${input.frontendStatus ?? "sin frontend"})`,
    });
  }
  if (input.architectureStatus !== "APPROVED") {
    blockers.push({
      stage: "architecture",
      href: `${base}/architecture`,
      message: `Arquitectura debe estar APPROVED (actual: ${input.architectureStatus ?? "sin arquitectura"})`,
    });
  }
  if (input.consistencyStatus !== "PASSED") {
    blockers.push({
      stage: "consistency",
      href: `${base}/consistency`,
      message: `Consistencia debe estar PASSED (actual: ${input.consistencyStatus ?? "sin informe"})`,
    });
  }
  if (input.openBlockingFindings > 0) {
    blockers.push({
      stage: "consistency",
      href: `${base}/consistency`,
      message: `Hay ${input.openBlockingFindings} hallazgo(s) BLOCKING abierto(s)`,
    });
  }

  // Deduplicate by message
  const seen = new Set<string>();
  const unique = blockers.filter((b) => {
    const key = `${b.stage}:${b.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return {
    canExport: unique.length === 0,
    blockers: unique,
  };
}
