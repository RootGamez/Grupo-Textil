import assert from "node:assert/strict";
import { test } from "node:test";
import { formatStat, parseStat } from "./statValue.ts";

test("separa prefijo, número y sufijo de '+20'", () => {
  assert.deepEqual(parseStat("+20"), { prefix: "+", target: 20, suffix: "" });
});

test("separa el sufijo de '100%'", () => {
  assert.deepEqual(parseStat("100%"), { prefix: "", target: 100, suffix: "%" });
});

test("acepta un número simple", () => {
  assert.deepEqual(parseStat("3"), { prefix: "", target: 3, suffix: "" });
});

test("devuelve null cuando no hay número que animar", () => {
  assert.equal(parseStat("Siempre"), null);
});

test("formatStat redondea y recompone el texto", () => {
  const parts = { prefix: "+", target: 20, suffix: "" };
  assert.equal(formatStat(parts, 7.6), "+8");
  assert.equal(formatStat(parts, 20), "+20");
});
