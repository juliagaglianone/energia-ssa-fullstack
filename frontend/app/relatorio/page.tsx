import {
  supabase,
  Analysis,
  IevsSensibilidade,
  BEIRU_CD,
  PERNAMBUES_CD,
  fmtNum,
} from "@/lib/supabase";

// Faixa de posições de um bairro nos 4 cenários de pesos do IEVS
function faixaRanking(sens: IevsSensibilidade[], codigo: string) {
  const ranks = sens
    .filter((s) => s.territorio_codigo === codigo)
    .map((s) => s.ranking_170_bairros);
  return ranks.length ? `${Math.min(...ranks)}–${Math.max(...ranks)}` : "—";
}

const LIMITACOES = [
  "O IEVS é exploratório: usa normalização min-max relativa aos 170 bairros de Salvador e pesos definidos pela equipe, testados em 4 cenários. Não é índice oficial nem mede pobreza energética.",
  "Os dados da EPE existem só para Bahia, Nordeste e Brasil. Não há consumo de energia por bairro, então esses valores contextualizam, mas não são atribuídos aos territórios.",
  "Os dados do IPEA em escala intraurbana (UDHs) são de 2000 e 2010, e os limites das UDHs não coincidem exatamente com os bairros do IBGE 2022.",
  "O Censo 2022 não mede gasto com energia, posse de equipamentos nem continuidade do fornecimento. Iluminação pública não indica a qualidade do fornecimento residencial.",
  "A renda usada é a do responsável pelo domicílio, não a renda domiciliar per capita. Um setor de Beiru / Tancredo Neves teve a renda suprimida por sigilo estatístico.",
];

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

      {/* Conclusions & limitations */}
      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Conclusões</h2>
          <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-slate-700">
            <li>
              <strong>
                Beiru / Tancredo Neves é o mais vulnerável dos dois, de forma
                robusta.
              </strong>{" "}
              Nos 4 cenários de pesos do IEVS, ocupa as posições{" "}
              {faixaRanking(sensibilidade, BEIRU_CD)} entre os 170 bairros de
              Salvador; Pernambués, as posições{" "}
              {faixaRanking(sensibilidade, PERNAMBUES_CD)}. A ordem entre eles
              não depende da ponderação.
            </li>
            <li>
              <strong>
                A renda baixa é comum aos dois; o entorno urbano os diferencia.
              </strong>{" "}
              Ambos têm renda mediana do responsável de 1 salário mínimo (R$
              1.212), mas Beiru / TN combina 74,4% dos domicílios sem árvore na
              face da quadra, densidade de 23.425 hab/km² (cerca de 3 vezes a
              de Salvador) e 89,6% de casas, condições associadas a maior
              desconforto térmico.
            </li>
            <li>
              <strong>Pernambués é mais desigual internamente.</strong> 63,4%
              dos domicílios estão em setores com renda mediana de até 1
              salário mínimo, mas 13 setores superam 2 salários mínimos: a
              média do bairro esconde bolsões de baixa renda.
            </li>
            <li>
              <strong>
                O saneamento é quase universal, mas a coleta porta a porta é
                precária.
              </strong>{" "}
              Água por rede geral passa de 99,7% e o esgotamento adequado fica
              em 98,2% (Beiru / TN) e 98,8% (Pernambués), mas só 29,2% e 40,8%
              dos domicílios têm coleta de lixo direta, contra 57,3% em
              Salvador.
            </li>
            <li>
              <strong>
                O risco energético é de custo e conforto, não de acesso.
              </strong>{" "}
              O acesso à rede elétrica já passava de 99,4% nas UDHs locais em
              2010. O contexto estadual reforça a restrição de uso: em 2025,
              32,8% das unidades consumidoras residenciais da Bahia estavam na
              Tarifa Social (21,9% no Brasil), e o consumo médio foi de 108,8
              kWh/mês, contra 179,3 no Brasil.
            </li>
          </ol>
        </article>

        <article className="rounded-2xl border border-amber-200 bg-amber-50/50 p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Limitações</h2>
          <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-slate-700">
            {LIMITACOES.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ol>
        </article>
      </section>
    </div>
  );
}
