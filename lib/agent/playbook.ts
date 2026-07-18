import { decideCase, type CaseDecision, type FarmerContext } from "@/lib/agent/case-policy";
import { assessPotatoImages, type DetectedLesion, type VisionAssessment } from "@/lib/agent/vision-v2";
import { getWeatherForecast, type WeatherForecast } from "@/lib/agent/weather";
import { buildReasoningReport, type ReasoningReport } from "@/lib/agent/reasoning";

export interface AgentInput {
  caseId: string;
  imageBase64: string;
  baselineImageBase64?: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp";
  latitude?: number;
  longitude?: number;
  farmer: FarmerContext;
}

export interface AnalysisPlan {
  goal: string;
  mode: "evaluacion_inicial" | "seguimiento";
  steps: Array<{ id: string; title: string; method: string; reason: string; tool: string }>;
  availableInputs: string[];
  missingInputs: string[];
  stopConditions: string[];
}

export type AgentStepEvent =
  | { step: "analysis-plan"; status: "done"; data: AnalysisPlan }
  | { step: "case-opened"; status: "done"; data: { caseId: string; isFollowUp: boolean } }
  | { step: "image-quality"; status: "done"; data: VisionAssessment["quality"] }
  | { step: "lesion-detection"; status: "done"; data: { lesions: DetectedLesion[] } }
  | { step: "visual-assessment"; status: "done"; data: VisionAssessment }
  | { step: "weather"; status: "done"; data: WeatherForecast }
  | { step: "reasoning-report"; status: "done"; data: ReasoningReport }
  | { step: "policy"; status: "done"; data: CaseDecision }
  | { step: "error"; message: string };

const unavailableWeather: WeatherForecast = { available: false, days: [], blightRiskNote: null };

export function createAnalysisPlan(input: AgentInput): AnalysisPlan {
  const followUp = Boolean(input.baselineImageBase64);
  return {
    goal: followUp
      ? "Comparar la nueva evidencia con la foto inicial y decidir si el cultivo mejora, sigue en vigilancia o requiere un técnico."
      : "Evaluar una posible rancha con evidencia visual, incertidumbre explícita y una acción segura para hoy.",
    mode: followUp ? "seguimiento" : "evaluacion_inicial",
    availableInputs: [
      "Foto actual de follaje",
      ...(followUp ? ["Foto inicial de referencia"] : []),
      ...(input.farmer.spread === "no_sabe" ? ["Sin entrevista previa: el agente usará visión primero"] : ["Observación de campo declarada por el productor"]),
      ...(input.latitude !== undefined ? ["Coordenadas GPS"] : []),
    ],
    missingInputs: [
      ...(input.latitude === undefined ? ["GPS: opcional; el análisis visual puede continuar"] : []),
      ...(followUp && input.farmer.priorAction === "no_sabe" ? ["Acción previa al seguimiento: pendiente de confirmar"] : []),
    ],
    steps: [
      { id: "quality", title: "Validar la evidencia", method: "Medir enfoque, luz, encuadre y visibilidad del follaje.", reason: "No continuar si la foto induce una falsa certeza.", tool: "vision.quality" },
      { id: "detect", title: "Localizar manchas", method: "Detectar hasta 8 lesiones y obtener cajas normalizadas sobre la foto.", reason: "Hacer visible qué píxeles sostienen la evaluación.", tool: "vision.detect" },
      { id: "differentiate", title: "Hacer diagnóstico diferencial", method: "Comparar rancha, alternariosis, sana, otro problema o incierto.", reason: "Mantener el alcance científico v1.", tool: "vision.classify" },
      { id: "reason", title: "Contrastar hipótesis", method: "Cruzar visión, respuestas del productor, variedad, clima y fuentes verificadas.", reason: "Buscar evidencia a favor, en contra, contradicciones y vacíos antes de decidir.", tool: "reasoning.evaluate" },
      ...(followUp ? [{ id: "compare", title: "Comparar seguimiento", method: "Comparar extensión e intensidad aparente con la foto inicial.", reason: "Medir tendencia sin asumir que fotos distintas son comparables.", tool: "vision.compare" }] : []),
      { id: "context", title: "Consultar contexto útil", method: input.latitude !== undefined ? "Consultar pronóstico local por GPS." : "Continuar sin clima y declarar la ausencia.", reason: "Aportar contexto sin convertirlo en un disparador crítico.", tool: input.latitude !== undefined ? "open-meteo.forecast" : "no-tool" },
      { id: "decide", title: "Aplicar política de seguridad", method: "Evaluar umbrales, propagación, extensión y tendencia.", reason: "Emitir acción de hoy, seguimiento o escalamiento auditable.", tool: "policy.decide" },
    ],
    stopConditions: [
      "Foto por debajo del umbral de calidad: pedir nueva evidencia.",
      "Propagación rápida, gran extensión, empeoramiento u otro problema: derivar.",
      "Nunca prescribir producto o dosis desde una foto.",
    ],
  };
}

export async function* runAgentPipeline(input: AgentInput): AsyncGenerator<AgentStepEvent> {
  const isFollowUp = Boolean(input.baselineImageBase64);
  yield { step: "analysis-plan", status: "done", data: createAnalysisPlan(input) };
  yield { step: "case-opened", status: "done", data: { caseId: input.caseId, isFollowUp } };
  let assessment: VisionAssessment;
  try {
    assessment = await assessPotatoImages({
      imageBase64: input.imageBase64,
      baselineImageBase64: input.baselineImageBase64,
      mediaType: input.mediaType,
      farmer: input.farmer,
    });
  } catch (error) {
    yield { step: "error", message: error instanceof Error ? error.message : "No se pudo evaluar la imagen." };
    return;
  }
  yield { step: "image-quality", status: "done", data: assessment.quality };
  yield { step: "lesion-detection", status: "done", data: { lesions: assessment.lesions } };
  yield { step: "visual-assessment", status: "done", data: assessment };
  const weather = input.latitude !== undefined && input.longitude !== undefined
    ? await getWeatherForecast({ latitude: input.latitude, longitude: input.longitude })
    : unavailableWeather;
  yield { step: "weather", status: "done", data: weather };
  yield { step: "reasoning-report", status: "done", data: buildReasoningReport({ assessment, farmer: input.farmer, weather }) };
  yield { step: "policy", status: "done", data: decideCase({ assessment, farmer: input.farmer, weather, isFollowUp }) };
}
