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
}) {
  const result = await base.fire({
    icon: "question",
    title: opts.title,
    text: opts.text,
    showCancelButton: true,
    confirmButtonText: opts.confirmText ?? "Confirmar",
    cancelButtonText: "Cancelar",
  });
  return result.isConfirmed;
}
