import type { ScreenMockup, UiScreen } from "./schema";

function esc(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function blockHtml(type: string, label: string, contents: string[]) {
  const items = contents.map((c) => `<li>${esc(c)}</li>`).join("");
  switch (type) {
    case "header":
      return `<header class="header"><div class="brand">${esc(label)}</div><div class="header-meta">${contents.map((c) => `<span>${esc(c)}</span>`).join("")}</div></header>`;
    case "nav":
      return `<nav class="nav">${contents.map((c) => `<a href="#">${esc(c)}</a>`).join("")}</nav>`;
    case "form":
      return `<section class="card form"><h2>${esc(label)}</h2>${contents
        .map((c) => {
          const isCta = /cta|enviar|guardar|iniciar|crear|continuar|buscar/i.test(
            c,
          );
          if (isCta) {
            return `<button type="button" class="btn">${esc(c.replace(/^CTA\s*/i, ""))}</button>`;
          }
          return `<label class="field"><span>${esc(c)}</span><input disabled placeholder="${esc(c)}" /></label>`;
        })
        .join("")}</section>`;
    case "list":
      return `<section class="card"><h2>${esc(label)}</h2><ul class="list">${items || "<li class='muted'>Sin ítems</li>"}</ul></section>`;
    case "actions":
      return `<div class="actions">${contents.map((c) => `<button type="button" class="btn secondary">${esc(c)}</button>`).join("")}</div>`;
    case "status":
      return `<aside class="status"><strong>${esc(label)}</strong><ul>${items}</ul></aside>`;
    default:
      return `<section class="card"><h2>${esc(label)}</h2><ul class="list">${items}</ul></section>`;
  }
}

/**
 * Deterministic wireframe HTML from layout blocks (no Claude).
 * Safe for iframe srcdoc; no scripts.
 */
export function renderMockupHtml(
  mockup: ScreenMockup,
  screen?: UiScreen | null,
): string {
  const title = esc(mockup.title || screen?.name || "Mockup");
  const route = esc(screen?.route ?? "");
  const kind = esc(screen?.kind ?? "");
  const body = mockup.layout
    .map((block) => blockHtml(block.type, block.label, block.contents))
    .join("\n");

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<style>
  :root {
    --bg: #f4f7f8;
    --panel: #ffffff;
    --ink: #0f172a;
    --muted: #64748b;
    --line: #e2e8f0;
    --accent: #0f766e;
    --accent-soft: #ccfbf1;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Segoe UI", system-ui, sans-serif;
    background:
      radial-gradient(circle at 10% 0%, #dbeafe 0%, transparent 40%),
      radial-gradient(circle at 90% 10%, #ccfbf1 0%, transparent 35%),
      var(--bg);
    color: var(--ink);
  }
  .shell { max-width: 920px; margin: 0 auto; padding: 20px 16px 40px; }
  .chrome {
    display: flex; align-items: center; gap: 8px;
    margin-bottom: 14px; color: var(--muted); font-size: 12px;
  }
  .dot { width: 8px; height: 8px; border-radius: 999px; background: #94a3b8; }
  .dot.g { background: #34d399; } .dot.y { background: #fbbf24; } .dot.r { background: #f87171; }
  .frame {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 18px;
    overflow: hidden;
    box-shadow: 0 12px 40px rgba(15, 23, 42, 0.08);
  }
  .header {
    display: flex; justify-content: space-between; align-items: center;
    gap: 12px; padding: 16px 18px; border-bottom: 1px solid var(--line);
    background: linear-gradient(180deg, #f8fafc, #fff);
  }
  .brand { font-weight: 700; font-size: 15px; }
  .header-meta { display: flex; gap: 10px; flex-wrap: wrap; color: var(--muted); font-size: 12px; }
  .nav {
    display: flex; gap: 8px; flex-wrap: wrap; padding: 10px 16px;
    border-bottom: 1px solid var(--line); background: #f8fafc;
  }
  .nav a {
    text-decoration: none; color: var(--ink); font-size: 12px; font-weight: 600;
    padding: 6px 10px; border-radius: 999px; background: #e2e8f0;
  }
  .card { padding: 16px 18px; border-bottom: 1px solid var(--line); }
  .card h2 { margin: 0 0 12px; font-size: 14px; }
  .field { display: grid; gap: 6px; margin-bottom: 10px; font-size: 12px; color: var(--muted); }
  .field input {
    border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px;
    background: #f8fafc; color: var(--ink);
  }
  .btn {
    border: 0; border-radius: 10px; padding: 10px 14px; font-weight: 700;
    background: var(--accent); color: white; cursor: default; margin-right: 8px; margin-top: 4px;
  }
  .btn.secondary { background: #e2e8f0; color: var(--ink); }
  .actions { padding: 14px 18px; display: flex; flex-wrap: wrap; gap: 8px; }
  .list { margin: 0; padding-left: 18px; color: var(--ink); font-size: 13px; }
  .list li { margin: 6px 0; }
  .status {
    margin: 14px 18px 18px; padding: 12px 14px; border-radius: 12px;
    background: var(--accent-soft); border: 1px solid #99f6e4; font-size: 12px;
  }
  .status ul { margin: 8px 0 0; padding-left: 16px; }
  .muted { color: var(--muted); }
  .badge {
    display: inline-block; margin-left: 8px; padding: 2px 8px; border-radius: 999px;
    background: #e0f2fe; color: #075985; font-size: 11px; font-weight: 700;
  }
</style>
</head>
<body>
  <div class="shell">
    <div class="chrome">
      <span class="dot r"></span><span class="dot y"></span><span class="dot g"></span>
      <span>${title}${route ? ` · ${route}` : ""}${kind ? ` <span class="badge">${kind}</span>` : ""}</span>
    </div>
    <div class="frame">
      ${body}
    </div>
  </div>
</body>
</html>`;
}

export function sanitizeHtmlPreview(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+\s*=\s*(['"])[\s\S]*?\1/gi, "")
    .replace(/javascript:/gi, "")
    .trim();
}

/** Extract HTML from Claude output (raw or fenced). */
export function extractHtmlDocument(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:html)?\s*([\s\S]*?)```/i);
  const candidate = (fenced?.[1] ?? trimmed).trim();
  const start = candidate.search(/<!DOCTYPE html>|<html[\s>]/i);
  let html = start >= 0 ? candidate.slice(start) : candidate;
  html = sanitizeHtmlPreview(html);
  // If Claude returned a fragment, wrap it so the iframe can render it.
  if (html && !/<html[\s>]/i.test(html)) {
    html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><style>body{margin:0;font-family:system-ui,sans-serif;background:#f8fafc;color:#0f172a;padding:16px}</style></head><body>${html}</body></html>`;
  }
  return html;
}

export function ensureMockupHtmlPreviews(
  mockups: ScreenMockup[],
  screens: UiScreen[],
): ScreenMockup[] {
  const byId = new Map(screens.map((s) => [s.id, s]));
  return mockups.map((mockup) => {
    if (mockup.htmlPreview?.includes("<")) return mockup;
    return {
      ...mockup,
      htmlPreview: renderMockupHtml(mockup, byId.get(mockup.screenId)),
    };
  });
}
