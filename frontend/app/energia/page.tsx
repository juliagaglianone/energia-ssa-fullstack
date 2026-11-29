import {
  supabase,
  Observacao,
  SALVADOR_CD,
  fmtNum,
} from "@/lib/supabase";
import {
  EnergySeriesCharts,
  EpeChartPoint,
  IvsChartPoint,
} from "@/components/EnergySeriesCharts";

export const dynamic = "force-dynamic";

async function getEnergyData() {
  const [{ data: epeObs }, { data: ivsObs }] = await Promise.all([
    supabase
      .from("observacoes")
      .select("*")
      .in("indicador_codigo", [
        "epe_pct_uc_baixa_renda",
        "epe_consumo_medio_uc_kwh_mes",
      ])
      .order("ano", { ascending: true }),
    supabase
      .from("observacoes")
      .select("*")
      .eq("indicador_codigo", "ivs_geral")
      .in("territorio_codigo", ["1", "29", SALVADOR_CD])
      .order("ano", { ascending: true }),
  ]);

  const tseeByYear = new Map<number, EpeChartPoint>();
  const kwhByYear = new Map<number, EpeChartPoint>();

  ((epeObs as Observacao[] | null) ?? []).forEach((o) => {
    const key =
      o.territorio_codigo === "29"
        ? "BA"
        : o.territorio_codigo === "2"
          ? "Nordeste"
          : "Brasil";
    if (o.indicador_codigo === "epe_pct_uc_baixa_renda") {
      const cur = tseeByYear.get(o.ano) ?? { ano: o.ano };
      cur[key] = Number(o.valor.toFixed(2));
      tseeByYear.set(o.ano, cur);
    } else if (o.indicador_codigo === "epe_consumo_medio_uc_kwh_mes") {
      const cur = kwhByYear.get(o.ano) ?? { ano: o.ano };
      cur[key] = Number(o.valor.toFixed(2));
      kwhByYear.set(o.ano, cur);
    }
  });

  const ivsByYear = new Map<number, IvsChartPoint>();
  ((ivsObs as Observacao[] | null) ?? []).forEach((o) => {
    const cur = ivsByYear.get(o.ano) ?? { ano: o.ano };
    if (o.territorio_codigo === "1") cur.Brasil = Number(o.valor.toFixed(3));
    if (o.territorio_codigo === "29") cur.Bahia = Number(o.valor.toFixed(3));
    if (o.territorio_codigo === SALVADOR_CD)
      cur.Salvador = Number(o.valor.toFixed(3));
    ivsByYear.set(o.ano, cur);
  });

  return {
    tseeSeries: Array.from(tseeByYear.values()).sort((a, b) => a.ano - b.ano),
    kwhSeries: Array.from(kwhByYear.values()).sort((a, b) => a.ano - b.ano),
    ivsSeries: Array.from(ivsByYear.values()).sort((a, b) => a.ano - b.ano),
  };
}

export default async function EnergiaPage() {
  const { tseeSeries, kwhSeries, ivsSeries } = await getEnergyData();
  const latestTsee = tseeSeries[tseeSeries.length - 1];
  const latestKwh = kwhSeries[kwhSeries.length - 1];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Séries Históricas: Energia Elétrica (EPE) &amp; IVS (IPEA)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Contextualização macro-energética da Bahia e do Nordeste frente ao
          Brasil e evolução histórica da vulnerabilidade social.
        </p>
      </div>

      {/* Scale Warning */}
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
        <strong>Segregação estrita de escala:</strong> Os registros da{" "}
        <strong>EPE</strong> (Anuário Estatístico 2025) existem apenas nos
        níveis <strong>Bahia (UF)</strong>, <strong>Nordeste</strong> e{" "}
        <strong>Brasil</strong>. Eles contextualizam a restrição estrutural de
        consumo e o peso da Tarifa Social (TSEE), mas{" "}
        <strong>
          não devem ser atribuídos diretamente aos bairros Beiru/Tancredo Neves
          ou Pernambués
        </strong>
        .
      </div>

      {latestTsee && latestKwh && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">
              Bahia · Baixa Renda ({latestTsee.ano})
            </p>
            <p className="mt-1 text-2xl font-bold text-indigo-700">
              {fmtNum(latestTsee.BA, 1)}%
            </p>
            <p className="text-xs text-slate-500">
              vs {fmtNum(latestTsee.Brasil, 1)}% na média Brasil
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">
              Bahia · Consumo Médio ({latestKwh.ano})
            </p>
            <p className="mt-1 text-2xl font-bold text-indigo-700">
              {fmtNum(latestKwh.BA, 1)} kWh/mês
            </p>
            <p className="text-xs text-slate-500">
              vs {fmtNum(latestKwh.Brasil, 1)} kWh/mês no Brasil
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">
              Acesso Físico à Rede (IPEA 2010)
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">
              &gt; 99,4%
            </p>
            <p className="text-xs text-slate-500">
              UDHs locais já tinham conexão física quase universal
            </p>
          </div>
        </div>
      )}

      <EnergySeriesCharts
        tseeSeries={tseeSeries}
        kwhSeries={kwhSeries}
        ivsSeries={ivsSeries}
      />
    </div>
  );
}
