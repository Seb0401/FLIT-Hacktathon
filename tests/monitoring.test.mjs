import assert from "node:assert/strict";
import test from "node:test";
import { buildMonitoringProtocol, MAX_ROUNDS_WITHOUT_IMPROVEMENT } from "../lib/agent/monitoring.ts";

const DAY = 24 * 60 * 60 * 1000;
const OPENED = Date.parse("2026-07-18T15:00:00.000Z");

function run(overrides = {}) {
  const { assessment, decision, ...rest } = overrides;
  return {
    at: new Date(OPENED).toISOString(),
    followUp: false,
    assessment: {
      classification: "rancha_compatible",
      label: "Compatible con posible rancha",
      comparison: null,
      ...assessment,
    },
    reasoning: { recommendedEvidence: [] },
    decision: {
      status: "accion_hoy",
      urgency: "hoy",
      headline: "Sintomas compatibles con posible rancha",
      actionToday: ["Marcar el foco."],
      nextReviewHours: 48,
      missingEvidence: [],
      escalationReasons: [],
      ...decision,
    },
    ...rest,
  };
}

function followUp(daysAfterOpen, change, decision = {}) {
  return run({
    at: new Date(OPENED + daysAfterOpen * DAY).toISOString(),
    followUp: true,
    assessment: { comparison: { change }, label: `Seguimiento ${change}` },
    decision: { nextReviewHours: 48, ...decision },
  });
}

test("sin evaluaciones pide la primera foto", () => {
  const protocol = buildMonitoringProtocol({ runs: [], now: OPENED });
  assert.equal(protocol.state, "abierto");
  assert.equal(protocol.isCheckpointDue, true);
  assert.equal(protocol.nextDayLabel, "Día 0");
});

test("la linea base programa el siguiente checkpoint desde nextReviewHours", () => {
  const protocol = buildMonitoringProtocol({ runs: [run()], now: OPENED });
  assert.equal(protocol.state, "abierto");
  assert.equal(protocol.isCheckpointDue, false);
  assert.equal(protocol.hoursUntilNextCheckpoint, 48);
  // 48 h despues de la linea base (Dia 0) cae en el Dia 2.
  assert.equal(protocol.nextDayLabel, "Día 2");
  assert.equal(protocol.rounds.at(-1).status, "programado");
});

test("el checkpoint vence cuando pasa el tiempo programado", () => {
  const protocol = buildMonitoringProtocol({ runs: [run()], now: OPENED + 2 * DAY });
  assert.equal(protocol.isCheckpointDue, true);
  assert.equal(protocol.rounds.at(-1).status, "vencido");
  assert.match(protocol.nextInstruction, /Registrar revisión/);
});

test("dos seguimientos consecutivos con mejora contienen el foco", () => {
  const protocol = buildMonitoringProtocol({
    runs: [run(), followUp(2, "mejorando"), followUp(4, "mejorando")],
    now: OPENED + 4 * DAY,
  });
  assert.equal(protocol.state, "contenido");
  assert.equal(protocol.trend, "mejorando");
  assert.equal(protocol.isCheckpointDue, false);
  assert.equal(protocol.nextDueAt, null);
  assert.match(protocol.closingReason, /consecutivas con mejora/);
});

test("un seguimiento que empeora deriva el caso", () => {
  const protocol = buildMonitoringProtocol({
    runs: [
      run(),
      followUp(2, "empeorando", {
        status: "escalado",
        nextReviewHours: null,
        escalationReasons: ["La comparación visual sugiere empeoramiento."],
      }),
    ],
    now: OPENED + 2 * DAY,
  });
  assert.equal(protocol.state, "derivado");
  assert.equal(protocol.trend, "empeorando");
  assert.equal(protocol.closingReason, "La comparación visual sugiere empeoramiento.");
});

test("tres seguimientos sin mejora fuerzan la derivacion aunque la politica no escale", () => {
  const runs = [run()];
  for (let index = 1; index <= MAX_ROUNDS_WITHOUT_IMPROVEMENT; index += 1) {
    runs.push(followUp(index * 2, "no_comparable", { status: "en_seguimiento" }));
  }
  const protocol = buildMonitoringProtocol({ runs, now: OPENED + 6 * DAY });
  assert.equal(protocol.state, "derivado");
  assert.match(protocol.closingReason, /sin mejora clara/);
  assert.equal(protocol.nextDueAt, null);
});

test("las rondas completadas conservan el dia real y su resultado", () => {
  const protocol = buildMonitoringProtocol({
    runs: [run(), followUp(2, "mejorando")],
    now: OPENED + 2 * DAY,
  });
  const [base, second] = protocol.rounds;
  assert.equal(base.dayLabel, "Día 0");
  assert.equal(base.outcome, "linea_base");
  assert.equal(second.dayLabel, "Día 2");
  assert.equal(second.outcome, "mejorando");
  assert.equal(protocol.followUpsCompleted, 1);
});
