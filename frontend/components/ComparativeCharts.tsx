"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from "recharts";

export interface ComparativeRow {
  indicador: string;
  beiru: number;
  pernambues: number;
  salvador: number;
}

export interface RadarRow {
  dimensao: string;
  beiru: number;
  pernambues: number;
}

export function ComparativeCharts({
  barData,
  radarData,
}: {
  barData: ComparativeRow[];
  radarData: RadarRow[];
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Bar Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Indicadores Urbanos e Sociais (%)
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Comparação entre Beiru/Tancredo Neves, Pernambués e Salvador (Censo
          2022).
        </p>
        <div className="mt-4 h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={barData}
              margin={{ top: 10, right: 16, left: 0, bottom: 20 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="indicador"
                tick={{ fontSize: 11, fill: "#475569" }}
                interval={0}
                angle={-12}
                textAnchor="end"
                height={55}
              />
              <YAxis tick={{ fontSize: 11, fill: "#475569" }} unit="%" />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="beiru"
                name="Beiru / TN"
                fill="#4338ca"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="pernambues"
                name="Pernambués"
                fill="#ea580c"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="salvador"
                name="Salvador"
                fill="#64748b"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Radar Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Dimensões do IEVS Exploratório (0–1)
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Índice exploratório de priorização relativa (quanto maior, maior a
          vulnerabilidade relativa em Salvador).
        </p>
        <div className="mt-4 h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="72%" data={radarData}>
              <PolarGrid stroke="#e2e8f0" />
              <PolarAngleAxis
                dataKey="dimensao"
                tick={{ fontSize: 11, fill: "#334155" }}
              />
              <PolarRadiusAxis
                angle={30}
                domain={[0, 1]}
                tick={{ fontSize: 10 }}
              />
              <Radar
                name="Beiru / TN"
                dataKey="beiru"
                stroke="#4338ca"
                fill="#4338ca"
                fillOpacity={0.35}
              />
              <Radar
                name="Pernambués"
                dataKey="pernambues"
                stroke="#ea580c"
                fill="#ea580c"
                fillOpacity={0.3}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Tooltip />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
