import assert from "node:assert/strict";
import test from "node:test";
import { answersToFarmerContext, getNextQuestion } from "../lib/agent/interview.ts";

test("la entrevista empieza confirmando papa", () => {
  assert.equal(getNextQuestion({})?.key, "crop");
});

test("la entrevista se detiene si no es papa", () => {
  assert.equal(getNextQuestion({ crop: "no_papa" }), null);
});

test("pregunta por el envés antes de interpretar signos", () => {
  const answers = { crop: "papa", leafSide: "haz" };
  assert.equal(getNextQuestion(answers)?.key, "undersideWhite");
});

test("convierte la entrevista completa en contexto tipado", () => {
  const context = answersToFarmerContext({
    crop: "papa", leafSide: "enves", undersideWhite: "si", rings: "no",
    spread: "aumentando", affectedExtent: "varias_plantas", variety: "canchan", priorAction: "ninguna",
  });
  assert.equal(context.crop, "papa");
  assert.equal(context.undersideWhite, "si");
  assert.equal(context.variety, "canchan");
});



test("con visión primero solo pregunta por el campo si es lo único faltante", () => {
  assert.equal(getNextQuestion({}, ["fieldRisk"])?.key, "fieldRisk");
});

test("una respuesta de campo resuelve avance y extensión a la vez", () => {
  const context = answersToFarmerContext({ fieldRisk: "avanzando" });
  assert.equal(context.spread, "aumentando");
  assert.equal(context.affectedExtent, "gran_parte");
});
