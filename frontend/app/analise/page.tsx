import {
  supabase,
  BEIRU_CD,
  PERNAMBUES_CD,
  SALVADOR_CD,
  IevsBairro,
  Observacao,
  fmtBrl,
  fmtInt,
  fmtNum,
} from "@/lib/supabase";
import {
  ComparativeCharts,
  ComparativeRow,
  RadarRow,
} from "@/components/ComparativeCharts";
import { DiferencasTerritoriais } from "@/components/DiferencasTerritoriais";

export const dynamic = "force-dynamic";

async function getAnaliseData() {
  const [{ data: allBairros }, { data: ssaObs }] = await Promise.all([
    supabase
      .from("ievs_bairros")
      .select("*")
      .order("ievs_rank_salvador", { ascending: true }),
    supabase
      .from("observacoes")
      .select("*")
      .eq("territorio_codigo", SALVADOR_CD)
      .eq("ano", 2022),
  ]);

  const list = (allBairros as IevsBairro[] | null) ?? [];
  const beiru = list.find((b) => b.cd_bairro === BEIRU_CD);
  const pernambues = list.find((b) => b.cd_bairro === PERNAMBUES_CD);

  const ssaMap = new Map<string, number>();
  (ssaObs as Observacao[] | null)?.forEach((o) =>
    ssaMap.set(o.indicador_codigo, o.valor)
  );

  return { list, beiru, pernambues, ssaMap };
}

export default async function AnalisePage() {
  const { list, beiru, pernambues, ssaMap } = await getAnaliseData();

  const barData: ComparativeRow[] = [
    {
      indicador: "Pop. Negra",
      beiru: Number((beiru?.pct_pop_negra ?? 0).toFixed(1)),
      pernambues: Number((pernambues?.pct_pop_negra ?? 0).toFixed(1)),
      salvador: Number((ssaMap.get("pct_pop_negra") ?? 0).toFixed(1)),
    },
    {
      indicador: "Sem Arborização",
      beiru: Number((beiru?.pct_sem_arborizacao ?? 0).toFixed(1)),
      pernambues: Number((pernambues?.pct_sem_arborizacao ?? 0).toFixed(1)),
      salvador: Number((ssaMap.get("pct_sem_arborizacao") ?? 0).toFixed(1)),
    },
    {
      indicador: "Coleta Direta",
      beiru: Number((beiru?.pct_coleta_lixo_direta ?? 0).toFixed(1)),
      pernambues: Number((pernambues?.pct_coleta_lixo_direta ?? 0).toFixed(1)),
      salvador: Number((ssaMap.get("pct_coleta_lixo_direta") ?? 0).toFixed(1)),
    },
    {
      indicador: "Esgoto Adequado",
      beiru: Number((beiru?.pct_esgoto_adequado ?? 0).toFixed(1)),
      pernambues: Number((pernambues?.pct_esgoto_adequado ?? 0).toFixed(1)),
      salvador: Number((ssaMap.get("pct_esgoto_adequado") ?? 0).toFixed(1)),
    },
    {
      indicador: "Ilum. Pública",
      beiru: Number((beiru?.pct_iluminacao_publica ?? 0).toFixed(1)),
      pernambues: Number((pernambues?.pct_iluminacao_publica ?? 0).toFixed(1)),
      salvador: Number((ssaMap.get("pct_iluminacao_publica") ?? 0).toFixed(1)),
    },
    {
      indicador: "Analf. 15+",
      beiru: Number((beiru?.taxa_analfabetismo_15m ?? 0).toFixed(1)),
      pernambues: Number((pernambues?.taxa_analfabetismo_15m ?? 0).toFixed(1)),
      salvador: Number((ssaMap.get("taxa_analfabetismo_15m") ?? 0).toFixed(1)),
    },
  ];

  const radarData: RadarRow[] = [
    {
      dimensao: "Dim. Renda",
      beiru: Number((beiru?.ievs_dim_renda ?? 0).toFixed(3)),
      pernambues: Number((pernambues?.ievs_dim_renda ?? 0).toFixed(3)),
    },
    {
      dimensao: "Dim. Habitação",
      beiru: Number((beiru?.ievs_dim_habitacao ?? 0).toFixed(3)),
      pernambues: Number((pernambues?.ievs_dim_habitacao ?? 0).toFixed(3)),
    },
    {
      dimensao: "Dim. Urbana",
      beiru: Number((beiru?.ievs_dim_urbana ?? 0).toFixed(3)),
      pernambues: Number((pernambues?.ievs_dim_urbana ?? 0).toFixed(3)),
    },
    {
      dimensao: "IEVS Base",
      beiru: Number((beiru?.ievs_base ?? 0).toFixed(3)),
      pernambues: Number((pernambues?.ievs_base ?? 0).toFixed(3)),
    },
    {
      dimensao: "IEVS Econômico",
      beiru: Number((beiru?.ievs_economico ?? 0).toFixed(3)),
      pernambues: Number((pernambues?.ievs_economico ?? 0).toFixed(3)),
    },
    {
      dimensao: "IEVS Térmico",
      beiru: Number((beiru?.ievs_urbano_termico ?? 0).toFixed(3)),
      pernambues: Number((pernambues?.ievs_urbano_termico ?? 0).toFixed(3)),
    },
  ];

  const comRanking = list.filter((b) => b.ievs_rank_salvador !== null);
  const ranked = comRanking.slice(0, 30);
  // Bairros-alvo fora do Top 30 entram ao final da tabela, para comparação
  const alvosForaDoTop = comRanking
    .slice(30)
    .filter((b) => b.cd_bairro === BEIRU_CD || b.cd_bairro === PERNAMBUES_CD);

  const renderRow = (b: IevsBairro) => {
    const isTarget = b.cd_bairro === BEIRU_CD || b.cd_bairro === PERNAMBUES_CD;
    return (
      <tr
        key={b.cd_bairro}
        className={isTarget ? "bg-indigo-50/70 font-semibold" : "hover:bg-slate-50"}
      >
        <td className="px-4 py-2.5 font-mono">#{fmtInt(b.ievs_rank_salvador)}</td>
        <td className="px-4 py-2.5 text-slate-900">{b.nm_bairro}</td>
        <td className="px-4 py-2.5 font-mono">{fmtInt(b.pop_total)}</td>
        <td className="px-4 py-2.5 font-mono">{fmtBrl(b.renda_mediana)}</td>
        <td className="px-4 py-2.5 font-mono">
          {fmtNum(b.pct_sem_arborizacao, 1)}%
        </td>
        <td className="px-4 py-2.5 font-mono text-indigo-700">
          {fmtNum(b.ievs_base, 3)}
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Análise Comparativa &amp; Ranking Municipal
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Comparação multidimensional de <strong>Beiru / Tancredo Neves</strong>{" "}
          e <strong>Pernambués</strong> com a média de Salvador e os 30
          bairros com maior IEVS exploratório.
        </p>
      </div>

      <ComparativeCharts barData={barData} radarData={radarData} />

      <DiferencasTerritoriais
        beiru={beiru}
        pernambues={pernambues}
        salvador={ssaMap}
      />

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            Top 30 Bairros no IEVS Exploratório Base (Salvador — 170 bairros)
          </h2>
          <p className="text-xs text-slate-500">
            Beiru / Tancredo Neves (#{fmtInt(beiru?.ievs_rank_salvador)}) e
            Pernambués (#{fmtInt(pernambues?.ievs_rank_salvador)}) aparecem
            destacados na tabela para contexto relativo.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Bairro</th>
                <th className="px-4 py-3">População</th>
                <th className="px-4 py-3">Renda Mediana</th>
                <th className="px-4 py-3">Sem Arborização</th>
                <th className="px-4 py-3">IEVS Base (Explor.)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {ranked.map(renderRow)}
              {alvosForaDoTop.length > 0 && (
                <>
                  <tr>
                    <td
                      colSpan={6}
                      className="bg-slate-50 px-4 py-1.5 text-center text-xs text-slate-500"
                    >
                      ⋯ bairros-alvo fora do Top 30 ⋯
                    </td>
                  </tr>
                  {alvosForaDoTop.map(renderRow)}
                </>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
