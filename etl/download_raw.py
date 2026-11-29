"""Download official IBGE, IPEA, and EPE raw datasets for the Salvador Socioenergetic Observatory."""

from pathlib import Path
import urllib.request

RAW_DIR = Path(__file__).resolve().parent / "data" / "raw"

SOURCES = {
    # IBGE Censo 2022 - Agregados por Bairro
    "ibge/Agregados_por_bairros_basico_BR.zip": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios/Agregados_por_Bairro_csv/Agregados_por_bairros_basico_BR_20260520.zip",
    "ibge/Agregados_por_bairros_demografia_BR.zip": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios/Agregados_por_Bairro_csv/Agregados_por_bairros_demografia_BR.zip",
    "ibge/Agregados_por_bairros_alfabetizacao_BR.zip": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios/Agregados_por_Bairro_csv/Agregados_por_bairros_alfabetizacao_BR.zip",
    "ibge/Agregados_por_bairros_domicilio1_BR.zip": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios/Agregados_por_Bairro_csv/Agregados_por_bairros_caracteristicas_domicilio1_BR_20261021.zip",
    "ibge/Agregados_por_bairros_domicilio2_BR.zip": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios/Agregados_por_Bairro_csv/Agregados_por_bairros_caracteristicas_domicilio2_BR_20250417.zip",
    "ibge/Agregados_por_bairros_domicilio3_BR.zip": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios/Agregados_por_Bairro_csv/Agregados_por_bairros_caracteristicas_domicilio3_BR_20250417.zip",
    "ibge/Agregados_por_bairros_cor_raca_BR.zip": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios/Agregados_por_Bairro_csv/Agregados_por_bairros_cor_ou_raca_BR.zip",
    "ibge/Agregados_por_bairros_renda_BR.zip": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios_Rendimento_do_Responsavel/Agregados_por_bairros_renda_responsavel_BR_20260508_csv.zip",
    "ibge/Agregados_por_bairros_entorno_domicilios_BR.zip": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios_Caracteristicas_urbanisticas_do_entorno_dos_domicilios/Agregados_por_Bairro_csv/Agregados_por_bairros_entorno_domic%c3%adlios_BR.zip",
    "ibge/dicionario_setores.xlsx": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios/dicionario_de_dados_agregados_por_setores_censitarios_20261113.xlsx",
    "ibge/dicionario_renda.xlsx": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios_Rendimento_do_Responsavel/dicionario_de_dados_renda_responsavel_20260508.xlsx",
    "ibge/dicionarios_entorno.zip": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios_Caracteristicas_urbanisticas_do_entorno_dos_domicilios/dicionarios_de_dados_entorno.zip",
    "ibge/BA_bairros_CD2022.gpkg": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios/malha_com_atributos/bairros/gpkg/UF/BA/BA_bairros_CD2022.gpkg",
    "ibge/BA_setores_CD2022.gpkg": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios/malha_com_atributos/setores/gpkg/UF/BA/BA_setores_CD2022.gpkg",
    # IBGE - Setores Censitarios CSV (basico + renda) para granularidade intrabairro
    "ibge/Agregados_por_setores_basico_BR.zip": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios/Agregados_por_Setor_csv/Agregados_por_setores_basico_BR_20260520.zip",
    "ibge/Agregados_por_setores_renda_BR.zip": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios_Rendimento_do_Responsavel/Agregados_por_setores_renda_responsavel_BR_20260508_csv.zip",
    # IPEA - Atlas da Vulnerabilidade Social (RM Salvador + Dicionario)
    "ipea/atlasivs_dadosbrutos_Salvador_v2.xlsx": "https://ivs.ipea.gov.br/api/cockpit/storage/uploads/databases/atlasivs_dadosbrutos_Salvador_v2.xlsx",
    "ipea/Dicionario-variaveis-ivs.xlsx": "https://ivs.ipea.gov.br/api/cockpit/storage/uploads/databases/Dicionario-variaveis-ivs.xlsx",
    "ipea/RM_Salvador.zip": "https://ivs.ipea.gov.br/api/cockpit/storage/uploads/databases/RM_Salvador.zip",
    # EPE - Anuario Estatistico de Energia Eletrica
    "epe/Dados_brutos_anuario_epe.xlsx": "https://www.epe.gov.br/sites-pt/publicacoes-dados-abertos/dados-abertos/Documents/Dados%20brutos.xlsx",
    "epe/Anuario-Dicionario-de-Dados.pdf": "https://www.epe.gov.br/sites-pt/publicacoes-dados-abertos/dados-abertos/Documents/Anuario-Dicionario-de-Dados.pdf",
}


def download_all():
    for rel_path, url in SOURCES.items():
        dest = RAW_DIR / rel_path
        dest.parent.mkdir(parents=True, exist_ok=True)
        if dest.exists() and dest.stat().st_size > 0:
            print(f"[SKIP] {rel_path} ({dest.stat().st_size / 1024:.1f} KB)")
            continue
        print(f"[DOWN] {rel_path} <- {url}")
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=120) as resp, open(dest, "wb") as f:
            while True:
                chunk = resp.read(1024 * 256)
                if not chunk:
                    break
                f.write(chunk)
        print(f"[DONE] {rel_path} ({dest.stat().st_size / 1024 / 1024:.2f} MB)")


if __name__ == "__main__":
    download_all()
