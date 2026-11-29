# Relatório de Qualidade do ETL

Data de execução: **2026-11-29**

## 1. Cobertura e Validação das Fontes Oficiais

- **IBGE Censo 2022 (Bairros de Salvador)**: `170` bairros processados.
  - Territórios-alvo confirmados: `['Beiru / Tancredo Neves', 'Pernambués']`
  - Equivalência geográfica confirmada: na malha oficial do IBGE 2022 (`BA_bairros_CD2022.gpkg`), **Beiru** e **Tancredo Neves** constituem o bairro único **`Beiru / Tancredo Neves`** (`CD_BAIRRO = 2927408018`).
- **IBGE Censo 2022 (Setores Censitários)**: `172` setores extraídos (`72` em Beiru/Tancredo Neves e `100` em Pernambués).
  - Setores com renda suprimida (`X` ou `.` por sigilo estatístico): `1` (apenas 1 setor em Beiru/TN).
- **IPEA Atlas da Vulnerabilidade Social**: `8` UDHs de Salvador vinculadas aos bairros-alvo (anos `[2000, 2010]`), além de séries estaduais/nacionais (`2000–2022`).
- **EPE Anuário Estatístico de Energia Elétrica 2025**: `118232` registros residenciais tratados (`2011–2025`), agregados por `BA`, `Nordeste` e `Brasil` e por faixas de consumo.

## 2. Regras de Padronização e Tratamento de Ausências

1. Conversão de separador decimal brasileiro (`,`) para ponto flutuante (`.`).
2. Substituição explícita de marcadores de sigilo/ausência do IBGE (`X`, `.`, `-`) por `NULL` sem imputação artificial.
3. Uso explícito do denominador observado (`V05000` no entorno, `V00001` nos domicílios particulares permanentes ocupados, `V00900+V00901` na alfabetização).
4. Segregação estrita de escala: observações estaduais da EPE e UDHs históricas de 2000/2010 nunca são atribuídas como se fossem observações de bairro de 2022.

## 3. Análise de Sensibilidade do IEVS Exploratório (170 bairros de Salvador)

| territorio_codigo | territorio_nome | cenario | cenario_codigo | valor_ievs | ranking_170_bairros | dim_renda | dim_habitacao | dim_urbana |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2927408018 | Beiru / Tancredo Neves | Base (40% Renda / 30% Hab / 30% Urb) | ievs_base | 0.6038 | 49 | 0.9713 | 0.291 | 0.4265 |
| 2927408018 | Beiru / Tancredo Neves | Equilibrado (33,3% / 33,3% / 33,3%) | ievs_equilibrado | 0.5629 | 48 | 0.9713 | 0.291 | 0.4265 |
| 2927408018 | Beiru / Tancredo Neves | Ênfase Renda (60% / 20% / 20%) | ievs_economico | 0.7263 | 51 | 0.9713 | 0.291 | 0.4265 |
| 2927408018 | Beiru / Tancredo Neves | Ênfase Urbano-Térmica (25% / 25% / 50%) | ievs_urbano_termico | 0.5288 | 44 | 0.9713 | 0.291 | 0.4265 |
| 2927408117 | Pernambués | Base (40% Renda / 30% Hab / 30% Urb) | ievs_base | 0.5604 | 99 | 0.9661 | 0.2462 | 0.3335 |
| 2927408117 | Pernambués | Equilibrado (33,3% / 33,3% / 33,3%) | ievs_equilibrado | 0.5153 | 101 | 0.9661 | 0.2462 | 0.3335 |
| 2927408117 | Pernambués | Ênfase Renda (60% / 20% / 20%) | ievs_economico | 0.6956 | 103 | 0.9661 | 0.2462 | 0.3335 |
| 2927408117 | Pernambués | Ênfase Urbano-Térmica (25% / 25% / 50%) | ievs_urbano_termico | 0.4698 | 106 | 0.9661 | 0.2462 | 0.3335 |

> **Aviso**: O IEVS é um índice **exploratório** para priorização relativa e **não** constitui índice oficial nem medida validada de pobreza energética.
