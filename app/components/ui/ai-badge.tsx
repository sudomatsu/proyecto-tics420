"use client";

import { useEffect, useState } from "react";
import { ClaudeMark } from "./claude-mark";

export function useAiStatus() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const [architectureClaude, setArchitectureClaude] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/ai/status");
        const body = await res.json();
        if (!cancelled) {
          setConfigured(Boolean(body.configured));
          setModel(typeof body.model === "string" ? body.model : null);
          setArchitectureClaude(Boolean(body.architectureClaude));
        }
      } catch {
        if (!cancelled) setConfigured(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { configured, model, architectureClaude };
}

export function AiBadge({ className = "" }: { className?: string }) {
  const { configured, model } = useAiStatus();
  if (configured === null) return null;

  if (configured) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-[#E8D5C8] bg-[#FFF7F3] px-2.5 py-1 text-[11px] font-semibold text-stone-800 ${className}`}
        title={`Claude listo (${model})`}
      >
        <ClaudeMark className="h-3.5 w-3.5" />
        Powered by Claude
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 ${className}`}
      title="Configura ANTHROPIC_API_KEY en .env.local"
    >
      <ClaudeMark className="h-3.5 w-3.5 opacity-50" />
      Claude no configurado
    </span>
  );
}
