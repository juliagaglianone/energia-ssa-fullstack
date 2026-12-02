# Observatório de Vulnerabilidade Socioenergética de Salvador

Plataforma full-stack de análise socioeconômica, habitacional, urbana e energética dos bairros **Beiru / Tancredo Neves** (`2927408018`) e **Pernambués** (`2927408117`) em Salvador (BA), comparando-os aos 170 bairros do município e ao contexto energético estadual/nacional.

## Demonstração

- **Aplicação publicada:** https://energia-ssa-fullstack.vercel.app
- **Páginas:** Visão geral (`/`), Comparativo (`/analise`), Mapa (`/mapa`), Análise energética (`/energia`), Metodologia e fontes (`/metodologia`) e Relatório (`/relatorio`).
- **Fluxo:** IBGE / IPEA / EPE → ETL (Python) → Supabase (PostgreSQL) → Dashboard (Next.js) → Vercel, com deploy automático a cada push na `main`.
- **Roteiro da demonstração ao vivo:** [`docs/roteiro-demo.md`](docs/roteiro-demo.md).

## Arquitetura

- **ETL (`etl/`)**: Pipeline reprodutível em Python (`download_raw.py`, `gpkg_utils.py`, `run_etl.py`, `gen_sql_inserts.py`) consumindo exclusivamente bases públicas oficiais:
  - **IBGE Censo 2022**: agregados por bairros e setores censitários (básico, demografia, alfabetização, domicílios, cor/raça, rendimento do responsável, entorno) e malhas GeoPackage (`EPSG:4674`).
  - **IPEA Atlas da Vulnerabilidade Social (IVS)**: séries históricas (2000–2022 UF/Brasil; 2000–2010 Salvador/UDHs).
  - **EPE Anuário Estatístico de Energia Elétrica 2025**: consumo residencial, UCs e Tarifa Social (Baixa Renda) por UF, Região e Brasil (2011–2025).
- **Banco de Dados (`supabase/`)**: Schema relacional normalizado no Supabase PostgreSQL com Row Level Security (RLS) pública somente leitura (`territories`, `fontes`, `indicadores`, `observacoes`, `analyses`, `epe_energia_series`, `ievs_sensibilidade`, `ievs_bairros`, `setores_censitarios`).
- **Frontend (`frontend/`)**: Next.js (App Router), TypeScript, Tailwind CSS, MapLibre GL (mapas coropléticos de 170 bairros e 172 setores) e Recharts.

## Como executar localmente

Pré-requisitos: Node.js 22.18+ (os testes usam a execução nativa de TypeScript do Node) e Python 3.11+.

```bash
# Frontend
cd frontend
npm install
cp .env.example .env.local   # preencher as duas variáveis abaixo
npm run dev                  # http://localhost:3000
npm run build                # valida o build de produção
```

O `npm run dev` e o `npm run build` copiam antes o worker do MapLibre para `frontend/public/` (`scripts/copy-maplibre-worker.mjs`). Sem esse arquivo o mapa mostra só o fundo, sem os bairros. A cópia é gerada a cada execução e fica fora do Git.

Variáveis de ambiente do frontend (apenas chaves públicas; nunca usar a `service_role` no frontend):

| Variável | Descrição |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave anon (leitura pública via RLS) |

```bash
# ETL (reproduz os dados processados)
cd etl
pip install -r requirements.txt
python download_raw.py   # baixa as fontes oficiais
python run_etl.py        # gera os CSVs e GeoJSONs em etl/data/processed
```

O esquema do banco está em `supabase/migrations/`. A carga usa os CSVs de `etl/data/processed/`. Consultas SQL de exemplo, com filtros por bairro, ano, fonte e dimensão, estão em `supabase/queries.sql`.

## Testes

```bash
cd frontend
npm test              # testes unitários (node:test): formatadores, seletor de bairro e diferenças entre territórios
npm run typecheck     # checagem de tipos do TypeScript
npm run test:smoke    # smoke test em http://localhost:3000 (com npm run dev rodando)
npm run test:smoke -- https://energia-ssa-fullstack.vercel.app   # smoke test no deploy
```

O smoke test (`frontend/scripts/smoke-test.mjs`) faz 12 verificações: acessa cada página, os GeoJSONs e o worker do mapa e confere o status HTTP e um conteúdo esperado, incluindo os requisitos de cada tela (fonte e ano, diferenças, consumidores, datas e arquivos, conclusões). Os textos que vêm do banco (nomes de bairros, títulos do relatório, fontes) confirmam também a conexão com o Supabase.

### Checklist de testes manuais

Conferir no navegador antes de cada merge na `main`, em tela de computador e de celular:

| # | Página | Passo | Resultado esperado |
|---|---|---|---|
| 1 | Visão Geral | Abrir `/` | Cards e quadro comparativo de Beiru / Tancredo Neves e Pernambués com números (nenhum "—"), fonte e ano em cada linha |
| 2 | Visão Geral | Trocar o "Bairro principal" para Barra | URL passa a ter `?bairro=2927408015`; card, cabeçalho e valores mudam para Barra |
| 3 | Visão Geral | Abrir a URL copiada em outra aba | A mesma comparação aparece |
| 4 | Visão Geral | Usar o botão voltar do navegador | Seletores e valores voltam à seleção anterior |
| 5 | Mapa | Abrir `/mapa` e trocar o indicador | Os 170 bairros aparecem coloridos (não só o mapa base), as cores mudam e a legenda mostra os limites da escala (do menor para o maior valor) |
| 6 | Mapa | Passar o cursor sobre um bairro | O painel "Inspeção Territorial" mostra os dados do bairro |
| 7 | Mapa | Clicar em Pernambués | O mapa alterna para os 172 setores censitários |
| 8 | Análise | Abrir `/analise` | Gráfico de barras, radar, tabela de diferenças (p.p. e %) e tabela Top 30 com os bairros-alvo ao final |
| 9 | Energia | Abrir `/energia` | Consumidores e consumo da Bahia, faixas de consumo, séries EPE 2011–2025, IVS do IPEA e a seção "Escala local" com as UDHs |
| 10 | Relatório | Abrir `/relatorio` | 8 questões, tabela de sensibilidade com 8 linhas, conclusões e limitações |
| 11 | Metodologia | Abrir `/metodologia` | 6 fontes com data de acesso e arquivos, links do pipeline e dicionário com 37 indicadores (unidade, fonte e período) |
| 12 | Navegação | Abrir o menu em tela estreita (até 768 px) | O botão "Menu" abre e fecha a navegação |
| 13 | Erro | Abrir `/rota-inexistente` | Página 404 |

## Atendimento à Situação de Aprendizagem

Onde cada requisito do enunciado está atendido:

| Requisito | Onde está |
|---|---|
| Tela 1 – Visão geral: população, domicílios, rendimento e infraestrutura; seleção de bairro; fonte e ano visíveis | `/`: seletores de bairro (170 bairros) e quadro comparativo com colunas Fonte e Ano |
| Tela 2 – Comparativo territorial: barras, tabelas e diferenças absolutas/percentuais | `/analise`: gráfico de barras, radar, tabela de diferenças (p.p. e %) e ranking dos 170 bairros |
| Tela 3 – Mapa: limites oficiais, camadas temáticas, legendas e setores censitários | `/mapa`: malha IBGE 2022 dos 170 bairros e 172 setores, 6 camadas e legenda com a escala |
| Tela 4 – Análise energética: consumo e consumidores da Bahia, estadual x local | `/energia`: seções "Escala estadual" (EPE) e "Escala local" (UDHs do IPEA) |
| Tela 5 – Metodologia: dicionário, fórmulas, datas, escala, arquivos e limitações | `/metodologia`: fontes com data de acesso e arquivos, links do pipeline e dicionário de 37 indicadores |
| Etapa 1 – Repositório, backlog, README e branches `main`, `develop` e `feature/*` | Este README (seções Fluxo de Git e Backlog) |
| Etapa 2 – Catálogo de ao menos 12 indicadores | 37 indicadores na tabela `indicadores`, exibidos em `/metodologia` |
| Etapa 3 – ETL reprodutível e relatório de qualidade | `etl/` e `etl/data/processed/relatorio_qualidade_etl.md` |
| Etapa 4 – Supabase: esquema, dados reais, consultas e permissões | `supabase/migrations/`, `supabase/queries.sql` e RLS somente leitura |
| Etapa 5 – Interface funcional e responsiva conectada ao Supabase | `frontend/` (todas as páginas consultam o Supabase no servidor) |
| Etapa 6 – Pelo menos 6 visualizações | 8 gráficos (barras, radar, consumidores, faixas de consumo, Tarifa Social, consumo médio, IVS) e o mapa |
| Etapa 7 – Deploy na Vercel com atualização por commit | https://energia-ssa-fullstack.vercel.app, deploy automático a cada push na `main` |
| Etapa 8 – Relatório, apresentação e demonstração | `/relatorio` (8 questões, sensibilidade, conclusões e limitações) e `docs/roteiro-demo.md` |
| Desafio analítico (8 questões) | `/relatorio`, a partir da tabela `analyses` |
| IEVS exploratório: variáveis, normalização, pesos e sensibilidade | Fórmulas em `/metodologia`, 4 cenários em `/relatorio`, cálculo em `etl/run_etl.py` |
| Chaves privilegiadas fora do frontend | Só a chave anon é usada; o banco é somente leitura via RLS |

## Decisões de stack

O roteiro sugere React + Vite e Leaflet. O projeto usa Next.js (React) e MapLibre GL, que oferece o mesmo papel de camadas de mapa com suporte nativo a coropléticos e ao deploy na Vercel. Os demais componentes seguem o roteiro: Supabase, Recharts e Vercel.

## Nota Metodológica

- **IEVS Exploratório**: O Índice Exploratório de Vulnerabilidade Socioenergética (4 cenários de pesos) é um indicador relativo **exploratório e não oficial** para priorização territorial.
- **Segregação de escala**: Dados da EPE são estaduais/regionais/nacionais e não são atribuídos diretamente aos bairros.
- **Equivalência IBGE 2022**: Beiru e Tancredo Neves formam um único bairro oficial (`Beiru / Tancredo Neves`, `CD_BAIRRO = 2927408018`).
- Detalhes de indicadores, fórmulas, escalas e limitações estão na página `/metodologia` e em `etl/data/processed/relatorio_qualidade_etl.md`. O IEVS não mede pobreza energética familiar.

## Fluxo de Git

- `main`: versão estável, publicada na Vercel.
- `develop`: integração das funcionalidades.
- `feature/*`: uma branch por tarefa, integrada à `develop` por Pull Request.
- Mensagens de commit seguem o padrão Conventional Commits (`feat:`, `fix:`, `docs:`).

## Backlog

Status: ✅ concluído · 🔄 em revisão (PR aberto) · ⏳ a fazer.

| # | Item | Responsável | Branch / commit | Status |
|---|---|---|---|---|
| 1 | Download idempotente das fontes oficiais (IBGE, IPEA, EPE) | Júlia Gaglianone | `119ec95` | ✅ |
| 2 | Parser de GeoPackage para GeoJSON sem geopandas | Suianne Martins | `1d3cf53` | ✅ |
| 3 | Pipeline ETL completo e cálculo do IEVS | Suianne Martins | `9af4340` | ✅ |
| 4 | Schema do Supabase (9 tabelas, RLS somente leitura) | Suianne Martins | `4bae26e` | ✅ |
| 5 | Mapeamento das colunas para carga no Supabase | Felipe Nogueira | `b92a272` | ✅ |
| 6 | Scaffold Next.js + TypeScript + Tailwind | Júlia Gaglianone | `88cbfad` | ✅ |
| 7 | Layout, navegação, aviso metodológico e visão geral | Davi Santana | `da465db` | ✅ |
| 8 | Cliente Supabase tipado e formatadores | Felipe Nogueira | `4e2e381` | ✅ |
| 9 | Gráficos comparativos, ranking e séries EPE/IPEA | Angelo Ribeiro | `1d22c1b` | ✅ |
| 10 | Mapa coroplético de bairros e setores | Davi Santana | `4b21cab` | ✅ |
| 11 | Relatório das 8 questões e página de metodologia | Angelo Ribeiro | `4661d81` | ✅ |
| 12 | Troca do mapa base (CARTO → Esri World Light Gray) | Júlia Gaglianone | `65a29b9` | ✅ |
| 13 | README: deploy, execução local e variáveis de ambiente | Júlia Gaglianone | PR #1 | ✅ |
| 14 | Seletor de bairro na Visão Geral (Tela 1) | Angelo Ribeiro | PR #2 | ✅ |
| 15 | Consultas SQL de exemplo (`supabase/queries.sql`) | Angelo Ribeiro | PR #3 | ✅ |
| 16 | Testes unitários, smoke test e checklist manual | Angelo Ribeiro | PR #4 | ✅ |
| 17 | Backlog do projeto no README | Angelo Ribeiro | PR #5 | ✅ |
| 18 | Merge de `develop` na `main` e validação do deploy (smoke test 11/11) | Angelo Ribeiro | PR #6 | ✅ |
| 19 | Slides da apresentação (Etapa 8) | A definir | — | ⏳ |
| 20 | Roteiro da demonstração ao vivo (Etapa 8) | Angelo Ribeiro | `docs/roteiro-demo` | ✅ |
| 21 | Card da EPE na Visão Geral com o último ano do Anuário | Angelo Ribeiro | `fix/home-epe-ultimo-ano` | ✅ |
| 22 | Bairros-alvo destacados na tabela de ranking da Análise | Angelo Ribeiro | `fix/analise-destaque-alvos` | ✅ |
| 23 | Limpeza do frontend (dependência sem uso e README padrão) | Angelo Ribeiro | `chore/limpeza-frontend` | ✅ |
| 24 | Tela 1: fonte e ano de cada indicador | Angelo Ribeiro | `feat/visao-geral-fonte-ano` | ✅ |
| 25 | Tela 2: diferenças absolutas e percentuais entre territórios | Angelo Ribeiro | `feat/comparativo-diferencas` | ✅ |
| 26 | Tela 3: legenda do mapa com a escala e a fonte | Angelo Ribeiro | `fix/mapa-legenda` | ✅ |
| 27 | Tela 4: consumidores da Bahia, faixas de consumo e escala local | Angelo Ribeiro | `feat/energia-consumidores` | ✅ |
| 28 | Tela 5: datas de acesso, arquivos e período dos indicadores | Angelo Ribeiro | `feat/metodologia-rastreabilidade` | ✅ |
| 29 | Relatório: conclusões e limitações | Angelo Ribeiro | `feat/relatorio-conclusoes` | ✅ |
| 30 | README: atendimento a cada requisito do enunciado | Angelo Ribeiro | `docs/requisitos` | ✅ |
| 31 | Mapa sem polígonos em produção (worker do MapLibre não encontrado) | Angelo Ribeiro | `fix/mapa-worker` | ✅ |

## Equipe

- Angelo Ribeiro (`angelomeirellles@gmail.com`)
- Davi Santana (`davi.cerqueira@aln.senaicimatec.edu.br`)
- Felipe Nogueira (`felipenogueiradossantos11@gmail.com`)
- Júlia Gaglianone (`gaglianoneju@gmail.com`)
- Suianne Martins (`martinssuianne@gmail.com`)