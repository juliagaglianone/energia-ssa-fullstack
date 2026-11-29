-- ============================================================
-- Observatorio de Vulnerabilidade Socioenergetica de Salvador
-- 20261129000000_initial_schema.sql
-- ============================================================

-- 1. TERRITORIES
create table if not exists territories (
  codigo_ibge text primary key,
  nome text not null,
  tipo text not null, -- pais, regiao, uf, municipio, bairro, udh, setor, uf_epe
  pai_codigo text references territories(codigo_ibge),
  area_km2 numeric
);

alter table territories enable row level security;
create policy "public read" on territories for select to anon using (true);
grant select on territories to anon;

-- 2. FONTES
create table if not exists fontes (
  codigo text primary key,
  instituicao text not null,
  titulo text not null,
  url text,
  data_acesso text,
  escala_geografica text,
  periodo_referencia text
);

alter table fontes enable row level security;
create policy "public read" on fontes for select to anon using (true);
grant select on fontes to anon;

-- 3. INDICADORES
create table if not exists indicadores (
  codigo text primary key,
  nome text not null,
  dimensao text not null,
  classificacao text not null,
  unidade text,
  escala_geografica text,
  formula text,
  metodologia text,
  limitacoes text
);

alter table indicadores enable row level security;
create policy "public read" on indicadores for select to anon using (true);
grant select on indicadores to anon;

-- 4. OBSERVACOES (fact table)
create table if not exists observacoes (
  id bigint generated always as identity primary key,
  territorio_codigo text not null references territories(codigo_ibge),
  indicador_codigo text not null references indicadores(codigo),
  fonte_codigo text not null references fontes(codigo),
  ano integer not null,
  valor numeric not null,
  nota_escala text
);

create index observacoes_territorio_idx on observacoes(territorio_codigo);
create index observacoes_indicador_idx on observacoes(indicador_codigo);
create index observacoes_ano_idx on observacoes(ano);

alter table observacoes enable row level security;
create policy "public read" on observacoes for select to anon using (true);
grant select on observacoes to anon;

-- 5. ANALYSES (8 Q&A analytical texts)
create table if not exists analyses (
  codigo text primary key,
  ordem integer not null,
  categoria text not null,
  titulo text not null,
  descricao text not null
);

alter table analyses enable row level security;
create policy "public read" on analyses for select to anon using (true);
grant select on analyses to anon;

-- 6. EPE_ENERGIA_SERIES
create table if not exists epe_energia_series (
  id bigint generated always as identity primary key,
  ano integer not null,
  escala text not null,
  territorio_codigo text not null,
  setor_n2 text not null,
  faixa_consumo text not null,
  consumidores_medio numeric,
  consumo_mwh numeric,
  consumo_medio_kwh_mes numeric
);

alter table epe_energia_series enable row level security;
create policy "public read" on epe_energia_series for select to anon using (true);
grant select on epe_energia_series to anon;

-- 7. IEVS_SENSIBILIDADE
create table if not exists ievs_sensibilidade (
  id bigint generated always as identity primary key,
  territorio_codigo text not null,
  territorio_nome text not null,
  cenario text not null,
  cenario_codigo text not null,
  valor_ievs numeric not null,
  ranking_170_bairros integer not null,
  dim_renda numeric,
  dim_habitacao numeric,
  dim_urbana numeric
);

alter table ievs_sensibilidade enable row level security;
create policy "public read" on ievs_sensibilidade for select to anon using (true);
grant select on ievs_sensibilidade to anon;

-- 8. IEVS_BAIRROS (denormalized for fast dashboard queries)
create table if not exists ievs_bairros (
  cd_bairro text primary key,
  nm_bairro text not null,
  area_km2 numeric,
  pop_total numeric,
  media_moradores numeric,
  domicilios numeric,
  densidade_demografica numeric,
  renda_media numeric,
  renda_mediana numeric,
  pct_pop_negra numeric,
  taxa_analfabetismo_15m numeric,
  pct_esgoto_adequado numeric,
  pct_coleta_lixo_direta numeric,
  pct_iluminacao_publica numeric,
  pct_via_pavimentada numeric,
  pct_sem_arborizacao numeric,
  ievs_dim_renda numeric,
  ievs_dim_habitacao numeric,
  ievs_dim_urbana numeric,
  ievs_base numeric,
  ievs_equilibrado numeric,
  ievs_economico numeric,
  ievs_urbano_termico numeric,
  ievs_rank_salvador numeric
);

alter table ievs_bairros enable row level security;
create policy "public read" on ievs_bairros for select to anon using (true);
grant select on ievs_bairros to anon;

-- 9. SETORES_CENSITARIOS
create table if not exists setores_censitarios (
  cd_setor text primary key,
  cd_bairro text not null,
  nm_bairro text not null,
  area_km2 numeric,
  pop_total numeric,
  media_moradores numeric,
  domicilios numeric,
  densidade_hab_km2 numeric,
  renda_media numeric,
  renda_mediana numeric,
  ievs_base numeric,
  ievs_equilibrado numeric,
  ievs_economico numeric,
  ievs_urbano_termico numeric
);

alter table setores_censitarios enable row level security;
create policy "public read" on setores_censitarios for select to anon using (true);
grant select on setores_censitarios to anon;
