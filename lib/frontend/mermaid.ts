import type { FrontendSpecDocument } from "./schema";

export function toMermaidScreenMap(doc: FrontendSpecDocument): string {
  const lines: string[] = ["flowchart TD"];
  const ids = new Set(doc.screens.map((s) => s.id));

  for (const screen of doc.screens) {
    const label = `${escapeLabel(screen.name)}\\n${escapeLabel(screen.route)}`;
    lines.push(`  ${sanitize(screen.id)}["${label}"]`);
  }

  for (const edge of doc.navigations) {
    if (!ids.has(edge.fromScreenId) || !ids.has(edge.toScreenId)) continue;
    lines.push(
      `  ${sanitize(edge.fromScreenId)} -->|${escapeLabel(edge.label)}| ${sanitize(edge.toScreenId)}`,
    );
  }

  return lines.join("\n");
}

function sanitize(id: string) {
  return id.replace(/[^a-zA-Z0-9_]/g, "_");
}

function escapeLabel(label: string) {
  return label.replace(/"/g, "'").replace(/\|/g, "/");
}
