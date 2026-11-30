import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  TAPE_MARKS,
  TAPE_STEPS,
  fractionToValue,
  markFraction,
  stepsToValue,
  thumbCenterCss,
  valueToFraction,
  valueToSteps,
} from "./tapeScale.ts";

const LABEL_VALUES = [1, 12, 25, 50, 75, 100];

describe("tapeScale", () => {
  it("las marcas son 1, 12, 25, 50, 75, 100+", () => {
    assert.deepEqual(
      TAPE_MARKS.map((m) => m.label),
      ["1", "12", "25", "50", "75", "100+"],
    );
  });

  it("la posición de cada valor de etiqueta coincide con la de su etiqueta", () => {
    TAPE_MARKS.forEach((mark, index) => {
      assert.equal(valueToFraction(mark.value), markFraction(index));
    });
    assert.equal(valueToFraction(1), 0);
    assert.equal(valueToFraction(100), 1);
  });

  it("ida y vuelta: valor -> posición -> valor", () => {
    for (const v of LABEL_VALUES) {
      assert.equal(fractionToValue(valueToFraction(v)), v);
      assert.equal(stepsToValue(valueToSteps(v)), v);
    }
  });

  it("ida y vuelta para todo entero 1..100", () => {
    for (let v = 1; v <= 100; v += 1) assert.equal(stepsToValue(valueToSteps(v)), v);
  });

  it("14 queda a la derecha de la etiqueta 12 (bug original)", () => {
    assert.ok(valueToFraction(14) > valueToFraction(12));
    assert.ok(valueToFraction(14) < valueToFraction(25));
  });

  it("es monótona creciente", () => {
    for (let v = 2; v <= 100; v += 1) assert.ok(valueToFraction(v) > valueToFraction(v - 1));
  });

  it("valores por encima del máximo fijan la perilla al final", () => {
    assert.equal(valueToFraction(101), 1);
    assert.equal(valueToFraction(5000), 1);
    assert.equal(valueToSteps(5000), TAPE_STEPS);
  });

  it("valores por debajo del mínimo o inválidos fijan la perilla al inicio", () => {
    assert.equal(valueToFraction(0), 0);
    assert.equal(valueToFraction(-3), 0);
    assert.equal(valueToFraction(Number.NaN), 0);
  });

  it("posiciones fuera de rango se acotan", () => {
    assert.equal(fractionToValue(-1), 1);
    assert.equal(fractionToValue(2), 100);
  });

  it("el centro de la perilla compensa su ancho", () => {
    assert.equal(thumbCenterCss(0, 28), "calc(14px + (100% - 28px) * 0)");
    assert.equal(thumbCenterCss(0.2, 28), "calc(14px + (100% - 28px) * 0.2)");
  });
});
