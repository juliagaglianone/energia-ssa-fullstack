import Link from "next/link";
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

export const dynamic = "force-dynamic";

async function getOverviewData() {
  const [{ data: bairros }, { data: ssaObs }, { data: epeObs }] =
    await Promise.all([
      supabase
        .from("ievs_bairros")
        .select("*")
        .in("cd_bairro", [BEIRU_CD, PERNAMBUES_CD]),
      supabase
        .from("observacoes")
        .select("*")
        .eq("territorio_codigo", SALVADOR_CD)
        .eq("ano", 2022),
      supabase
        .from("observacoes")
        .select("*")
        .in("territorio_codigo", ["29", "1"])
        .eq("indicador_codigo", "epe_pct_uc_baixa_renda")
        .eq("ano", 2024),
    ]);

  const beiru = (bairros as IevsBairro[] | null)?.find(
    (b) => b.cd_bairro === BEIRU_CD
  );
  const pernambues = (bairros as IevsBairro[] | null)?.find(
    (b) => b.cd_bairro === PERNAMBUES_CD
  );

  const ssaMap = new Map<string, number>();
  (ssaObs as Observacao[] | null)?.forEach((o) =>
    ssaMap.set(o.indicador_codigo, o.valor)
  );

  const baTsee = (epeObs as Observacao[] | null)?.find(
    (o) => o.territorio_codigo === "29"
  )?.valor;
  const brTsee = (epeObs as Observacao[] | null)?.find(
    (o) => o.territorio_codigo === "1"
  )?.valor;

  return { beiru, pernambues, ssaMap, baTsee, brTsee };
}

export default async function HomePage() {
  const { beiru, pernambues, ssaMap, baTsee, brTsee } = await getOverviewData();

  const metrics = [
    {
      label: "População residente (Censo 2022)",
      beiru: fmtInt(beiru?.pop_total),
      pernambues: fmtInt(pernambues?.pop_total),
      salvador: fmtInt(ssaMap.get("pop_total")),
    },
    {
      label: "Domicílios particulares ocupados",
      beiru: fmtInt(beiru?.domicilios),
      pernambues: fmtInt(pernambues?.domicilios),
      salvador: fmtInt(ssaMap.get("domicilios_total")),
    },
    {
      label: "Densidade demográfica (hab/km²)",
      beiru: fmtNum(beiru?.densidade_demografica, 1),
      pernambues: fmtNum(pernambues?.densidade_demografica, 1),
      salvador: fmtNum(ssaMap.get("densidade_demografica"), 1),
    },
    {
      label: "Renda mediana do responsável",
      beiru: fmtBrl(beiru?.renda_mediana),
      pernambues: fmtBrl(pernambues?.renda_mediana),
      salvador: fmtBrl(ssaMap.get("renda_mediana_responsavel")),
    },
    {
      label: "Renda média do responsável",
      beiru: fmtBrl(beiru?.renda_media),
      pernambues: fmtBrl(pernambues?.renda_media),
      salvador: fmtBrl(ssaMap.get("renda_media_responsavel")),
    },
    {
      label: "Faces sem arborização (%)",
      beiru: beiru ? `${fmtNum(beiru.pct_sem_arborizacao, 1)}%` : "—",
      pernambues: pernambues
        ? `${fmtNum(pernambues.pct_sem_arborizacao, 1)}%`
        : "—",
      salvador: ssaMap.get("pct_sem_arborizacao")
        ? `${fmtNum(ssaMap.get("pct_sem_arborizacao"), 1)}%`
        : "—",
    },
    {
      label: "Coleta direta de lixo (%)",
      beiru: beiru ? `${fmtNum(beiru.pct_coleta_lixo_direta, 1)}%` : "—",
      pernambues: pernambues
        ? `${fmtNum(pernambues.pct_coleta_lixo_direta, 1)}%`
        : "—",
      salvador: ssaMap.get("pct_coleta_lixo_direta")
        ? `${fmtNum(ssaMap.get("pct_coleta_lixo_direta"), 1)}%`
        : "—",
    },
    {
      label: "IEVS Exploratório Base (0–1)",
      beiru: beiru
        ? `${fmtNum(beiru.ievs_base, 3)} (#${fmtInt(beiru.ievs_rank_salvador)}/170)`
        : "—",
      pernambues: pernambues
        ? `${fmtNum(pernambues.ievs_base, 3)} (#${fmtInt(pernambues.ievs_rank_salvador)}/170)`
        : "—",
      salvador: "Benchmark (Min-Max)",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl space-y-2">
            <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              Salvador · Bahia · Censo 2022 + Atlas IVS + Anuário EPE 2025
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Observatório de Vulnerabilidade Socioenergética de Salvador
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              Plataforma analítica dedicada aos bairros{" "}
              <strong className="text-slate-900">
                Beiru / Tancredo Neves
              </strong>{" "}
              (<code className="text-xs">2927408018</code>) e{" "}
              <strong className="text-slate-900">Pernambués</strong> (
              <code className="text-xs">2927408117</code>), comparando condições
              demográficas, de rendimento, habitacionais e de infraestrutura
              urbana frente aos 170 bairros de Salvador e ao contexto energético
              estadual.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/mapa"
              className="rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-800"
            >
              Explorar Mapa
            </Link>
            <Link
              href="/relatorio"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Ler Relatório (8 Q&amp;A)
            </Link>
          </div>
        </div>
      </section>

      {/* Highlight Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
            Beiru / Tancredo Neves
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {fmtNum(beiru?.ievs_base, 3)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            IEVS Exploratório Base · Posição{" "}
            <strong>#{fmtInt(beiru?.ievs_rank_salvador)}</strong> entre 170
            bairros
          </p>
          <p className="mt-2 text-xs text-slate-500">
            74,4% sem arborização · 87,3% DPPOs em setores ≤ 1 SM
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-orange-700">
            Pernambués
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {fmtNum(pernambues?.ievs_base, 3)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            IEVS Exploratório Base · Posição{" "}
            <strong>#{fmtInt(pernambues?.ievs_rank_salvador)}</strong> entre 170
            bairros
          </p>
          <p className="mt-2 text-xs text-slate-500">
            65,1% sem arborização · 63,4% DPPOs em setores ≤ 1 SM
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Contexto Estadual (EPE 2024)
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {baTsee ? `${fmtNum(baTsee, 1)}%` : "32,8%"}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            UCs residenciais da Bahia na Tarifa Social (vs{" "}
            {brTsee ? `${fmtNum(brTsee, 1)}%` : "21,9%"} Brasil)
          </p>
          <p className="mt-2 text-xs text-amber-700">
            Escala estadual (UF) — não atribuir a bairros.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Cobertura Territorial
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            170 / 172
          </p>
          <p className="mt-1 text-xs text-slate-600">
            170 bairros de Salvador e 172 setores censitários nos alvos
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Nota IBGE: Beiru e Tancredo Neves formam um único bairro oficial.
          </p>
        </div>
      </section>

      {/* Comparison Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            Quadro Comparativo Sintético (Censo 2022)
          </h2>
          <p className="text-xs text-slate-500">
            Comparação direta entre os territórios-alvo e o agregado municipal
            de Salvador.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-3">Indicador</th>
                <th className="px-6 py-3">Beiru / Tancredo Neves</th>
                <th className="px-6 py-3">Pernambués</th>
                <th className="px-6 py-3">Salvador (Total/Média)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {metrics.map((m) => (
                <tr key={m.label} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3 font-medium text-slate-800">
                    {m.label}
                  </td>
                  <td className="px-6 py-3 font-mono text-indigo-800">
                    {m.beiru}
                  </td>
                  <td className="px-6 py-3 font-mono text-orange-800">
                    {m.pernambues}
                  </td>
                  <td className="px-6 py-3 font-mono text-slate-600">
                    {m.salvador}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Quick Navigation */}
      <section className="grid gap-4 md:grid-cols-3">
        <Link
          href="/mapa"
          className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300"
        >
          <h3 className="font-bold text-slate-900 group-hover:text-indigo-700">
            Mapa Coroplético &amp; Setores &rarr;
          </h3>
          <p className="mt-1.5 text-xs text-slate-600">
            Visualize os 170 bairros por cenário de IEVS exploratório ou
            indicadores de renda e arborização, com zoom para os 172 setores.
          </p>
        </Link>
        <Link
          href="/analise"
          className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300"
        >
          <h3 className="font-bold text-slate-900 group-hover:text-indigo-700">
            Análise Comparativa &amp; Ranking &rarr;
          </h3>
          <p className="mt-1.5 text-xs text-slate-600">
            Gráficos de barras e radar comparando Beiru/TN, Pernambués e
            Salvador, além do ranking completo de vulnerabilidade relativa.
          </p>
        </Link>
        <Link
          href="/energia"
          className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300"
        >
          <h3 className="font-bold text-slate-900 group-hover:text-indigo-700">
            Séries EPE &amp; IPEA IVS &rarr;
          </h3>
          <p className="mt-1.5 text-xs text-slate-600">
            Evolução do consumo residencial e Tarifa Social (2011–2025) na
            Bahia/Nordeste/Brasil e histórico do IVS (2000–2022).
          </p>
        </Link>
      </section>
    </div>
  );
}
