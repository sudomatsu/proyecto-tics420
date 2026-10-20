/** Siguiente etapa del pipeline (slug + etiqueta legible). */
export const PIPELINE_NEXT: Record<
  string,
  { slug: string; label: string } | null
> = {
  definition: { slug: "datamodel", label: "Modelo de datos" },
  datamodel: { slug: "apispec", label: "Especificación API" },
  apispec: { slug: "frontend", label: "Frontend" },
  frontend: { slug: "architecture", label: "Arquitectura" },
  architecture: { slug: "consistency", label: "Consistencia" },
  consistency: { slug: "export", label: "Exportación" },
  export: null,
};

export function nextStepHref(projectId: string, currentSlug: string) {
  const next = PIPELINE_NEXT[currentSlug];
  if (!next) return null;
  return {
    href: `/dashboard/projects/${projectId}/${next.slug}`,
    label: next.label,
  };
}
