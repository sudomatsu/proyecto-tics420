type Size = "sm" | "md" | "lg";

const SIZES: Record<Size, string> = {
  sm: "h-8 w-8",
  md: "h-9 w-9",
  lg: "h-12 w-12",
};

/**
 * Marca Ideator: idea (punto) → especificación (líneas), en teal.
 */
export function IdeatorLogo({
  size = "md",
  className = "",
  withWordmark = false,
}: {
  size?: Size;
  className?: string;
  withWordmark?: boolean;
}) {
  const mark = (
    <svg
      viewBox="0 0 40 40"
      className={`${SIZES[size]} shrink-0 ${withWordmark ? "" : className}`}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden={withWordmark ? true : undefined}
      role={withWordmark ? undefined : "img"}
    >
      {!withWordmark ? <title>Ideator</title> : null}
      <defs>
        <linearGradient id="ideator-bg" x1="8" y1="4" x2="34" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0D9488" />
          <stop offset="1" stopColor="#0F766E" />
        </linearGradient>
        <linearGradient id="ideator-shine" x1="10" y1="6" x2="22" y2="20" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill="url(#ideator-bg)" />
      <rect width="40" height="40" rx="12" fill="url(#ideator-shine)" />
      {/* Idea spark */}
      <circle cx="14" cy="14" r="3.2" fill="#CCFBF1" />
      <path
        d="M14 8.2v1.6M14 18.2v1.6M8.2 14H9.8M18.2 14h1.6M9.7 9.7l1.1 1.1M17.2 17.2l1.1 1.1M17.2 9.7l-1.1 1.1M9.7 17.2l1.1-1.1"
        stroke="#99F6E4"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Spec lines */}
      <rect x="20.5" y="20" width="11" height="2.2" rx="1.1" fill="#F0FDFA" opacity="0.95" />
      <rect x="20.5" y="24.5" width="8.5" height="2.2" rx="1.1" fill="#CCFBF1" opacity="0.9" />
      <rect x="20.5" y="29" width="10" height="2.2" rx="1.1" fill="#99F6E4" opacity="0.85" />
      {/* Connector idea → spec */}
      <path
        d="M16.5 16.5c2.2 1.4 3.2 3.2 3.5 5"
        fill="none"
        stroke="#5EEAD4"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );

  if (!withWordmark) return mark;

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      {mark}
      <span className="font-display text-xl font-semibold tracking-tight text-slate-900">
        Ideator
      </span>
    </span>
  );
}
