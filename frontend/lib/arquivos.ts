// Arquivos oficiais baixados por etl/download_raw.py, agrupados pelo código
// da tabela `fontes`. Ao incluir uma fonte no ETL, atualizar esta lista.
export const ARQUIVOS_POR_FONTE: Record<string, string[]> = {
  IBGE_CENSO_2022_BAIRROS: [
    "Agregados_por_bairros_basico_BR_20260520.zip",
    "Agregados_por_bairros_demografia_BR.zip",
    "Agregados_por_bairros_alfabetizacao_BR.zip",
    "Agregados_por_bairros_caracteristicas_domicilio1_BR_20261021.zip",
    "Agregados_por_bairros_caracteristicas_domicilio2_BR_20250417.zip",
    "Agregados_por_bairros_caracteristicas_domicilio3_BR_20250417.zip",
    "Agregados_por_bairros_cor_ou_raca_BR.zip",
    "Agregados_por_setores_basico_BR_20260520.zip",
    "dicionario_de_dados_agregados_por_setores_censitarios_20261113.xlsx",
  ],
  IBGE_CENSO_2022_RENDA: [
    "Agregados_por_bairros_renda_responsavel_BR_20260508_csv.zip",
    "Agregados_por_setores_renda_responsavel_BR_20260508_csv.zip",
    "dicionario_de_dados_renda_responsavel_20260508.xlsx",
  ],
  IBGE_CENSO_2022_ENTORNO: [
    "Agregados_por_bairros_entorno_domicílios_BR.zip",
    "dicionarios_de_dados_entorno.zip",
  ],
  IBGE_MALHA_2022: ["BA_bairros_CD2022.gpkg", "BA_setores_CD2022.gpkg"],
  IPEA_ATLAS_IVS: [
    "atlasivs_dadosbrutos_Salvador_v2.xlsx",
    "Dicionario-variaveis-ivs.xlsx",
    "RM_Salvador.zip",
  ],
  EPE_ANUARIO_2025: ["Dados brutos.xlsx", "Anuario-Dicionario-de-Dados.pdf"],
};

const REPO = "https://github.com/juliagaglianone/energia-ssa-fullstack";

// Scripts e saídas do pipeline, para rastrear cada número até o código.
export const ARQUIVOS_PIPELINE = [
  { titulo: "Download das fontes oficiais", caminho: "etl/download_raw.py" },
  { titulo: "ETL, validação e cálculo do IEVS", caminho: "etl/run_etl.py" },
  { titulo: "Geração da carga SQL", caminho: "etl/gen_sql_inserts.py" },
  { titulo: "Relatório de qualidade do ETL", caminho: "etl/data/processed/relatorio_qualidade_etl.md" },
  { titulo: "Dados processados (CSVs e GeoJSONs)", caminho: "etl/data/processed", pasta: true },
  { titulo: "Esquema do banco (Supabase)", caminho: "supabase/migrations/20261129000000_initial_schema.sql" },
  { titulo: "Consultas SQL de exemplo", caminho: "supabase/queries.sql" },
].map((a) => ({ ...a, url: `${REPO}/${a.pasta ? "tree" : "blob"}/main/${a.caminho}` }));
