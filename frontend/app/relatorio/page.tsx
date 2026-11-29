import {
  supabase,
  Analysis,
  IevsSensibilidade,
  fmtNum,
} from "@/lib/supabase";

export const dynamic = "force-dynamic";

async function getReportData() {
  const [{ data: analyses }, { data: sensibilidade }] = await Promise.all([
    supabase
      .from("analyses")
      .select("*")
      .order("ordem", { ascending: true }),
    supabase
      .from("ievs_sensibilidade")
      .select("*")
      .order("territorio_codigo", { ascending: true }),
  ]);

  return {
    analyses: (analyses as Analysis[] | null) ?? [],
    sensibilidade: (sensibilidade as IevsSensibilidade[] | null) ?? [],
  };
}

export default async function RelatorioPage() {
  const { analyses, sensibilidade } = await getReportData();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Relatório Analítico &amp; Análise de Sensibilidade
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Respostas às 8 questões analíticas obrigatórias com base exclusiva nos
          dados oficiais do IBGE (Censo 2022), IPEA (Atlas IVS) e EPE (Anuário
          2025).
        </p>
      </div>

      {/* 8 Analytical Q&A */}
      <section className="grid gap-4 md:grid-cols-2">
        {analyses.map((a) => (
          <article
            key={a.codigo}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
              {a.categoria}
            </span>
            <h2 className="mt-2 text-base font-bold text-slate-900">
              {a.titulo}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {a.descricao}
            </p>
          </article>
        ))}
      </section>

      {/* IEVS Sensitivity Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            Análise de Sensibilidade do IEVS Exploratório (4 Cenários)
          </h2>
          <p className="text-xs text-slate-500">
            Teste de robustez variando pesos entre Renda, Habitação e Entorno
            Urbano nos 170 bairros de Salvador. Índice exploratório, não
            oficial.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-3">Território</th>
                <th className="px-4 py-3">Cenário de Pesos</th>
                <th className="px-4 py-3">IEVS</th>
                <th className="px-4 py-3">Ranking (170)</th>
                <th className="px-4 py-3">Dim. Renda</th>
                <th className="px-4 py-3">Dim. Habitação</th>
                <th className="px-4 py-3">Dim. Urbana</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {sensibilidade.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {s.territorio_nome}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{s.cenario}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-indigo-700">
                    {fmtNum(s.valor_ievs, 4)}
                  </td>
                  <td className="px-4 py-3 font-mono">
                    #{s.ranking_170_bairros}
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {fmtNum(s.dim_renda, 4)}
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {fmtNum(s.dim_habitacao, 4)}
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {fmtNum(s.dim_urbana, 4)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
