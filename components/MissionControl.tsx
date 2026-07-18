"use client";

import { Check, Loader2 } from "lucide-react";
import type { AgentStepEvent } from "@/lib/agent/playbook";

const labels: Record<Exclude<AgentStepEvent["step"], "error">, string> = {
  "analysis-plan": "Plan de análisis",
  "case-opened": "Caso abierto",
  "image-quality": "Calidad de evidencia",
  "lesion-detection": "Detección de manchas",
  "visual-assessment": "Triaje visual",
  weather: "Contexto local",
  "reasoning-report": "Contraste de hipótesis",
  policy: "Decisión segura",
};

export function MissionControl({ events, running = false }: { events: AgentStepEvent[]; running?: boolean }) {
  return <section className="aa-inner p-4">
    <h3 className="font-bold">Trazabilidad</h3>
    <div className="mt-3 space-y-2">
      {Object.entries(labels).map(([step, label]) => {
        const done = events.some((event) => event.step === step);
        return <div key={step} className="flex items-center gap-2 text-sm">
          {done ? <Check className="size-4 text-primary" /> : running ? <Loader2 className="size-4 text-muted-foreground" /> : <span className="size-4 rounded-full border border-white/20" />}
          {label}
        </div>;
      })}
    </div>
  </section>;
}

export function MissionControlPlaceholder() {
  return <section className="aa-inner p-4 text-sm text-muted-foreground">El análisis paso a paso aparecerá aquí.</section>;
}
