import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveBairroParam } from "../lib/bairros.ts";

const BEIRU = "2927408018";
const PERNAMBUES = "2927408117";
const BARRA = "2927408015";
const validos = new Set([BEIRU, PERNAMBUES, BARRA]);

test("aceita um código de bairro válido", () => {
  assert.equal(resolveBairroParam(BARRA, validos, BEIRU), BARRA);
});

test("sem parâmetro, usa o bairro padrão", () => {
  assert.equal(resolveBairroParam(undefined, validos, BEIRU), BEIRU);
});

test("código inexistente ou vazio cai no padrão", () => {
  assert.equal(resolveBairroParam("123", validos, PERNAMBUES), PERNAMBUES);
  assert.equal(resolveBairroParam("", validos, PERNAMBUES), PERNAMBUES);
});

test("parâmetro repetido (?bairro=a&bairro=b) usa o primeiro", () => {
  assert.equal(resolveBairroParam([BARRA, BEIRU], validos, PERNAMBUES), BARRA);
});
