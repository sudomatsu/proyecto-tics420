"use client";

import { ClaudeMark } from "./claude-mark";
import { useAiStatus } from "./ai-badge";

type Size = "sm" | "md";

/**
 * Badge de marca «Powered by Claude» con el logo oficial de Anthropic/Claude.
 */
export function PoweredByClaude({
  size = "sm",
  className = "",
  showStatus = true,
}: {
  size?: Size;
  className?: string;
  showStatus?: boolean;
}) {
  const { configured, model } = useAiStatus();

  const sizing =
    size === "md"
      ? "gap-2 rounded-full px-3.5 py-1.5 text-xs"
      : "gap-1.5 rounded-full px-2.5 py-1 text-[11px]";

  const iconSize = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";

  return (
    <span
      className={`group inline-flex items-center border border-[#E8D5C8] bg-gradient-to-r from-[#FFF7F3] via-[#FFFBF8] to-[#F8F4F1] font-semibold tracking-wide text-stone-800 shadow-sm transition hover:border-[#D97757]/60 hover:shadow ${sizing} ${className}`}
      title={
        configured
          ? `Asistido por Claude${model ? ` (${model})` : ""}`
          : "Powered by Claude — configura ANTHROPIC_API_KEY para activarlo"
      }
    >
      <span className="relative flex items-center justify-center">
        <ClaudeMark className={iconSize} />
        {showStatus && configured ? (
          <span
            className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-white bg-emerald-500"
            aria-hidden
          />
        ) : null}
      </span>
      <span className="leading-none">
        <span className="font-medium text-stone-500">Powered by </span>
        <span className="font-bold text-[#D97757]">Claude</span>
      </span>
    </span>
  );
}
