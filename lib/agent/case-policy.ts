import type { VisionAssessment } from "@/lib/agent/vision-v2";
import type { WeatherForecast } from "@/lib/agent/weather";

export const QUALITY_THRESHOLD = 0.55;
export const MEDIUM_CONFIDENCE_THRESHOLD = 0.6;
export const HIGH_CONFIDENCE_THRESHOLD = 0.8;

export type CaseStatus = "necesita_evidencia" | "accion_hoy" | "en_seguimiento" | "escalado" | "controlado";
export type FarmerContext = {
  symptomDays?: number;
  crop: "papa" | "no_papa" | "no_sabe";
  leafSide: "haz" | "enves" | "ambas" | "no_sabe";
  undersideWhite: "si" | "no" | "no_reviso" | "no_sabe";
  rings: "si" | "no" | "no_sabe";
  variety: "canchan" | "serranita" | "otra" | "no_sabe";
  spread: "no_sabe" | "igual" | "aumentando";
  affectedExtent: "no_sabe" | "una_planta" | "varias_plantas" | "gran_parte";
  priorAction: "no_sabe" | "ninguna" | "ya_actuo";
};

export interface CaseDecision {
  status: CaseStatus;
  urgency: "hoy" | "24_horas" | "48_horas" | "72_horas";
  headline: string;
  actionToday: string[];
  nextReviewHours: number | null;
  missingEvidence: string[];
  escalationReasons: string[];
  rationale: string[];
  safetyNote: string;
}

const photoInstructions = (issues: string[]) => [
  "Toma una foto cercana y enfocada de una lesión, con luz natural y sin zoom digital.",
  "Añade otra foto del reverso de la misma hoja y una foto de la planta completa.",
  ...(issues.length ? [`Corrige en la nueva toma: ${issues.join(", ")}.`] : []),
];

export function decideCase(params: {
  assessment: VisionAssessment;
  farmer: FarmerContext;
  weather: WeatherForecast;
  isFollowUp: boolean;
}): CaseDecision {
  const { assessment, farmer, weather, isFollowUp } = params;
  const rationale = [
    `Calidad visual ${Math.round(assessment.quality.score * 100)}% (mínimo ${Math.round(QUALITY_THRESHOLD * 100)}%).`,
    `Confianza del clasificador ${Math.round(assessment.confidence * 100)}%.`,
    weather.available
      ? "Pronóstico local consultado como contexto auxiliar; no decide por sí solo."
      : "Pronóstico no disponible; la decisión continúa sin inventar datos.",
  ];

  if (assessment.cropMatch === "no_papa" || farmer.crop === "no_papa") {
    return {
      status: "escalado", urgency: "hoy", headline: "La imagen no parece corresponder a papa",
      actionToday: ["No continúes este diagnóstico. Abre un caso con una planta de papa o consulta a un técnico para identificar el cultivo."],
      nextReviewHours: null, missingEvidence: [], escalationReasons: ["Cultivo fuera del alcance especializado."],
      rationale: [...rationale, "La visión marcó el cultivo como no compatible con papa."],
      safetyNote: "Este agente no generaliza recomendaciones a otros cultivos.",
    };
  }

  if (!assessment.diagnosable || assessment.quality.score < QUALITY_THRESHOLD) {
    return {
      status: "necesita_evidencia", urgency: "hoy",
      headline: "Necesito fotos más claras antes de orientarte",
      actionToday: photoInstructions(assessment.quality.issues), nextReviewHours: null,
      missingEvidence: assessment.quality.guidance, escalationReasons: [],
      rationale: [...rationale, "La política se abstiene cuando la imagen no supera la calidad mínima."],
      safetyNote: "No apliques ni repitas un producto basándote únicamente en esta foto.",
    };
  }

  const labels = new Set(assessment.lesions.map((lesion) => lesion.label));
  const mixedPattern = labels.has("rancha_compatible") && labels.has("alternariosis_compatible");
  const contradictoryPattern =
    (assessment.classification === "rancha_compatible" && farmer.rings === "si") ||
    (assessment.classification === "alternariosis_compatible" && farmer.undersideWhite === "si");
  const undersideResolvedByVision = ["enves", "ambas"].includes(assessment.leafView) && assessment.whiteGrowth !== "incierto";
  const undersideResolvedByProducer = ["si", "no"].includes(farmer.undersideWhite);
  const undersideMissing = assessment.classification === "rancha_compatible" && !undersideResolvedByVision && !undersideResolvedByProducer;

  if (mixedPattern || contradictoryPattern) {
    return {
      status: "necesita_evidencia", urgency: "hoy", headline: "Hay señales mezcladas; no voy a forzar un diagnóstico",
      actionToday: [
        "Toma por separado una foto cercana de cada tipo de mancha.",
        "Añade una foto del envés de la misma hoja y otra de la planta completa.",
        "Comparte el resumen con un técnico si las manchas siguen avanzando.",
      ],
      nextReviewHours: null,
      missingEvidence: ["Fotos separadas de las lesiones", "Envés de la hoja afectada"],
      escalationReasons: [],
      rationale: [...rationale, "La política detectó evidencia discordante entre rancha y alternariosis."],
      safetyNote: "Un patrón mixto puede corresponder a lesiones distintas, coinfección o evidencia fotográfica insuficiente.",
    };
  }

  const worsening = assessment.comparison?.change === "empeorando";
  const differentProblem = assessment.classification === "otro_problema";
  if (farmer.spread === "aumentando" || farmer.affectedExtent === "gran_parte" || worsening || differentProblem) {
    const escalationReasons = [
      ...(farmer.spread === "aumentando" ? ["El productor reporta que las manchas están aumentando."] : []),
      ...(farmer.affectedExtent === "gran_parte" ? ["El problema afecta gran parte de la parcela."] : []),
      ...(worsening ? ["La comparación visual sugiere empeoramiento."] : []),
      ...(differentProblem ? ["La imagen sugiere un problema fuera del alcance seguro de esta app."] : []),
    ];
    return {
      status: "escalado", urgency: "hoy", headline: "Comparte el caso con un técnico hoy",
      actionToday: [
        "Marca la zona afectada y conserva estas fotos para mostrarlas al técnico.",
        "Contacta a un técnico extensionista o ingeniero agrónomo hoy.",
        "No repitas una aplicación sin informar qué se usó y cuándo.",
      ],
      nextReviewHours: null, missingEvidence: [], escalationReasons,
      rationale: [...rationale, "Se activó al menos un criterio explícito de escalamiento."],
      safetyNote: "La app deja de orientar de forma autónoma porque el riesgo o el diagnóstico excede su alcance.",
    };
  }

  if (assessment.confidence < MEDIUM_CONFIDENCE_THRESHOLD || assessment.classification === "incierto") {
    return {
      status: "necesita_evidencia", urgency: "hoy", headline: "La evidencia todavía no alcanza para decidir",
      actionToday: photoInstructions(assessment.quality.issues), nextReviewHours: null,
      missingEvidence: ["Foto del reverso de la hoja", "Foto de la planta completa"], escalationReasons: [],
      rationale: [...rationale, `La confianza está por debajo del umbral medio (${MEDIUM_CONFIDENCE_THRESHOLD * 100}%).`],
      safetyNote: "No apliques ni repitas un producto basándote únicamente en esta clasificación preliminar.",
    };
  }

  if (assessment.classification === "sana") {
    return {
      status: isFollowUp ? "controlado" : "en_seguimiento", urgency: "72_horas",
      headline: isFollowUp ? "No se observa avance compatible en esta revisión" : "No se observan señales compatibles claras",
      actionToday: ["Guarda esta foto como referencia y revisa las mismas plantas en 72 horas."],
      nextReviewHours: 72, missingEvidence: [], escalationReasons: [], rationale,
      safetyNote: "Si aparecen nuevas manchas o la planta empeora, abre un seguimiento antes de la fecha prevista.",
    };
  }

  if (isFollowUp && assessment.comparison?.change === "mejorando") {
    return {
      status: "en_seguimiento", urgency: "48_horas", headline: "La comparación sugiere mejoría; mantén vigilancia",
      actionToday: ["Fotografía nuevamente las mismas plantas en 48 horas para confirmar la tendencia."],
      nextReviewHours: 48, missingEvidence: [], escalationReasons: [],
      rationale: [...rationale, "La comparación visual reportó menos extensión o intensidad aparente."],
      safetyNote: "Una mejoría visual no confirma control definitivo de la enfermedad.",
    };
  }

  if (isFollowUp && assessment.comparison?.change === "sin_cambio") {
    return {
      status: "escalado", urgency: "24_horas", headline: "No hay mejoría clara; consulta a un técnico",
      actionToday: ["Comparte el historial y ambas fotos con un técnico dentro de 24 horas."],
      nextReviewHours: null, missingEvidence: [], escalationReasons: ["El seguimiento no muestra mejoría clara."], rationale,
      safetyNote: "No repitas una aplicación sin revisión profesional del producto, dosis y momento usados.",
    };
  }

  const highConfidence = assessment.confidence >= HIGH_CONFIDENCE_THRESHOLD;
  if (undersideMissing && !highConfidence) {
    return {
      status: "necesita_evidencia", urgency: "hoy", headline: "La foto del haz no basta para diferenciar la lesión",
      actionToday: photoInstructions(assessment.quality.issues), nextReviewHours: null,
      missingEvidence: ["Foto enfocada del envés de la misma hoja"], escalationReasons: [],
      rationale: [...rationale, "Falta observar el envés y la confianza no supera el umbral alto."],
      safetyNote: "La pelusilla del envés es una señal discriminante; no cierres la hipótesis sin revisarla.",
    };
  }
  return {
    status: "accion_hoy", urgency: "hoy",
    headline: assessment.classification === "rancha_compatible"
      ? "Síntomas compatibles con posible rancha" : "La imagen se parece más a alternariosis que a rancha",
    actionToday: [
      "Marca las plantas fotografiadas y revisa si aparecen manchas nuevas en plantas cercanas.",
      "Toma una foto del reverso de una hoja afectada y otra de la planta completa para el seguimiento.",
      highConfidence ? "Prepara este resumen para consultar a un técnico antes de decidir una aplicación."
        : "Trata esta orientación como preliminar y reúne una segunda foto.",
    ],
    nextReviewHours: 48,
    missingEvidence: [
      ...(undersideMissing ? ["Foto enfocada del envés de la misma hoja"] : []),
      ...(isFollowUp && farmer.priorAction === "no_sabe" ? ["Confirmar qué acción o aplicación se realizó antes del seguimiento"] : []),
    ],
    escalationReasons: [],
    rationale: [...rationale, highConfidence ? "Supera el umbral de confianza alta." : "Supera el umbral medio, pero no el alto."],
    safetyNote: "No es un diagnóstico confirmado y no reemplaza la inspección de un profesional.",
  };
}
