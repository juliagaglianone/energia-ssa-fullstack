# Observatório de Vulnerabilidade Socioenergética de Salvador

Plataforma full-stack de análise socioeconômica, habitacional, urbana e energética dos bairros **Beiru / Tancredo Neves** (`2927408018`) e **Pernambués** (`2927408117`) em Salvador (BA), comparando-os aos 170 bairros do município e ao contexto energético estadual/nacional.

## Demonstração

- **Aplicação publicada:** https://energia-ssa-fullstack.vercel.app
- **Páginas:** Visão geral (`/`), Comparativo (`/analise`), Mapa (`/mapa`), Análise energética (`/energia`), Metodologia e fontes (`/metodologia`) e Relatório (`/relatorio`).
- **Fluxo:** IBGE / IPEA / EPE → ETL (Python) → Supabase (PostgreSQL) → Dashboard (Next.js) → Vercel, com deploy automático a cada push na `main`.

## Arquitetura

- **ETL (`etl/`)**: Pipeline reprodutível em Python (`download_raw.py`, `gpkg_utils.py`, `run_etl.py`, `gen_sql_inserts.py`) consumindo exclusivamente bases públicas oficiais:
  - **IBGE Censo 2022**: agregados por bairros e setores censitários (básico, demografia, alfabetização, domicílios, cor/raça, rendimento do responsável, entorno) e malhas GeoPackage (`EPSG:4674`).
  - **IPEA Atlas da Vulnerabilidade Social (IVS)**: séries históricas (2000–2022 UF/Brasil; 2000–2010 Salvador/UDHs).
  - **EPE Anuário Estatístico de Energia Elétrica 2025**: consumo residencial, UCs e Tarifa Social (Baixa Renda) por UF, Região e Brasil (2011–2025).
- **Banco de Dados (`supabase/`)**: Schema relacional normalizado no Supabase PostgreSQL com Row Level Security (RLS) pública somente leitura (`territories`, `fontes`, `indicadores`, `observacoes`, `analyses`, `epe_energia_series`, `ievs_sensibilidade`, `ievs_bairros`, `setores_censitarios`).
- **Frontend (`frontend/`)**: Next.js (App Router), TypeScript, Tailwind CSS, MapLibre GL (mapas coropléticos de 170 bairros e 172 setores) e Recharts.

## Como executar localmente

Pré-requisitos: Node.js 20+ e Python 3.11+.

```bash
# Frontend
cd frontend
npm install
cp .env.example .env.local   # preencher as duas variáveis abaixo
npm run dev                  # http://localhost:3000
npm run build                # valida o build de produção
```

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

O esquema do banco está em `supabase/migrations/`. A carga usa os CSVs de `etl/data/processed/`.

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

## Equipe

- Angelo Ribeiro (`angelomeirellles@gmail.com`)
- Davi Santana (`davi.cerqueira@aln.senaicimatec.edu.br`)
- Felipe Nogueira (`felipenogueiradossantos11@gmail.com`)
- Júlia Gaglianone (`gaglianoneju@gmail.com`)
- Suianne Martins (`martinssuianne@gmail.com`)