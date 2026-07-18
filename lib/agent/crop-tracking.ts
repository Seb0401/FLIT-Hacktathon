import type { CaseDecision } from "@/lib/agent/case-policy";
import type { ReasoningReport } from "@/lib/agent/reasoning";
import type { VisionAssessment } from "@/lib/agent/vision-v2";

export type TrackingPhase = "sin_revision" | "intervencion" | "vigilancia" | "contencion" | "derivado";
export type TrackingTaskStatus = "pendiente" | "hecho" | "bloqueado";

export interface TrackingRun {
  at: string;
  followUp: boolean;
  assessment: VisionAssessment;
  decision: CaseDecision;
  reasoning: ReasoningReport;
}

export interface TrackingTask {
  id: string;
  label: string;
  due: string;
  priority: "alta" | "media" | "baja";
  status: TrackingTaskStatus;
}

export interface TrackingTimelineItem {
  id: string;
  title: string;
  detail: string;
  at: string;
  tone: "neutral" | "warning" | "danger" | "success";
}

export interface ContainmentCriterion {
  id: string;
  label: string;
  met: boolean;
}

export interface CropTrackingPlan {
  phase: TrackingPhase;
  phaseLabel: string;
  containmentProgress: number;
  nextReviewLabel: string;
  summary: string;
  tasks: TrackingTask[];
  timeline: TrackingTimelineItem[];
  criteria: ContainmentCriterion[];
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 48);
}

function formatDue(hours: number | null) {
  if (!hours) return "Sin fecha automatica";
  if (hours <= 24) return "Hoy / 24 h";
  return `En ${hours} h`;
}

function phaseFromRun(run?: TrackingRun): TrackingPhase {
  if (!run) return "sin_revision";
  if (run.decision.status === "escalado") return "derivado";
  if (run.decision.status === "controlado") return "contencion";
  if (run.decision.status === "accion_hoy") return "intervencion";
  return "vigilancia";
}

function phaseLabel(phase: TrackingPhase) {
  return {
    sin_revision: "Sin revision",
    intervencion: "Intervencion activa",
    vigilancia: "Vigilancia programada",
    contencion: "Contencion probable",
    derivado: "Derivado a tecnico",
  }[phase];
}

export function buildCropTrackingPlan(runs: TrackingRun[], completedTaskIds: string[] = []): CropTrackingPlan {
  const latest = runs.at(-1);
  const phase = phaseFromRun(latest);
  const completed = new Set(completedTaskIds);
  const followUps = runs.filter((run) => run.followUp);
  const improvingRuns = followUps.filter((run) => run.assessment.comparison?.change === "mejorando").length;
  const noActiveEscalation = latest?.decision.status !== "escalado";
  const hasRecentHealthyOrControlled = latest?.decision.status === "controlado" || latest?.assessment.classification === "sana";
  const evidenceComplete = Boolean(latest && latest.decision.missingEvidence.length === 0 && latest.reasoning.recommendedEvidence.length === 0);

  const criteria: ContainmentCriterion[] = [
    { id: "same-zone-reviewed", label: "Se reviso la misma planta o foco marcado", met: followUps.length > 0 },
    { id: "no-worsening", label: "No hay evidencia de avance en el ultimo seguimiento", met: noActiveEscalation && latest?.assessment.comparison?.change !== "empeorando" },
    { id: "evidence-complete", label: "Evidencia minima completa para decidir", met: evidenceComplete },
    { id: "healthy-or-improving", label: "Foto sana, controlada o con mejora visible", met: hasRecentHealthyOrControlled || improvingRuns >= 1 },
    { id: "second-check", label: "Al menos una revision posterior documentada", met: followUps.length >= 1 },
  ];
  const containmentProgress = Math.round((criteria.filter((item) => item.met).length / criteria.length) * 100);

  const actionTasks = latest?.decision.actionToday.map((action, index): TrackingTask => ({
    id: `action-${index}-${slug(action)}`,
    label: action,
    due: latest.decision.urgency === "hoy" ? "Hoy" : formatDue(latest.decision.nextReviewHours),
    priority: latest.decision.status === "escalado" || latest.decision.urgency === "hoy" ? "alta" : "media",
    status: completed.has(`action-${index}-${slug(action)}`) ? "hecho" : "pendiente",
  })) ?? [];

  const evidenceTasks = latest?.decision.missingEvidence.map((item, index): TrackingTask => ({
    id: `evidence-${index}-${slug(item)}`,
    label: item,
    due: "Antes de la proxima revision",
    priority: "media",
    status: completed.has(`evidence-${index}-${slug(item)}`) ? "hecho" : "pendiente",
  })) ?? [];

  const reviewTask: TrackingTask[] = latest?.decision.nextReviewHours
    ? [{
      id: "next-review",
      label: "Tomar nueva foto del mismo foco marcado y comparar tendencia",
      due: formatDue(latest.decision.nextReviewHours),
      priority: latest.decision.nextReviewHours <= 24 ? "alta" : "media",
      status: completed.has("next-review") ? "hecho" : "pendiente",
    }]
    : [];

  const escalationTasks: TrackingTask[] = latest?.decision.status === "escalado"
    ? [{
      id: "share-with-technician",
      label: "Compartir historial, fotos y acciones aplicadas con un tecnico",
      due: "Hoy",
      priority: "alta",
      status: completed.has("share-with-technician") ? "hecho" : "pendiente",
    }]
    : [];

  const tasks = [...escalationTasks, ...actionTasks, ...evidenceTasks, ...reviewTask];
  const timeline = runs.flatMap((run, index): TrackingTimelineItem[] => {
    const tone = run.decision.status === "escalado" ? "danger" : run.decision.status === "controlado" ? "success" : run.decision.status === "accion_hoy" ? "warning" : "neutral";
    return [
      {
        id: `run-${index}`,
        title: run.followUp ? `Seguimiento ${followUps.findIndex((item) => item.at === run.at) + 1}` : "Revision inicial",
        detail: `${run.assessment.label}. Estado: ${run.decision.headline}`,
        at: run.at,
        tone,
      },
    ];
  });

  return {
    phase,
    phaseLabel: phaseLabel(phase),
    containmentProgress,
    nextReviewLabel: latest ? formatDue(latest.decision.nextReviewHours) : "Pendiente de primera foto",
    summary: latest
      ? `${runs.length} evaluacion(es), ${followUps.length} seguimiento(s), ${tasks.filter((task) => task.status !== "hecho").length} tarea(s) pendiente(s).`
      : "Aun no hay evaluaciones del cultivo.",
    tasks,
    timeline,
    criteria,
  };
}
