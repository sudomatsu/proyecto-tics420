export const UNIT_TEST_FOCUSES = ["api", "domain", "auth", "ui"] as const;
export type UnitTestFocus = (typeof UNIT_TEST_FOCUSES)[number];

export const UNIT_TEST_SOURCES = ["suggested", "manual"] as const;
export type UnitTestSource = (typeof UNIT_TEST_SOURCES)[number];

export type UnitTestCase = {
  id: string;
  title: string;
  description: string;
  focus: UnitTestFocus;
  source: UnitTestSource;
};

export function isUnitTestFocus(value: string): value is UnitTestFocus {
  return (UNIT_TEST_FOCUSES as readonly string[]).includes(value);
}

export function parseUnitTests(value: unknown): UnitTestCase[] {
  if (!Array.isArray(value)) return [];
  const out: UnitTestCase[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    const id = typeof row.id === "string" ? row.id.trim() : "";
    const title = typeof row.title === "string" ? row.title.trim() : "";
    const description =
      typeof row.description === "string" ? row.description.trim() : "";
    const focus =
      typeof row.focus === "string" && isUnitTestFocus(row.focus)
        ? row.focus
        : null;
    const source =
      row.source === "manual" || row.source === "suggested"
        ? row.source
        : "manual";
    if (!id || !title || !description || !focus) continue;
    out.push({ id, title, description, focus, source });
  }
  return out;
}

export function normalizeUnitTestInput(
  items: unknown,
  sourceDefault: UnitTestSource = "manual",
): UnitTestCase[] {
  if (!Array.isArray(items)) return [];
  const out: UnitTestCase[] = [];
  for (const raw of items) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    const title = typeof row.title === "string" ? row.title.trim() : "";
    const description =
      typeof row.description === "string" ? row.description.trim() : "";
    const focus =
      typeof row.focus === "string" && isUnitTestFocus(row.focus)
        ? row.focus
        : null;
    if (!title || !description || !focus) continue;
    const id =
      typeof row.id === "string" && row.id.trim()
        ? row.id.trim()
        : `ut_${crypto.randomUUID().slice(0, 12)}`;
    const source =
      row.source === "manual" || row.source === "suggested"
        ? row.source
        : sourceDefault;
    out.push({
      id,
      title: title.slice(0, 120),
      description: description.slice(0, 480),
      focus,
      source,
    });
  }
  return out;
}

export function mergeUnitTests(
  existing: UnitTestCase[],
  incoming: UnitTestCase[],
): UnitTestCase[] {
  const byTitle = new Map(
    existing.map((t) => [t.title.toLowerCase(), t] as const),
  );
  for (const next of incoming) {
    const key = next.title.toLowerCase();
    if (byTitle.has(key)) continue;
    byTitle.set(key, next);
  }
  return [...byTitle.values()];
}
