import type { LucideIcon } from "lucide-react";
import {
  CheckCircle2,
  CircleDashed,
  FilePenLine,
  Lock,
  XCircle,
} from "lucide-react";

const VARIANTS: Record<
  string,
  { className: string; icon: LucideIcon; label?: string }
> = {
  DRAFT: {
    className: "bg-slate-100 text-slate-700",
    icon: FilePenLine,
  },
  READY: {
    className: "bg-teal-100 text-teal-800",
    icon: CheckCircle2,
  },
  APPROVED: {
    className: "bg-emerald-100 text-emerald-800",
    icon: CheckCircle2,
  },
  PASSED: {
    className: "bg-emerald-100 text-emerald-800",
    icon: CheckCircle2,
  },
  FAILED: {
    className: "bg-red-100 text-red-800",
    icon: XCircle,
  },
  LOCKED: {
    className: "bg-amber-100 text-amber-900",
    icon: Lock,
  },
  BLOCKED: {
    className: "bg-amber-100 text-amber-900",
    icon: Lock,
  },
  GENERATED: {
    className: "bg-emerald-100 text-emerald-800",
    icon: CheckCircle2,
  },
  EMPTY: {
    className: "bg-slate-100 text-slate-600",
    icon: CircleDashed,
  },
};

export function StatusBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const variant = VARIANTS[status] ?? VARIANTS.EMPTY;
  const Icon = variant.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold tracking-wide ${variant.className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
      {label ?? status}
    </span>
  );
}
