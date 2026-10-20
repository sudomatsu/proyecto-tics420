"use client";

type Props = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Placeholder concreto por etapa. */
  placeholder?: string;
  className?: string;
};

/**
 * Campo opcional de correcciones que se envían al prompt de Claude.
 */
export function ClaudeModifications({
  value,
  onChange,
  disabled,
  placeholder = "Ej: quita X, agrega Y, cambia el tono a más formal…",
  className = "",
}: Props) {
  return (
    <label className={`block ${className}`}>
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        Correcciones para Claude{" "}
        <span className="font-normal normal-case text-slate-400">
          (opcional)
        </span>
      </span>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        rows={2}
        maxLength={800}
        placeholder={placeholder}
        className="ui-focus mt-1.5 w-full rounded-xl border border-teal-200/80 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 disabled:opacity-60"
      />
      <span className="mt-1 block text-[11px] text-slate-400">
        Se incluyen en el prompt como modificaciones prioritarias.{" "}
        {value.trim().length > 0 ? `${value.trim().length}/800` : ""}
      </span>
    </label>
  );
}
