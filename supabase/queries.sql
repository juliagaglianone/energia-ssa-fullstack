-- ============================================================
-- Observatorio de Vulnerabilidade Socioenergetica de Salvador
-- queries.sql - consultas de exemplo
-- ============================================================
-- Consultas somente leitura sobre o schema de
-- migrations/20261129000000_initial_schema.sql.
-- Podem ser executadas no SQL Editor do Supabase, uma por vez.
--
-- Codigos usados com frequencia:
--   2927408018  Beiru / Tancredo Neves (bairro-alvo)
--   2927408117  Pernambues (bairro-alvo)
--   2927408     Salvador (municipio)
--   29          Bahia (UF)   |   2  Nordeste   |   1  Brasil
-- ============================================================


-- ------------------------------------------------------------
-- 0. CATALOGO: valores disponiveis para os filtros
-- ------------------------------------------------------------

-- 0.1 Dimensoes e quantidade de indicadores em cada uma
select dimensao, count(*) as qtd_indicadores
from indicadores
group by dimensao
order by dimensao;

-- 0.2 Fontes, periodo de referencia e volume de observacoes
select f.codigo, f.instituicao, f.periodo_referencia, count(o.id) as qtd_observacoes
from fontes f
left join observacoes o on o.fonte_codigo = f.codigo
group by f.codigo, f.instituicao, f.periodo_referencia
order by qtd_observacoes desc;

-- 0.3 Anos cobertos por cada fonte
select fonte_codigo, min(ano) as primeiro_ano, max(ano) as ultimo_ano,
       count(distinct ano) as qtd_anos
from observacoes
group by fonte_codigo
order by fonte_codigo;


-- ------------------------------------------------------------
-- 1. FILTRO POR BAIRRO
-- ------------------------------------------------------------

-- 1.1 Todos os indicadores de um bairro, buscando pelo nome
select t.nome as bairro, i.dimensao, i.nome as indicador,
       round(o.valor, 2) as valor, i.unidade, o.ano, o.fonte_codigo
from observacoes o
join territories t on t.codigo_ibge = o.territorio_codigo
join indicadores i on i.codigo = o.indicador_codigo
where t.tipo = 'bairro'
  and t.nome ilike 'pernambu%'
order by i.dimensao, i.nome;

-- 1.2 Bairros-alvo x Salvador lado a lado (Censo 2022)
select i.dimensao, i.nome as indicador,
       round(max(o.valor) filter (where o.territorio_codigo = '2927408018'), 2) as beiru_tancredo_neves,
       round(max(o.valor) filter (where o.territorio_codigo = '2927408117'), 2) as pernambues,
       round(max(o.valor) filter (where o.territorio_codigo = '2927408'), 2) as salvador
from observacoes o
join indicadores i on i.codigo = o.indicador_codigo
where o.ano = 2022
  and o.territorio_codigo in ('2927408018', '2927408117', '2927408')
group by i.dimensao, i.nome
order by i.dimensao, i.nome;

-- 1.3 Setores censitarios de Beiru / Tancredo Neves com renda mediana
--     do responsavel ate 1 salario minimo de 2022 (R$ 1.212,00)
select cd_setor, pop_total, domicilios, renda_mediana, round(ievs_base, 3) as ievs_base
from setores_censitarios
where cd_bairro = '2927408018'
  and renda_mediana <= 1212
order by ievs_base desc nulls last;

-- 1.4 UDHs do IPEA (2000/2010) vinculadas a cada bairro-alvo
select b.nome as bairro, u.nome as udh, o.ano, round(o.valor, 3) as ivs_geral
from territories u
join territories b on b.codigo_ibge = u.pai_codigo
join observacoes o on o.territorio_codigo = u.codigo_ibge
where u.tipo = 'udh'
  and o.indicador_codigo = 'ivs_geral'
order by b.nome, u.nome, o.ano;


-- ------------------------------------------------------------
-- 2. FILTRO POR ANO
-- ------------------------------------------------------------

-- 2.1 IVS geral (IPEA) em 2000 e 2010 para Brasil, Bahia e Salvador
select t.nome as territorio, t.tipo,
       round(max(o.valor) filter (where o.ano = 2000), 3) as ivs_2000,
       round(max(o.valor) filter (where o.ano = 2010), 3) as ivs_2010
from observacoes o
join territories t on t.codigo_ibge = o.territorio_codigo
where o.indicador_codigo = 'ivs_geral'
  and o.territorio_codigo in ('1', '29', '2927408')
  and o.ano in (2000, 2010)
group by t.nome, t.tipo
order by t.tipo;

-- 2.2 Tarifa Social (% de UCs residenciais baixa renda) entre 2015 e 2025:
--     Bahia x Nordeste x Brasil, com a diferenca Bahia - Brasil
select o.ano,
       round(max(o.valor) filter (where o.territorio_codigo = '29'), 2) as bahia,
       round(max(o.valor) filter (where o.territorio_codigo = '2'), 2) as nordeste,
       round(max(o.valor) filter (where o.territorio_codigo = '1'), 2) as brasil,
       round(max(o.valor) filter (where o.territorio_codigo = '29')
           - max(o.valor) filter (where o.territorio_codigo = '1'), 2) as diferenca_ba_br_pp
from observacoes o
where o.indicador_codigo = 'epe_pct_uc_baixa_renda'
  and o.ano between 2015 and 2025
group by o.ano
order by o.ano;

-- 2.3 Consumo medio residencial da Bahia (kWh/mes por UC) e variacao
--     em relacao ao ano anterior
select ano,
       round(valor, 1) as kwh_mes,
       round(valor - lag(valor) over (order by ano), 1) as variacao_kwh,
       round(100 * (valor / lag(valor) over (order by ano) - 1), 1) as variacao_pct
from observacoes
where indicador_codigo = 'epe_consumo_medio_uc_kwh_mes'
  and territorio_codigo = '29'
order by ano;


-- ------------------------------------------------------------
-- 3. FILTRO POR FONTE
-- ------------------------------------------------------------

-- 3.1 Indicadores fornecidos por cada fonte
select o.fonte_codigo, i.codigo as indicador, i.nome, i.dimensao,
       count(*) as qtd_observacoes
from observacoes o
join indicadores i on i.codigo = o.indicador_codigo
group by o.fonte_codigo, i.codigo, i.nome, i.dimensao
order by o.fonte_codigo, i.dimensao, i.nome;

-- 3.2 Tudo o que a EPE informa para a Bahia no ultimo ano disponivel
select i.nome as indicador, o.ano, round(o.valor, 2) as valor, i.unidade, o.nota_escala
from observacoes o
join indicadores i on i.codigo = o.indicador_codigo
where o.fonte_codigo = 'EPE_ANUARIO_2025'
  and o.territorio_codigo = '29'
  and o.ano = (select max(ano) from observacoes where fonte_codigo = 'EPE_ANUARIO_2025')
order by i.nome;

-- 3.3 Entorno urbano (IBGE Censo 2022 - Entorno) dos bairros-alvo e de Salvador
select t.nome as territorio, i.nome as indicador, round(o.valor, 1) as pct
from observacoes o
join territories t on t.codigo_ibge = o.territorio_codigo
join indicadores i on i.codigo = o.indicador_codigo
where o.fonte_codigo = 'IBGE_CENSO_2022_ENTORNO'
  and o.territorio_codigo in ('2927408018', '2927408117', '2927408')
order by i.nome, t.nome;


-- ------------------------------------------------------------
-- 4. FILTRO POR DIMENSAO
-- ------------------------------------------------------------

-- 4.1 Indicadores da dimensao Habitacional para os bairros-alvo x Salvador
select i.nome as indicador, i.classificacao,
       round(max(o.valor) filter (where o.territorio_codigo = '2927408018'), 1) as beiru_tancredo_neves,
       round(max(o.valor) filter (where o.territorio_codigo = '2927408117'), 1) as pernambues,
       round(max(o.valor) filter (where o.territorio_codigo = '2927408'), 1) as salvador
from observacoes o
join indicadores i on i.codigo = o.indicador_codigo
where i.dimensao = 'Habitacional'
  and o.territorio_codigo in ('2927408018', '2927408117', '2927408')
group by i.nome, i.classificacao
order by i.nome;

-- 4.2 Dimensao Urbana: 10 bairros de Salvador com maior percentual de
--     domicilios sem arborizacao e a posicao dos bairros-alvo
with ranking as (
  select t.codigo_ibge, t.nome as bairro, round(o.valor, 1) as pct_sem_arborizacao,
         rank() over (order by o.valor desc) as posicao
  from observacoes o
  join territories t on t.codigo_ibge = o.territorio_codigo
  join indicadores i on i.codigo = o.indicador_codigo
  where i.dimensao = 'Urbana'
    and i.codigo = 'pct_sem_arborizacao'
    and t.tipo = 'bairro'
)
select posicao, bairro, pct_sem_arborizacao
from ranking
where posicao <= 10
   or codigo_ibge in ('2927408018', '2927408117')
order by posicao;

-- 4.3 Indicadores por dimensao e classificacao (dado observado,
--     indicador derivado ou proxy/estimativa)
select dimensao, classificacao, count(*) as qtd,
       string_agg(codigo, ', ' order by codigo) as indicadores
from indicadores
group by dimensao, classificacao
order by dimensao, classificacao;


-- ------------------------------------------------------------
-- 5. FILTROS COMBINADOS (bairro + ano + fonte + dimensao)
-- ------------------------------------------------------------

-- 5.1 Modelo parametrizado: altere os valores da CTE "filtro"
with filtro as (
  select '2927408117'::text              as bairro,
         2022                            as ano,
         'IBGE_CENSO_2022_ENTORNO'::text as fonte,
         'Urbana'::text                  as dimensao
)
select t.nome as bairro, i.dimensao, i.nome as indicador,
       round(o.valor, 2) as valor, i.unidade, o.ano, o.fonte_codigo
from observacoes o
join filtro f on o.territorio_codigo = f.bairro
             and o.ano = f.ano
             and o.fonte_codigo = f.fonte
join indicadores i on i.codigo = o.indicador_codigo and i.dimensao = f.dimensao
join territories t on t.codigo_ibge = o.territorio_codigo
order by i.nome;

-- 5.2 Bairros com renda mediana ate 1 SM (fonte IBGE Renda, 2022) e
--     menos da metade dos domicilios com coleta de lixo porta a porta
select t.nome as bairro,
       max(o.valor) filter (where o.indicador_codigo = 'renda_mediana_responsavel') as renda_mediana,
       round(max(o.valor) filter (where o.indicador_codigo = 'pct_coleta_lixo_direta'), 1) as pct_coleta_direta
from observacoes o
join territories t on t.codigo_ibge = o.territorio_codigo
where t.tipo = 'bairro'
  and o.ano = 2022
  and o.indicador_codigo in ('renda_mediana_responsavel', 'pct_coleta_lixo_direta')
group by t.nome
having max(o.valor) filter (where o.indicador_codigo = 'renda_mediana_responsavel') <= 1212
   and max(o.valor) filter (where o.indicador_codigo = 'pct_coleta_lixo_direta') < 50
order by pct_coleta_direta;


-- ------------------------------------------------------------
-- 6. IEVS EXPLORATORIO (indice nao oficial)
-- ------------------------------------------------------------

-- 6.1 Robustez do ranking: posicao dos bairros-alvo em cada cenario de pesos
select territorio_nome, cenario, round(valor_ievs, 4) as ievs, ranking_170_bairros
from ievs_sensibilidade
order by territorio_nome, ranking_170_bairros;

-- 6.2 Top 10 bairros no IEVS Base, com as tres dimensoes do indice
select ievs_rank_salvador::int as posicao, nm_bairro,
       round(ievs_base, 3) as ievs_base,
       round(ievs_dim_renda, 3) as dim_renda,
       round(ievs_dim_habitacao, 3) as dim_habitacao,
       round(ievs_dim_urbana, 3) as dim_urbana
from ievs_bairros
order by ievs_rank_salvador
limit 10;
