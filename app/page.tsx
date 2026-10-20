import {
  ArrowRight,
  Boxes,
  CheckCheck,
  Database,
  FileDown,
  LayoutTemplate,
  Network,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { Suspense } from "react";
import { HomeAuthCtas } from "./components/HomeAuthCtas";
import { HomeHeroVisual } from "./components/home-hero-visual";
import { IdeatorLogo } from "./components/ui/ideator-logo";
import { PoweredByClaude } from "./components/ui/powered-by-claude";

const STEPS: {
  step: number;
  title: string;
  text: string;
  icon: LucideIcon;
}[] = [
  {
    step: 1,
    title: "Definición",
    text: "Idea, MVP y preguntas bloqueantes.",
    icon: Sparkles,
  },
  {
    step: 2,
    title: "Datos",
    text: "Modelo físico, claves y relaciones.",
    icon: Database,
  },
  {
    step: 3,
    title: "API",
    text: "Endpoints, contratos y auth.",
    icon: Network,
  },
  {
    step: 4,
    title: "Frontend",
    text: "Pantallas, mockups y roles.",
    icon: LayoutTemplate,
  },
  {
    step: 5,
    title: "Arquitectura",
    text: "Stack, Docker y seguridad.",
    icon: Boxes,
  },
  {
    step: 6,
    title: "Consistencia",
    text: "Contradicciones y validación.",
    icon: CheckCheck,
  },
  {
    step: 7,
    title: "Export",
    text: "Markdown listo para construir.",
    icon: FileDown,
  },
];

export default function Home() {
  return (
    <div className="relative flex flex-1 flex-col">
      {/* —— Hero: una sola composición —— */}
      <section className="relative isolate min-h-[calc(100dvh-4.25rem)] overflow-hidden">
        <div className="home-hero-bg pointer-events-none absolute inset-0" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.4]"
          style={{
            backgroundImage:
              "radial-gradient(rgba(15,118,110,0.12) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
            maskImage:
              "radial-gradient(ellipse 70% 60% at 50% 40%, black, transparent)",
          }}
        />

        <div className="relative mx-auto grid min-h-[calc(100dvh-4.25rem)] w-full max-w-7xl items-center gap-10 px-6 py-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-8 lg:py-0">
          <div className="animate-hero-rise max-w-xl">
            <div className="flex items-center gap-3 sm:gap-4">
              <IdeatorLogo size="lg" />
              <p className="font-display text-5xl font-semibold tracking-tight text-teal-800 sm:text-6xl lg:text-7xl">
                Ideator
              </p>
            </div>

            <h1 className="animate-hero-rise mt-7 font-display text-3xl font-semibold leading-[1.15] tracking-tight text-slate-900 sm:text-4xl lg:text-[2.75rem]"
              style={{ animationDelay: "0.08s" }}
            >
              De una idea informal a una especificación lista para construir.
            </h1>

            <p
              className="animate-hero-rise mt-5 max-w-md text-base leading-7 text-slate-600 sm:text-lg"
              style={{ animationDelay: "0.16s" }}
            >
              Pipeline guiado con Claude: definición, datos, API, UI,
              arquitectura y export Markdown.
            </p>

            <div
              className="animate-hero-rise mt-9"
              style={{ animationDelay: "0.24s" }}
            >
              <Suspense
                fallback={
                  <div className="h-12 w-44 animate-pulse rounded-xl bg-teal-100" />
                }
              >
                <HomeAuthCtas />
              </Suspense>
            </div>
          </div>

          <div
            className="animate-hero-rise relative -mx-6 min-h-[340px] sm:mx-0 lg:min-h-[560px] lg:self-stretch"
            style={{ animationDelay: "0.14s" }}
          >
            <div className="absolute inset-0 lg:inset-y-8 lg:right-0 lg:left-4">
              <div className="h-full overflow-hidden rounded-none sm:rounded-3xl lg:rounded-[2rem] lg:shadow-[0_40px_80px_-20px_rgba(15,118,110,0.35)]">
                <HomeHeroVisual />
              </div>
            </div>
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#f3f8f7] to-transparent" />
      </section>

      {/* —— Pipeline —— */}
      <section className="relative mx-auto w-full max-w-7xl px-6 pb-20 pt-4">
        <div className="animate-fade-up mb-10 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-700">
            Pipeline
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900">
            Siete etapas, un solo hilo
          </h2>
          <p className="mt-3 text-base leading-7 text-slate-600">
            Cada etapa desbloquea la siguiente hasta un export coherente.
          </p>
        </div>

        <ol className="animate-stagger relative grid gap-0 sm:grid-cols-2 lg:grid-cols-7">
          <div
            className="home-pipeline-line pointer-events-none absolute left-0 right-0 top-7 hidden h-px bg-gradient-to-r from-teal-200 via-cyan-200 to-teal-300 lg:block"
            aria-hidden
          />
          {STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <li
                key={item.step}
                className="group relative flex flex-col gap-3 border-t border-teal-100/80 py-6 sm:border-t-0 sm:px-2 lg:pt-0"
              >
                <div className="relative z-[1] flex h-14 w-14 items-center justify-center rounded-2xl bg-white ring-1 ring-teal-100 transition duration-300 group-hover:-translate-y-1 group-hover:ring-teal-300">
                  <Icon
                    className="h-5 w-5 text-teal-700 transition duration-300 group-hover:scale-110"
                    aria-hidden
                  />
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-md bg-teal-700 px-1 text-[10px] font-bold text-white">
                    {item.step}
                  </span>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">{item.title}</p>
                  <p className="mt-1 text-sm leading-5 text-slate-600">
                    {item.text}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>

        <div className="animate-fade-up mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-teal-100 pt-8">
          <p className="flex items-center gap-2 text-sm text-slate-600">
            <ArrowRight className="h-4 w-4 text-teal-600" aria-hidden />
            Clerk · Postgres · Anthropic Claude
          </p>
          <PoweredByClaude size="md" />
        </div>
      </section>
    </div>
  );
}
