import {
  supabase,
  Observacao,
  BEIRU_CD,
  PERNAMBUES_CD,
  SALVADOR_CD,
  fmtNum,
} from "@/lib/supabase";
import {
  EnergySeriesCharts,
  EpeChartPoint,
  IvsChartPoint,
} from "@/components/EnergySeriesCharts";
import {
  BahiaConsumoCharts,
  FaixaPoint,
  MercadoPoint,
} from "@/components/BahiaConsumoCharts";

export const dynamic = "force-dynamic";

interface FaixaRow {
  ano: number;
  setor_n2: string;
  faixa_consumo: string;
  consumidores_medio: number | null;
}

interface UdhRow {
  codigo_ibge: string;
  nome: string;
  pai_codigo: string;
}

// Faixas da EPE agrupadas em 4 classes comparáveis entre Baixa Renda e
// Convencional (acima de 200 kWh as duas classes usam cortes diferentes).
const FAIXAS = ["0–30 kWh", "31–100 kWh", "101–200 kWh", "> 200 kWh"];

function grupoFaixa(faixa: string): string {
  if (faixa.startsWith("0-30")) return FAIXAS[0];
  if (faixa.startsWith("31-100")) return FAIXAS[1];
  if (faixa.startsWith("101-200")) return FAIXAS[2];
  return FAIXAS[3];
}

async function getEnergyData() {
  const [
    { data: epeObs },
    { data: ivsObs },
    { data: faixaRows },
    { data: udhs },
    { data: acessoObs },
  ] = await Promise.all([
    supabase
      .from("observacoes")
      .select("*")
      .in("indicador_codigo", [
        "epe_pct_uc_baixa_renda",
        "epe_consumo_medio_uc_kwh_mes",
        "epe_consumidores_residenciais",
        "epe_consumo_residencial_mwh",
      ])
      .order("ano", { ascending: true }),
    supabase
      .from("observacoes")
      .select("*")
      .eq("indicador_codigo", "ivs_geral")
      .in("territorio_codigo", ["1", "29", SALVADOR_CD])
      .order("ano", { ascending: true }),
    supabase
      .from("epe_energia_series")
      .select("ano,setor_n2,faixa_consumo,consumidores_medio")
      .eq("territorio_codigo", "BA")
      .neq("faixa_consumo", "TOTAL")
      .order("ano", { ascending: false }),
    supabase
      .from("territories")
      .select("codigo_ibge,nome,pai_codigo")
      .eq("tipo", "udh")
      .order("nome", { ascending: true }),
    supabase
      .from("observacoes")
      .select("*")
      .eq("indicador_codigo", "pct_acesso_eletricidade_ipea")
      .in("ano", [2000, 2010]),
  ]);

  const tseeByYear = new Map<number, EpeChartPoint>();
  const kwhByYear = new Map<number, EpeChartPoint>();
  const mercadoByYear = new Map<number, MercadoPoint>();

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
    } else if (o.territorio_codigo === "29") {
      // Consumidores (UCs) e consumo total: série só da Bahia
      const cur = mercadoByYear.get(o.ano) ?? { ano: o.ano };
      if (o.indicador_codigo === "epe_consumidores_residenciais")
        cur.ucsMilhoes = Number((o.valor / 1e6).toFixed(3));
      else cur.consumoTwh = Number((o.valor / 1e6).toFixed(3));
      mercadoByYear.set(o.ano, cur);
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

  // Distribuição por faixa de consumo no ano mais recente da série
  const rows = (faixaRows as FaixaRow[] | null) ?? [];
  const faixasAno = rows[0]?.ano;
  const faixas: FaixaPoint[] = FAIXAS.map((faixa) => ({
    faixa,
    baixaRenda: 0,
    convencional: 0,
  }));
  rows
    .filter((r) => r.ano === faixasAno && r.consumidores_medio !== null)
    .forEach((r) => {
      const ponto = faixas[FAIXAS.indexOf(grupoFaixa(r.faixa_consumo))];
      const ucs = (r.consumidores_medio ?? 0) / 1e6;
      if (r.setor_n2 === "Baixa Renda") ponto.baixaRenda += ucs;
      else ponto.convencional += ucs;
    });
  const totalUcs = faixas.reduce((s, f) => s + f.baixaRenda + f.convencional, 0);
  const ate100 = faixas
    .slice(0, 2)
    .reduce((s, f) => s + f.baixaRenda + f.convencional, 0);

  // Escala local: acesso à energia elétrica nas UDHs dos bairros-alvo
  const acesso = (acessoObs as Observacao[] | null) ?? [];
  const valorAcesso = (codigo: string, ano: number) =>
    acesso.find((o) => o.territorio_codigo === codigo && o.ano === ano)?.valor;
  const udhRows = ((udhs as UdhRow[] | null) ?? []).map((u) => ({
    ...u,
    bairro:
      u.pai_codigo === BEIRU_CD
        ? "Beiru / Tancredo Neves"
        : u.pai_codigo === PERNAMBUES_CD
          ? "Pernambués"
          : "—",
    v2000: valorAcesso(u.codigo_ibge, 2000),
    v2010: valorAcesso(u.codigo_ibge, 2010),
  }));
  const udh2010 = udhRows
    .map((u) => u.v2010)
    .filter((v): v is number => v !== undefined);

  return {
    tseeSeries: Array.from(tseeByYear.values()).sort((a, b) => a.ano - b.ano),
    kwhSeries: Array.from(kwhByYear.values()).sort((a, b) => a.ano - b.ano),
    ivsSeries: Array.from(ivsByYear.values()).sort((a, b) => a.ano - b.ano),
    mercado: Array.from(mercadoByYear.values()).sort((a, b) => a.ano - b.ano),
    faixas: faixas.map((f) => ({
      ...f,
      baixaRenda: Number(f.baixaRenda.toFixed(3)),
      convencional: Number(f.convencional.toFixed(3)),
    })),
    faixasAno,
    pctAte100: totalUcs > 0 ? (ate100 / totalUcs) * 100 : undefined,
    udhRows,
    minUdh2010: udh2010.length ? Math.min(...udh2010) : undefined,
    salvadorAcesso: {
      v2000: valorAcesso(SALVADOR_CD, 2000),
      v2010: valorAcesso(SALVADOR_CD, 2010),
    },
  };
}

function pct(v: number | undefined) {
  return v === undefined ? "—" : `${fmtNum(v, 2)}%`;
}

export default async function EnergiaPage() {
  const {
    tseeSeries,
    kwhSeries,
    ivsSeries,
    mercado,
    faixas,
    faixasAno,
    pctAte100,
    udhRows,
    minUdh2010,
    salvadorAcesso,
  } = await getEnergyData();
  const latestTsee = tseeSeries[tseeSeries.length - 1];
  const latestKwh = kwhSeries[kwhSeries.length - 1];
  const latestMercado = mercado[mercado.length - 1];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Séries Históricas: Energia Elétrica (EPE) &amp; IVS (IPEA)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Contextualização macro-energética da Bahia e do Nordeste frente ao
          Brasil, evolução histórica da vulnerabilidade social e o dado local
          de acesso à energia nos bairros-alvo.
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
        . O único dado energético em escala local está na seção final.
      </div>

      <div className="flex items-center gap-2">
        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
          Escala estadual
        </span>
        <h2 className="text-lg font-bold text-slate-900">
          Bahia, Nordeste e Brasil (EPE)
        </h2>
      </div>

      {latestTsee && latestKwh && latestMercado && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
              Bahia · Consumidores Residenciais ({latestMercado.ano})
            </p>
            <p className="mt-1 text-2xl font-bold text-indigo-700">
              {fmtNum(latestMercado.ucsMilhoes, 2)} mi
            </p>
            <p className="text-xs text-slate-500">
              unidades consumidoras (média anual)
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">
              Bahia · Consumo Residencial ({latestMercado.ano})
            </p>
            <p className="mt-1 text-2xl font-bold text-indigo-700">
              {fmtNum(latestMercado.consumoTwh, 2)} TWh
            </p>
            <p className="text-xs text-slate-500">consumo total no ano</p>
          </div>
        </div>
      )}

      <BahiaConsumoCharts
        mercado={mercado}
        faixas={faixas}
        faixasAno={faixasAno}
        pctAte100={pctAte100}
      />

      <EnergySeriesCharts
        tseeSeries={tseeSeries}
        kwhSeries={kwhSeries}
        ivsSeries={ivsSeries}
      />

      {/* Local scale */}
      <section className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm">
        <div className="border-b border-emerald-200 bg-emerald-50/60 px-6 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              Escala local
            </span>
            <h2 className="text-lg font-bold text-slate-900">
              Acesso à energia elétrica nos bairros-alvo (IPEA, UDHs)
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Percentual da população em domicílios com energia elétrica nas
            Unidades de Desenvolvimento Humano (UDHs) que cobrem os bairros,
            segundo o Atlas da Vulnerabilidade Social (Censos 2000 e 2010).
            Em 2010, o menor valor entre as UDHs foi{" "}
            <strong>{pct(minUdh2010)}</strong>: o acesso físico à rede já era
            praticamente universal, e a vulnerabilidade energética local está
            mais ligada a custo, uso e conforto térmico.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-3">Bairro</th>
                <th className="px-4 py-3">UDH</th>
                <th className="px-4 py-3">2000</th>
                <th className="px-4 py-3">2010</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {udhRows.map((u) => (
                <tr key={u.codigo_ibge} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-2.5 font-medium text-slate-800">
                    {u.bairro}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">{u.nome}</td>
                  <td className="px-4 py-2.5 font-mono">{pct(u.v2000)}</td>
                  <td className="px-4 py-2.5 font-mono">{pct(u.v2010)}</td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-semibold">
                <td className="px-4 py-2.5 text-slate-800">Salvador</td>
                <td className="px-4 py-2.5 text-slate-600">Município</td>
                <td className="px-4 py-2.5 font-mono">{pct(salvadorAcesso.v2000)}</td>
                <td className="px-4 py-2.5 font-mono">{pct(salvadorAcesso.v2010)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
