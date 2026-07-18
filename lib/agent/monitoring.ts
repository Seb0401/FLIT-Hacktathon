import type { CaseDecision, CaseStatus } from "@/lib/agent/case-policy";
import type { ReasoningReport } from "@/lib/agent/reasoning";
import type { VisionAssessment } from "@/lib/agent/vision-v2";

/** Rondas de seguimiento sin mejora antes de forzar la derivación a un técnico. */
export const MAX_ROUNDS_WITHOUT_IMPROVEMENT = 3;
/** Rondas consecutivas con mejora que permiten cerrar el foco como contenido. */
export const IMPROVING_ROUNDS_TO_CONTAIN = 2;
/** Horas por defecto cuando la política no programa una revisión pero el caso sigue abierto. */
const DEFAULT_REVIEW_HOURS = 48;
const HOUR_MS = 60 * 60 * 1000;

export type RoundOutcome = "mejorando" | "sin_cambio" | "empeorando" | "no_comparable" | "linea_base";
export type ProtocolState = "abierto" | "contenido" | "derivado";
export type RoundStatus = "completado" | "vencido" | "programado";
export type ProtocolTrend = "mejorando" | "estancado" | "empeorando" | "sin_tendencia";

export interface MonitoringRun {
  at: string;
  followUp: boolean;
  assessment: VisionAssessment;
  decision: CaseDecision;
  reasoning: ReasoningReport;
}

export interface MonitoringRound {
  index: number;
  dayLabel: string;
  at: string;
  status: RoundStatus;
  outcome: RoundOutcome | null;
  decisionStatus: CaseStatus | null;
  title: string;
  detail: string;
}

export interface MonitoringProtocol {
  state: ProtocolState;
  stateLabel: string;
  rounds: MonitoringRound[];
  followUpsCompleted: number;
  trend: ProtocolTrend;
  trendLabel: string;
  nextDueAt: string | null;
  nextDayLabel: string | null;
  hoursUntilNextCheckpoint: number | null;
  isCheckpointDue: boolean;
  containmentProgress: number;
  closingReason: string | null;
  nextInstruction: string;
}

/** Día del caso relativo a la apertura: la línea base es "Día 0". */
function dayNumber(openedAt: number, at: number) {
  return Math.max(0, Math.round((at - openedAt) / (24 * HOUR_MS)));
}

function outcomeFromRun(run: MonitoringRun): RoundOutcome {
  if (!run.followUp) return "linea_base";
  return run.assessment.comparison?.change ?? "no_comparable";
}

function outcomeDetail(outcome: RoundOutcome, run: MonitoringRun) {
  const base = `${run.assessment.label}. ${run.decision.headline}`;
  if (outcome === "linea_base") return `Línea base del foco. ${base}`;
  if (outcome === "mejorando") return `Menos extensión o intensidad aparente que la revisión previa. ${base}`;
  if (outcome === "empeorando") return `La comparación sugiere avance respecto a la revisión previa. ${base}`;
  if (outcome === "sin_cambio") return `Sin cambio claro respecto a la revisión previa. ${base}`;
  return `No fue posible comparar con la revisión previa (encuadre o luz distintos). ${base}`;
}

function trendFrom(outcomes: RoundOutcome[]): ProtocolTrend {
  const comparable = outcomes.filter((item) => item === "mejorando" || item === "sin_cambio" || item === "empeorando");
  if (!comparable.length) return "sin_tendencia";
  if (comparable.at(-1) === "empeorando") return "empeorando";
  const lastTwo = comparable.slice(-IMPROVING_ROUNDS_TO_CONTAIN);
  if (lastTwo.length === IMPROVING_ROUNDS_TO_CONTAIN && lastTwo.every((item) => item === "mejorando")) return "mejorando";
  if (comparable.at(-1) === "mejorando") return "mejorando";
  return "estancado";
}

const stateLabels: Record<ProtocolState, string> = {
  abierto: "Acompañamiento activo",
  contenido: "Foco contenido",
  derivado: "Derivado a técnico",
};

const trendLabels: Record<ProtocolTrend, string> = {
  mejorando: "Tendencia a la mejora",
  estancado: "Sin mejora clara",
  empeorando: "Tendencia al avance",
  sin_tendencia: "Aún sin tendencia comparable",
};

/**
 * Construye el protocolo de acompañamiento a partir de las evaluaciones reales del caso.
 * Los días no están prefijados: se derivan de `decision.nextReviewHours` que emite la política.
 */
export function buildMonitoringProtocol(params: {
  runs: MonitoringRun[];
  now?: number;
}): MonitoringProtocol {
  const { runs } = params;
  const now = params.now ?? Date.now();

  if (!runs.length) {
    return {
      state: "abierto",
      stateLabel: stateLabels.abierto,
      rounds: [],
      followUpsCompleted: 0,
      trend: "sin_tendencia",
      trendLabel: trendLabels.sin_tendencia,
      nextDueAt: null,
      nextDayLabel: "Día 0",
      hoursUntilNextCheckpoint: null,
      isCheckpointDue: true,
      containmentProgress: 0,
      closingReason: null,
      nextInstruction: "Sube la primera foto del foco para abrir el caso.",
    };
  }

  const openedAt = new Date(runs[0].at).getTime();
  const latest = runs.at(-1)!;
  const outcomes = runs.map(outcomeFromRun);
  const followUpOutcomes = outcomes.filter((_, index) => runs[index].followUp);
  const followUpsCompleted = followUpOutcomes.length;

  const rounds: MonitoringRound[] = runs.map((run, index) => {
    const at = new Date(run.at).getTime();
    const outcome = outcomes[index];
    return {
      index,
      dayLabel: `Día ${dayNumber(openedAt, at)}`,
      at: run.at,
      status: "completado",
      outcome,
      decisionStatus: run.decision.status,
      title: index === 0 ? "Revisión inicial" : `Seguimiento ${index}`,
      detail: outcomeDetail(outcome, run),
    };
  });

  const improvingStreak = (() => {
    let streak = 0;
    for (const outcome of [...followUpOutcomes].reverse()) {
      if (outcome === "mejorando") streak += 1;
      else break;
    }
    return streak;
  })();

  const withoutImprovement = followUpOutcomes.filter((outcome) => outcome !== "mejorando").length;

  let state: ProtocolState = "abierto";
  let closingReason: string | null = null;

  if (latest.decision.status === "escalado") {
    state = "derivado";
    closingReason = latest.decision.escalationReasons[0]
      ?? "La política de seguridad derivó el caso a un técnico.";
  } else if (latest.decision.status === "controlado" || improvingStreak >= IMPROVING_ROUNDS_TO_CONTAIN) {
    state = "contenido";
    closingReason = improvingStreak >= IMPROVING_ROUNDS_TO_CONTAIN
      ? `${improvingStreak} revisiones consecutivas con mejora visible.`
      : "La última revisión no encontró avance compatible.";
  } else if (withoutImprovement >= MAX_ROUNDS_WITHOUT_IMPROVEMENT) {
    // Guarda de seguridad: el agente no acompaña indefinidamente un foco que no cede.
    state = "derivado";
    closingReason = `${withoutImprovement} seguimientos sin mejora clara: el caso supera el acompañamiento autónomo.`;
  }

  const trend = trendFrom(outcomes);

  const reviewHours = latest.decision.nextReviewHours ?? DEFAULT_REVIEW_HOURS;
  const lastAt = new Date(latest.at).getTime();
  const nextDueMs = lastAt + reviewHours * HOUR_MS;
  const isOpen = state === "abierto";
  const hoursUntilNextCheckpoint = isOpen ? Math.ceil((nextDueMs - now) / HOUR_MS) : null;
  const isCheckpointDue = isOpen && now >= nextDueMs;

  if (isOpen) {
    rounds.push({
      index: runs.length,
      dayLabel: `Día ${dayNumber(openedAt, nextDueMs)}`,
      at: new Date(nextDueMs).toISOString(),
      status: isCheckpointDue ? "vencido" : "programado",
      outcome: null,
      decisionStatus: null,
      title: `Seguimiento ${runs.length}`,
      detail: isCheckpointDue
        ? "Checkpoint vencido: fotografía el mismo foco marcado para comparar la tendencia."
        : `Programado para dentro de ${reviewHours} h sobre el mismo foco marcado.`,
    });
  }

  const criteriaMet = [
    followUpsCompleted > 0,
    latest.assessment.comparison?.change !== "empeorando" && state !== "derivado",
    latest.decision.missingEvidence.length === 0 && latest.reasoning.recommendedEvidence.length === 0,
    improvingStreak >= 1 || latest.assessment.classification === "sana",
    state === "contenido",
  ].filter(Boolean).length;

  const nextInstruction = state === "derivado"
    ? "Comparte el historial completo y las fotos con un ingeniero agrónomo."
    : state === "contenido"
      ? "Foco contenido. Mantén una vigilancia ligera y reabre el caso si aparecen manchas nuevas."
      : isCheckpointDue
        ? "Toca «Registrar revisión» y sube una foto nueva del mismo foco."
        : `Próxima foto del mismo foco en ${Math.max(0, hoursUntilNextCheckpoint ?? 0)} h.`;

  return {
    state,
    stateLabel: stateLabels[state],
    rounds,
    followUpsCompleted,
    trend,
    trendLabel: trendLabels[trend],
    nextDueAt: isOpen ? new Date(nextDueMs).toISOString() : null,
    nextDayLabel: isOpen ? `Día ${dayNumber(openedAt, nextDueMs)}` : null,
    hoursUntilNextCheckpoint,
    isCheckpointDue,
    containmentProgress: Math.round((criteriaMet / 5) * 100),
    closingReason,
    nextInstruction,
  };
}
