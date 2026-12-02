# Roteiro da demonstração

Demonstração ao vivo do Observatório de Vulnerabilidade Socioenergética de Salvador, em cerca de **12 minutos**.

- **Aplicação:** https://energia-ssa-fullstack.vercel.app
- **Repositório:** https://github.com/juliagaglianone/energia-ssa-fullstack

## Antes de apresentar

- [ ] Rodar o smoke test em produção: `cd frontend && npm run test:smoke -- https://energia-ssa-fullstack.vercel.app` (12 verificações).
- [ ] Abrir `/mapa` e conferir que os bairros aparecem coloridos, não só o mapa base.
- [ ] Deixar abertas, nesta ordem: a aplicação na Visão Geral, o repositório no GitHub e o SQL Editor do Supabase com `supabase/queries.sql` colado.
- [ ] Zoom do navegador em 110–125% para a turma enxergar números e legendas.
- [ ] Plano B: se a internet cair, apresentar a gravação de tela ou os prints da demo. A aplicação depende do Supabase, então rodar localmente não resolve falta de internet.

## Roteiro

| Tempo | Tela | O que mostrar | O que falar |
|---|---|---|---|
| 0:00 | — | Abertura | Pergunta do projeto: onde a vulnerabilidade social e urbana se combina com o risco energético em Beiru / Tancredo Neves e Pernambués? Dados públicos do IBGE (Censo 2022), IPEA (Atlas IVS) e EPE (Anuário 2025). |
| 1:00 | Visão Geral `/` | Cards e quadro comparativo | Beiru / Tancredo Neves tem 38.329 habitantes e densidade de 23.425 hab/km², quase 3 vezes a de Salvador (7.867). Os dois bairros têm renda mediana do responsável de 1 salário mínimo (R$ 1.212). |
| 2:00 | Visão Geral `/` | Trocar "Comparar com" para **Barra** | Contraste: a Barra tem renda mediana de R$ 6.000, 35% de domicílios sem arborização (contra 74% em Beiru / TN) e está na posição #160 do IEVS, contra #49 de Beiru / TN. Mostrar que a URL guarda a comparação. Voltar para Pernambués. |
| 3:00 | Mapa `/mapa` | Indicador IEVS Base; passar o cursor em Beiru / TN; clicar para abrir os setores | O mapa colore os 170 bairros. Ao clicar em um bairro-alvo, o mapa desce para os 172 setores censitários, onde aparece a desigualdade interna. |
| 4:30 | Mapa `/mapa` | Trocar o indicador para Renda Mediana | Dentro de Pernambués, há setores acima de 2 salários mínimos ao lado de setores de 1 salário mínimo. |
| 5:30 | Análise `/analise` | Gráfico de barras, radar, tabela de diferenças e o fim da tabela de ranking | Na tabela de diferenças: Beiru / TN tem 9,2 p.p. a mais de domicílios sem arborização que Salvador e 28,1 p.p. a menos de coleta de lixo direta. Os bairros-alvo aparecem destacados ao final do Top 30. |
| 6:30 | Energia `/energia` | Seção "Escala estadual": cards, consumidores e faixas de consumo; depois a seção "Escala local" | Em 2025, a Bahia tinha 6,16 milhões de unidades consumidoras residenciais, 32,8% delas na Tarifa Social (21,9% no Brasil), e 59,9% consumiram até 100 kWh/mês. Esses dados são estaduais. O único dado local é o acesso à rede nas UDHs, que já passava de 99,4% em 2010. |
| 7:30 | Relatório `/relatorio` | As 8 questões, a tabela de sensibilidade e as conclusões | No teste de sensibilidade, Beiru / TN fica entre as posições 44 e 51 nos 4 cenários de pesos, e Pernambués entre 99 e 106: o resultado não depende da escolha de pesos. Ler as conclusões e as limitações no fim da página. |
| 8:30 | Metodologia `/metodologia` | Fontes com data de acesso e arquivos; dicionário de indicadores | Cada indicador tem unidade, fonte, período e classificação (dado observado, indicador derivado ou proxy). Os links levam ao ETL, ao relatório de qualidade e ao schema no GitHub. |
| 9:30 | GitHub e Supabase | `README.md`, pasta `etl/`, executar a consulta 1.2 de `supabase/queries.sql` | Arquitetura: ETL em Python → Supabase (PostgreSQL, 9 tabelas com RLS somente leitura) → Next.js → Vercel. A consulta 1.2 compara os bairros-alvo com Salvador direto no banco. |
| 10:30 | GitHub | PRs fechados, backlog no README, `npm test` | Fluxo `feature/*` → `develop` → `main` com Pull Requests. Testes unitários, smoke test e checklist manual garantem que o deploy funciona. |
| 11:30 | — | Encerramento | Limitações: o IEVS é relativo aos 170 bairros, os dados da EPE são estaduais e o Censo não mede gasto com energia por família. Próximo passo: incluir dados de consumo por alimentador ou pesquisa domiciliar para medir pobreza energética diretamente. |

## Perguntas prováveis

- **Por que Beiru e Tancredo Neves aparecem juntos?** Na malha oficial do IBGE 2022 eles formam um único bairro, `Beiru / Tancredo Neves` (código `2927408018`).
- **Por que não usar os dados da EPE por bairro?** A EPE publica só por UF, região e país. Atribuir esses valores a bairros seria um erro de escala, e por isso há o aviso em todas as telas.
- **O IEVS é um índice oficial?** Não. É um índice exploratório criado pelo grupo, normalizado por min-max entre os 170 bairros, com três dimensões (renda, habitação e entorno urbano) e quatro cenários de pesos para testar a robustez.
- **Como os dados chegam ao site?** O ETL (`etl/run_etl.py`) gera os CSVs em `etl/data/processed/`, que são carregados no Supabase. As páginas consultam o banco no servidor a cada acesso.
