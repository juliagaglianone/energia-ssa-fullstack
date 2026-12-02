import { test } from "node:test";
import assert from "node:assert/strict";
import { difNivel, difPp, fmtSinal } from "../lib/comparacao.ts";

test("fmtSinal mostra + ou − e omite o sinal no zero", () => {
  assert.equal(fmtSinal(9.25), "+9,3");
  assert.equal(fmtSinal(-28.1), "−28,1");
  assert.equal(fmtSinal(0.01), "0,0");
});

test("difPp compara taxas em pontos percentuais", () => {
  // Sem arborização: Beiru / TN (74,4%) x Salvador (65,2%)
  assert.equal(difPp(74.4, 65.2), "+9,2 p.p.");
  // Coleta direta: Beiru / TN (29,2%) x Salvador (57,3%)
  assert.equal(difPp(29.2, 57.3), "−28,1 p.p.");
});

test("difNivel mostra diferença absoluta e relativa", () => {
  // Densidade: Beiru / TN x Salvador
  assert.equal(
    difNivel(23425.51, 7866.77, { sufixo: " hab/km²" }),
    "+15.558,7 hab/km² (+197,8%)"
  );
  // Renda média: Beiru / TN x Salvador
  assert.equal(
    difNivel(2035.87, 3104.96, { decimals: 2, prefixo: "R$ " }),
    "−R$ 1.069,09 (−34,4%)"
  );
  assert.equal(difNivel(1212, 1212, { decimals: 2, prefixo: "R$ " }), "R$ 0,00 (0,0%)");
});

test("valores ausentes ou base zero viram travessão", () => {
  assert.equal(difPp(null, 10), "—");
  assert.equal(difPp(10, undefined), "—");
  assert.equal(difNivel(5, 0), "—");
  assert.equal(difNivel(Number.NaN, 3), "—");
});
