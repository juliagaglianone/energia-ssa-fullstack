# Frontend — Observatório de Vulnerabilidade Socioenergética de Salvador

Dashboard em Next.js (App Router), TypeScript, Tailwind CSS, MapLibre GL e Recharts. Os dados vêm do Supabase (somente leitura via RLS).

A documentação completa do projeto (arquitetura, ETL, banco, testes, backlog, atendimento aos requisitos e equipe) está no [README da raiz](../README.md).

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

`npm run dev` e `npm run build` rodam antes `scripts/copy-maplibre-worker.mjs`, que copia o worker do MapLibre para `public/maplibre-gl-worker.mjs`. O mapa carrega o worker desse endereço (`setWorkerUrl` em `components/MapExplorer.tsx`); sem ele, só o mapa base aparece.

## Estrutura

| Caminho | Conteúdo |
|---|---|
| `app/` | Páginas: Visão Geral (`/`), Mapa, Análise, Energia, Relatório e Metodologia |
| `components/` | Navbar, aviso metodológico, seletor de bairros, mapa, gráficos comparativos e de energia, tabela de diferenças |
| `lib/supabase.ts` | Cliente e tipos do Supabase |
| `lib/format.ts` | Formatadores pt-BR (números, inteiros e reais) |
| `lib/comparacao.ts` | Diferenças entre territórios (p.p., absoluta e relativa) |
| `lib/bairros.ts` | Leitura do bairro selecionado na URL |
| `lib/fontes.ts` | Rótulos curtos das fontes oficiais |
| `lib/arquivos.ts` | Arquivos oficiais de cada fonte e links do pipeline |
| `public/geo/` | GeoJSONs dos 170 bairros de Salvador e dos 172 setores dos bairros-alvo |
| `scripts/` | Smoke test e cópia do worker do MapLibre |
| `tests/` | Testes unitários (`node:test`) |
