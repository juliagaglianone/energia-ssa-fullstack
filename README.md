# Observatório de Vulnerabilidade Socioenergética de Salvador

Plataforma full-stack de análise socioeconômica, habitacional, urbana e energética dos bairros **Beiru / Tancredo Neves** (`2927408018`) e **Pernambués** (`2927408117`) em Salvador (BA), comparando-os aos 170 bairros do município e ao contexto energético estadual/nacional.

## Arquitetura

- **ETL (`etl/`)**: Pipeline reprodutível em Python (`download_raw.py`, `gpkg_utils.py`, `run_etl.py`, `gen_sql_inserts.py`) consumindo exclusivamente bases públicas oficiais:
  - **IBGE Censo 2022**: agregados por bairros e setores censitários (básico, demografia, alfabetização, domicílios, cor/raça, rendimento do responsável, entorno) e malhas GeoPackage (`EPSG:4674`).
  - **IPEA Atlas da Vulnerabilidade Social (IVS)**: séries históricas (2000–2022 UF/Brasil; 2000–2010 Salvador/UDHs).
  - **EPE Anuário Estatístico de Energia Elétrica 2025**: consumo residencial, UCs e Tarifa Social (Baixa Renda) por UF, Região e Brasil (2011–2025).
- **Banco de Dados (`supabase/`)**: Schema relacional normalizado no Supabase PostgreSQL com Row Level Security (RLS) pública somente leitura (`territories`, `fontes`, `indicadores`, `observacoes`, `analyses`, `epe_energia_series`, `ievs_sensibilidade`, `ievs_bairros`, `setores_censitarios`).
- **Frontend (`frontend/`)**: Next.js (App Router), TypeScript, Tailwind CSS, MapLibre GL (mapas coropléticos de 170 bairros e 172 setores) e Recharts.

## Nota Metodológica

- **IEVS Exploratório**: O Índice Exploratório de Vulnerabilidade Socioenergética (4 cenários de pesos) é um indicador relativo **exploratório e não oficial** para priorização territorial.
- **Segregação de escala**: Dados da EPE são estaduais/regionais/nacionais e não são atribuídos diretamente aos bairros.
- **Equivalência IBGE 2022**: Beiru e Tancredo Neves formam um único bairro oficial (`Beiru / Tancredo Neves`, `CD_BAIRRO = 2927408018`).

## Equipe

- Angelo Ribeiro (`angelomeirellles@gmail.com`)
- Davi Santana (`davi.cerqueira@aln.senaicimatec.edu.br`)
- Felipe Nogueira (`felipenogueiradossantos11@gmail.com`)
- Júlia Gaglianone (`gaglianoneju@gmail.com`)
- Suianne Martins (`martinssuianne@gmail.com`)
