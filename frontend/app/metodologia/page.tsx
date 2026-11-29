import { supabase, Fonte, Indicador } from "@/lib/supabase";

export const dynamic = "force-dynamic";

async function getMetodologiaData() {
  const [{ data: fontes }, { data: indicadores }] = await Promise.all([
    supabase.from("fontes").select("*"),
    supabase
      .from("indicadores")
      .select("*")
      .order("dimensao", { ascending: true }),
  ]);

  return {
    fontes: (fontes as Fonte[] | null) ?? [],
    indicadores: (indicadores as Indicador[] | null) ?? [],
  };
}

function badgeStyle(classificacao: string) {
  if (classificacao === "Dado observado")
    return "bg-emerald-50 text-emerald-800 border-emerald-200";
  if (classificacao === "Indicador derivado")
    return "bg-sky-50 text-sky-800 border-sky-200";
  return "bg-amber-50 text-amber-800 border-amber-200";
}

export default async function MetodologiaPage() {
  const { fontes, indicadores } = await getMetodologiaData();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Metodologia, Fontes Oficiais &amp; Limitações
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Rastreabilidade completa de todas as bases públicas utilizadas,
          fórmulas de cálculo e limitações metodológicas conhecidas.
        </p>
      </div>

      {/* Fontes */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">
          Catálogo de Fontes Oficiais
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {fontes.map((f) => (
            <div
              key={f.codigo}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                  {f.instituicao}
                </span>
                <span className="text-xs text-slate-500">
                  Período: {f.periodo_referencia}
                </span>
              </div>
              <h3 className="mt-2 text-sm font-bold text-slate-900">
                {f.titulo}
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Escala: {f.escala_geografica}
              </p>
              {f.url && (
                <a
                  href={f.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block text-xs font-medium text-indigo-700 hover:underline"
                >
                  Acessar fonte oficial &rarr;
                </a>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Indicadores */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            Dicionário de Indicadores ({indicadores.length})
          </h2>
          <p className="text-xs text-slate-500">
            Classificação transparente entre dado observado, indicador derivado
            e proxy/estimativa exploratória.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-3">Dimensão / Nome</th>
                <th className="px-4 py-3">Classificação</th>
                <th className="px-4 py-3">Fórmula</th>
                <th className="px-4 py-3">Limitações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {indicadores.map((ind) => (
                <tr key={ind.codigo} className="align-top hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <span className="block text-[10px] font-semibold uppercase text-slate-400">
                      {ind.dimensao} · {ind.escala_geografica}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {ind.nome}
                    </span>
                    <p className="mt-0.5 text-slate-500">{ind.metodologia}</p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium ${badgeStyle(ind.classificacao)}`}
                    >
                      {ind.classificacao}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-700">
                    {ind.formula}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{ind.limitacoes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
