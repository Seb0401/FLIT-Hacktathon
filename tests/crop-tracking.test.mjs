import assert from "node:assert/strict";
import test from "node:test";
import { buildCropTrackingPlan } from "../lib/agent/crop-tracking.ts";

function run(overrides = {}) {
  return {
    at: "2026-07-18T15:00:00.000Z",
    followUp: false,
    assessment: {
      classification: "rancha_compatible",
      label: "Compatible con posible rancha",
      comparison: null,
    },
    reasoning: {
      recommendedEvidence: [],
    },
    decision: {
      status: "accion_hoy",
      urgency: "hoy",
      headline: "Sintomas compatibles con posible rancha",
      actionToday: ["Marcar el foco y revisar plantas cercanas."],
      nextReviewHours: 48,
      missingEvidence: [],
    },
    ...overrides,
  };
}

test("arma tareas y revision para una intervencion activa", () => {
  const plan = buildCropTrackingPlan([run()]);
  assert.equal(plan.phase, "intervencion");
  assert.equal(plan.nextReviewLabel, "En 48 h");
  assert.equal(plan.tasks.some((task) => task.id === "next-review"), true);
});

test("marca derivacion cuando el seguimiento empeora", () => {
  const plan = buildCropTrackingPlan([
    run(),
    run({
      at: "2026-07-20T15:00:00.000Z",
      followUp: true,
      assessment: { classification: "rancha_compatible", label: "Empeorando", comparison: { change: "empeorando" } },
      decision: { status: "escalado", urgency: "hoy", headline: "Comparte el caso con un tecnico hoy", actionToday: [], nextReviewHours: null, missingEvidence: [] },
    }),
  ]);
  assert.equal(plan.phase, "derivado");
  assert.equal(plan.tasks.some((task) => task.id === "share-with-technician"), true);
});

test("sube progreso de contencion con seguimiento mejorando", () => {
  const plan = buildCropTrackingPlan([
    run(),
    run({
      at: "2026-07-20T15:00:00.000Z",
      followUp: true,
      assessment: { classification: "sana", label: "Sin avance visible", comparison: { change: "mejorando" } },
      decision: { status: "controlado", urgency: "72_horas", headline: "No se observa avance", actionToday: [], nextReviewHours: 72, missingEvidence: [] },
    }),
  ]);
  assert.equal(plan.phase, "contencion");
  assert.equal(plan.containmentProgress, 100);
});
