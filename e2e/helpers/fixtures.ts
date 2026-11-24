/**
 * Fixtures de proyecto para seed vía API/DB en escenarios autenticados.
 * El happy-path del pipeline (READY → … → export MD) vive en
 * `tests/functional/pipeline-gate.test.ts` sin Claude ni browser.
 */
export const DEMO_PROJECT_NAME = "Ensayo Ideator E2E";

export const DEMO_IDEA =
  "App para que un equipo de 3–8 personas convierta una idea informal en especificación Markdown lista para una IA externa, con roles owner/editor/viewer y export solo si el pipeline es válido.";
