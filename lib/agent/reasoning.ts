import type { FarmerContext } from "@/lib/agent/case-policy";
import type { VisionAssessment } from "@/lib/agent/vision-v2";
import type { WeatherForecast } from "@/lib/agent/weather";
import { LATE_BLIGHT_KNOWLEDGE } from "@/lib/data/late-blight-knowledge";
import type { InterviewKey } from "@/lib/agent/interview";

export type EvidenceOrigin = "vision" | "producer" | "weather" | "science";
export interface EvidenceItem {
  id: string;
  origin: EvidenceOrigin;
  observation: string;
  implication: string;
  supports: Array<"rancha" | "alternariosis" | "sana" | "otro">;
  sourceIds: string[];
}

export interface Hypothesis {
  id: "rancha" | "alternariosis" | "sana" | "otro";
  label: string;
  supportLevel: "alto" | "medio" | "bajo";
  supportingEvidence: string[];
  opposingEvidence: string[];
  unknowns: string[];
}

export interface ReasoningReport {
  hypotheses: Hypothesis[];
  evidence: EvidenceItem[];
  contradictions: string[];
  recommendedEvidence: string[];
  climateRaisesVigilance: boolean;
  nextQuestionKeys: InterviewKey[];
  explanation: string[];
  disclaimer: string;
}

const level = (score: number): Hypothesis["supportLevel"] => score >= 5 ? "alto" : score >= 2 ? "medio" : "bajo";

export function buildReasoningReport(params: {
  assessment: VisionAssessment;
  farmer: FarmerContext;
  weather: WeatherForecast;
}): ReasoningReport {
  const { assessment, farmer, weather } = params;
  const scores = { rancha: 0, alternariosis: 0, sana: 0, otro: 0 };
  const support: Record<keyof typeof scores, string[]> = { rancha: [], alternariosis: [], sana: [], otro: [] };
  const against: Record<keyof typeof scores, string[]> = { rancha: [], alternariosis: [], sana: [], otro: [] };
  const evidence: EvidenceItem[] = [];

  const visualMap = {
    rancha_compatible: "rancha",
    alternariosis_compatible: "alternariosis",
    sana: "sana",
    otro_problema: "otro",
    incierto: null,
  } as const;
  const visualHypothesis = visualMap[assessment.classification];
  if (visualHypothesis) {
    scores[visualHypothesis] += assessment.confidence >= 0.8 ? 4 : 2;
    const note = `La visión clasificó la foto como “${assessment.label}” con confianza ${Math.round(assessment.confidence * 100)}%.`;
    support[visualHypothesis].push(note);
    evidence.push({ id: "visual-class", origin: "vision", observation: note, implication: "Prioriza esta hipótesis, sin confirmarla.", supports: [visualHypothesis], sourceIds: [] });
  }

  if (assessment.whiteGrowth === "visible") {
    scores.rancha += 3;
    support.rancha.push("La visión detectó crecimiento blanquecino coincidente con la lesión.");
    against.alternariosis.push("La pelusilla visible no es el signo característico de alternariosis.");
    evidence.push({ id: "visual-white-growth", origin: "vision", observation: "Crecimiento blanquecino visible en la imagen.", implication: "Aumenta prioridad de posible rancha.", supports: ["rancha"], sourceIds: ["CIP-TORRES-2002", "CIP-PEREZ-FORBES-2011"] });
  }

  if (farmer.undersideWhite === "si") {
    scores.rancha += 3;
    support.rancha.push("El productor observó pelusilla blanca en el envés junto a la mancha.");
    against.alternariosis.push("La pelusilla blanca no es el signo característico de alternariosis.");
    evidence.push({ id: "underside-white", origin: "producer", observation: "Pelusilla blanca declarada en el envés.", implication: "Aumenta prioridad de posible rancha.", supports: ["rancha"], sourceIds: ["CIP-TORRES-2002", "CIP-PEREZ-FORBES-2011"] });
  } else if (farmer.undersideWhite === "no") {
    scores.rancha -= 1;
    against.rancha.push("El productor no observó pelusilla blanca en el envés.");
  }

  if (farmer.rings === "si") {
    scores.alternariosis += 3;
    scores.rancha -= 2;
    support.alternariosis.push("El productor describe anillos concéntricos definidos.");
    against.rancha.push("Los anillos definidos favorecen el diferencial con alternariosis.");
    evidence.push({ id: "rings", origin: "producer", observation: "Anillos concéntricos declarados.", implication: "Aumenta prioridad de alternariosis.", supports: ["alternariosis"], sourceIds: ["CIP-TORRES-2002", "CIP-PEREZ-FORBES-2011"] });
  }

  if (farmer.spread === "aumentando") {
    scores.rancha += 1;
    support.rancha.push("El productor reporta progresión visible.");
    evidence.push({ id: "spread", origin: "producer", observation: "Las manchas están aumentando.", implication: "Eleva urgencia, pero no identifica por sí sola la causa.", supports: ["rancha"], sourceIds: ["CIP-TORRES-2002"] });
  }

  if (farmer.variety === "canchan") {
    scores.rancha += 1;
    support.rancha.push("Canchán tiene susceptibilidad documentada a rancha.");
    evidence.push({ id: "variety", origin: "science", observation: "Variedad Canchán declarada.", implication: "Eleva vigilancia; no convierte la sospecha en diagnóstico.", supports: ["rancha"], sourceIds: ["INIA-SERRANITA-2005"] });
  } else if (farmer.variety === "serranita") {
    against.rancha.push("Serranita tiene resistencia documentada, aunque la resistencia no excluye toda lesión.");
  }

  const climateRaisesVigilance = weather.available && weather.days.some((day) =>
    day.meanRelativeHumidityPct > LATE_BLIGHT_KNOWLEDGE.environment.highRiskHumidityPct &&
    day.maxTempC >= LATE_BLIGHT_KNOWLEDGE.environment.favorableTemperatureC.min &&
    day.minTempC <= LATE_BLIGHT_KNOWLEDGE.environment.favorableTemperatureC.max
  );
  if (climateRaisesVigilance) {
    scores.rancha += 1;
    support.rancha.push("El pronóstico contiene días húmedos y frescos compatibles con mayor vigilancia.");
    evidence.push({ id: "weather", origin: "weather", observation: "Pronóstico con humedad >90% y temperatura dentro del rango documentado.", implication: "Eleva vigilancia, nunca confirma la enfermedad.", supports: ["rancha"], sourceIds: ["CIP-TORRES-2002"] });
  }

  const labels = new Set(assessment.lesions.map((lesion) => lesion.label));
  const contradictions = [
    ...(assessment.classification === "rancha_compatible" && farmer.rings === "si" ? ["La visión prioriza rancha, pero el productor observa anillos concéntricos: patrón discordante."] : []),
    ...(assessment.classification === "alternariosis_compatible" && farmer.undersideWhite === "si" ? ["La visión prioriza alternariosis, pero el productor observa pelusilla en el envés: patrón discordante."] : []),
    ...(labels.has("rancha_compatible") && labels.has("alternariosis_compatible") ? ["Las cajas visuales contienen señales de ambas hipótesis: posible patrón mixto."] : []),
  ];

  const undersideResolvedByVision = ["enves", "ambas"].includes(assessment.leafView) && assessment.whiteGrowth !== "incierto";
  const undersideResolvedByProducer = ["si", "no"].includes(farmer.undersideWhite);
  const recommendedEvidence = [
    ...(!undersideResolvedByVision && !undersideResolvedByProducer && ["rancha_compatible", "incierto"].includes(assessment.classification)
      ? ["Foto enfocada del envés de la misma hoja, alineada con la mancha del haz."] : []),
    ...(contradictions.length ? ["Fotos separadas de cada tipo de lesión y de la planta completa."] : []),
    ...(assessment.comparison && farmer.priorAction === "no_sabe" ? ["Nombre, fecha y cantidad de cualquier aplicación previa."] : []),
  ];

  const hypothesis = (id: keyof typeof scores, labelText: string): Hypothesis => ({
    id,
    label: labelText,
    supportLevel: level(scores[id]),
    supportingEvidence: support[id],
    opposingEvidence: against[id],
    unknowns: recommendedEvidence,
  });

  const supportWeight: Record<Hypothesis["supportLevel"], number> = { alto: 3, medio: 2, bajo: 1 };
  const hypotheses = [
    hypothesis("rancha", "Posible rancha / tizón tardío"),
    hypothesis("alternariosis", "Posible alternariosis / tizón temprano"),
    hypothesis("sana", "Hoja sin lesión compatible visible"),
    hypothesis("otro", "Otro problema fuera del alcance"),
  ].sort((a, b) => supportWeight[b.supportLevel] - supportWeight[a.supportLevel]);

  const nextQuestionKeys: InterviewKey[] = [
    ...(assessment.cropMatch === "incierto" && farmer.crop === "no_sabe" ? ["crop" as const] : []),
    ...(farmer.spread === "no_sabe" && farmer.affectedExtent === "no_sabe" ? ["fieldRisk" as const] : []),
    ...(!undersideResolvedByVision && !undersideResolvedByProducer && ["rancha_compatible", "incierto"].includes(assessment.classification)
      ? ["undersideWhite" as const] : []),
    ...(assessment.comparison && farmer.priorAction === "no_sabe" ? ["priorAction" as const] : []),
  ].slice(0, 2);

  return {
    hypotheses,
    evidence,
    contradictions,
    recommendedEvidence,
    climateRaisesVigilance,
    nextQuestionKeys,
    explanation: [
      `Se evaluaron ${hypotheses.length} hipótesis dentro del alcance.`,
      contradictions.length ? "Hay evidencia discordante; el agente evita forzar una única explicación." : "No se detectaron contradicciones mayores entre las señales disponibles.",
      recommendedEvidence.length ? "El agente identificó evidencia adicional que puede cambiar la decisión." : "La evidencia mínima solicitada está cubierta.",
    ],
    disclaimer: "Los niveles alto/medio/bajo son prioridades heurísticas de investigación, no probabilidades calibradas ni diagnóstico confirmado.",
  };
}




