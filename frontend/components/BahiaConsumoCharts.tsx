"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fmtNum } from "@/lib/format";

export interface MercadoPoint {
  ano: number;
  ucsMilhoes?: number;
  consumoTwh?: number;
}

export interface FaixaPoint {
  faixa: string;
  baixaRenda: number;
  convencional: number;
}

export function BahiaConsumoCharts({
  mercado,
  faixas,
  faixasAno,
  pctAte100,
}: {
  mercado: MercadoPoint[];
  faixas: FaixaPoint[];
  faixasAno: number | undefined;
  pctAte100: number | undefined;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Consumidores e consumo residencial */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Consumidores e Consumo Residencial da Bahia
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Unidades consumidoras residenciais (média anual, milhões) e consumo
          residencial total (TWh). Anuário Estatístico EPE (2011–2025) ·
          Escala Estadual.
        </p>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={mercado} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="ano" tick={{ fontSize: 11, fill: "#475569" }} />
              <YAxis
                yAxisId="ucs"
                tick={{ fontSize: 11, fill: "#475569" }}
                tickFormatter={(v: number) => fmtNum(v, 1)}
              />
              <YAxis
                yAxisId="twh"
                orientation="right"
                tick={{ fontSize: 11, fill: "#475569" }}
                tickFormatter={(v: number) => fmtNum(v, 1)}
              />
              <Tooltip
                formatter={(value, name) =>
                  name === "UCs residenciais (mi)"
                    ? [`${fmtNum(Number(value), 2)} mi`, name]
                    : [`${fmtNum(Number(value), 2)} TWh`, name]
                }
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar
                yAxisId="ucs"
                dataKey="ucsMilhoes"
                name="UCs residenciais (mi)"
                fill="#4338ca"
                radius={[3, 3, 0, 0]}
              />
              <Line
                yAxisId="twh"
                type="monotone"
                dataKey="consumoTwh"
                name="Consumo residencial (TWh)"
                stroke="#ea580c"
                strokeWidth={2.5}
                dot={{ r: 2.5 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Distribuição por faixa de consumo */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Consumidores Residenciais por Faixa de Consumo ({faixasAno ?? "—"})
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Milhões de UCs da Bahia por faixa de consumo mensal, separando a
          Tarifa Social (Baixa Renda) das demais. Anuário Estatístico EPE ·
          Escala Estadual.
        </p>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={faixas} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="faixa" tick={{ fontSize: 11, fill: "#475569" }} />
              <YAxis
                tick={{ fontSize: 11, fill: "#475569" }}
                tickFormatter={(v: number) => fmtNum(v, 1)}
              />
              <Tooltip formatter={(value, name) => [`${fmtNum(Number(value), 2)} mi`, name]} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="baixaRenda" name="Baixa Renda (TSEE)" stackId="ucs" fill="#ea580c" />
              <Bar
                dataKey="convencional"
                name="Convencional"
                stackId="ucs"
                fill="#94a3b8"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        {pctAte100 !== undefined && (
          <p className="mt-3 text-xs text-slate-600">
            <strong>{fmtNum(pctAte100, 1)}%</strong> das UCs residenciais da
            Bahia consumiram até 100 kWh/mês. Consumo baixo pode indicar
            restrição de uso, mas também domicílios pequenos: o dado é
            estadual e não identifica famílias em pobreza energética.
          </p>
        )}
      </div>
    </div>
  );
}
