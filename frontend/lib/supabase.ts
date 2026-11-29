import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const BEIRU_CD = "2927408018";
export const PERNAMBUES_CD = "2927408117";
export const SALVADOR_CD = "2927408";

export interface IevsBairro {
  cd_bairro: string;
  nm_bairro: string;
  area_km2: number | null;
  pop_total: number | null;
  media_moradores: number | null;
  domicilios: number | null;
  densidade_demografica: number | null;
  renda_media: number | null;
  renda_mediana: number | null;
  pct_pop_negra: number | null;
  taxa_analfabetismo_15m: number | null;
  pct_esgoto_adequado: number | null;
  pct_coleta_lixo_direta: number | null;
  pct_iluminacao_publica: number | null;
  pct_via_pavimentada: number | null;
  pct_sem_arborizacao: number | null;
  ievs_dim_renda: number | null;
  ievs_dim_habitacao: number | null;
  ievs_dim_urbana: number | null;
  ievs_base: number | null;
  ievs_equilibrado: number | null;
  ievs_economico: number | null;
  ievs_urbano_termico: number | null;
  ievs_rank_salvador: number | null;
}

export interface SetorCensitario {
  cd_setor: string;
  cd_bairro: string;
  nm_bairro: string;
  area_km2: number | null;
  pop_total: number | null;
  media_moradores: number | null;
  domicilios: number | null;
  densidade_hab_km2: number | null;
  renda_media: number | null;
  renda_mediana: number | null;
  ievs_base: number | null;
  ievs_equilibrado: number | null;
  ievs_economico: number | null;
  ievs_urbano_termico: number | null;
}

export interface Analysis {
  codigo: string;
  ordem: number;
  categoria: string;
  titulo: string;
  descricao: string;
}

export interface IevsSensibilidade {
  id: number;
  territorio_codigo: string;
  territorio_nome: string;
  cenario: string;
  cenario_codigo: string;
  valor_ievs: number;
  ranking_170_bairros: number;
  dim_renda: number | null;
  dim_habitacao: number | null;
  dim_urbana: number | null;
}

export interface EpeSeries {
  id: number;
  ano: number;
  escala: string;
  territorio_codigo: string;
  setor_n2: string;
  faixa_consumo: string;
  consumidores_medio: number | null;
  consumo_mwh: number | null;
  consumo_medio_kwh_mes: number | null;
}

export interface Fonte {
  codigo: string;
  instituicao: string;
  titulo: string;
  url: string | null;
  data_acesso: string | null;
  escala_geografica: string | null;
  periodo_referencia: string | null;
}

export interface Indicador {
  codigo: string;
  nome: string;
  dimensao: string;
  classificacao: string;
  unidade: string | null;
  escala_geografica: string | null;
  formula: string | null;
  metodologia: string | null;
  limitacoes: string | null;
}

export interface Observacao {
  id: number;
  territorio_codigo: string;
  indicador_codigo: string;
  fonte_codigo: string;
  ano: number;
  valor: number;
  nota_escala: string | null;
}

export function fmtNum(val: number | null | undefined, decimals = 1): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return val.toLocaleString("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function fmtInt(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return Math.round(val).toLocaleString("pt-BR");
}

export function fmtBrl(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return val.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  });
}
