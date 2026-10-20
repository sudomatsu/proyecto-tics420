import Swal from "sweetalert2";

const base = Swal.mixin({
  buttonsStyling: false,
  customClass: {
    popup: "rounded-2xl font-sans",
    title: "text-lg font-semibold text-zinc-900",
    htmlContainer: "text-sm text-zinc-600",
    confirmButton:
      "rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-600",
    cancelButton:
      "ml-2 rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-100",
  },
});

export function toastSuccess(title: string) {
  return base.fire({
    toast: true,
    position: "top-end",
    icon: "success",
    title,
    showConfirmButton: false,
    timer: 2200,
    timerProgressBar: true,
  });
}

export function toastError(title: string) {
  return base.fire({
    toast: true,
    position: "top-end",
    icon: "error",
    title,
    showConfirmButton: false,
    timer: 3200,
    timerProgressBar: true,
  });
}

export function alertError(title: string, text?: string) {
  return base.fire({
    icon: "error",
    title,
    text,
    confirmButtonText: "Entendido",
  });
}

export function alertSuccess(title: string, text?: string) {
  return base.fire({
    icon: "success",
    title,
    text,
    confirmButtonText: "Listo",
  });
}

export async function confirmAction(opts: {
  title: string;
  text?: string;
  confirmText?: string;
  cancelText?: string;
}) {
  const result = await base.fire({
    icon: "question",
    title: opts.title,
    text: opts.text,
    showCancelButton: true,
    confirmButtonText: opts.confirmText ?? "Confirmar",
    cancelButtonText: opts.cancelText ?? "Cancelar",
  });
  return result.isConfirmed;
}

/**
 * Tras aprobar / marcar lista: pregunta si ir al siguiente paso del pipeline.
 */
export async function confirmGoToNextStep(opts: {
  /** Ej. "Modelo de datos", "API", "Frontend" */
  nextStepLabel: string;
  /** Ej. "Definición marcada como lista" */
  title?: string;
}) {
  const next = opts.nextStepLabel;
  const result = await base.fire({
    icon: "success",
    title: opts.title ?? "Etapa completada",
    text: `¿Quieres continuar al siguiente paso (${next})?`,
    showCancelButton: true,
    confirmButtonText: `Sí, ir a ${next}`,
    cancelButtonText: "Quedarme aquí",
  });
  return result.isConfirmed;
}

/** Ref-count: nav + página pueden cargar en paralelo sin cerrar el modal antes de tiempo. */
let loadingDepth = 0;

function clearLoadingTimer() {
  const popup = Swal.getPopup() as
    | (HTMLElement & { __loadingTimer?: number })
    | null;
  if (popup?.__loadingTimer) {
    window.clearInterval(popup.__loadingTimer);
    popup.__loadingTimer = undefined;
  }
}

function openLoadingModal(opts: { title: string; text?: string }) {
  const baseText = opts.text ?? "Esto puede tardar unos segundos…";
  void base.fire({
    title: opts.title,
    html: `<p class="swal-loading-text">${baseText}</p><p class="mt-2 text-xs text-zinc-400">0s</p>`,
    allowOutsideClick: false,
    allowEscapeKey: false,
    showConfirmButton: false,
    didOpen: () => {
      // Por encima de modales de la app (p. ej. preview de mockup en z-1200).
      const swalRoot = document.querySelector(".swal2-container");
      if (swalRoot instanceof HTMLElement) {
        swalRoot.style.zIndex = "2000";
      }
      Swal.showLoading();
      const started = Date.now();
      const timer = window.setInterval(() => {
        const secs = Math.floor((Date.now() - started) / 1000);
        const container = Swal.getHtmlContainer();
        if (!container) {
          window.clearInterval(timer);
          return;
        }
        container.innerHTML = `<p class="swal-loading-text">${baseText}</p><p class="mt-2 text-xs text-zinc-400">${secs}s · no cierres esta ventana</p>`;
      }, 500);
      const popup = Swal.getPopup();
      if (popup) {
        (popup as HTMLElement & { __loadingTimer?: number }).__loadingTimer =
          timer;
      }
    },
    willClose: () => {
      clearLoadingTimer();
    },
  });
}

/** Bloquea la UI con spinner (soporta cargas anidadas / en paralelo). */
export function showLoading(opts: { title: string; text?: string }) {
  loadingDepth += 1;
  if (loadingDepth === 1) {
    openLoadingModal(opts);
    return;
  }
  if (Swal.isVisible()) {
    const baseText = opts.text ?? "Esto puede tardar unos segundos…";
    Swal.update({
      title: opts.title,
      html: `<p class="swal-loading-text">${baseText}</p>`,
    });
    Swal.showLoading();
  }
}

export function closeLoading() {
  loadingDepth = Math.max(0, loadingDepth - 1);
  if (loadingDepth === 0 && Swal.isVisible()) {
    clearLoadingTimer();
    Swal.close();
  }
}

/**
 * Muestra un modal de carga bloqueante, ejecuta `work` y cierra el modal.
 * Los errores se propagan para que el caller muestre toast/alert.
 */
export async function withLoading<T>(
  opts: { title: string; text?: string },
  work: () => Promise<T>,
): Promise<T> {
  showLoading(opts);
  // Deja que el modal pinte antes de bloquear el hilo con fetch.
  await new Promise((r) => window.setTimeout(r, 30));
  try {
    return await work();
  } finally {
    closeLoading();
  }
}
