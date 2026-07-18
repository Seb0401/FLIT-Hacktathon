import { GoogleGenAI, Type } from "@google/genai";
import { buildPotatoVisualScopePrompt } from "@/lib/data/potato-visual-scope";
import type { FarmerContext } from "@/lib/agent/case-policy";

const VISION_MODEL = process.env.GEMINI_VISION_MODEL ?? "gemini-3.5-flash";
/**
 * Cada modelo tiene su propia cuota. Si el principal responde 429 el agente
 * reintenta con el siguiente en vez de dejar el caso sin evaluación.
 */
const FALLBACK_MODELS = (process.env.GEMINI_VISION_FALLBACKS ?? "gemini-3-flash-preview,gemini-3.1-flash-lite")
  .split(",").map((model) => model.trim()).filter(Boolean);

const isQuotaError = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("429") || message.includes("RESOURCE_EXHAUSTED");
};
export type VisualClassification = "rancha_compatible" | "alternariosis_compatible" | "sana" | "otro_problema" | "incierto";
export interface DetectedLesion {
  label: string;
  box: [number, number, number, number];
  confidence: number;
}
export interface VisionAssessment {
  diagnosable: boolean;
  quality: { score: number; issues: string[]; guidance: string[] };
  cropMatch: "papa" | "no_papa" | "incierto";
  leafView: "haz" | "enves" | "ambas" | "incierto";
  whiteGrowth: "visible" | "no_visible" | "incierto";
  lesions: DetectedLesion[];
  classification: VisualClassification;
  label: string;
  confidence: number;
  observations: string[];
  limitations: string[];
  comparison: null | { change: "mejorando" | "sin_cambio" | "empeorando" | "no_comparable"; evidence: string[] };
}

const SYSTEM_PROMPT = `Eres el módulo de computer vision de un agente de triaje para papa. Solo describes evidencia visible.
Alcance permitido:
${buildPotatoVisualScopePrompt()}

Reglas:
- Primero decide si el follaje es compatible con papa y qué lado de la hoja se observa.\n- Detecta visualmente anillos concéntricos y pelusilla blanca; no preguntes al usuario si la imagen ya los resuelve.\n- Primero localiza cada mancha o lesión visible en la IMAGEN ACTUAL.
- Devuelve cajas ajustadas como [ymin, xmin, ymax, xmax], normalizadas de 0 a 1000 respecto a la imagen completa.
- No dibujes una caja si no hay una lesión visible. Máximo 8 cajas, ordenadas por relevancia.
- Nunca confirmes una enfermedad. Usa solo las categorías exactas del esquema.
- Separa calidad de imagen, confianza de cada detección y confianza de clasificación.
- Una confianza expresa incertidumbre del modelo, no precisión científica.
- Si no se ve follaje de papa o faltan enfoque/luz/escala, diagnosable=false.
- No identifiques verruga, nematodos, roña, pudriciones internas ni problemas de raíz o laboratorio.
- No recomiendes productos, dosis ni tratamientos.
- Con dos imágenes, la primera es referencia y la segunda seguimiento. Las cajas siempre corresponden a la segunda.
- Si encuadre o luz impiden comparar, usa no_comparable.
- Responde en español simple y devuelve todos los campos.`;

const SCHEMA = {
  type: Type.OBJECT,
  properties: {
    diagnosable: { type: Type.BOOLEAN },
    cropMatch: { type: Type.STRING, enum: ["papa", "no_papa", "incierto"] },
    leafView: { type: Type.STRING, enum: ["haz", "enves", "ambas", "incierto"] },
    whiteGrowth: { type: Type.STRING, enum: ["visible", "no_visible", "incierto"] },
    quality: { type: Type.OBJECT, properties: {
      score: { type: Type.NUMBER },
      issues: { type: Type.ARRAY, items: { type: Type.STRING } },
      guidance: { type: Type.ARRAY, items: { type: Type.STRING } },
    }, required: ["score", "issues", "guidance"] },
    lesions: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: {
      label: { type: Type.STRING, enum: ["rancha_compatible", "alternariosis_compatible", "lesion_incierta"] },
      box: { type: Type.ARRAY, items: { type: Type.NUMBER } },
      confidence: { type: Type.NUMBER },
    }, required: ["label", "box", "confidence"] } },
    classification: { type: Type.STRING, enum: ["rancha_compatible", "alternariosis_compatible", "sana", "otro_problema", "incierto"] },
    label: { type: Type.STRING },
    confidence: { type: Type.NUMBER },
    observations: { type: Type.ARRAY, items: { type: Type.STRING } },
    limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
    comparison: { type: Type.OBJECT, nullable: true, properties: {
      change: { type: Type.STRING, enum: ["mejorando", "sin_cambio", "empeorando", "no_comparable"] },
      evidence: { type: Type.ARRAY, items: { type: Type.STRING } },
    }, required: ["change", "evidence"] },
  },
  required: ["diagnosable", "quality", "cropMatch", "leafView", "whiteGrowth", "lesions", "classification", "label", "confidence", "observations", "limitations", "comparison"],
};

const clamp = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? Math.min(0.99, Math.max(0, value)) : 0;
const coordinate = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? Math.min(1000, Math.max(0, value)) : 0;
const strings = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").slice(0, 8) : [];

function parseLesions(value: unknown): DetectedLesion[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): DetectedLesion[] => {
    if (!item || typeof item !== "object") return [];
    const lesion = item as Record<string, unknown>;
    if (!Array.isArray(lesion.box) || lesion.box.length !== 4) return [];
    const box = lesion.box.map(coordinate) as DetectedLesion["box"];
    if (box[2] <= box[0] || box[3] <= box[1]) return [];
    return [{ label: typeof lesion.label === "string" ? lesion.label : "lesión", box, confidence: clamp(lesion.confidence) }];
  }).slice(0, 8);
}

function parseAssessment(text: string): VisionAssessment {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error("La evaluación visual llegó incompleta. Intenta otra vez."); }
  if (!raw || typeof raw !== "object") throw new Error("La evaluación visual no tiene el formato esperado.");
  const value = raw as Record<string, unknown>;
  const quality = value.quality && typeof value.quality === "object" ? value.quality as Record<string, unknown> : {};
  const comparison = value.comparison && typeof value.comparison === "object" ? value.comparison as Record<string, unknown> : null;
  const allowed = new Set(["rancha_compatible", "alternariosis_compatible", "sana", "otro_problema", "incierto"]);
  const classification = typeof value.classification === "string" && allowed.has(value.classification) ? value.classification as VisualClassification : "incierto";
  const changes = ["mejorando", "sin_cambio", "empeorando", "no_comparable"];
  return {
    diagnosable: value.diagnosable === true,
    quality: { score: clamp(quality.score), issues: strings(quality.issues), guidance: strings(quality.guidance) },
    cropMatch: (["papa", "no_papa", "incierto"].includes(String(value.cropMatch)) ? value.cropMatch : "incierto") as VisionAssessment["cropMatch"],
    leafView: (["haz", "enves", "ambas", "incierto"].includes(String(value.leafView)) ? value.leafView : "incierto") as VisionAssessment["leafView"],
    whiteGrowth: (["visible", "no_visible", "incierto"].includes(String(value.whiteGrowth)) ? value.whiteGrowth : "incierto") as VisionAssessment["whiteGrowth"],
    lesions: parseLesions(value.lesions),
    classification,
    label: typeof value.label === "string" ? value.label : "Evidencia incierta",
    confidence: clamp(value.confidence),
    observations: strings(value.observations),
    limitations: strings(value.limitations),
    comparison: comparison ? {
      change: (changes.includes(String(comparison.change)) ? comparison.change : "no_comparable") as NonNullable<VisionAssessment["comparison"]>["change"],
      evidence: strings(comparison.evidence),
    } : null,
  };
}

export async function assessPotatoImages(params: {
  imageBase64: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp";
  baselineImageBase64?: string;
  farmer: FarmerContext;
}): Promise<VisionAssessment> {
  if (!process.env.GEMINI_API_KEY) throw new Error("Falta configurar GEMINI_API_KEY en .env.local.");
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const contents: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> = [];
  if (params.baselineImageBase64) {
    contents.push(
      { text: "IMAGEN 1 — referencia inicial" },
      { inlineData: { mimeType: params.mediaType, data: params.baselineImageBase64 } },
      { text: "IMAGEN 2 — seguimiento actual; localiza las lesiones aquí" }
    );
  }
  contents.push({ inlineData: { mimeType: params.mediaType, data: params.imageBase64 } });
  contents.push({ text: `CONTEXTO DECLARADO POR EL PRODUCTOR (no lo presentes como evidencia visual): ${JSON.stringify(params.farmer)}` });
  contents.push({ text: params.baselineImageBase64 ? "Evalúa la foto actual, localiza manchas y compárala con la referencia. Contrasta sin ocultar discordancias con el contexto declarado." : "Localiza las manchas y evalúa esta foto inicial de follaje de papa. Contrasta sin ocultar discordancias con el contexto declarado." });
  const config = {
    systemInstruction: SYSTEM_PROMPT,
    responseMimeType: "application/json",
    responseSchema: SCHEMA,
    maxOutputTokens: 4000,
  };
  let lastQuotaError: unknown = null;
  for (const model of [VISION_MODEL, ...FALLBACK_MODELS]) {
    try {
      const response = await ai.models.generateContent({ model, contents, config });
      if (!response.text) throw new Error("El modelo no devolvió una evaluación visual.");
      return parseAssessment(response.text);
    } catch (error) {
      if (!isQuotaError(error)) throw error;
      lastQuotaError = error;
    }
  }
  throw new Error(
    `Se agotó la cuota de los modelos de visión disponibles. Reintenta en unos minutos. (${lastQuotaError instanceof Error ? lastQuotaError.message.slice(0, 120) : ""})`
  );
}
