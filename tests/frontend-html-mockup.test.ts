import { describe, expect, it } from "vitest";
import {
  extractHtmlDocument,
  renderMockupHtml,
  sanitizeHtmlPreview,
} from "@/lib/frontend/html-mockup";

describe("html-mockup", () => {
  it("renderiza un documento HTML a partir del layout", () => {
    const html = renderMockupHtml(
      {
        screenId: "s1",
        title: "Login",
        layout: [
          {
            id: "b1",
            type: "form",
            label: "Acceso",
            contents: ["Email", "CTA Entrar"],
          },
        ],
        states: [{ id: "default", name: "Default", description: "ok" }],
      },
      {
        id: "s1",
        name: "Login",
        route: "/sign-in",
        kind: "auth",
        purpose: "auth",
        mvpSource: "MVP",
        rolesAllowed: ["guest"],
        relatedEntityIds: [],
      },
    );
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("Login");
    expect(html).toContain("/sign-in");
    expect(html).toContain("Email");
  });

  it("extrae HTML de fences y limpia scripts", () => {
    const raw = "```html\n<html><body>ok<script>alert(1)</script></body></html>\n```";
    const html = extractHtmlDocument(raw);
    expect(html).toContain("<html>");
    expect(html).not.toContain("<script>");
  });

  it("sanitizeHtmlPreview quita handlers", () => {
    const dirty = `<div onclick="alert(1)">x</div>`;
    expect(sanitizeHtmlPreview(dirty)).not.toContain("onclick");
  });
});
