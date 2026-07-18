"use client";

import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  Camera,
  Check,
  ChevronRight,
  ClipboardList,
  Download,
  FileQuestion,
  Leaf,
  Loader2,
  LocateFixed,
  MapPin,
  MessageCircleQuestion,
  RotateCcw,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Sprout,
  Upload,
} from "lucide-react";
import { AgentInterview } from "@/components/AgentInterview";
import { answersToFarmerContext, getNextQuestion, type InterviewAnswers, type InterviewKey } from "@/lib/agent/interview";
import { buildReasoningReport } from "@/lib/agent/reasoning";
import { decideCase, type CaseStatus } from "@/lib/agent/case-policy";
import { buildCropTrackingPlan, type CropTrackingPlan } from "@/lib/agent/crop-tracking";
import type { AgentStepEvent } from "@/lib/agent/playbook";
import type { VisionAssessment } from "@/lib/agent/vision-v2";
import { cn } from "@/lib/utils";

const MAX_FILE_BYTES = 12 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const STORAGE_KEY = "agronomo-autonomo-local-case-v3";
type MobileStep = "cultivo" | "ubicacion" | "foto" | "revision" | "resultado";
type Coordinates = { latitude: number; longitude: number };
type RunSummary = {
  at: string;
  followUp: boolean;
  assessment: VisionAssessment;
  decision: Extract<AgentStepEvent, { step: "policy" }>["data"];
  reasoning: Extract<AgentStepEvent, { step: "reasoning-report" }>["data"];
};

type JourneyStep = { day: string; title: string; goal: string; proof: string };
type LocalModelDecision = { mode: string; headline: string; why: string; nextAction: string; canClose: boolean };
type StoredCase = {
  answers: InterviewAnswers;
  potatoType?: string;
  manualLocation: string;
  coords: Coordinates | null;
  history: RunSummary[];
  completedTaskIds: string[];
  simulationIndex: number;
  followUpMode: boolean;
  savedAt: string;
};

const containmentJourney: JourneyStep[] = [
  { day: "Dia 1", title: "Abrir caso y contener el foco", goal: "Foto inicial, MCA pendiente y accion segura para hoy.", proof: "Foco marcado, hoja base guardada y tareas asignadas." },
  { day: "Dia 4", title: "Primer seguimiento", goal: "Revisar la misma planta y comparar si el avance se detuvo.", proof: "Nueva foto del mismo foco y evidencia faltante completa." },
  { day: "Dia 7", title: "Verificar contencion", goal: "Confirmar que no aparecen manchas nuevas alrededor del foco.", proof: "Criterios de contencion casi completos o derivacion activa." },
  { day: "Dia X", title: "Cerrar o derivar", goal: "Acompanhar al ingeniero agronomo hasta contener o escalar.", proof: "Plaga contenida en simulacion o caso derivado con historial." },
];

type PotatoVariety = NonNullable<InterviewAnswers["variety"]>;

type CropOption = {
  value: string;
  variety: PotatoVariety;
  label: string;
  detail: string;
  imageSrc?: string;
  imageAlt?: string;
  badge: string;
};

const cropOptions: CropOption[] = [
  { value: "canchan", variety: "canchan", label: "Canchan", detail: "Muy sembrada en costa y sierra.", imageSrc: "/papas_ui_pack/canchan.png", imageAlt: "Papa Canchan", badge: "Comercial" },
  { value: "yungay", variety: "otra", label: "Yungay", detail: "Blanca clasica de mercado.", imageSrc: "/papas_ui_pack/yungay.png", imageAlt: "Papa Yungay", badge: "Blanca" },
  { value: "amarilla", variety: "otra", label: "Amarilla", detail: "Preferida por pulpa dorada.", imageSrc: "/papas_ui_pack/amarilla.png", imageAlt: "Papa Amarilla", badge: "Dorada" },
  { value: "huayro", variety: "otra", label: "Huayro", detail: "Nativa importante de sierra.", imageSrc: "/papas_ui_pack/huayro.png", imageAlt: "Papa Huayro", badge: "Nativa" },
];

const visualCropOptions = cropOptions.filter((option) => option.imageSrc);
const fallbackCropOptions: CropOption[] = [
  { value: "peruanita", variety: "otra", label: "Peruanita", detail: "Nativa bicolor.", badge: "Nativa" },
  { value: "serranita", variety: "serranita", label: "Serranita", detail: "INIA 309, resistencia documentada.", badge: "INIA" },
  { value: "unica", variety: "otra", label: "Unica", detail: "Comercial de amplia adaptacion.", badge: "Comercial" },
  { value: "no_sabe", variety: "no_sabe", label: "No se la variedad", detail: "Continuar con vision.", badge: "Sin dato" },
];

const tabs: { step: MobileStep; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { step: "cultivo", label: "Cultivo", shortLabel: "Cultivo", icon: Leaf },
  { step: "ubicacion", label: "Ubicacion", shortLabel: "Lugar", icon: LocateFixed },
  { step: "foto", label: "Foto", shortLabel: "Foto", icon: Camera },
  { step: "revision", label: "Revision", shortLabel: "IA", icon: SearchCheck },
  { step: "resultado", label: "Plan", shortLabel: "Plan", icon: ClipboardList },
];


async function prepareImage(file: File): Promise<{ imageBase64: string; mediaType: "image/jpeg" }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1568 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Este navegador no pudo preparar la foto.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((value) => value ? resolve(value) : reject(new Error("No se pudo comprimir la foto.")), "image/jpeg", 0.82)
  );
  const imageBase64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
  return { imageBase64, mediaType: "image/jpeg" };
}

function statusLabel(status: CaseStatus) {
  return {
    necesita_evidencia: "Necesita evidencia",
    accion_hoy: "Accion hoy",
    en_seguimiento: "En seguimiento",
    escalado: "Derivado a tecnico",
    controlado: "Controlado",
  }[status];
}

function statusTone(status: CaseStatus) {
  if (status === "escalado") return "border-red-200 bg-red-50 text-red-700";
  if (status === "necesita_evidencia") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-primary/20 bg-primary/8 text-primary";
}

function cropLabel(value?: string) {
  return cropOptions.find((option) => option.value === value)?.label ?? "Papa";
}

function eventNarrative(event: AgentStepEvent) {
  if (event.step === "analysis-plan") return { q: "Plan", a: event.data.goal };
  if (event.step === "case-opened") return { q: "Caso", a: `Si. Caso ${event.data.caseId}.` };
  if (event.step === "image-quality") return { q: "Calidad", a: `Calidad ${Math.round(event.data.score * 100)}%. ${event.data.guidance[0] ?? "La evidencia visual es util."}` };
  if (event.step === "lesion-detection") return { q: "Manchas", a: `${event.data.lesions.length} regiones localizadas para sostener la revision.` };
  if (event.step === "visual-assessment") return { q: "Lectura visual", a: `${event.data.label}. Confianza ${Math.round(event.data.confidence * 100)}%; triaje preliminar.` };
  if (event.step === "weather") return { q: "Contexto", a: event.data.available ? "Si. El clima entra como contexto auxiliar." : "No hay clima disponible; no invento ese dato." };
  if (event.step === "reasoning-report") return { q: "Revision", a: event.data.contradictions[0] ?? event.data.explanation[1] ?? "No detecte contradicciones mayores." };
  if (event.step === "policy") return { q: "Accion", a: event.data.headline };
  return { q: "Error", a: event.message };
}

function buildLocalModelDecision(params: {
  decision: Extract<AgentStepEvent, { step: "policy" }>["data"] | null;
  hasPendingQuestion: boolean;
  tracking: CropTrackingPlan;
  simulationIndex: number;
  historyLength: number;
}): LocalModelDecision {
  const { decision, hasPendingQuestion, tracking, simulationIndex, historyLength } = params;
  const activeDay = containmentJourney[simulationIndex]?.day ?? "Dia 1";

  if (!decision) {
    return {
      mode: "esperando_evidencia",
      headline: "Necesito foto para decidir",
      why: "Sin evidencia visual no abro una recomendacion operativa.",
      nextAction: "Tomar foto del foco y ejecutar revision.",
      canClose: false,
    };
  }

  if (hasPendingQuestion) {
    return {
      mode: "preguntar_mca",
      headline: "Antes del reporte: responder MCA",
      why: "Hay datos de campo que pueden cambiar urgencia, seguimiento o derivacion.",
      nextAction: "Responder la pregunta activa. Luego recalculo la decision.",
      canClose: false,
    };
  }

  if (decision.status === "escalado") {
    return {
      mode: "derivar",
      headline: "Derivar con historial listo",
      why: "La politica detecto criterio de riesgo o fuera de alcance.",
      nextAction: "Compartir fotos, timeline y acciones con el ingeniero agronomo hoy.",
      canClose: false,
    };
  }

  if (simulationIndex >= containmentJourney.length - 1 || tracking.containmentProgress >= 80) {
    return {
      mode: "contener",
      headline: "Plaga contenida o lista para cierre",
      why: "Los hitos de seguimiento y criterios de cierre estan cubiertos en la simulacion.",
      nextAction: "Cerrar foco o dejar vigilancia ligera segun criterio del ingeniero.",
      canClose: true,
    };
  }

  return {
    mode: "acompanar",
    headline: `${activeDay}: continuar seguimiento`,
    why: historyLength <= 1 ? "El caso recien tiene linea base; falta observar tendencia." : "La decision depende de comparar el mismo foco en el tiempo.",
    nextAction: decision.nextReviewHours ? `Programar siguiente foto en ${decision.nextReviewHours} h.` : tracking.tasks[0]?.label ?? "Mantener tareas activas del plan.",
    canClose: false,
  };
}
export default function Home() {
  const stableId = useId();
  const [step, setStep] = useState<MobileStep>("cultivo");
  const caseId = useMemo(() => `AA-CASE-${stableId.replace(/[^a-z0-9]/gi, "").toUpperCase()}`, [stableId]);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [baselinePreview, setBaselinePreview] = useState<string | null>(null);
  const [baselineBase64, setBaselineBase64] = useState<string | null>(null);
  const [answers, setAnswers] = useState<InterviewAnswers>({});
  const [potatoType, setPotatoType] = useState<string | undefined>();
  const farmer = useMemo(() => answersToFarmerContext(answers), [answers]);
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [manualLocation, setManualLocation] = useState("");
  const [locating, setLocating] = useState(false);
  const [events, setEvents] = useState<AgentStepEvent[]>([]);
  const [history, setHistory] = useState<RunSummary[]>([]);
  const [completedTaskIds, setCompletedTaskIds] = useState<string[]>([]);
  const [simulationIndex, setSimulationIndex] = useState(0);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [followUpMode, setFollowUpMode] = useState(false);
  const [reasoningRevealCount, setReasoningRevealCount] = useState(0);
  const [questionsReady, setQuestionsReady] = useState(false);
  const [reasoningReplayDone, setReasoningReplayDone] = useState(false);
  const [storageLoaded, setStorageLoaded] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const skipNextStorageSaveRef = useRef(false);

  const assessmentEvent = events.find((event) => event.step === "visual-assessment");
  const reasoningEvent = events.find((event) => event.step === "reasoning-report");
  const policyEvent = events.find((event) => event.step === "policy");
  const weatherEvent = events.find((event) => event.step === "weather");
  const eventError = events.find((event) => event.step === "error");
  const latestRun = history.at(-1);
  const assessment = assessmentEvent?.step === "visual-assessment" ? assessmentEvent.data : latestRun?.assessment ?? null;
  const reasoning = reasoningEvent?.step === "reasoning-report" ? reasoningEvent.data : latestRun?.reasoning ?? null;
  const decision = policyEvent?.step === "policy" ? policyEvent.data : latestRun?.decision ?? null;
  const questionKeys = reasoning?.nextQuestionKeys ?? [];
  const pendingQuestion = getNextQuestion(answers, questionKeys);
  const hasPendingAgentQuestion = Boolean(pendingQuestion);
  const tracking = useMemo(() => buildCropTrackingPlan(history, completedTaskIds), [history, completedTaskIds]);
  const localModelDecision = useMemo(() => buildLocalModelDecision({
    decision,
    hasPendingQuestion: hasPendingAgentQuestion,
    tracking,
    simulationIndex,
    historyLength: history.length,
  }), [decision, hasPendingAgentQuestion, history.length, simulationIndex, tracking]);
  const reviewEvents = useMemo(
    () => events.filter((event) => ["image-quality", "lesion-detection", "visual-assessment", "weather", "reasoning-report", "policy"].includes(event.step)),
    [events]
  );
  const shouldStageQuestions = step === "revision" && !running && Boolean(reasoning) && hasPendingAgentQuestion && !reasoningReplayDone;

  useEffect(() => {
    const restoreTimer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as StoredCase;
          setAnswers(saved.answers ?? {});
          setPotatoType(saved.potatoType);
          setManualLocation(saved.manualLocation ?? "");
          setCoords(saved.coords ?? null);
          setHistory(saved.history ?? []);
          setCompletedTaskIds(saved.completedTaskIds ?? []);
          setSimulationIndex(saved.simulationIndex ?? 0);
          setFollowUpMode(saved.followUpMode ?? false);
          if (saved.history?.length) setStep("resultado");
          else if (saved.potatoType) setStep("foto");
        }
      } catch {
        window.localStorage.removeItem(STORAGE_KEY);
      } finally {
        setStorageLoaded(true);
      }
    }, 0);

    return () => window.clearTimeout(restoreTimer);
  }, []);

  useEffect(() => {
    if (!storageLoaded) return;
    if (skipNextStorageSaveRef.current) {
      skipNextStorageSaveRef.current = false;
      window.localStorage.removeItem(STORAGE_KEY);
      return;
    }
    const payload: StoredCase = {
      answers,
      potatoType,
      manualLocation,
      coords,
      history,
      completedTaskIds,
      simulationIndex,
      followUpMode,
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }, [answers, completedTaskIds, coords, followUpMode, history, manualLocation, potatoType, simulationIndex, storageLoaded]);

  useEffect(() => {
    if (!shouldStageQuestions) return;

    let nextIndex = 0;
    const interval = window.setInterval(() => {
      nextIndex += 1;
      setReasoningRevealCount(Math.min(nextIndex, reviewEvents.length));
      if (nextIndex >= reviewEvents.length) {
        window.clearInterval(interval);
        window.setTimeout(() => {
          setQuestionsReady(true);
          setReasoningReplayDone(true);
        }, 900);
      }
    }, 820);

    return () => window.clearInterval(interval);
  }, [reviewEvents.length, shouldStageQuestions]);

  function answerQuestion(key: InterviewKey, value: string) {
    const nextAnswers = { ...answers, [key]: value };
    setAnswers(nextAnswers);
    if (!assessment || weatherEvent?.step !== "weather") return;
    const nextFarmer = answersToFarmerContext(nextAnswers);
    const nextReasoning = buildReasoningReport({ assessment, farmer: nextFarmer, weather: weatherEvent.data });
    const nextDecision = decideCase({ assessment, farmer: nextFarmer, weather: weatherEvent.data, isFollowUp: followUpMode });
    const nextPendingQuestion = getNextQuestion(nextAnswers, nextReasoning.nextQuestionKeys);
    setEvents((current) => current.map((event) => {
      if (event.step === "reasoning-report") return { ...event, data: nextReasoning };
      if (event.step === "policy") return { ...event, data: nextDecision };
      return event;
    }));
    setHistory((current) => current.map((run, index) =>
      index === current.length - 1 ? { ...run, reasoning: nextReasoning, decision: nextDecision } : run
    ));
    if (!nextPendingQuestion) setStep("resultado");
  }

  function toggleTask(taskId: string) {
    setCompletedTaskIds((current) =>
      current.includes(taskId) ? current.filter((id) => id !== taskId) : [...current, taskId]
    );
  }

  function advanceSimulation() {
    setSimulationIndex((current) => {
      const next = Math.min(containmentJourney.length - 1, current + 1);
      if (next === containmentJourney.length - 1) setCompletedTaskIds(tracking.tasks.map((task) => task.id));
      return next;
    });
  }

  function resetCase() {
    if (preview && preview !== baselinePreview) URL.revokeObjectURL(preview);
    if (baselinePreview && baselinePreview !== preview) URL.revokeObjectURL(baselinePreview);
    skipNextStorageSaveRef.current = true;
    window.localStorage.removeItem(STORAGE_KEY);
    setFile(null);
    setPreview(null);
    setBaselinePreview(null);
    setBaselineBase64(null);
    setAnswers({});
    setPotatoType(undefined);
    setManualLocation("");
    setCoords(null);
    setLocating(false);
    setEvents([]);
    setHistory([]);
    setCompletedTaskIds([]);
    setSimulationIndex(0);
    setRunning(false);
    setError(null);
    setFollowUpMode(false);
    setReasoningRevealCount(0);
    setQuestionsReady(false);
    setReasoningReplayDone(false);
    if (fileRef.current) fileRef.current.value = "";
    setStep("cultivo");
  }


  function selectCrop(option: CropOption) {
    setPotatoType(option.value);
    setAnswers((current) => ({ ...current, crop: "papa", variety: option.variety }));
    setError(null);
    setStep("ubicacion");
    setTimeout(locate, 120);
  }

  function chooseFile(next: File | null) {
    setError(null);
    setEvents([]);
    if (!next) return;
    if (!ACCEPTED.includes(next.type)) return setError("Usa una foto JPEG, PNG o WebP.");
    if (next.size > MAX_FILE_BYTES) return setError("La foto supera 12 MB.");
    if (preview && preview !== baselinePreview) URL.revokeObjectURL(preview);
    setFile(next);
    setPreview(URL.createObjectURL(next));
  }

  function locate() {
    if (!navigator.geolocation) {
      setError("Este navegador no permite obtener GPS. Puedes colocar la ubicacion manual.");
      setLocating(false);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords: value }) => {
        setCoords({ latitude: value.latitude, longitude: value.longitude });
        setLocating(false);
        setStep("foto");
      },
      () => {
        setError("No se pudo obtener GPS. Puedes continuar con ubicacion manual.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  function useManualLocation() {
    setCoords(null);
    setLocating(false);
    setStep("foto");
  }

  async function analyze() {
    if (!file || !caseId) return;
    setRunning(true);
    setError(null);
    setEvents([]);
    setReasoningRevealCount(0);
    setQuestionsReady(false);
    setReasoningReplayDone(false);
    setStep("revision");
    try {
      const prepared = await prepareImage(file);
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId,
          ...prepared,
          baselineImageBase64: followUpMode ? baselineBase64 ?? undefined : undefined,
          ...(coords ?? {}),
          farmer,
        }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(payload?.error ?? "No se pudo iniciar el analisis.");
      }
      if (!response.body) throw new Error("El servidor no inicio el flujo.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      const received: AgentStepEvent[] = [];
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";
        for (const chunk of chunks) {
          const line = chunk.trim();
          if (!line.startsWith("data:")) continue;
          const event = JSON.parse(line.slice(5).trim()) as AgentStepEvent;
          received.push(event);
          setEvents((previous) => [...previous, event]);
        }
      }
      const visual = received.find((event) => event.step === "visual-assessment");
      const investigation = received.find((event) => event.step === "reasoning-report");
      const policy = received.find((event) => event.step === "policy");
      if (visual?.step === "visual-assessment" && investigation?.step === "reasoning-report" && policy?.step === "policy") {
        setHistory((previous) => [...previous, { at: new Date().toISOString(), followUp: followUpMode, assessment: visual.data, decision: policy.data, reasoning: investigation.data }]);
        setCompletedTaskIds([]);
        setSimulationIndex(0);
        if (!baselineBase64) {
          setBaselineBase64(prepared.imageBase64);
          setBaselinePreview(preview);
        }
        if (!getNextQuestion(answers, investigation.data.nextQuestionKeys)) setStep("resultado");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Ocurrio un error inesperado.");
    } finally {
      setRunning(false);
    }
  }

  function beginFollowUp() {
    setSimulationIndex((current) => Math.max(current, 1));
    setFollowUpMode(true);
    setFile(null);
    setPreview(null);
    setEvents([]);
    setReasoningRevealCount(0);
    setQuestionsReady(false);
    setReasoningReplayDone(false);
    setError(null);
    setStep("foto");
  }

  function downloadReport() {
    if (!history.length) return;
    const lines = [
      "AGRONOMO AUTONOMO - RESUMEN PARA TECNICO",
      `Caso: ${caseId}`,
      `Generado: ${new Date().toLocaleString("es-PE")}`,
      `Tipo de papa: ${cropLabel(potatoType)}`,
      manualLocation ? `Ubicacion manual: ${manualLocation}` : coords ? `GPS: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}` : "Ubicacion: no compartida",
      "",
      "LLM LOCAL SIMULADO",
      `Decision: ${localModelDecision.headline}`,
      `Razon: ${localModelDecision.why}`,
      `Siguiente accion: ${localModelDecision.nextAction}`,
      "",
      "PLAN DEL AGENTE",
      ...containmentJourney.map((item, index) => `${index <= simulationIndex ? "[x]" : "[ ]"} ${item.day}: ${item.title} - ${item.goal}`),
      "",
      "SEGUIMIENTO DEL CULTIVO",
      `Fase: ${tracking.phaseLabel}`,
      `Progreso de contencion: ${tracking.containmentProgress}%`,
      `Proxima revision: ${tracking.nextReviewLabel}`,
      `Resumen: ${tracking.summary}`,
      "",
      "TAREAS",
      ...(tracking.tasks.length ? tracking.tasks.map((task) => `- [${task.status === "hecho" ? "x" : " "}] ${task.label} (${task.due})`) : ["- Sin tareas pendientes"]),
      "",
      "CRITERIOS DE CONTENCION",
      ...tracking.criteria.map((criterion) => `- [${criterion.met ? "x" : " "}] ${criterion.label}`),
      "",
      ...history.flatMap((run, index) => [
        `EVALUACION ${index + 1} - ${run.followUp ? "seguimiento" : "inicial"}`,
        `Clasificacion visual: ${run.assessment.label}`,
        `Estado: ${statusLabel(run.decision.status)}`,
        `Accion: ${run.decision.actionToday.join(" | ")}`,
        `Evidencia faltante: ${run.reasoning.recommendedEvidence.join("; ") || "ninguna critica"}`,
        "",
      ]),
      "LIMITACION: triaje visual preliminar. No confirma enfermedad ni prescribe productos o dosis.",
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${caseId}-resumen-tecnico.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }


  return (
    <>
      <main className="relative mx-auto flex h-dvh max-h-dvh w-full max-w-md flex-col overflow-hidden bg-background text-foreground shadow-xl shadow-slate-900/10 sm:my-4 sm:h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-2rem)] sm:border sm:border-[var(--line-soft)]">
      <section className="aa-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-14">
        {step === "cultivo" && <ScreenShell icon={<Leaf className="size-7" />} kicker="Cultivo" title="Tipo de papa" subtitle="Elige la variedad para ajustar el analisis.">
          <PotatoShowcase options={visualCropOptions} onSelect={selectCrop} />
          <div className="mt-4 grid grid-cols-2 gap-3">
            {fallbackCropOptions.map((option) => <button key={option.value} type="button" onClick={() => selectCrop(option)} className="group rounded-[8px] border border-[var(--line-soft)] bg-white p-3 text-left transition hover:border-primary/40 hover:bg-primary/8">
              <span className="mb-3 inline-flex rounded-full border border-white/10 bg-slate-50 px-2.5 py-1 text-[10px] font-bold uppercase text-muted-foreground group-hover:border-primary/25 group-hover:text-primary">{option.badge}</span>
              <span className="block text-base font-bold">{option.label}</span>
              <span className="mt-1 block text-xs leading-snug text-muted-foreground">{option.detail}</span>
            </button>)}
          </div>
        </ScreenShell>}

        {step === "ubicacion" && <ScreenShell icon={locating ? <Loader2 className="size-7 animate-spin" /> : <LocateFixed className="size-7" />} kicker="Ubicacion" title="Ubicacion" subtitle="GPS o ubicacion manual.">
          <div className="rounded-xl border border-[var(--line-soft)] bg-white p-5 text-center">
            <div className="mx-auto grid size-20 place-items-center rounded-full border border-primary/20 bg-primary/8 text-primary">
              {locating ? <Loader2 className="size-9 animate-spin" /> : coords ? <Check className="size-9" /> : <MapPin className="size-9" />}
            </div>
            <p className="mt-4 font-bold">{coords ? "GPS listo" : locating ? "Ubicacion" : "Sin GPS"}</p>
            <p className="mt-2 text-sm text-muted-foreground">{coords ? `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}` : "Puedes continuar sin coordenadas."}</p>
          </div>
          <label className="mt-5 block text-sm font-bold" htmlFor="manual-location">Ubicacion manual</label>
          <input id="manual-location" value={manualLocation} onChange={(event) => setManualLocation(event.target.value)} placeholder="Huancayo, Junin" className="mt-2 w-full rounded-xl border border-[var(--line-soft)] bg-white px-4 py-3 text-sm outline-none focus:border-primary/50" />
        </ScreenShell>}

        {step === "foto" && <ScreenShell icon={<Camera className="size-7" />} kicker={followUpMode ? "Seguimiento" : "Foto"} title={followUpMode ? "Fotografia la misma planta" : "Sube una hoja"} subtitle="Buena luz, una hoja visible.">
          <button type="button" onClick={() => fileRef.current?.click()} className="relative h-[clamp(220px,42dvh,330px)] w-full overflow-hidden rounded-xl border border-dashed border-primary/35 bg-slate-50">
            {preview ? <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="Foto del cultivo para revision" className="absolute inset-0 size-full object-contain" />
              <span className="absolute bottom-3 left-3 right-3 rounded-xl bg-white/90 px-3 py-2 text-sm font-bold text-foreground shadow-sm backdrop-blur">Foto lista</span>
            </> : <span className="grid h-full place-items-center p-6 text-center"><span><span className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-primary/10 text-primary"><Upload className="size-7" /></span><span className="block text-lg font-bold">Tomar foto</span><span className="mt-2 block text-sm text-muted-foreground">JPEG, PNG o WebP</span></span></span>}
          </button>
          <input ref={fileRef} type="file" accept={ACCEPTED.join(",")} capture="environment" className="hidden" onChange={(event) => chooseFile(event.target.files?.[0] ?? null)} />
        </ScreenShell>}

        {step === "revision" && <ScreenShell icon={running ? <Loader2 className="size-7 animate-spin" /> : questionsReady ? <MessageCircleQuestion className="size-7" /> : <SearchCheck className="size-7" />} kicker={questionsReady ? "MCA" : "Razonamiento IA"} title={running ? "Analizando evidencia" : questionsReady ? "Preguntas necesarias" : "Razonamiento listo"} subtitle={questionsReady ? "Solo falta el contexto que cambia la decision." : "El agente cruza vision, clima y politica de caso antes de preguntar."} hideHeader>
          <div className="grid gap-3">
            {!questionsReady && <>
              {preview && <PhotoPreview preview={preview} assessment={assessment} running={running} compact={shouldStageQuestions} />}
              <AgentThoughts events={shouldStageQuestions ? reviewEvents.slice(0, reasoningRevealCount) : reviewEvents.length ? reviewEvents : events} running={running} replaying={shouldStageQuestions} />
            </>}
            {questionsReady && <AgentInterview answers={answers} onAnswer={answerQuestion} questionKeys={questionKeys} hasAnalysis={Boolean(reasoning)} disabled={running} compact />}
          </div>
        </ScreenShell>}

        {step === "resultado" && <ScreenShell icon={<ClipboardList className="size-7" />} kicker="Acompanamiento" title={decision?.headline ?? "Plan de contencion"} subtitle="Dia 1, Dia 4, Dia 7 y Dia X: el agente acompana al ingeniero hasta contener o derivar.">
          {decision && <div className="space-y-4">
            <span className={cn("inline-flex rounded-full border px-3 py-1.5 text-xs font-bold", statusTone(decision.status))}>{statusLabel(decision.status)} - {decision.urgency.replace("_", " ")}</span>
            <ol className="grid gap-3">
              {decision.actionToday.map((action, index) => <li key={action} className="aa-inner grid grid-cols-[34px_1fr] gap-3 p-3"><span className="grid size-8 place-items-center rounded-full bg-primary/15 font-bold text-primary">{index + 1}</span><span className="pt-1 text-sm leading-snug">{action}</span></li>)}
            </ol>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{decision.safetyNote}</div>
            {reasoning && <AgentThoughts events={events.filter((event) => ["visual-assessment", "reasoning-report", "policy"].includes(event.step))} running={false} />}
            <AgentInterview answers={answers} onAnswer={answerQuestion} questionKeys={questionKeys} hasAnalysis={Boolean(reasoning)} disabled={running} />
            <LocalModelCard decision={localModelDecision} />
            <TrackingCenter tracking={tracking} simulationIndex={simulationIndex} onAdvanceSimulation={advanceSimulation} onToggleTask={toggleTask} />
          </div>}
        </ScreenShell>}

        {(error || eventError) && <div role="alert" className="mt-5 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><AlertTriangle className="size-5 shrink-0 text-red-200" />{error ?? (eventError?.step === "error" ? eventError.message : "")}</div>}
      </section>

      <footer className="shrink-0 space-y-3 border-t border-[var(--line-soft)] bg-white/95 p-3 backdrop-blur-xl">
        {step === "ubicacion" && <div className="grid gap-2">
          <button type="button" onClick={useManualLocation} className="aa-btn-secondary w-full">Usar ubicacion manual</button>
          <button type="button" onClick={locate} disabled={locating} className="text-xs font-bold text-muted-foreground disabled:opacity-40">Reintentar GPS</button>
        </div>}
        {step === "foto" && <button type="button" onClick={analyze} disabled={!file || running} className="aa-btn-primary flex w-full items-center justify-center gap-2 disabled:opacity-40"><Sprout className="size-4" />Analizar</button>}
        {step === "revision" && <button type="button" onClick={() => setStep(decision && !hasPendingAgentQuestion ? "resultado" : "foto")} disabled={(running && !decision) || hasPendingAgentQuestion} className="aa-btn-primary flex w-full items-center justify-center gap-2 disabled:opacity-40">{running ? "Analizando..." : hasPendingAgentQuestion ? "Responder preguntas" : decision ? "Ver resultado" : "Cambiar foto"}<ChevronRight className="size-4" /></button>}
        {step === "resultado" && <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={downloadReport} disabled={!history.length} className="aa-btn-secondary disabled:opacity-40"><Download className="mr-2 inline size-4" />Resumen</button>
          <button type="button" onClick={beginFollowUp} disabled={!decision?.nextReviewHours} className="aa-btn-primary disabled:opacity-40">Seguimiento</button>
        </div>}
        <div aria-label="Paso actual del flujo" className="grid grid-cols-5 gap-1 rounded-xl bg-slate-100 p-1">
          {tabs.map(({ step: target, shortLabel, icon: Icon }) => {
            const active = step === target;
            return <div key={target} aria-current={active ? "step" : undefined} className={cn("grid min-h-14 place-items-center gap-1 rounded-[8px] px-1 py-2 text-[10px] font-bold", active ? "bg-white text-primary shadow-sm" : "text-muted-foreground opacity-55")}>
              <Icon className="size-4" />
              <span className="truncate">{shortLabel}</span>
            </div>;
          })}
        </div>
      </footer>
      </main>
      <button type="button" onClick={resetCase} title="Reset debug" aria-label="Reset debug" className="fixed bottom-4 right-4 z-[100] grid size-8 place-items-center rounded-full border border-slate-200 bg-white/85 text-slate-400 shadow-md backdrop-blur transition hover:text-slate-700">
        <RotateCcw className="size-3.5" />
      </button>
    </>
  );
}

function ScreenShell({ icon, kicker, title, subtitle, children, hideHeader = false }: { icon: React.ReactNode; kicker: string; title: string; subtitle: string; children: React.ReactNode; hideHeader?: boolean }) {
  return <div>
    {!hideHeader && <div className="mb-4 flex items-start gap-3">
      <div className="grid size-10 shrink-0 place-items-center rounded-[8px] border border-primary/15 bg-primary/8 text-primary">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold uppercase tracking-wider text-primary">{kicker}</p>
        <h2 className="mt-1 font-heading text-xl font-bold leading-tight tracking-normal">{title}</h2>
        <p className="mt-1 text-sm leading-snug text-muted-foreground">{subtitle}</p>
      </div>
    </div>}
    {children}
  </div>;
}

function PotatoShowcase({ options, onSelect }: { options: CropOption[]; onSelect: (option: CropOption) => void }) {
  return <div className="grid grid-cols-2 gap-3">
    {options.map((option) => <button key={option.value} type="button" onClick={() => onSelect(option)} className="group overflow-hidden rounded-[8px] border border-[var(--line-soft)] bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary/45 hover:bg-primary/8">
      <span className="relative block aspect-[1.08] overflow-hidden bg-slate-50">
        {option.imageSrc && <Image src={option.imageSrc} alt={option.imageAlt ?? option.label} fill sizes="(max-width: 640px) 50vw, 216px" priority={option.value === "canchan"} className="object-cover transition duration-500 group-hover:scale-[1.06]" />}
        <span className="absolute inset-0 bg-[linear-gradient(180deg,transparent_48%,rgba(10,20,12,.48))]" />
        <span className="absolute left-2 top-2 rounded-full border border-white/60 bg-white/85 px-2 py-1 text-[9px] font-bold uppercase text-foreground backdrop-blur">{option.badge}</span>
      </span>
      <span className="block p-2.5">
        <span className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-base font-bold">{option.label}</span>
          <ChevronRight className="size-4 shrink-0 text-primary" />
        </span>
        <span className="mt-1 block min-h-8 text-xs leading-snug text-muted-foreground">{option.detail}</span>
      </span>
    </button>)}
  </div>;
}

function PhotoPreview({ preview, assessment, running, compact = false }: { preview: string; assessment: VisionAssessment | null; running: boolean; compact?: boolean }) {
  return <div className={cn("relative overflow-hidden rounded-2xl border border-[var(--line-soft)] bg-slate-50", compact ? "min-h-[190px]" : "mb-4 min-h-[280px]")}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={preview} alt="Foto bajo revision" className="absolute inset-0 size-full object-contain" />
    {running && <><div className="absolute inset-0 bg-[linear-gradient(rgba(31,143,77,.08)_1px,transparent_1px),linear-gradient(90deg,rgba(31,143,77,.08)_1px,transparent_1px)] bg-[size:28px_28px]" /><div className="scan-beam absolute left-0 right-0 h-1 bg-primary shadow-[0_0_18px_4px_rgba(31,143,77,.35)]" /></>}
    {assessment?.lesions.map((lesion, index) => {
      const [top, left, bottom, right] = lesion.box;
      return <div key={`${lesion.label}-${index}`} className="absolute border-2 border-amber-300 bg-amber-300/10" style={{ top: `${top / 10}%`, left: `${left / 10}%`, width: `${(right - left) / 10}%`, height: `${(bottom - top) / 10}%` }} />;
    })}
    {assessment && <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-white/90 p-3 shadow-sm backdrop-blur"><p className="text-xs text-muted-foreground">Vision: {assessment.lesions.length} manchas</p><p className="font-bold">{assessment.label}</p></div>}
  </div>;
}

function AgentThoughts({ events, running, replaying = false }: { events: AgentStepEvent[]; running: boolean; replaying?: boolean }) {
  const visible = events.map(eventNarrative);
  return <div className={cn("relative overflow-hidden py-2", replaying && "transition-opacity duration-500")}>
    <div className="pointer-events-none absolute inset-x-4 top-8 h-24 rounded-full bg-[radial-gradient(circle,rgba(31,143,77,.16),transparent_65%)] blur-2xl" />
    <div className="relative mb-4 flex items-center gap-2">
      <span className="grid size-8 place-items-center rounded-full bg-primary text-white shadow-[0_0_24px_rgba(31,143,77,.32)]"><Sparkles className="size-4" /></span>
      <div>
        <p className="text-sm font-bold">Razonamiento IA</p>
        <p className="font-mono-aa text-[10px] uppercase text-muted-foreground">{replaying || running ? "pensando" : "consolidado"}</p>
      </div>
    </div>
    <div className={cn("aa-scroll relative overflow-y-auto pl-4", replaying ? "max-h-[260px]" : "max-h-none")}>
      <span className="absolute bottom-3 left-[23px] top-2 w-px bg-[linear-gradient(180deg,rgba(31,143,77,.08),rgba(31,143,77,.5),rgba(31,143,77,.08))]" />
      <div className="space-y-3">
        {visible.map((item, index) => <div key={`${item.q}-${index}`} className="animate-thought-in grid grid-cols-[18px_1fr] gap-3">
          <span className="relative mt-1 grid size-[18px] place-items-center rounded-full bg-white">
            <span className="size-2.5 rounded-full bg-primary shadow-[0_0_12px_rgba(31,143,77,.55)]" />
          </span>
          <span className="min-w-0 pb-1">
            <span className="block text-xs font-bold text-primary">{item.q}</span>
            <span className="mt-1 block text-sm leading-snug text-muted-foreground">{item.a}</span>
          </span>
        </div>)}
        {running && <div className="grid grid-cols-[18px_1fr] gap-3 text-sm text-primary">
          <span className="relative mt-0.5 grid size-[18px] place-items-center rounded-full bg-white"><Loader2 className="size-4 animate-spin" /></span>
          <span className="pt-0.5 font-bold">Revisando...</span>
        </div>}
        {!running && visible.length === 0 && <div className="grid grid-cols-[18px_1fr] gap-3 text-sm text-muted-foreground">
          <span className="relative mt-0.5 grid size-[18px] place-items-center rounded-full bg-white"><FileQuestion className="size-4" /></span>
          <span className="pt-0.5">Sin eventos aun.</span>
        </div>}
      </div>
    </div>
  </div>;
}
function LocalModelCard({ decision, compact = false }: { decision: LocalModelDecision; compact?: boolean }) {
  return <section className={cn("rounded-xl border border-primary/20 bg-primary/5", compact ? "p-3" : "p-4")}>
    <div className="flex items-start gap-3">
      <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-white"><Sparkles className="size-4" /></div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-primary">Motor de decision</p>
          <span className="rounded-full bg-white px-2 py-1 text-[10px] font-bold text-muted-foreground">{decision.mode}</span>
        </div>
        <h2 className={cn("mt-1 font-heading font-bold leading-tight", compact ? "text-base" : "text-xl")}>{decision.headline}</h2>
        <p className="mt-1 text-xs leading-snug text-muted-foreground">{decision.why}</p>
        <div className="mt-3 rounded-lg bg-white p-2 text-xs text-muted-foreground">
          <b className="text-foreground">Decision:</b> {decision.nextAction}
        </div>
      </div>
    </div>
  </section>;
}
function TrackingCenter({ tracking, simulationIndex, onAdvanceSimulation, onToggleTask }: { tracking: CropTrackingPlan; simulationIndex: number; onAdvanceSimulation: () => void; onToggleTask: (taskId: string) => void }) {
  return <section className="rounded-xl border border-[var(--line-soft)] bg-white p-4">
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-primary">Seguimiento</p>
        <h2 className="mt-1 font-heading text-xl font-bold leading-tight">{tracking.phaseLabel}</h2>
        <p className="mt-1 text-sm leading-snug text-muted-foreground">{tracking.summary}</p>
      </div>
      <div className="grid size-12 shrink-0 place-items-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
        <Activity className="size-5" />
      </div>
    </div>

    <div className="mt-4 rounded-xl border border-primary/15 bg-primary/5 p-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold">Ruta para simular</p>
          <p className="mt-1 text-xs text-muted-foreground">Avanza la demo hasta el Dia X.</p>
        </div>
      </div>
      <div className="mt-3 grid gap-2">
        {containmentJourney.map((item, index) => {
          const done = index < simulationIndex;
          const active = index === simulationIndex;
          return <div key={item.day} className={cn("grid grid-cols-[48px_1fr] gap-3 rounded-xl border p-3", done ? "border-primary/25 bg-white" : active ? "border-primary/45 bg-white" : "border-[var(--line-soft)] bg-white/60 opacity-70")}>
            <span className={cn("grid h-9 place-items-center rounded-full text-[11px] font-bold", done ? "bg-primary text-white" : active ? "bg-primary/10 text-primary" : "bg-slate-100 text-muted-foreground")}>{done ? <Check className="size-4" /> : item.day.replace("Dia ", "D")}</span>
            <span className="min-w-0">
              <span className="block text-sm font-bold leading-tight">{item.title}</span>
              <span className="mt-1 block text-xs leading-snug text-muted-foreground">{item.goal}</span>
              {active && <span className="mt-2 block rounded-lg bg-slate-50 px-2 py-1 text-[11px] text-muted-foreground">Prueba esperada: {item.proof}</span>}
            </span>
          </div>;
        })}
      </div>
      <button type="button" onClick={onAdvanceSimulation} disabled={simulationIndex >= containmentJourney.length - 1} className="aa-btn-primary mt-3 flex w-full items-center justify-center gap-2 disabled:opacity-45">
        {simulationIndex >= containmentJourney.length - 1 ? "Plaga contenida en simulacion" : `Simular ${containmentJourney[simulationIndex + 1]?.day}`}
        <ChevronRight className="size-4" />
      </button>
    </div>

    <div className="mt-4 grid grid-cols-2 gap-3">
      <div className="aa-inner p-3">
        <div className="flex items-center gap-2 text-primary"><ShieldCheck className="size-4" /><p className="text-[10px] font-bold uppercase">Contencion</p></div>
        <p className="mt-2 font-heading text-3xl font-bold">{tracking.containmentProgress}%</p>
      </div>
      <div className="aa-inner p-3">
        <div className="flex items-center gap-2 text-primary"><CalendarClock className="size-4" /><p className="text-[10px] font-bold uppercase">Proxima</p></div>
        <p className="mt-2 text-sm font-bold leading-tight">{tracking.nextReviewLabel}</p>
      </div>
    </div>

    {tracking.tasks.length > 0 && <div className="mt-4">
      <p className="text-sm font-bold">Tareas</p>
      <div className="mt-2 grid gap-2">
        {tracking.tasks.map((task) => <button key={task.id} type="button" onClick={() => onToggleTask(task.id)} className={cn("aa-inner flex items-start gap-3 p-3 text-left transition", task.status === "hecho" && "border-primary/30 bg-primary/8")}>
          <span className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border text-[10px]", task.status === "hecho" ? "border-primary bg-primary text-white" : "border-slate-300 text-muted-foreground")}>{task.status === "hecho" ? <Check className="size-3.5" /> : task.priority[0].toUpperCase()}</span>
          <span className="min-w-0"><span className="block text-sm font-bold leading-snug">{task.label}</span><span className="mt-1 block text-xs text-muted-foreground">{task.due} - prioridad {task.priority}</span></span>
        </button>)}
      </div>
    </div>}

    <div className="mt-4">
      <p className="text-sm font-bold">Cierre del foco</p>
      <div className="mt-2 grid gap-2">
        {tracking.criteria.map((criterion) => <div key={criterion.id} className="flex items-center gap-2 rounded-xl border border-[var(--line-soft)] px-3 py-2 text-sm text-muted-foreground">
          {criterion.met ? <Check className="size-4 text-primary" /> : <span className="size-4 rounded-full border border-slate-300" />}
          {criterion.label}
        </div>)}
      </div>
    </div>
  </section>;
}




