/** Límite para no inflar tokens de input. */
const MAX_MODIFICATIONS = 800;

/**
 * Normaliza texto de correcciones del usuario para el prompt de Claude.
 * Vacío / solo espacios → undefined.
 */
export function normalizeModifications(
  value: unknown,
): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (!trimmed) return undefined;
  if (trimmed.length <= MAX_MODIFICATIONS) return trimmed;
  return `${trimmed.slice(0, MAX_MODIFICATIONS - 1)}…`;
}

/** Bloque estándar que se concatena al final del prompt de usuario. */
export function modificationsPromptBlock(
  modifications: string | undefined,
): string {
  const text = normalizeModifications(modifications);
  if (!text) return "";
  return `

Modificaciones / correcciones del usuario (OBLIGATORIO respetar; priorízalas sobre el resto del contexto):
"""
${text}
"""`;
}
