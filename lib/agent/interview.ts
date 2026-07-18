import type { FarmerContext } from "@/lib/agent/case-policy";

export type InterviewKey =
  | "crop"
  | "leafSide"
  | "undersideWhite"
  | "rings"
  | "fieldRisk"
  | "spread"
  | "affectedExtent"
  | "variety"
  | "priorAction";

export interface InterviewOption {
  value: string;
  label: string;
}

export interface InterviewQuestion {
  key: InterviewKey;
  question: string;
  why: string;
  sourceIds: string[];
  options: InterviewOption[];
}

export const INTERVIEW_QUESTIONS: InterviewQuestion[] = [
  {
    key: "crop",
    question: "Primero confirmemos el cultivo: ¿la planta fotografiada es papa?",
    why: "El agente está especializado exclusivamente en papa; una identificación equivocada invalida todo el análisis.",
    sourceIds: [],
    options: [
      { value: "papa", label: "Sí, es papa" },
      { value: "no_papa", label: "No, es otro cultivo" },
      { value: "no_sabe", label: "No estoy seguro" },
    ],
  },
  {
    key: "leafSide",
    question: "¿Qué parte de la hoja se ve en la foto?",
    why: "La pelusilla que ayuda a diferenciar rancha se busca en el envés de la hoja.",
    sourceIds: ["CIP-TORRES-2002", "CIP-PEREZ-FORBES-2011"],
    options: [
      { value: "haz", label: "Parte de arriba" },
      { value: "enves", label: "Parte de abajo (envés)" },
      { value: "ambas", label: "Tengo fotos de ambas" },
      { value: "no_sabe", label: "No sé" },
    ],
  },
  {
    key: "undersideWhite",
    question: "Al voltear una hoja manchada, ¿ves una pelusilla blanca junto a la mancha?",
    why: "Es una de las señales visibles más discriminantes de posible rancha frente a alternariosis.",
    sourceIds: ["CIP-TORRES-2002", "CIP-PEREZ-FORBES-2011"],
    options: [
      { value: "si", label: "Sí, veo pelusilla" },
      { value: "no", label: "No veo pelusilla" },
      { value: "no_sabe", label: "No estoy seguro" },
    ],
  },
  {
    key: "rings",
    question: "¿La mancha tiene círculos marcados por dentro, como un blanco de tiro?",
    why: "Los anillos concéntricos definidos apoyan más la hipótesis de alternariosis.",
    sourceIds: ["CIP-TORRES-2002", "CIP-PEREZ-FORBES-2011"],
    options: [
      { value: "si", label: "Sí, tiene círculos" },
      { value: "no", label: "No tiene círculos" },
      { value: "no_sabe", label: "No logro distinguirlos" },
    ],
  },
  {
    key: "fieldRisk",
    question: "Esta foto no muestra toda la parcela. ¿Cómo está el problema en el campo?",
    why: "La visión puede leer la hoja, pero no puede saber desde una foto si el daño avanza o cuántas plantas están afectadas.",
    sourceIds: ["CIP-TORRES-2002"],
    options: [
      { value: "localizado", label: "Solo esta planta / zona pequeña" },
      { value: "varias_estable", label: "Varias plantas, pero no aumenta" },
      { value: "avanzando", label: "Está aumentando o afecta gran parte" },
      { value: "no_sabe", label: "Todavía no revisé la parcela" },
    ],
  },
  {
    key: "spread",
    question: "Desde que la viste, ¿las manchas están aumentando?",
    why: "Una progresión rápida cambia la urgencia y puede activar la derivación a un técnico.",
    sourceIds: ["CIP-TORRES-2002"],
    options: [
      { value: "aumentando", label: "Sí, están aumentando" },
      { value: "igual", label: "Se ven igual" },
      { value: "no_sabe", label: "Recién las vi / no sé" },
    ],
  },
  {
    key: "affectedExtent",
    question: "¿En cuántas plantas ves el problema?",
    why: "La extensión permite distinguir observación localizada de una situación que requiere atención inmediata.",
    sourceIds: [],
    options: [
      { value: "una_planta", label: "Una planta" },
      { value: "varias_plantas", label: "Varias plantas" },
      { value: "gran_parte", label: "Gran parte de la parcela" },
      { value: "no_sabe", label: "No revisé toda la parcela" },
    ],
  },
  {
    key: "variety",
    question: "¿Conoces la variedad de papa?",
    why: "Canchán es susceptible y Serranita tiene resistencia documentada; esto modifica el nivel de vigilancia, no confirma el diagnóstico.",
    sourceIds: ["INIA-SERRANITA-2005"],
    options: [
      { value: "canchan", label: "Canchán" },
      { value: "serranita", label: "Serranita" },
      { value: "otra", label: "Otra variedad" },
      { value: "no_sabe", label: "No la conozco" },
    ],
  },
  {
    key: "priorAction",
    question: "¿Ya realizaste alguna aplicación o retiraste plantas afectadas?",
    why: "El agente debe evitar sugerir una acción redundante o contraproducente y registrar qué ocurrió antes del seguimiento.",
    sourceIds: ["INIA-BPA-PAPA-2013"],
    options: [
      { value: "ninguna", label: "No hice nada todavía" },
      { value: "ya_actuo", label: "Sí, ya hice algo" },
      { value: "no_sabe", label: "No sé qué se aplicó" },
    ],
  },
];

export type InterviewAnswers = Partial<Record<InterviewKey, string>>;

export function getNextQuestion(answers: InterviewAnswers, allowedKeys?: InterviewKey[]): InterviewQuestion | null {
  if (answers.crop === "no_papa") return null;
  const allowed = allowedKeys ? new Set(allowedKeys) : null;
  return INTERVIEW_QUESTIONS.find((question) => (!allowed || allowed.has(question.key)) && answers[question.key] === undefined) ?? null;
}

export function answersToFarmerContext(answers: InterviewAnswers): FarmerContext {
  const fieldRisk = answers.fieldRisk;
  const inferredSpread = fieldRisk === "avanzando" ? "aumentando" : fieldRisk === "localizado" || fieldRisk === "varias_estable" ? "igual" : "no_sabe";
  const inferredExtent = fieldRisk === "localizado" ? "una_planta" : fieldRisk === "varias_estable" ? "varias_plantas" : fieldRisk === "avanzando" ? "gran_parte" : "no_sabe";
  return {
    crop: answers.crop === "papa" ? "papa" : answers.crop === "no_papa" ? "no_papa" : "no_sabe",
    leafSide: (answers.leafSide as FarmerContext["leafSide"]) ?? "no_sabe",
    undersideWhite: (answers.undersideWhite as FarmerContext["undersideWhite"]) ?? "no_sabe",
    rings: (answers.rings as FarmerContext["rings"]) ?? "no_sabe",
    variety: (answers.variety as FarmerContext["variety"]) ?? "no_sabe",
    spread: (answers.spread as FarmerContext["spread"]) ?? inferredSpread,
    affectedExtent: (answers.affectedExtent as FarmerContext["affectedExtent"]) ?? inferredExtent,
    priorAction: (answers.priorAction as FarmerContext["priorAction"]) ?? "no_sabe",
  };
}


