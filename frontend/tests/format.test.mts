import { test } from "node:test";
import assert from "node:assert/strict";
import { fmtBrl, fmtInt, fmtNum } from "../lib/format.ts";

test("fmtNum usa vírgula decimal e ponto de milhar", () => {
  assert.equal(fmtNum(23425.51, 1), "23.425,5");
  assert.equal(fmtNum(0.60384, 3), "0,604");
  assert.equal(fmtNum(74.4), "74,4");
});

test("fmtInt arredonda e separa milhares", () => {
  assert.equal(fmtInt(38329), "38.329");
  assert.equal(fmtInt(2417678.6), "2.417.679");
});

test("fmtBrl formata em reais com duas casas", () => {
  // Intl usa espaço não separável entre "R$" e o valor
  assert.match(fmtBrl(1212), /^R\$\s1\.212,00$/);
  assert.match(fmtBrl(3104.96), /^R\$\s3\.104,96$/);
});

test("valores ausentes viram travessão", () => {
  for (const fmt of [fmtNum, fmtInt, fmtBrl]) {
    assert.equal(fmt(null), "—");
    assert.equal(fmt(undefined), "—");
    assert.equal(fmt(Number.NaN), "—");
  }
});
