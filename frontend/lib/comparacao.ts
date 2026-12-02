import { fmtNum } from "./format.ts";

type Valor = number | null | undefined;

function invalido(v: Valor): v is null | undefined {
  return v === null || v === undefined || Number.isNaN(v);
}

/** Número com sinal explícito (+ ou −); zero sai sem sinal. */
export function fmtSinal(val: number, decimals = 1): string {
  const abs = fmtNum(Math.abs(val), decimals);
  if (abs === fmtNum(0, decimals)) return abs;
  return `${val > 0 ? "+" : "−"}${abs}`;
}

/** Diferença entre duas taxas (%), em pontos percentuais. */
export function difPp(a: Valor, b: Valor): string {
  if (invalido(a) || invalido(b)) return "—";
  return `${fmtSinal(a - b, 1)} p.p.`;
}

/**
 * Diferença entre dois níveis (renda, densidade...): absoluta, na unidade do
 * indicador, e relativa ao segundo valor, em %.
 */
export function difNivel(
  a: Valor,
  b: Valor,
  { decimals = 1, prefixo = "", sufixo = "" } = {}
): string {
  if (invalido(a) || invalido(b) || b === 0) return "—";
  const dif = a - b;
  const abs = fmtSinal(dif, decimals);
  const sinal = abs.startsWith("+") || abs.startsWith("−") ? abs[0] : "";
  const absoluta = `${sinal}${prefixo}${abs.slice(sinal.length)}${sufixo}`;
  return `${absoluta} (${fmtSinal((dif / b) * 100, 1)}%)`;
}
