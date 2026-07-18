import { runAgentPipeline, type AgentInput } from "@/lib/agent/playbook";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_IMAGE_BASE64_LENGTH = Math.ceil((3 * 1024 * 1024 * 4) / 3) + 4;
const MEDIA = new Set(["image/jpeg", "image/png", "image/webp"]);

function validImage(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_IMAGE_BASE64_LENGTH;
}

function validInput(value: unknown): value is AgentInput {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<AgentInput>;
  const coordsValid = (v.latitude === undefined && v.longitude === undefined) ||
    (typeof v.latitude === "number" && v.latitude >= -90 && v.latitude <= 90 &&
      typeof v.longitude === "number" && v.longitude >= -180 && v.longitude <= 180);
  return typeof v.caseId === "string" && v.caseId.length >= 6 && v.caseId.length <= 80 &&
    validImage(v.imageBase64) && (v.baselineImageBase64 === undefined || validImage(v.baselineImageBase64)) &&
    typeof v.mediaType === "string" && MEDIA.has(v.mediaType) && coordsValid &&
    Boolean(v.farmer && ["papa", "no_papa", "no_sabe"].includes(v.farmer.crop) &&
      ["haz", "enves", "ambas", "no_sabe"].includes(v.farmer.leafSide) &&
      ["si", "no", "no_reviso", "no_sabe"].includes(v.farmer.undersideWhite) &&
      ["si", "no", "no_sabe"].includes(v.farmer.rings) &&
      ["canchan", "serranita", "otra", "no_sabe"].includes(v.farmer.variety) &&
      ["no_sabe", "igual", "aumentando"].includes(v.farmer.spread) &&
      ["no_sabe", "una_planta", "varias_plantas", "gran_parte"].includes(v.farmer.affectedExtent) &&
      ["no_sabe", "ninguna", "ya_actuo"].includes(v.farmer.priorAction));
}

const encode = (data: unknown) => new TextEncoder().encode(`data: ${JSON.stringify(data)}\n\n`);

export async function POST(request: Request) {
  let input: unknown;
  try { input = await request.json(); } catch { return Response.json({ error: "Solicitud JSON inválida." }, { status: 400 }); }
  if (!validInput(input)) return Response.json({ error: "Revisa la foto y los datos del caso." }, { status: 400 });
  const stream = new ReadableStream({
    async start(controller) {
      try { for await (const event of runAgentPipeline(input)) controller.enqueue(encode(event)); }
      catch (error) { controller.enqueue(encode({ step: "error", message: error instanceof Error ? error.message : "Error inesperado." })); }
      finally { controller.close(); }
    },
  });
  return new Response(stream, { headers: {
    "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no",
  } });
}
