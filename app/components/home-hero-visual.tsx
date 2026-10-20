/**
 * Plano visual del hero: idea informal → spec estructurada.
 * Full-bleed composition (no cards flotantes ni badges).
 */
export function HomeHeroVisual() {
  return (
    <div
      className="home-hero-visual relative isolate h-full min-h-[320px] w-full overflow-hidden lg:min-h-[520px]"
      aria-hidden
    >
      {/* Atmosphere */}
      <div className="absolute inset-0 bg-gradient-to-br from-teal-800 via-teal-700 to-cyan-900" />
      <div className="home-hero-mesh absolute inset-0 opacity-70" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(204,251,241,0.22),transparent_45%),radial-gradient(circle_at_80%_70%,rgba(56,189,248,0.18),transparent_40%)]" />

      {/* Soft grid */}
      <div
        className="absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.35) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      {/* Floating idea scrap */}
      <div className="home-float-a absolute left-[8%] top-[14%] w-[42%] max-w-[220px] rotate-[-6deg] rounded-lg border border-white/20 bg-white/95 p-4 text-slate-800 shadow-[0_20px_50px_rgba(0,0,0,0.25)]">
        <p className="font-display text-[11px] font-semibold uppercase tracking-[0.16em] text-teal-700">
          Idea
        </p>
        <p className="mt-2 text-sm leading-snug text-slate-700">
          “Una app para convertir brainstorms en specs…”
        </p>
        <div className="mt-3 flex gap-1.5">
          <span className="h-1.5 w-10 rounded-sm bg-amber-300/90" />
          <span className="h-1.5 w-16 rounded-sm bg-slate-200" />
        </div>
      </div>

      {/* Spec document */}
      <div className="home-float-b absolute bottom-[10%] right-[6%] w-[58%] max-w-[300px] rotate-[3deg] rounded-xl border border-teal-200/40 bg-white p-4 shadow-[0_24px_60px_rgba(0,0,0,0.28)]">
        <div className="mb-3 flex items-center justify-between">
          <p className="font-display text-sm font-semibold text-slate-900">
            Spec · MVP
          </p>
          <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
            Ready
          </span>
        </div>
        <ul className="space-y-2">
          {["Problema y usuarios", "Modelo de datos", "API + pantallas", "Export Markdown"].map(
            (line, i) => (
              <li key={line} className="flex items-center gap-2">
                <span
                  className="flex h-5 w-5 items-center justify-center rounded-md bg-teal-50 text-[10px] font-bold text-teal-800"
                >
                  {i + 1}
                </span>
                <span className="h-2 flex-1 rounded-sm bg-slate-100">
                  <span
                    className="block h-2 rounded-sm bg-teal-200/80"
                    style={{ width: `${88 - i * 12}%` }}
                  />
                </span>
              </li>
            ),
          )}
        </ul>
      </div>

      {/* Flow arc */}
      <svg
        className="home-draw-arc pointer-events-none absolute inset-[12%] opacity-80"
        viewBox="0 0 400 300"
        fill="none"
      >
        <path
          d="M90 80 C160 90, 220 140, 290 200"
          stroke="rgba(204,251,241,0.65)"
          strokeWidth="2"
          strokeDasharray="6 8"
          strokeLinecap="round"
        />
        <circle cx="290" cy="200" r="5" fill="#CCFBF1" />
      </svg>
    </div>
  );
}
