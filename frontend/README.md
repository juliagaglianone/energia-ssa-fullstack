# Frontend — Observatório de Vulnerabilidade Socioenergética de Salvador

Dashboard em Next.js (App Router), TypeScript, Tailwind CSS, MapLibre GL e Recharts. Os dados vêm do Supabase (somente leitura via RLS).

A documentação completa do projeto (arquitetura, ETL, banco, testes, backlog e equipe) está no [README da raiz](../README.md).

## Comandos

```bash
npm install
cp .env.example .env.local   # NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run dev                  # http://localhost:3000
npm run build                # build de produção
npm test                     # testes unitários
npm run typecheck            # checagem de tipos
npm run test:smoke           # smoke test (com o servidor rodando)
```

## Estrutura

| Caminho | Conteúdo |
|---|---|
| `app/` | Páginas: Visão Geral (`/`), Mapa, Análise, Energia, Relatório e Metodologia |
| `components/` | Navbar, aviso metodológico, seletor de bairros, mapa e gráficos |
| `lib/` | Cliente e tipos do Supabase, formatadores pt-BR e leitura do bairro na URL |
| `public/geo/` | GeoJSONs dos 170 bairros de Salvador e dos 172 setores dos bairros-alvo |
| `scripts/` | Smoke test |
| `tests/` | Testes unitários (`node:test`) |
