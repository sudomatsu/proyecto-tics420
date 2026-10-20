import type { ArchitectureSpecDocument } from "./schema";

export function toMermaidComponents(doc: ArchitectureSpecDocument): string {
  const lines: string[] = ["flowchart LR"];
  for (const component of doc.stack.components) {
    lines.push(
      `  ${sanitize(component.id)}["${escapeLabel(component.name)}"]`,
    );
  }

  const ids = doc.stack.components.map((c) => c.id);
  const client = ids.find((id) => id === "cmp_client");
  const app = ids.find((id) => id === "cmp_app" || id === "cmp_gateway");
  const db = ids.find((id) => id === "cmp_db");
  const redis = ids.find((id) => id === "cmp_redis");
  const gateway = ids.find((id) => id === "cmp_gateway");

  if (client && gateway) {
    lines.push(`  ${sanitize(client)} --> ${sanitize(gateway)}`);
    if (app && app !== gateway) {
      lines.push(`  ${sanitize(gateway)} --> ${sanitize(app)}`);
    }
  } else if (client && app) {
    lines.push(`  ${sanitize(client)} -->|HTTPS| ${sanitize(app)}`);
  }
  if (app && db) {
    lines.push(`  ${sanitize(app)} --> ${sanitize(db)}`);
  }
  if (app && redis) {
    lines.push(`  ${sanitize(app)} --> ${sanitize(redis)}`);
  }

  return lines.join("\n");
}

function sanitize(id: string) {
  return id.replace(/[^a-zA-Z0-9_]/g, "_");
}

function escapeLabel(label: string) {
  return label.replace(/"/g, "'");
}
