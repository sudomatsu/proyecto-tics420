export const CONSISTENCY_STAGES = [
  "definition",
  "datamodel",
  "apispec",
  "frontend",
  "architecture",
] as const;

export type ConsistencyStage = (typeof CONSISTENCY_STAGES)[number];

export type FindingSeverity = "BLOCKING" | "WARNING";

export type FindingStatus = "OPEN" | "RESOLVED";

export type ConsistencyFinding = {
  id: string;
  code: string;
  severity: FindingSeverity;
  status: FindingStatus;
  stages: ConsistencyStage[];
  title: string;
  detail: string;
  resolution?: string;
};

export type ConsistencyDocument = {
  summary: string;
  findings: ConsistencyFinding[];
};

export function openBlockingCount(findings: ConsistencyFinding[]) {
  return findings.filter(
    (f) => f.status === "OPEN" && f.severity === "BLOCKING",
  ).length;
}

export function deriveConsistencyStatus(
  findings: ConsistencyFinding[],
): "BLOCKED" | "PASSED" {
  return openBlockingCount(findings) > 0 ? "BLOCKED" : "PASSED";
}
