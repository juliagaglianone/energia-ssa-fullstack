"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

export interface EpeChartPoint {
  ano: number;
  BA?: number;
  Nordeste?: number;
  Brasil?: number;
}

export interface IvsChartPoint {
  ano: number;
  Brasil?: number;
  Bahia?: number;
  Salvador?: number;
}

export function EnergySeriesCharts({
  tseeSeries,
  kwhSeries,
  ivsSeries,
}: {
  tseeSeries: EpeChartPoint[];
  kwhSeries: EpeChartPoint[];
  ivsSeries: IvsChartPoint[];
}) {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* TSEE Share */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            UCs Residenciais na Tarifa Social (Baixa Renda %)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Anuário Estatístico EPE (2011–2025) · Escala Estadual/Regional/País.
          </p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={tseeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="ano" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit="%" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="BA"
                  name="Bahia (%)"
                  stroke="#4338ca"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="Nordeste"
                  name="Nordeste (%)"
                  stroke="#ea580c"
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="Brasil"
                  name="Brasil (%)"
                  stroke="#64748b"
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Average kWh/month/UC */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            Consumo Médio Mensal por UC Residencial (kWh/mês)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Anuário Estatístico EPE (2011–2025) · Escala Estadual/Regional/País.
          </p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={kwhSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="ano" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit=" kWh" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="BA"
                  name="Bahia (kWh/mês)"
                  stroke="#4338ca"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="Nordeste"
                  name="Nordeste (kWh/mês)"
                  stroke="#ea580c"
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="Brasil"
                  name="Brasil (kWh/mês)"
                  stroke="#64748b"
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* IPEA IVS Series */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Trajetória Histórica do IVS (Atlas IPEA, 2000–2022)
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Salvador e UDHs possuem dados censitários apenas em 2000 e 2010; Bahia
          e Brasil possuem série PNAD até 2022.
        </p>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={ivsSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="ano" tick={{ fontSize: 11 }} />
              <YAxis domain={[0.15, 0.55]} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="Bahia"
                name="Bahia (IVS)"
                stroke="#4338ca"
                strokeWidth={2.5}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="Brasil"
                name="Brasil (IVS)"
                stroke="#64748b"
                strokeWidth={2}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="Salvador"
                name="Salvador (2000–2010)"
                stroke="#ea580c"
                strokeWidth={2.5}
                dot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
