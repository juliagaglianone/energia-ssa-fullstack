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
import { resolveBairroParam } from "@/lib/bairros";
import { fonteRotulo } from "@/lib/fontes";
import { BairroSelector } from "@/components/BairroSelector";

export const dynamic = "force-dynamic";

async function getOverviewData(
  searchParams: Record<string, string | string[] | undefined>
) {
  const [{ data: bairros }, { data: ssaObs }, { data: epeObs }, { data: baixaRendaObs }] =
    await Promise.all([
      supabase
        .from("ievs_bairros")
        .select("*")
        .order("nm_bairro", { ascending: true }),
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
        .order("ano", { ascending: false }),
      supabase
        .from("observacoes")
        .select("*")
        .eq("indicador_codigo", "pct_setores_baixa_renda")
        .eq("ano", 2022),
    ]);

  const lista = (bairros as IevsBairro[] | null) ?? [];
  const codigos = new Set(lista.map((b) => b.cd_bairro));
  const cdA = resolveBairroParam(searchParams.bairro, codigos, BEIRU_CD);
  const cdB = resolveBairroParam(searchParams.comparar, codigos, PERNAMBUES_CD);

  const ssaMap = new Map<string, number>();
  // Fonte e ano de cada indicador, exibidos no quadro comparativo
  const origemMap = new Map<string, { fonte: string; ano: number }>();
  (ssaObs as Observacao[] | null)?.forEach((o) => {
    ssaMap.set(o.indicador_codigo, o.valor);
    origemMap.set(o.indicador_codigo, { fonte: o.fonte_codigo, ano: o.ano });
  });

  // % de DPPOs em setores com renda mediana <= 1 SM só existe para os bairros-alvo
  const baixaRendaMap = new Map<string, number>();
  (baixaRendaObs as Observacao[] | null)?.forEach((o) =>
    baixaRendaMap.set(o.territorio_codigo, o.valor)
  );

  // Série ordenada do ano mais recente para o mais antigo: o primeiro de cada UF é o último ano
  const baTseeObs = (epeObs as Observacao[] | null)?.find(
    (o) => o.territorio_codigo === "29"
  );
  const brTsee = (epeObs as Observacao[] | null)?.find(
    (o) => o.territorio_codigo === "1" && o.ano === baTseeObs?.ano
  )?.valor;

  return {
    opcoes: lista.map((b) => ({ cd_bairro: b.cd_bairro, nm_bairro: b.nm_bairro })),
    cdA,
    cdB,
    bairroA: lista.find((b) => b.cd_bairro === cdA),
    bairroB: lista.find((b) => b.cd_bairro === cdB),
    baixaRendaMap,
    ssaMap,
    origemMap,
    baTsee: baTseeObs?.valor,
    brTsee,
    epeAno: baTseeObs?.ano,
  };
}

function pct(val: number | null | undefined) {
  return val === null || val === undefined ? "—" : `${fmtNum(val, 1)}%`;
}

function BairroCard({
  bairro,
  pctBaixaRenda,
  labelClass,
}: {
  bairro: IevsBairro | undefined;
  pctBaixaRenda: number | undefined;
  labelClass: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className={`text-xs font-semibold uppercase tracking-wide ${labelClass}`}>
        {bairro?.nm_bairro ?? "—"}
      </p>
      <p className="mt-2 text-2xl font-bold text-slate-900">
        {fmtNum(bairro?.ievs_base, 3)}
      </p>
      <p className="mt-1 text-xs text-slate-600">
        IEVS Exploratório Base · Posição{" "}
        <strong>#{fmtInt(bairro?.ievs_rank_salvador)}</strong> entre 170
        bairros
      </p>
      <p className="mt-2 text-xs text-slate-500">
        {pct(bairro?.pct_sem_arborizacao)} sem arborização ·{" "}
        {pctBaixaRenda !== undefined
          ? `${fmtNum(pctBaixaRenda, 1)}% DPPOs em setores ≤ 1 SM`
          : `renda mediana ${fmtBrl(bairro?.renda_mediana)}`}
      </p>
      <p className="mt-2 text-[11px] text-slate-400">
        Fonte: IBGE, Censo 2022 · índice exploratório (não oficial)
      </p>
    </div>
  );
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const {
    opcoes,
    cdA,
    cdB,
    bairroA,
    bairroB,
    baixaRendaMap,
    ssaMap,
    origemMap,
    baTsee,
    brTsee,
    epeAno,
  } = await getOverviewData(await searchParams);

  const metrics = [
    {
      codigo: "pop_total",
      label: "População residente",
      a: fmtInt(bairroA?.pop_total),
      b: fmtInt(bairroB?.pop_total),
      salvador: fmtInt(ssaMap.get("pop_total")),
    },
    {
      codigo: "domicilios_total",
      label: "Domicílios particulares ocupados",
      a: fmtInt(bairroA?.domicilios),
      b: fmtInt(bairroB?.domicilios),
      salvador: fmtInt(ssaMap.get("domicilios_total")),
    },
    {
      codigo: "densidade_demografica",
      label: "Densidade demográfica (hab/km²)",
      a: fmtNum(bairroA?.densidade_demografica, 1),
      b: fmtNum(bairroB?.densidade_demografica, 1),
      salvador: fmtNum(ssaMap.get("densidade_demografica"), 1),
    },
    {
      codigo: "renda_mediana_responsavel",
      label: "Renda mediana do responsável",
      a: fmtBrl(bairroA?.renda_mediana),
      b: fmtBrl(bairroB?.renda_mediana),
      salvador: fmtBrl(ssaMap.get("renda_mediana_responsavel")),
    },
    {
      codigo: "renda_media_responsavel",
      label: "Renda média do responsável",
      a: fmtBrl(bairroA?.renda_media),
      b: fmtBrl(bairroB?.renda_media),
      salvador: fmtBrl(ssaMap.get("renda_media_responsavel")),
    },
    {
      codigo: "pct_esgoto_adequado",
      label: "Esgotamento sanitário adequado (%)",
      a: pct(bairroA?.pct_esgoto_adequado),
      b: pct(bairroB?.pct_esgoto_adequado),
      salvador: pct(ssaMap.get("pct_esgoto_adequado")),
    },
    {
      codigo: "pct_coleta_lixo_direta",
      label: "Coleta direta de lixo (%)",
      a: pct(bairroA?.pct_coleta_lixo_direta),
      b: pct(bairroB?.pct_coleta_lixo_direta),
      salvador: pct(ssaMap.get("pct_coleta_lixo_direta")),
    },
    {
      codigo: "pct_iluminacao_publica",
      label: "Iluminação pública no entorno (%)",
      a: pct(bairroA?.pct_iluminacao_publica),
      b: pct(bairroB?.pct_iluminacao_publica),
      salvador: pct(ssaMap.get("pct_iluminacao_publica")),
    },
    {
      codigo: "pct_sem_arborizacao",
      label: "Entorno sem arborização (%)",
      a: pct(bairroA?.pct_sem_arborizacao),
      b: pct(bairroB?.pct_sem_arborizacao),
      salvador: pct(ssaMap.get("pct_sem_arborizacao")),
    },
    {
      codigo: "ievs_base",
      label: "IEVS Exploratório Base (0–1)",
      a: bairroA
        ? `${fmtNum(bairroA.ievs_base, 3)} (#${fmtInt(bairroA.ievs_rank_salvador)}/170)`
        : "—",
      b: bairroB
        ? `${fmtNum(bairroB.ievs_base, 3)} (#${fmtInt(bairroB.ievs_rank_salvador)}/170)`
        : "—",
      salvador: "Benchmark (Min-Max)",
    },
  ].map((m) => {
    // O IEVS não tem observação municipal: é derivado das variáveis do Censo 2022
    const origem = origemMap.get(m.codigo);
    return {
      ...m,
      fonte: origem ? fonteRotulo(origem.fonte) : "IEVS exploratório (derivado do Censo)",
      ano: origem?.ano ?? 2022,
    };
  });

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

      {/* Seleção de bairros */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900">
          Selecione os bairros para comparar
        </h2>
        <p className="mb-4 text-xs text-slate-500">
          Por padrão são exibidos os bairros-alvo do estudo. Escolha qualquer
          um dos 170 bairros de Salvador para comparar com a média municipal.
        </p>
        <BairroSelector
          bairros={opcoes}
          destaques={[BEIRU_CD, PERNAMBUES_CD]}
          bairroA={cdA}
          bairroB={cdB}
        />
      </section>

      {/* Highlight Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <BairroCard
          bairro={bairroA}
          pctBaixaRenda={baixaRendaMap.get(cdA)}
          labelClass="text-indigo-700"
        />
        <BairroCard
          bairro={bairroB}
          pctBaixaRenda={baixaRendaMap.get(cdB)}
          labelClass="text-orange-700"
        />

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Contexto Estadual (EPE {epeAno ?? "—"})
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {pct(baTsee)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            UCs residenciais da Bahia na Tarifa Social (vs {pct(brTsee)} Brasil)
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
            Comparação direta entre os bairros selecionados e o agregado
            municipal de Salvador, com a fonte e o ano de referência de cada
            indicador.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-3">Indicador</th>
                <th className="px-6 py-3">{bairroA?.nm_bairro ?? "—"}</th>
                <th className="px-6 py-3">{bairroB?.nm_bairro ?? "—"}</th>
                <th className="px-6 py-3">Salvador (Total/Média)</th>
                <th className="px-6 py-3">Fonte</th>
                <th className="px-6 py-3">Ano</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {metrics.map((m) => (
                <tr key={m.label} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3 font-medium text-slate-800">
                    {m.label}
                  </td>
                  <td className="px-6 py-3 font-mono text-indigo-800">
                    {m.a}
                  </td>
                  <td className="px-6 py-3 font-mono text-orange-800">
                    {m.b}
                  </td>
                  <td className="px-6 py-3 font-mono text-slate-600">
                    {m.salvador}
                  </td>
                  <td className="whitespace-nowrap px-6 py-3 text-xs text-slate-500">
                    {m.fonte}
                  </td>
                  <td className="px-6 py-3 font-mono text-xs text-slate-500">
                    {m.ano}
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
