export type EvidenceTier = "A" | "DESIGN";

export interface ScientificSource {
  id: string;
  tier: EvidenceTier;
  title: string;
  institution: string;
  year: number;
  url: string;
  verified: boolean;
}

export const SCIENTIFIC_SOURCES: ScientificSource[] = [
  {
    id: "CIP-TORRES-2002",
    tier: "A",
    title: "Manual de las enfermedades más importantes de la papa en el Perú",
    institution: "Centro Internacional de la Papa (CIP)",
    year: 2002,
    url: "https://cipotato.org/wp-content/uploads/2002/05/002485-1.pdf",
    verified: true,
  },
  {
    id: "CIP-PEREZ-FORBES-2011",
    tier: "A",
    title: "Guía de identificación de plagas que afectan a la papa en la zona andina",
    institution: "CIP / FAO",
    year: 2011,
    url: "https://hdl.handle.net/10568/66350",
    verified: true,
  },
  {
    id: "INIA-SERRANITA-2005",
    tier: "A",
    title: "Variedad de papa INIA 309 – Serranita",
    institution: "Instituto Nacional de Innovación Agraria (INIA)",
    year: 2005,
    url: "https://www.inia.gob.pe/wp-content/uploads/investigacion/programa/sistProductivo/variedad/papa/INIA_309.pdf",
    verified: true,
  },
  {
    id: "INIA-BPA-PAPA-2013",
    tier: "A",
    title: "Buenas prácticas agrícolas en el cultivo de papa",
    institution: "INIA – EEA Baños del Inca",
    year: 2013,
    url: "https://repositorio.inia.gob.pe/handle/20.500.12955/109",
    verified: true,
  },
];

export const LATE_BLIGHT_KNOWLEDGE = {
  scope: "Triaje visual de follaje de papa; no confirma enfermedad ni cubre diagnóstico de laboratorio.",
  lateBlight: {
    causalAgent: "Phytophthora infestans (oomiceto)",
    leafSignals: [
      "Manchas irregulares que pueden iniciar en bordes o ápice del foliolo.",
      "Lesiones necróticas marrón-negras con halo amarillento.",
      "Pelusilla blanquecina en el envés, coincidente con la mancha del haz.",
    ],
    stemSignals: ["Lesiones oscuras alargadas y tejido quebradizo en tallos."],
    sourceIds: ["CIP-TORRES-2002", "CIP-PEREZ-FORBES-2011"],
  },
  earlyBlight: {
    leafSignals: [
      "Manchas secas con anillos concéntricos bien definidos.",
      "Lesiones que pueden quedar restringidas por nervaduras.",
      "Sin pelusilla blanquecina característica en el envés.",
    ],
    sourceIds: ["CIP-TORRES-2002", "CIP-PEREZ-FORBES-2011"],
  },
  environment: {
    highRiskHumidityPct: 90,
    favorableTemperatureC: { min: 12, max: 21 },
    note: "Estos rangos elevan vigilancia; nunca confirman la enfermedad sin evidencia del cultivo.",
    sourceIds: ["CIP-TORRES-2002"],
  },
  varieties: {
    canchan: { susceptibility: "susceptible", sourceIds: ["INIA-SERRANITA-2005"] },
    serranita: { susceptibility: "resistant", sourceIds: ["INIA-SERRANITA-2005"] },
  },
  safeBoundaries: [
    "No elegir ni dosificar fungicidas desde una fotografía.",
    "Pedir envés cuando no se observa el signo discriminante.",
    "Marcar como patrón mixto si coexisten señales de rancha y alternariosis.",
    "Escalar ante progresión rápida, gran extensión o abstenciones repetidas.",
  ],
} as const;

