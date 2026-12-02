import { IevsBairro } from "@/lib/supabase";
import { fmtNum } from "@/lib/format";
import { difNivel, difPp } from "@/lib/comparacao";

type CampoNumerico = {
  [K in keyof IevsBairro]: IevsBairro[K] extends number | null ? K : never;
}[keyof IevsBairro];

interface Linha {
  label: string;
  campo: CampoNumerico;
  // Código do mesmo indicador na tabela observacoes (valor de Salvador)
  codigo: string;
  tipo: "taxa" | "nivel";
  decimals?: number;
  prefixo?: string;
  sufixo?: string;
}

// Só indicadores comparáveis entre territórios de tamanhos diferentes
// (taxas, médias e densidades); totais como população ficam de fora.
const LINHAS: Linha[] = [
  { label: "Densidade demográfica", campo: "densidade_demografica", codigo: "densidade_demografica", tipo: "nivel", sufixo: " hab/km²" },
  { label: "Moradores por domicílio", campo: "media_moradores", codigo: "media_moradores_domicilio", tipo: "nivel", decimals: 2 },
  { label: "Renda média do responsável", campo: "renda_media", codigo: "renda_media_responsavel", tipo: "nivel", decimals: 2, prefixo: "R$ " },
  { label: "Renda mediana do responsável", campo: "renda_mediana", codigo: "renda_mediana_responsavel", tipo: "nivel", decimals: 2, prefixo: "R$ " },
  { label: "População negra", campo: "pct_pop_negra", codigo: "pct_pop_negra", tipo: "taxa" },
  { label: "Analfabetismo (15 anos ou mais)", campo: "taxa_analfabetismo_15m", codigo: "taxa_analfabetismo_15m", tipo: "taxa" },
  { label: "Esgotamento sanitário adequado", campo: "pct_esgoto_adequado", codigo: "pct_esgoto_adequado", tipo: "taxa" },
  { label: "Coleta direta de lixo", campo: "pct_coleta_lixo_direta", codigo: "pct_coleta_lixo_direta", tipo: "taxa" },
  { label: "Iluminação pública no entorno", campo: "pct_iluminacao_publica", codigo: "pct_iluminacao_publica", tipo: "taxa" },
  { label: "Via pavimentada no entorno", campo: "pct_via_pavimentada", codigo: "pct_via_pavimentada", tipo: "taxa" },
  { label: "Entorno sem arborização", campo: "pct_sem_arborizacao", codigo: "pct_sem_arborizacao", tipo: "taxa" },
];

function valor(l: Linha, v: number | null | undefined) {
  if (v === null || v === undefined) return "—";
  return l.tipo === "taxa"
    ? `${fmtNum(v, 1)}%`
    : `${l.prefixo ?? ""}${fmtNum(v, l.decimals ?? 1)}${l.sufixo ?? ""}`;
}

function diferenca(l: Linha, a: number | null | undefined, b: number | null | undefined) {
  return l.tipo === "taxa" ? difPp(a, b) : difNivel(a, b, l);
}

export function DiferencasTerritoriais({
  beiru,
  pernambues,
  salvador,
}: {
  beiru: IevsBairro | undefined;
  pernambues: IevsBairro | undefined;
  salvador: Map<string, number>;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-6 py-4">
        <h2 className="text-lg font-bold text-slate-900">
          Diferenças entre os territórios (Censo 2022)
        </h2>
        <p className="text-xs text-slate-500">
          Taxas comparadas em pontos percentuais (p.p.); rendas e densidades
          em diferença absoluta e relativa (%). Totais como população e
          domicílios não entram por terem escalas diferentes. Fonte: IBGE,
          Censo Demográfico 2022.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">
            <tr>
              <th className="px-4 py-3">Indicador</th>
              <th className="px-4 py-3">Beiru / TN</th>
              <th className="px-4 py-3">Pernambués</th>
              <th className="px-4 py-3">Salvador</th>
              <th className="px-4 py-3">Beiru / TN − Pernambués</th>
              <th className="px-4 py-3">Beiru / TN − Salvador</th>
              <th className="px-4 py-3">Pernambués − Salvador</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {LINHAS.map((l) => {
              const a = beiru?.[l.campo];
              const b = pernambues?.[l.campo];
              const s = salvador.get(l.codigo);
              return (
                <tr key={l.codigo} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-medium text-slate-800">{l.label}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-indigo-800">{valor(l, a)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-orange-800">{valor(l, b)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-slate-600">{valor(l, s)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono">{diferenca(l, a, b)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono">{diferenca(l, a, s)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono">{diferenca(l, b, s)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
