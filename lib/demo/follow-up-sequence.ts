/**
 * Secuencia de fotos para demostrar el seguimiento sin esperar días reales.
 * El productor sube la foto del Día 0; cada checkpoint posterior reutiliza estas
 * imágenes y ejecuta el pipeline de visión completo, sin resultados prefabricados.
 */
export interface DemoCheckpoint {
  day: number;
  src: string;
  caption: string;
}

/** Foto del dia 0: en la demo reemplaza a la que subiria el productor. */
export const demoInitialPhoto: DemoCheckpoint = {
  day: 0,
  src: "/demo_seguimiento_papa_labeled/dia_0_inicio.jpg",
  caption: "Foto inicial del foco",
};

export const demoFollowUpSequence: DemoCheckpoint[] = [
  { day: 1, src: "/demo_seguimiento_papa_labeled/dia_1_seguimiento_temprano.png", caption: "Primeras señales de seguimiento" },
  { day: 3, src: "/demo_seguimiento_papa_labeled/dia_3_progresion_moderada.png", caption: "Progresión moderada" },
  { day: 6, src: "/demo_seguimiento_papa_labeled/dia_6_progresion_avanzada.png", caption: "Progresión avanzada" },
  { day: 9, src: "/demo_seguimiento_papa_labeled/dia_9_estado_critico.png", caption: "Estado crítico" },
];

export async function loadDemoCheckpointFile(checkpoint: DemoCheckpoint): Promise<File> {
  const response = await fetch(checkpoint.src);
  if (!response.ok) throw new Error(`No se pudo cargar la foto demo del día ${checkpoint.day}.`);
  const blob = await response.blob();
  return new File([blob], `dia-${checkpoint.day}.png`, { type: blob.type || "image/png" });
}
