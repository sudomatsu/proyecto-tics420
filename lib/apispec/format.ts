/** Pretty-print a bodySchema / requestBody string for the UI. */
export function formatApiBody(raw?: string | null): string | null {
  if (!raw?.trim()) return null;
  const trimmed = raw.trim();

  // Already multi-line JSON-ish
  if (trimmed.includes("\n")) return trimmed;

  // Try JSON.parse after light normalization of unquoted keys / single quotes
  const asJson = trimmed
    .replace(/'/g, '"')
    .replace(/([{,]\s*)([A-Za-z_][\w]*)\s*:/g, '$1"$2":')
    .replace(/\btrue\b/g, "true")
    .replace(/\bfalse\b/g, "false")
    .replace(/\bnull\b/g, "null")
    // type placeholders → quoted examples
    .replace(/:\s*string\b/g, ': "string"')
    .replace(/:\s*number\b/g, ": 0")
    .replace(/:\s*boolean\b/g, ": true")
    .replace(/:\s*uuid\b/g, ': "550e8400-e29b-41d4-a716-446655440000"')
    .replace(/:\s*int\b/g, ": 1")
    .replace(/:\s*object\b/g, ": {}")
    .replace(/\[\s*\]/g, "[]");

  try {
    return JSON.stringify(JSON.parse(asJson), null, 2);
  } catch {
    // Type-hint style: `{ id: uuid; name: text }`
    if (trimmed.startsWith("{") && trimmed.includes(":")) {
      const inner = trimmed.replace(/^\{|\}$/g, "").trim();
      const parts = inner
        .split(/[;,]/)
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length > 0) {
        const lines = parts.map((part) => {
          const [key, ...rest] = part.split(":").map((s) => s.trim());
          const type = rest.join(":") || "string";
          return `  "${key}": <${type}>`;
        });
        return `{\n${lines.join(",\n")}\n}`;
      }
    }
    return trimmed;
  }
}

export function statusTone(status: number): {
  badge: string;
  dot: string;
  label: string;
} {
  if (status >= 200 && status < 300) {
    return {
      badge: "bg-emerald-100 text-emerald-800 ring-emerald-200",
      dot: "bg-emerald-500",
      label: "éxito",
    };
  }
  if (status >= 400 && status < 500) {
    return {
      badge: "bg-amber-100 text-amber-900 ring-amber-200",
      dot: "bg-amber-500",
      label: "error cliente",
    };
  }
  if (status >= 500) {
    return {
      badge: "bg-rose-100 text-rose-800 ring-rose-200",
      dot: "bg-rose-500",
      label: "error servidor",
    };
  }
  return {
    badge: "bg-slate-100 text-slate-700 ring-slate-200",
    dot: "bg-slate-400",
    label: "otro",
  };
}

export function methodTone(method: string): string {
  switch (method) {
    case "GET":
      return "bg-sky-100 text-sky-800";
    case "POST":
      return "bg-emerald-100 text-emerald-800";
    case "PUT":
    case "PATCH":
      return "bg-amber-100 text-amber-900";
    case "DELETE":
      return "bg-rose-100 text-rose-800";
    default:
      return "bg-slate-100 text-slate-700";
  }
}
