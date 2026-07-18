import assert from "node:assert/strict";
import test from "node:test";
import { decideCase } from "../lib/agent/case-policy.ts";

const weather = { available: false, days: [], blightRiskNote: null };
const farmer = { crop: "papa", leafSide: "ambas", undersideWhite: "no", rings: "no", variety: "no_sabe", spread: "no_sabe", affectedExtent: "no_sabe", priorAction: "ninguna" };

function assessment(overrides = {}) {
  return {
    diagnosable: true,
    cropMatch: "papa",
    leafView: "haz",
    whiteGrowth: "incierto",
    quality: { score: 0.9, issues: [], guidance: [] },
    lesions: [{ label: "rancha_compatible", box: [100, 100, 300, 300], confidence: 0.86 }],
    classification: "rancha_compatible",
    label: "Compatible con posible rancha",
    confidence: 0.86,
    observations: ["Lesión irregular visible"],
    limitations: [],
    comparison: null,
    ...overrides,
  };
}

test("se abstiene cuando la foto no es evaluable", () => {
  const result = decideCase({
    assessment: assessment({ diagnosable: false, quality: { score: 0.3, issues: ["borrosa"], guidance: ["mejor enfoque"] } }),
    farmer, weather, isFollowUp: false,
  });
  assert.equal(result.status, "necesita_evidencia");
  assert.equal(result.nextReviewHours, null);
});

test("una sospecha compatible produce acción y revisión, no una prescripción", () => {
  const result = decideCase({ assessment: assessment(), farmer, weather, isFollowUp: false });
  assert.equal(result.status, "accion_hoy");
  assert.equal(result.nextReviewHours, 48);
  assert.equal(result.actionToday.some((item) => /dosis|fungicida|mancozeb|cobre/i.test(item)), false);
});

test("propagación declarada escala el caso", () => {
  const result = decideCase({ assessment: assessment(), farmer: { ...farmer, spread: "aumentando" }, weather, isFollowUp: false });
  assert.equal(result.status, "escalado");
  assert.match(result.escalationReasons.join(" "), /aumentando/i);
});

test("un problema diferente queda fuera de alcance", () => {
  const result = decideCase({ assessment: assessment({ classification: "otro_problema" }), farmer, weather, isFollowUp: false });
  assert.equal(result.status, "escalado");
});

test("un seguimiento que empeora se deriva", () => {
  const result = decideCase({
    assessment: assessment({ comparison: { change: "empeorando", evidence: ["mayor extensión"] } }),
    farmer, weather, isFollowUp: true,
  });
  assert.equal(result.status, "escalado");
  assert.match(result.escalationReasons.join(" "), /empeoramiento/i);
});



test("un patrón visual mixto exige evidencia y no fuerza una clase", () => {
  const result = decideCase({
    assessment: assessment({
      lesions: [
        { label: "rancha_compatible", box: [100, 100, 300, 300], confidence: 0.86 },
        { label: "alternariosis_compatible", box: [400, 400, 600, 600], confidence: 0.8 },
      ],
    }),
    farmer, weather, isFollowUp: false,
  });
  assert.equal(result.status, "necesita_evidencia");
  assert.match(result.headline, /señales mezcladas/i);
});
