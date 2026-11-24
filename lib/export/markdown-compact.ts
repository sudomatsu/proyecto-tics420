/** Caps for exported Markdown: precise, not endless. */
const MAX_PARA = 480;
const MAX_LIST = 12;
const MAX_ATTRS = 16;
const MAX_ENDPOINTS = 24;
const MAX_SCREENS = 14;
const MAX_MATRIX = 40;

export function clipText(value: string, max = MAX_PARA) {
  const t = value.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

export function clipList(items: string[], max = MAX_LIST) {
  const cleaned = items.map((i) => clipText(i, 160)).filter(Boolean);
  if (cleaned.length <= max) return cleaned;
  return [
    ...cleaned.slice(0, max),
    `… (+${cleaned.length - max} ítems omitidos en export; ver etapa origen)`,
  ];
}

export function takeEntities<T>(items: T[], max = 10): T[] {
  return items.slice(0, max);
}

export function takeEndpoints<T>(items: T[], max = MAX_ENDPOINTS): T[] {
  return items.slice(0, max);
}

export function takeScreens<T>(items: T[], max = MAX_SCREENS): T[] {
  return items.slice(0, max);
}

export function takeMatrix<T>(items: T[], max = MAX_MATRIX): T[] {
  return items.slice(0, max);
}

export function takeAttrs<T>(items: T[], max = MAX_ATTRS): T[] {
  return items.slice(0, max);
}
