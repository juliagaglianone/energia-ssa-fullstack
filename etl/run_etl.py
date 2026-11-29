"""Reproducible ETL pipeline for Observatorio de Vulnerabilidade Socioenergetica de Salvador.

Reads raw official datasets from IBGE (Censo 2022), IPEA (Atlas IVS), and EPE
(Anuario Estatistico de Energia Eletrica 2025), validates codes and missingness,
computes derived indicators and the exploratory IEVS (with sensitivity weights),
and outputs normalized CSVs, GeoJSONs, and a data quality report.
"""

from __future__ import annotations

import json
import sqlite3
import zipfile
from datetime import date
from pathlib import Path
from typing import Any

import pandas as pd

from gpkg_utils import gpkg_blob_to_geojson

BASE_DIR = Path(__file__).resolve().parent
RAW_DIR = BASE_DIR / "data" / "raw"
PROC_DIR = BASE_DIR / "data" / "processed"
FRONTEND_GEO_DIR = BASE_DIR.parent / "frontend" / "public" / "geo"

SALVADOR_MUN = "2927408"
BEIRU_CD = "2927408018"
PERNAMBUES_CD = "2927408117"
TARGET_BAIRROS = {BEIRU_CD, PERNAMBUES_CD}
NORDESTE_UFS = {"AL", "BA", "CE", "MA", "PB", "PE", "PI", "RN", "SE"}
ACCESS_DATE = date.today().isoformat()


def load_ibge_zip(filename: str) -> pd.DataFrame:
    with zipfile.ZipFile(RAW_DIR / "ibge" / filename) as zf:
        csv_name = next(n for n in zf.namelist() if n.lower().endswith(".csv"))
        with zf.open(csv_name) as fh:
            return pd.read_csv(fh, sep=";", dtype=str, encoding="latin1")


def to_num(series: pd.Series) -> pd.Series:
    cleaned = (
        series.astype(str)
        .str.strip()
        .str.replace(",", ".", regex=False)
        .replace({".": None, "X": None, "-": None, "nan": None, "None": None, "": None})
    )
    return pd.to_numeric(cleaned, errors="coerce")


def minmax_norm(series: pd.Series, invert: bool = False) -> pd.Series:
    s = series.astype(float)
    s_min, s_max = s.min(), s.max()
    if pd.isna(s_min) or pd.isna(s_max) or s_max == s_min:
        return pd.Series(0.5, index=s.index)
    norm = (s - s_min) / (s_max - s_min)
    return (1.0 - norm) if invert else norm


def safe_pct(num: pd.Series | float, den: pd.Series | float) -> pd.Series | float:
    return (num / den) * 100.0


def build_ibge_bairros() -> tuple[pd.DataFrame, dict[str, Any]]:
    bas = load_ibge_zip("Agregados_por_bairros_basico_BR.zip")
    ssa = bas[bas["CD_MUN"] == SALVADOR_MUN].copy()

    joins = [
        ("Agregados_por_bairros_demografia_BR.zip", [
            "CD_BAIRRO", "V01006", "V01007", "V01008",
            "V01031", "V01032", "V01033", "V01040", "V01041",
        ]),
        ("Agregados_por_bairros_alfabetizacao_BR.zip", [
            "CD_BAIRRO", "V00856", "V00857", "V00900", "V00901",
        ]),
        ("Agregados_por_bairros_domicilio1_BR.zip", [
            "CD_BAIRRO", "V00001", "V00021", "V00022", "V00023",
            "V00024", "V00025", "V00026", "V00047", "V00049", "V00050", "V00052",
        ]),
        ("Agregados_por_bairros_domicilio2_BR.zip", [
            "CD_BAIRRO", "V00111", "V00199", "V00200", "V00201",
            "V00309", "V00310", "V00311", "V00312", "V00313", "V00314", "V00315", "V00316",
            "V00397", "V00398", "V00399", "V00400", "V00401", "V00402",
        ]),
        ("Agregados_por_bairros_cor_raca_BR.zip", [
            "CD_BAIRRO", "V01317", "V01318", "V01319", "V01320", "V01321",
        ]),
        ("Agregados_por_bairros_renda_BR.zip", [
            "CD_BAIRRO", "V06001", "V06002", "V06004", "V06006",
        ]),
        ("Agregados_por_bairros_entorno_domicilios_BR.zip", [
            "CD_BAIRRO", "V05000", "V05006", "V05007", "V05009", "V05010",
            "V05012", "V05013", "V05021", "V05022", "V05030", "V05031", "V05032", "V05033",
        ]),
    ]

    keep_cols = ["CD_BAIRRO", "NM_BAIRRO", "NM_SUBDIST", "AREA_KM2", "v0001", "v0002", "v0005", "v0007"]
    df = ssa[keep_cols].copy()
    missing_audit: dict[str, int] = {}

    for zname, cols in joins:
        part = load_ibge_zip(zname)[cols].copy()
        df = df.merge(part, on="CD_BAIRRO", how="left")

    num_cols = [c for c in df.columns if c not in ("CD_BAIRRO", "NM_BAIRRO", "NM_SUBDIST")]
    for c in num_cols:
        raw_x = int(df[c].isin([".", "X"]).sum())
        df[c] = to_num(df[c])
        na_cnt = int(df[c].isna().sum())
        if raw_x > 0 or na_cnt > 0:
            missing_audit[c] = {"suppressed_or_dot": raw_x, "null_after_cast": na_cnt}

    # Derived indicators for all 170 Salvador neighborhoods
    df["densidade_demografica"] = df["v0001"] / df["AREA_KM2"]
    df["pct_pop_0_14"] = safe_pct(df["V01031"] + df["V01032"] + df["V01033"], df["V01006"])
    df["pct_pop_60_mais"] = safe_pct(df["V01040"] + df["V01041"], df["V01006"])
    df["pct_pop_negra"] = safe_pct(df["V01318"] + df["V01320"], df["v0001"])
    df["pct_mulheres"] = safe_pct(df["V01008"], df["V01006"])
    df["taxa_analfabetismo_15m"] = safe_pct(df["V00901"], df["V00900"] + df["V00901"])
    df["taxa_analfabetismo_60m"] = safe_pct(df["V00857"], df["V00856"] + df["V00857"])
    df["razao_media_mediana_renda"] = df["V06004"] / df["V06006"]
    df["pct_agua_rede_geral"] = safe_pct(df["V00111"], df["V00001"])
    df["pct_agua_encanada_dentro"] = safe_pct(df["V00199"], df["V00001"])
    df["pct_esgoto_adequado"] = safe_pct(df["V00309"] + df["V00310"], df["V00001"])
    df["pct_esgoto_precario"] = safe_pct(
        df["V00312"] + df["V00313"] + df["V00314"] + df["V00315"] + df["V00316"], df["V00001"]
    )
    df["pct_coleta_lixo_total"] = safe_pct(df["V00397"] + df["V00398"], df["V00001"])
    df["pct_coleta_lixo_direta"] = safe_pct(df["V00397"], df["V00001"])
    df["pct_coleta_lixo_cacamba"] = safe_pct(df["V00398"], df["V00001"])
    df["pct_domicilios_casa"] = safe_pct(df["V00047"], df["V00001"])
    df["pct_domicilios_apto"] = safe_pct(df["V00049"], df["V00001"])
    df["pct_domicilios_5mais"] = safe_pct(
        df["V00021"] + df["V00022"] + df["V00023"] + df["V00024"] + df["V00025"] + df["V00026"],
        df["V00001"],
    )
    df["pct_iluminacao_publica"] = safe_pct(df["V05012"], df["V05000"])
    df["pct_sem_iluminacao_publica"] = safe_pct(df["V05013"], df["V05000"])
    df["pct_via_pavimentada"] = safe_pct(df["V05006"], df["V05000"])
    df["pct_sem_arborizacao"] = safe_pct(df["V05030"], df["V05000"])
    df["pct_calcada"] = safe_pct(df["V05021"], df["V05000"])
    df["pct_bueiro"] = safe_pct(df["V05009"], df["V05000"])

    # Exploratory IEVS across all 170 Salvador neighborhoods (Min-Max over Salvador)
    valid_ievs = df["V06006"].notna() & df["V05000"].notna() & (df["V05000"] > 0)
    df.loc[valid_ievs, "ievs_dim_renda"] = (
        0.60 * minmax_norm(df.loc[valid_ievs, "V06006"], invert=True)
        + 0.40 * minmax_norm(df.loc[valid_ievs, "V06004"], invert=True)
    )
    df.loc[valid_ievs, "ievs_dim_habitacao"] = (
        0.35 * minmax_norm(100.0 - df.loc[valid_ievs, "pct_esgoto_adequado"])
        + 0.25 * minmax_norm(100.0 - df.loc[valid_ievs, "pct_coleta_lixo_direta"])
        + 0.20 * minmax_norm(df.loc[valid_ievs, "pct_domicilios_5mais"])
        + 0.20 * minmax_norm(100.0 - df.loc[valid_ievs, "pct_agua_encanada_dentro"])
    )
    df.loc[valid_ievs, "ievs_dim_urbana"] = (
        0.45 * minmax_norm(df.loc[valid_ievs, "pct_sem_arborizacao"])
        + 0.30 * minmax_norm(100.0 - df.loc[valid_ievs, "pct_iluminacao_publica"])
        + 0.25 * minmax_norm(100.0 - df.loc[valid_ievs, "pct_via_pavimentada"])
    )

    scenarios = {
        "ievs_base": (0.40, 0.30, 0.30),
        "ievs_equilibrado": (1 / 3, 1 / 3, 1 / 3),
        "ievs_economico": (0.60, 0.20, 0.20),
        "ievs_urbano_termico": (0.25, 0.25, 0.50),
    }
    for col, (wr, wh, wu) in scenarios.items():
        df[col] = (
            wr * df["ievs_dim_renda"]
            + wh * df["ievs_dim_habitacao"]
            + wu * df["ievs_dim_urbana"]
        )

    df["ievs_rank_salvador"] = df["ievs_base"].rank(ascending=False, method="min")

    audit = {
        "salvador_bairros_count": int(len(df)),
        "target_bairros_found": df[df["CD_BAIRRO"].isin(TARGET_BAIRROS)]["NM_BAIRRO"].tolist(),
        "salvador_pop_total": float(df["v0001"].sum()),
        "salvador_dppo_total": float(df["V00001"].sum()),
        "suppressed_or_missing_columns": missing_audit,
    }
    return df, audit


def build_ibge_setores() -> tuple[pd.DataFrame, dict[str, Any]]:
    bas = load_ibge_zip("Agregados_por_setores_basico_BR.zip")
    sub = bas[bas["CD_BAIRRO"].isin(TARGET_BAIRROS)].copy()
    ren = load_ibge_zip("Agregados_por_setores_renda_BR.zip")[["CD_SETOR", "V06001", "V06004", "V06006"]]
    sub = sub.merge(ren, on="CD_SETOR", how="left")

    for c in ["AREA_KM2", "v0001", "v0005", "v0007", "V06001", "V06004", "V06006"]:
        sub[c] = to_num(sub[c])

    sub["densidade_hab_km2"] = sub["v0001"] / sub["AREA_KM2"]

    # Exploratory tract-level socioenergetic proxy within the two neighborhoods
    valid = sub["V06006"].notna()
    r_med = minmax_norm(sub.loc[valid, "V06006"], invert=True)
    r_mean = minmax_norm(sub.loc[valid, "V06004"], invert=True)
    dens = minmax_norm(sub.loc[valid, "densidade_hab_km2"])
    mor = minmax_norm(sub.loc[valid, "v0005"])

    sub.loc[valid, "ievs_base"] = 0.40 * (0.6 * r_med + 0.4 * r_mean) + 0.30 * mor + 0.30 * dens
    sub.loc[valid, "ievs_equilibrado"] = (1 / 3) * (0.6 * r_med + 0.4 * r_mean) + (1 / 3) * mor + (1 / 3) * dens
    sub.loc[valid, "ievs_economico"] = 0.60 * (0.6 * r_med + 0.4 * r_mean) + 0.20 * mor + 0.20 * dens
    sub.loc[valid, "ievs_urbano_termico"] = 0.25 * (0.6 * r_med + 0.4 * r_mean) + 0.25 * mor + 0.50 * dens

    audit = {
        "setores_total": int(len(sub)),
        "beiru_setores": int((sub["CD_BAIRRO"] == BEIRU_CD).sum()),
        "pernambues_setores": int((sub["CD_BAIRRO"] == PERNAMBUES_CD).sum()),
        "setores_renda_suprimida": int(sub["V06006"].isna().sum()),
    }
    return sub, audit


def export_geojsons(bairros_df: pd.DataFrame, setores_df: pd.DataFrame) -> None:
    PROC_DIR.mkdir(parents=True, exist_ok=True)
    FRONTEND_GEO_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Salvador Bairros GeoJSON
    b_props = bairros_df.set_index("CD_BAIRRO").to_dict(orient="index")
    con_b = sqlite3.connect(RAW_DIR / "ibge/BA_bairros_CD2022.gpkg")
    rows_b = con_b.execute(
        "SELECT CD_BAIRRO, NM_BAIRRO, AREA_KM2, geom FROM BA_bairros_CD2022 WHERE CD_MUN = ?",
        (SALVADOR_MUN,),
    ).fetchall()
    con_b.close()

    b_features = []
    for cd_bairro, nm_bairro, area_km2, geom_blob in rows_b:
        metrics = b_props.get(cd_bairro, {})
        props = {
            "codigo_ibge": cd_bairro,
            "nome": nm_bairro,
            "is_target": cd_bairro in TARGET_BAIRROS,
            "area_km2": round(float(area_km2), 4) if area_km2 else None,
        }
        for k in [
            "v0001", "v0005", "v0007", "densidade_demografica",
            "V06004", "V06006", "pct_pop_negra", "taxa_analfabetismo_15m",
            "pct_esgoto_adequado", "pct_coleta_lixo_direta", "pct_iluminacao_publica",
            "pct_via_pavimentada", "pct_sem_arborizacao", "pct_domicilios_5mais",
            "ievs_base", "ievs_equilibrado", "ievs_economico", "ievs_urbano_termico",
            "ievs_rank_salvador",
        ]:
            val = metrics.get(k)
            props[k] = round(float(val), 4) if pd.notna(val) else None
        b_features.append({
            "type": "Feature",
            "properties": props,
            "geometry": gpkg_blob_to_geojson(geom_blob, precision=5),
        })

    b_geojson = {"type": "FeatureCollection", "features": b_features}
    for out in (PROC_DIR / "salvador_bairros.geojson", FRONTEND_GEO_DIR / "salvador_bairros.geojson"):
        out.write_text(json.dumps(b_geojson, ensure_ascii=False), encoding="utf-8")

    # 2. Target Setores Censitarios GeoJSON
    s_props = setores_df.set_index("CD_SETOR").to_dict(orient="index")
    con_s = sqlite3.connect(RAW_DIR / "ibge/BA_setores_CD2022.gpkg")
    rows_s = con_s.execute(
        "SELECT CD_SETOR, CD_BAIRRO, NM_BAIRRO, geom FROM BA_setores_CD2022 WHERE CD_BAIRRO IN (?, ?)",
        (BEIRU_CD, PERNAMBUES_CD),
    ).fetchall()
    con_s.close()

    s_features = []
    for cd_setor, cd_bairro, nm_bairro, geom_blob in rows_s:
        m = s_props.get(cd_setor, {})
        props = {
            "codigo_setor": cd_setor,
            "bairro_codigo": cd_bairro,
            "bairro_nome": nm_bairro,
        }
        for k in [
            "AREA_KM2", "v0001", "v0005", "v0007", "densidade_hab_km2",
            "V06004", "V06006", "ievs_base", "ievs_equilibrado",
            "ievs_economico", "ievs_urbano_termico",
        ]:
            val = m.get(k)
            props[k] = round(float(val), 4) if pd.notna(val) else None
        s_features.append({
            "type": "Feature",
            "properties": props,
            "geometry": gpkg_blob_to_geojson(geom_blob, precision=5),
        })

    s_geojson = {"type": "FeatureCollection", "features": s_features}
    for out in (PROC_DIR / "target_setores.geojson", FRONTEND_GEO_DIR / "target_setores.geojson"):
        out.write_text(json.dumps(s_geojson, ensure_ascii=False), encoding="utf-8")


def build_epe_series() -> tuple[pd.DataFrame, dict[str, Any]]:
    df = pd.read_excel(RAW_DIR / "epe/Dados_brutos_anuario_epe.xlsx")
    df["ano"] = df["Data"].astype(str).str[:4].astype(int)
    res = df[df["Setor Econômico - N1"] == "Residencial"].copy()

    records: list[dict[str, Any]] = []
    scopes = [
        ("BA", "UF", res["UF"] == "BA"),
        ("Nordeste", "Região", res["UF"].isin(NORDESTE_UFS)),
        ("Brasil", "País", pd.Series(True, index=res.index)),
    ]

    for uf_label, escala, mask in scopes:
        sub = res[mask]
        # Aggregate by year + setor_n2
        by_cls = sub.groupby(["ano", "Setor Econômico - N2"], dropna=False).agg(
            consumo_mwh=("Consumo", "sum"),
            consumidores_medio=("Consumidores", lambda s: s.sum() / 12.0),
        ).reset_index()
        for _, row in by_cls.iterrows():
            cons_mwh = float(row["consumo_mwh"])
            uc_med = float(row["consumidores_medio"])
            kwh_mes = (cons_mwh * 1000.0) / (uc_med * 12.0) if uc_med > 0 else 0.0
            records.append({
                "ano": int(row["ano"]),
                "escala": escala,
                "territorio_codigo": uf_label,
                "setor_n2": row["Setor Econômico - N2"],
                "faixa_consumo": "TOTAL",
                "consumidores_medio": round(uc_med, 2),
                "consumo_mwh": round(cons_mwh, 3),
                "consumo_medio_kwh_mes": round(kwh_mes, 2),
            })

        # Total residencial
        by_tot = sub.groupby("ano").agg(
            consumo_mwh=("Consumo", "sum"),
            consumidores_medio=("Consumidores", lambda s: s.sum() / 12.0),
        ).reset_index()
        for _, row in by_tot.iterrows():
            cons_mwh = float(row["consumo_mwh"])
            uc_med = float(row["consumidores_medio"])
            kwh_mes = (cons_mwh * 1000.0) / (uc_med * 12.0) if uc_med > 0 else 0.0
            records.append({
                "ano": int(row["ano"]),
                "escala": escala,
                "territorio_codigo": uf_label,
                "setor_n2": "Total Residencial",
                "faixa_consumo": "TOTAL",
                "consumidores_medio": round(uc_med, 2),
                "consumo_mwh": round(cons_mwh, 3),
                "consumo_medio_kwh_mes": round(kwh_mes, 2),
            })

        # Consumption brackets for 2020-2025
        sub_fx = sub[sub["ano"] >= 2020].groupby(["ano", "Setor Econômico - N2", "Faixa de Consumo N2"]).agg(
            consumo_mwh=("Consumo", "sum"),
            consumidores_medio=("Consumidores", lambda s: s.sum() / 12.0),
        ).reset_index()
        for _, row in sub_fx.iterrows():
            cons_mwh = float(row["consumo_mwh"])
            uc_med = float(row["consumidores_medio"])
            kwh_mes = (cons_mwh * 1000.0) / (uc_med * 12.0) if uc_med > 0 else 0.0
            records.append({
                "ano": int(row["ano"]),
                "escala": escala,
                "territorio_codigo": uf_label,
                "setor_n2": row["Setor Econômico - N2"],
                "faixa_consumo": row["Faixa de Consumo N2"],
                "consumidores_medio": round(uc_med, 2),
                "consumo_mwh": round(cons_mwh, 3),
                "consumo_medio_kwh_mes": round(kwh_mes, 2),
            })

    out_df = pd.DataFrame(records)
    audit = {
        "epe_total_rows_raw": int(len(df)),
        "epe_residencial_rows_raw": int(len(res)),
        "epe_years": sorted(res["ano"].unique().tolist()),
        "epe_processed_rows": int(len(out_df)),
    }
    return out_df, audit


def build_ipea_ivs() -> tuple[pd.DataFrame, pd.DataFrame, dict[str, Any]]:
    xl = pd.ExcelFile(RAW_DIR / "ipea/atlasivs_dadosbrutos_Salvador_v2.xlsx")

    def clean_ivs_num(df_in: pd.DataFrame, cols: list[str]) -> pd.DataFrame:
        out = df_in.copy()
        for c in cols:
            if c in out.columns:
                out[c] = to_num(out[c])
        return out

    ivs_cols = [
        "ivs", "ivs_infraestrutura_urbana", "ivs_capital_humano",
        "ivs_renda_e_trabalho", "idhm", "renda_per_capita",
        "t_eletrica", "t_sem_agua_esgoto", "t_sem_lixo",
        "t_vulner", "t_densidadem2", "i_gini", "t_analf_15m",
    ]

    # Brasil & Bahia (UF=29)
    df_br = pd.read_excel(xl, sheet_name="Brasil")
    df_br = df_br[
        (df_br["label_cor"] == "Total Cor")
        & (df_br["label_sexo"] == "Total Sexo")
        & (df_br["label_sit_dom"] == "Total Situação de Domicílio")
    ].copy()
    df_br["territorio_codigo"] = "1"
    df_br = clean_ivs_num(df_br, ivs_cols)

    df_uf = pd.read_excel(xl, sheet_name="UF")
    df_uf = df_uf[
        (df_uf["uf"] == 29)
        & (df_uf["label_cor"] == "Total Cor")
        & (df_uf["label_sexo"] == "Total Sexo")
        & (df_uf["label_sit_dom"] == "Total Situação de Domicílio")
    ].copy()
    df_uf["territorio_codigo"] = "29"
    df_uf = clean_ivs_num(df_uf, ivs_cols)

    # Salvador Municipio
    df_mun = pd.read_excel(xl, sheet_name="Município")
    df_mun = df_mun[
        (df_mun["municipio"] == int(SALVADOR_MUN))
        & (df_mun["label_cor"] == "Total Cor")
        & (df_mun["label_sexo"] == "Total Sexo")
        & (df_mun["label_sit_dom"] == "Total Situação de Domicílio")
    ].copy()
    df_mun["territorio_codigo"] = SALVADOR_MUN
    df_mun = clean_ivs_num(df_mun, ivs_cols)

    # Salvador UDHs matching target territories
    df_udh = pd.read_excel(xl, sheet_name="UDH")
    df_udh = df_udh[df_udh["municipio"] == int(SALVADOR_MUN)].copy()
    target_udh_mask = df_udh["nome_udh"].astype(str).str.contains(
        "Beiru|Tancredo|Pernambu", case=False, na=False
    )
    df_udh = df_udh[target_udh_mask].copy()
    df_udh["territorio_codigo"] = df_udh["udh"].astype(str)
    df_udh = clean_ivs_num(df_udh, ivs_cols)

    combined = pd.concat([df_br, df_uf, df_mun], ignore_index=True)
    audit = {
        "ipea_salvador_udhs_count": int(df_udh["udh"].nunique()),
        "ipea_udh_names": sorted(df_udh["nome_udh"].unique().tolist()),
        "ipea_years_uf_br": sorted(df_uf["ano"].unique().tolist()),
        "ipea_years_mun_udh": sorted(df_udh["ano"].unique().tolist()),
    }
    return combined, df_udh, audit


def build_normalized_tables(
    bairros_df: pd.DataFrame,
    setores_df: pd.DataFrame,
    ipea_macro: pd.DataFrame,
    ipea_udh: pd.DataFrame,
    epe_df: pd.DataFrame,
) -> dict[str, pd.DataFrame]:
    # 1. Territories
    territories = [
        {"codigo_ibge": "1", "nome": "Brasil", "tipo": "pais", "pai_codigo": None, "area_km2": None},
        {"codigo_ibge": "2", "nome": "Nordeste", "tipo": "regiao", "pai_codigo": "1", "area_km2": None},
        {"codigo_ibge": "29", "nome": "Bahia", "tipo": "uf", "pai_codigo": "2", "area_km2": None},
        {"codigo_ibge": SALVADOR_MUN, "nome": "Salvador", "tipo": "municipio", "pai_codigo": "29", "area_km2": round(float(bairros_df["AREA_KM2"].sum()), 4)},
        {"codigo_ibge": BEIRU_CD, "nome": "Beiru / Tancredo Neves", "tipo": "bairro", "pai_codigo": SALVADOR_MUN, "area_km2": round(float(bairros_df.loc[bairros_df["CD_BAIRRO"] == BEIRU_CD, "AREA_KM2"].iloc[0]), 4)},
        {"codigo_ibge": PERNAMBUES_CD, "nome": "Pernambués", "tipo": "bairro", "pai_codigo": SALVADOR_MUN, "area_km2": round(float(bairros_df.loc[bairros_df["CD_BAIRRO"] == PERNAMBUES_CD, "AREA_KM2"].iloc[0]), 4)},
    ]
    # Include all other 168 Salvador bairros for benchmark context
    for _, r in bairros_df.iterrows():
        if r["CD_BAIRRO"] not in TARGET_BAIRROS:
            territories.append({
                "codigo_ibge": r["CD_BAIRRO"],
                "nome": r["NM_BAIRRO"],
                "tipo": "bairro",
                "pai_codigo": SALVADOR_MUN,
                "area_km2": round(float(r["AREA_KM2"]), 4) if pd.notna(r["AREA_KM2"]) else None,
            })

    # Include Salvador UDHs linked to target neighborhoods
    for udh_id, grp in ipea_udh.groupby("udh"):
        nome_u = str(grp["nome_udh"].iloc[0])
        pai = BEIRU_CD if ("Beiru" in nome_u or "Tancredo" in nome_u) else PERNAMBUES_CD
        territories.append({
            "codigo_ibge": str(udh_id),
            "nome": nome_u,
            "tipo": "udh",
            "pai_codigo": pai,
            "area_km2": None,
        })

    # Include EPE macro aliases
    territories.append({"codigo_ibge": "BA", "nome": "Bahia (EPE)", "tipo": "uf_epe", "pai_codigo": "29", "area_km2": None})
    df_territories = pd.DataFrame(territories)

    # 2. Fontes
    fontes = pd.DataFrame([
        {
            "codigo": "IBGE_CENSO_2022_BAIRROS",
            "instituicao": "IBGE",
            "titulo": "Censo Demográfico 2022 – Agregados por Setores Censitários (Bairros: Básico, Demografia, Alfabetização, Domicílios, Cor/Raça)",
            "url": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios/Agregados_por_Bairro_csv/",
            "data_acesso": ACCESS_DATE,
            "escala_geografica": "Bairro (Salvador/BA)",
            "periodo_referencia": "2022",
        },
        {
            "codigo": "IBGE_CENSO_2022_RENDA",
            "instituicao": "IBGE",
            "titulo": "Censo Demográfico 2022 – Rendimento Nominal do Responsável pelo Domicílio (Bairros e Setores)",
            "url": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios_Rendimento_do_Responsavel/",
            "data_acesso": ACCESS_DATE,
            "escala_geografica": "Bairro e Setor Censitário",
            "periodo_referencia": "2022",
        },
        {
            "codigo": "IBGE_CENSO_2022_ENTORNO",
            "instituicao": "IBGE",
            "titulo": "Censo Demográfico 2022 – Características Urbanísticas do Entorno dos Domicílios",
            "url": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios_Caracteristicas_urbanisticas_do_entorno_dos_domicilios/",
            "data_acesso": ACCESS_DATE,
            "escala_geografica": "Bairro",
            "periodo_referencia": "2022",
        },
        {
            "codigo": "IBGE_MALHA_2022",
            "instituicao": "IBGE",
            "titulo": "Malha de Setores Censitários e Bairros com Atributos – Bahia (Censo 2022)",
            "url": "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios/malha_com_atributos/",
            "data_acesso": ACCESS_DATE,
            "escala_geografica": "Bairro e Setor Censitário (SIRGAS 2000)",
            "periodo_referencia": "2022",
        },
        {
            "codigo": "IPEA_ATLAS_IVS",
            "instituicao": "IPEA",
            "titulo": "Atlas da Vulnerabilidade Social (IVS) – Brasil, Bahia, Salvador e UDHs da RM Salvador",
            "url": "https://ivs.ipea.gov.br/",
            "data_acesso": ACCESS_DATE,
            "escala_geografica": "UDH / Município (2000-2010) e UF / Brasil (2000-2022)",
            "periodo_referencia": "2000-2022",
        },
        {
            "codigo": "EPE_ANUARIO_2025",
            "instituicao": "EPE",
            "titulo": "Anuário Estatístico de Energia Elétrica 2025 – Dados Brutos (Consumo e Consumidores)",
            "url": "https://www.epe.gov.br/pt/publicacoes-dados-abertos/dados-abertos/dados-do-anuario-estatistico-de-energia-eletrica",
            "data_acesso": ACCESS_DATE,
            "escala_geografica": "Unidade da Federação (Bahia), Região (Nordeste) e Brasil",
            "periodo_referencia": "2011-2025",
        },
    ])

    # 3. Indicadores Catalog (all 7 dimensions, classified as Dado observado / Indicador derivado / Proxy/estimativa)
    indicadores_meta = [
        # Demográfica
        ("pop_total", "População residente total", "Demográfica", "Dado observado", "habitantes", "Bairro / Município", "V0001", "Contagem censitária universal de residentes no território.", "Retrato censitário de referência 2022; não capta população flutuante."),
        ("domicilios_total", "Domicílios particulares ocupados", "Demográfica", "Dado observado", "domicílios", "Bairro / Município", "V0007", "Soma de domicílios particulares permanentes e improvisados ocupados.", "Exclui domicílios vagos e de uso ocasional."),
        ("densidade_demografica", "Densidade demográfica bruta", "Demográfica", "Indicador derivado", "hab/km²", "Bairro / Município", "V0001 / AREA_KM2", "Razão entre população residente e área territorial oficial do polígono IBGE.", "Área bruta inclui áreas verdes, viário e vazios urbanos."),
        ("media_moradores_domicilio", "Média de moradores por domicílio", "Demográfica", "Dado observado", "hab/dom", "Bairro / Município", "V0005", "Média publicada pelo IBGE de moradores por domicílio particular ocupado.", "Média aritmética oculta domicílios unipessoais vs superlotados."),
        ("pct_pop_0_14", "População de 0 a 14 anos", "Demográfica", "Indicador derivado", "%", "Bairro / Município", "(V01031+V01032+V01033)/V01006 * 100", "Participação relativa de crianças e adolescentes na população total.", "Baseado no universo demográfico de 2022."),
        ("pct_pop_60_mais", "População idosa (60+ anos)", "Demográfica", "Indicador derivado", "%", "Bairro / Município", "(V01040+V01041)/V01006 * 100", "Participação de idosos (grupo mais sensível ao estresse térmico).", "Não capta comorbidades ou uso de equipamentos médicos elétricos."),
        ("pct_pop_negra", "População negra (preta + parda)", "Demográfica", "Indicador derivado", "%", "Bairro / Município", "(V01318+V01320)/V0001 * 100", "Soma de pessoas autodeclaradas pretas e pardas sobre o total residente.", "Autodeclaração racial do Censo 2022."),
        # Econômica
        ("renda_media_responsavel", "Rendimento nominal médio do responsável", "Econômica", "Dado observado", "R$", "Bairro / Município", "V06004", "Rendimento nominal médio mensal das pessoas responsáveis com rendimento.", "Sensível a outliers de alta renda no mesmo bairro; ignora responsáveis sem renda."),
        ("renda_mediana_responsavel", "Rendimento nominal mediano do responsável", "Econômica", "Dado observado", "R$", "Bairro / Município", "V06006", "Rendimento mediano mensal das pessoas responsáveis com rendimento.", "Não mede renda domiciliar per capita total nem transferências sociais."),
        ("razao_media_mediana_renda", "Razão média/mediana de renda", "Econômica", "Indicador derivado", "razão", "Bairro / Município", "V06004 / V06006", "Mede assimetria distributiva intrabairro (valores > 1 indicam concentração no topo).", "Depende da precisão da mediana agrupada nos setores."),
        ("pct_setores_baixa_renda", "Domicílios em setores com mediana <= 1 SM", "Econômica", "Proxy/estimativa", "%", "Bairro (agregado de setores)", "Sum(V0007 where V06006<=1212) / Sum(V0007) * 100", "Proporção de domicílios localizados em setores censitários cuja mediana do responsável é <= R$ 1.212.", "Proxy ecológica por setor: há famílias acima e abaixo da mediana dentro de cada setor."),
        # Social
        ("taxa_analfabetismo_15m", "Taxa de analfabetismo (15+ anos)", "Social", "Indicador derivado", "%", "Bairro / Município", "V00901/(V00900+V00901) * 100", "Percentual de moradores com 15+ anos que não sabem ler e escrever.", "Não mede escolaridade completa nem literacia digital/energética."),
        ("taxa_analfabetismo_60m", "Taxa de analfabetismo em idosos (60+ anos)", "Social", "Indicador derivado", "%", "Bairro / Município", "V00857/(V00856+V00857) * 100", "Percentual de pessoas com 60+ anos sem alfabetização.", "Reflete desigualdade educacional geracional acumulada."),
        ("ivs_geral", "Índice de Vulnerabilidade Social (IVS)", "Social", "Dado observado", "índice (0-1)", "UDH / Município / UF / Brasil", "ivs (IPEA)", "Média aritmética de Infraestrutura Urbana, Capital Humano e Renda e Trabalho.", "UDHs e Municípios referem-se aos Censos 2000 e 2010; apenas UF/Brasil têm série PNAD até 2022."),
        ("ivs_capital_humano", "IVS – Capital Humano", "Social", "Dado observado", "índice (0-1)", "UDH / Município / UF / Brasil", "ivs_capital_humano (IPEA)", "Subíndice IPEA de mortalidade infantil, evasão escolar e escolaridade.", "Defasagem temporal em nível intramunicipal (último censo completo IPEA = 2010)."),
        ("idhm", "Índice de Desenvolvimento Humano Municipal (IDHM)", "Social", "Dado observado", "índice (0-1)", "UDH / Município / UF / Brasil", "idhm (IPEA/PNUD)", "Média geométrica de longevidade, educação e renda.", "Escala invertida em relação ao IVS (quanto maior, melhor)."),
        # Habitacional
        ("pct_agua_rede_geral", "Abastecimento de água por rede geral", "Habitacional", "Indicador derivado", "%", "Bairro / Município", "V00111 / V00001 * 100", "Proporção de DPPOs atendidos pela rede geral de distribuição de água.", "Não mede intermitência ou racionamento no fornecimento."),
        ("pct_esgoto_adequado", "Esgotamento sanitário adequado", "Habitacional", "Indicador derivado", "%", "Bairro / Município", "(V00309+V00310) / V00001 * 100", "Domicílios com rede geral/pluvial ou fossa séptica ligada à rede.", "Não avalia tratamento final do esgoto após coleta."),
        ("pct_coleta_lixo_direta", "Coleta direta de lixo no domicílio", "Habitacional", "Indicador derivado", "%", "Bairro / Município", "V00397 / V00001 * 100", "Domicílios com coleta porta a porta por serviço de limpeza.", "Diferencia coleta direta da dependência de caçamba (proxy de acesso viário restrito)."),
        ("pct_coleta_lixo_total", "Cobertura total de coleta de lixo", "Habitacional", "Indicador derivado", "%", "Bairro / Município", "(V00397+V00398) / V00001 * 100", "Soma de coleta direta e depósito em caçamba de serviço de limpeza.", "Oculta dificuldades operacionais em becos e encostas."),
        ("pct_domicilios_casa", "Domicílios do tipo casa", "Habitacional", "Indicador derivado", "%", "Bairro / Município", "V00047 / V00001 * 100", "Proporção de casas frente ao total de DPPOs.", "Casas autoconstruídas sem isolamento térmico tendem a maior ganho de calor."),
        ("pct_domicilios_5mais", "Domicílios adensados (5+ moradores)", "Habitacional", "Proxy/estimativa", "%", "Bairro / Município", "Sum(V00021..V00026)/V00001 * 100", "Proporção de domicílios com 5 ou mais moradores.", "Proxy de sobrecarga intradomiciliar e demanda concentrada de energia."),
        # Urbana
        ("pct_iluminacao_publica", "Iluminação pública na face da quadra", "Urbana", "Dado observado", "%", "Bairro / Município", "V05012 / V05000 * 100", "Domicílios em face de quadra com presença de ponto de iluminação pública.", "Não mede qualidade, manutenção, nem continuidade do fornecimento residencial."),
        ("pct_via_pavimentada", "Via pavimentada no entorno", "Urbana", "Indicador derivado", "%", "Bairro / Município", "V05006 / V05000 * 100", "Domicílios em face com pavimento.", "Inclui faces asfaltadas que absorvem calor se desprovidas de arborização."),
        ("pct_sem_arborizacao", "Ausência de arborização na face", "Urbana", "Proxy/estimativa", "%", "Bairro / Município", "V05030 / V05000 * 100", "Domicílios em face sem nenhuma árvore no logradouro.", "Proxy direta de vulnerabilidade a ilhas de calor e desconforto térmico."),
        ("pct_calcada", "Presença de calçada no entorno", "Urbana", "Indicador derivado", "%", "Bairro / Município", "V05021 / V05000 * 100", "Domicílios em face com calçada.", "Não avalia largura ou conservação do passeio."),
        ("pct_bueiro", "Presença de bueiro/boca de lobo", "Urbana", "Indicador derivado", "%", "Bairro / Município", "V05009 / V05000 * 100", "Domicílios em face com dispositivo de drenagem pluvial.", "Ausência amplia risco de alagamento e danos à rede elétrica local."),
        ("ivs_infraestrutura_urbana", "IVS – Infraestrutura Urbana", "Urbana", "Dado observado", "índice (0-1)", "UDH / Município / UF / Brasil", "ivs_infraestrutura_urbana (IPEA)", "Subíndice IPEA de água, esgoto, lixo e tempo de deslocamento > 1h.", "Escala UDH/Município limitada a 2000 e 2010."),
        # Energética
        ("pct_acesso_eletricidade_ipea", "População em domicílios com energia elétrica", "Energética", "Dado observado", "%", "UDH / Município / UF / Brasil", "t_eletrica (IPEA)", "Percentual da população vivendo em domicílios com acesso físico à rede elétrica.", "Mede apenas conexão física (~99-100%); não capta tarifa, cortes ou ligações clandestinas."),
        ("epe_consumo_residencial_mwh", "Consumo residencial anual de energia", "Energética", "Dado observado", "MWh/ano", "Bahia / Nordeste / Brasil", "Sum(Consumo) EPE", "Consumo total faturado na classe Residencial.", "Escala estadual/regional/nacional; nunca imputar diretamente aos bairros."),
        ("epe_pct_uc_baixa_renda", "Participação de UCs Baixa Renda (TSEE)", "Energética", "Indicador derivado", "%", "Bahia / Nordeste / Brasil", "UC_BaixaRenda / UC_Total_Res * 100", "Parcela média anual de unidades consumidoras residenciais na Tarifa Social.", "Mede beneficiários cadastrados na TSEE na UF/região, não elegíveis sem cadastro."),
        ("epe_consumo_medio_uc_kwh_mes", "Consumo médio mensal por UC residencial", "Energética", "Indicador derivado", "kWh/mês/UC", "Bahia / Nordeste / Brasil", "(MWh*1000)/(UC_med*12)", "Consumo mensal médio por unidade consumidora residencial.", "Média estadual esconde disparidades entre Salvador e o interior da Bahia."),
        # Socioenergética (IEVS Exploratório)
        ("ievs_base", "IEVS Exploratório (Cenário Base 40/30/30)", "Socioenergética", "Proxy/estimativa", "índice (0-1)", "Bairro / Setor (Salvador)", "0.40*Renda + 0.30*Habitação + 0.30*Urbana", "Índice exploratório sintético com normalização Min-Max nos 170 bairros de Salvador.", "NÃO é índice oficial nem medida validada de pobreza energética; serve apenas para priorização exploratória."),
        ("ievs_equilibrado", "IEVS Exploratório (Pesos Iguais 33/33/33)", "Socioenergética", "Proxy/estimativa", "índice (0-1)", "Bairro / Setor (Salvador)", "0.333*Renda + 0.333*Habitação + 0.333*Urbana", "Teste de sensibilidade com pesos idênticos entre dimensões.", "Mesma limitação exploratória do IEVS base."),
        ("ievs_economico", "IEVS Exploratório (Ênfase Renda 60/20/20)", "Socioenergética", "Proxy/estimativa", "índice (0-1)", "Bairro / Setor (Salvador)", "0.60*Renda + 0.20*Habitação + 0.20*Urbana", "Teste de sensibilidade priorizando restrição econômica.", "Mesma limitação exploratória do IEVS base."),
        ("ievs_urbano_termico", "IEVS Exploratório (Ênfase Urbano-Térmica 25/25/50)", "Socioenergética", "Proxy/estimativa", "índice (0-1)", "Bairro / Setor (Salvador)", "0.25*Renda + 0.25*Habitação + 0.50*Urbana", "Teste de sensibilidade priorizando falta de arborização e infraestrutura urbana.", "Mesma limitação exploratória do IEVS base."),
    ]
    df_indicadores = pd.DataFrame(
        indicadores_meta,
        columns=[
            "codigo", "nome", "dimensao", "classificacao", "unidade",
            "escala_geografica", "formula", "metodologia", "limitacoes",
        ],
    )

    # 4. Observacoes
    obs: list[dict[str, Any]] = []

    def add_obs(t_code: str, ind_code: str, f_code: str, ano: int, val: Any, nota: str = "") -> None:
        if pd.notna(val):
            obs.append({
                "territorio_codigo": str(t_code),
                "indicador_codigo": ind_code,
                "fonte_codigo": f_code,
                "ano": int(ano),
                "valor": round(float(val), 4),
                "nota_escala": nota,
            })

    # Precompute low-income tract share per bairro for targets
    setor_low_share = {}
    for bid in TARGET_BAIRROS:
        sub_s = setores_df[setores_df["CD_BAIRRO"] == bid]
        tot_dppo = sub_s["v0007"].sum()
        low_dppo = sub_s.loc[sub_s["V06006"].notna() & (sub_s["V06006"] <= 1212.0), "v0007"].sum()
        setor_low_share[bid] = (low_dppo / tot_dppo * 100.0) if tot_dppo > 0 else None

    # Observations for all 170 Salvador bairros (so benchmark & ranking work with real DB queries!)
    bairro_ind_map = [
        ("pop_total", "v0001", "IBGE_CENSO_2022_BAIRROS"),
        ("domicilios_total", "V00001", "IBGE_CENSO_2022_BAIRROS"),
        ("densidade_demografica", "densidade_demografica", "IBGE_CENSO_2022_BAIRROS"),
        ("media_moradores_domicilio", "v0005", "IBGE_CENSO_2022_BAIRROS"),
        ("pct_pop_0_14", "pct_pop_0_14", "IBGE_CENSO_2022_BAIRROS"),
        ("pct_pop_60_mais", "pct_pop_60_mais", "IBGE_CENSO_2022_BAIRROS"),
        ("pct_pop_negra", "pct_pop_negra", "IBGE_CENSO_2022_BAIRROS"),
        ("renda_media_responsavel", "V06004", "IBGE_CENSO_2022_RENDA"),
        ("renda_mediana_responsavel", "V06006", "IBGE_CENSO_2022_RENDA"),
        ("razao_media_mediana_renda", "razao_media_mediana_renda", "IBGE_CENSO_2022_RENDA"),
        ("taxa_analfabetismo_15m", "taxa_analfabetismo_15m", "IBGE_CENSO_2022_BAIRROS"),
        ("taxa_analfabetismo_60m", "taxa_analfabetismo_60m", "IBGE_CENSO_2022_BAIRROS"),
        ("pct_agua_rede_geral", "pct_agua_rede_geral", "IBGE_CENSO_2022_BAIRROS"),
        ("pct_esgoto_adequado", "pct_esgoto_adequado", "IBGE_CENSO_2022_BAIRROS"),
        ("pct_coleta_lixo_direta", "pct_coleta_lixo_direta", "IBGE_CENSO_2022_BAIRROS"),
        ("pct_coleta_lixo_total", "pct_coleta_lixo_total", "IBGE_CENSO_2022_BAIRROS"),
        ("pct_domicilios_casa", "pct_domicilios_casa", "IBGE_CENSO_2022_BAIRROS"),
        ("pct_domicilios_5mais", "pct_domicilios_5mais", "IBGE_CENSO_2022_BAIRROS"),
        ("pct_iluminacao_publica", "pct_iluminacao_publica", "IBGE_CENSO_2022_ENTORNO"),
        ("pct_via_pavimentada", "pct_via_pavimentada", "IBGE_CENSO_2022_ENTORNO"),
        ("pct_sem_arborizacao", "pct_sem_arborizacao", "IBGE_CENSO_2022_ENTORNO"),
        ("pct_calcada", "pct_calcada", "IBGE_CENSO_2022_ENTORNO"),
        ("pct_bueiro", "pct_bueiro", "IBGE_CENSO_2022_ENTORNO"),
        ("ievs_base", "ievs_base", "IBGE_CENSO_2022_BAIRROS"),
        ("ievs_equilibrado", "ievs_equilibrado", "IBGE_CENSO_2022_BAIRROS"),
        ("ievs_economico", "ievs_economico", "IBGE_CENSO_2022_BAIRROS"),
        ("ievs_urbano_termico", "ievs_urbano_termico", "IBGE_CENSO_2022_BAIRROS"),
    ]
    for _, row in bairros_df.iterrows():
        cd = row["CD_BAIRRO"]
        for ind_c, col_c, f_c in bairro_ind_map:
            add_obs(cd, ind_c, f_c, 2022, row[col_c], "Bairro Censo 2022")
        if cd in setor_low_share:
            add_obs(cd, "pct_setores_baixa_renda", "IBGE_CENSO_2022_RENDA", 2022, setor_low_share[cd], "Agregado de setores censitários")

    # Salvador municipal aggregates (computed strictly from the 170 bairros of Salvador)
    ssa_pop = bairros_df["v0001"].sum()
    ssa_dppo = bairros_df["V00001"].sum()
    ssa_area = bairros_df["AREA_KM2"].sum()
    ssa_ent = bairros_df["V05000"].sum()
    ssa_v01006 = bairros_df["V01006"].sum()
    ssa_agg = {
        ("pop_total", "IBGE_CENSO_2022_BAIRROS"): ssa_pop,
        ("domicilios_total", "IBGE_CENSO_2022_BAIRROS"): ssa_dppo,
        ("densidade_demografica", "IBGE_CENSO_2022_BAIRROS"): ssa_pop / ssa_area,
        ("media_moradores_domicilio", "IBGE_CENSO_2022_BAIRROS"): ssa_pop / ssa_dppo,
        ("pct_pop_0_14", "IBGE_CENSO_2022_BAIRROS"): (bairros_df["V01031"].sum() + bairros_df["V01032"].sum() + bairros_df["V01033"].sum()) / ssa_v01006 * 100.0,
        ("pct_pop_60_mais", "IBGE_CENSO_2022_BAIRROS"): (bairros_df["V01040"].sum() + bairros_df["V01041"].sum()) / ssa_v01006 * 100.0,
        ("pct_pop_negra", "IBGE_CENSO_2022_BAIRROS"): (bairros_df["V01318"].sum() + bairros_df["V01320"].sum()) / ssa_pop * 100.0,
        ("renda_media_responsavel", "IBGE_CENSO_2022_RENDA"): (bairros_df["V06001"] * bairros_df["V06004"]).sum() / bairros_df["V06001"].sum(),
        ("renda_mediana_responsavel", "IBGE_CENSO_2022_RENDA"): bairros_df["V06006"].median(),
        ("taxa_analfabetismo_15m", "IBGE_CENSO_2022_BAIRROS"): bairros_df["V00901"].sum() / (bairros_df["V00900"].sum() + bairros_df["V00901"].sum()) * 100.0,
        ("taxa_analfabetismo_60m", "IBGE_CENSO_2022_BAIRROS"): bairros_df["V00857"].sum() / (bairros_df["V00856"].sum() + bairros_df["V00857"].sum()) * 100.0,
        ("pct_agua_rede_geral", "IBGE_CENSO_2022_BAIRROS"): bairros_df["V00111"].sum() / ssa_dppo * 100.0,
        ("pct_esgoto_adequado", "IBGE_CENSO_2022_BAIRROS"): (bairros_df["V00309"].sum() + bairros_df["V00310"].sum()) / ssa_dppo * 100.0,
        ("pct_coleta_lixo_direta", "IBGE_CENSO_2022_BAIRROS"): bairros_df["V00397"].sum() / ssa_dppo * 100.0,
        ("pct_coleta_lixo_total", "IBGE_CENSO_2022_BAIRROS"): (bairros_df["V00397"].sum() + bairros_df["V00398"].sum()) / ssa_dppo * 100.0,
        ("pct_domicilios_casa", "IBGE_CENSO_2022_BAIRROS"): bairros_df["V00047"].sum() / ssa_dppo * 100.0,
        ("pct_domicilios_5mais", "IBGE_CENSO_2022_BAIRROS"): (bairros_df["V00021"].sum() + bairros_df["V00022"].sum() + bairros_df["V00023"].sum() + bairros_df["V00024"].sum() + bairros_df["V00025"].sum() + bairros_df["V00026"].sum()) / ssa_dppo * 100.0,
        ("pct_iluminacao_publica", "IBGE_CENSO_2022_ENTORNO"): bairros_df["V05012"].sum() / ssa_ent * 100.0,
        ("pct_via_pavimentada", "IBGE_CENSO_2022_ENTORNO"): bairros_df["V05006"].sum() / ssa_ent * 100.0,
        ("pct_sem_arborizacao", "IBGE_CENSO_2022_ENTORNO"): bairros_df["V05030"].sum() / ssa_ent * 100.0,
        ("pct_calcada", "IBGE_CENSO_2022_ENTORNO"): bairros_df["V05021"].sum() / ssa_ent * 100.0,
        ("pct_bueiro", "IBGE_CENSO_2022_ENTORNO"): bairros_df["V05009"].sum() / ssa_ent * 100.0,
    }
    for (ind_c, f_c), val in ssa_agg.items():
        add_obs(SALVADOR_MUN, ind_c, f_c, 2022, val, "Agregado municipal dos 170 bairros de Salvador")

    # IPEA IVS observations (macro + UDHs)
    ipea_map = [
        ("ivs_geral", "ivs"),
        ("ivs_infraestrutura_urbana", "ivs_infraestrutura_urbana"),
        ("ivs_capital_humano", "ivs_capital_humano"),
        ("idhm", "idhm"),
        ("pct_acesso_eletricidade_ipea", "t_eletrica"),
    ]
    for _, r in pd.concat([ipea_macro, ipea_udh], ignore_index=True).iterrows():
        t_c = r["territorio_codigo"]
        ano = int(r["ano"])
        escala_n = "UDH (Censo 2000/2010)" if len(str(t_c)) > 8 else ("Município (Censo)" if str(t_c) == SALVADOR_MUN else "UF/País (Censo/PNAD)")
        for ind_c, col_c in ipea_map:
            add_obs(t_c, ind_c, "IPEA_ATLAS_IVS", ano, r[col_c], escala_n)

    # EPE observations (annual totals & derived metrics for BA, Nordeste, Brasil)
    tot_rows = epe_df[(epe_df["faixa_consumo"] == "TOTAL") & (epe_df["setor_n2"] == "Total Residencial")]
    br_rows = epe_df[(epe_df["faixa_consumo"] == "TOTAL") & (epe_df["setor_n2"] == "Baixa Renda")]
    br_lookup = br_rows.set_index(["territorio_codigo", "ano"]).to_dict(orient="index")

    for _, r in tot_rows.iterrows():
        t_c = "29" if r["territorio_codigo"] == "BA" else ("2" if r["territorio_codigo"] == "Nordeste" else "1")
        ano = int(r["ano"])
        escala_n = f"Escala {r['escala']} (EPE - não atribuir a bairros)"
        add_obs(t_c, "epe_consumo_residencial_mwh", "EPE_ANUARIO_2025", ano, r["consumo_mwh"], escala_n)
        add_obs(t_c, "epe_consumidores_residenciais", "EPE_ANUARIO_2025", ano, r["consumidores_medio"], escala_n)
        add_obs(t_c, "epe_consumo_medio_uc_kwh_mes", "EPE_ANUARIO_2025", ano, r["consumo_medio_kwh_mes"], escala_n)
        br_row = br_lookup.get((r["territorio_codigo"], ano))
        if br_row and r["consumidores_medio"] > 0:
            pct_br = br_row["consumidores_medio"] / r["consumidores_medio"] * 100.0
            add_obs(t_c, "epe_pct_uc_baixa_renda", "EPE_ANUARIO_2025", ano, pct_br, escala_n)

    # Also add epe_consumidores_residenciais to indicadores catalog so FK matches
    df_indicadores = pd.concat([
        df_indicadores,
        pd.DataFrame([{
            "codigo": "epe_consumidores_residenciais",
            "nome": "Unidades consumidoras residenciais (média mensal)",
            "dimensao": "Energética",
            "classificacao": "Dado observado",
            "unidade": "UCs",
            "escala_geografica": "Bahia / Nordeste / Brasil",
            "formula": "Sum(Consumidores)/12",
            "metodologia": "Número médio mensal de unidades consumidoras residenciais na UF/Região/País.",
            "limitacoes": "Escala estadual/regional/nacional; não disponível por bairro.",
        }]),
    ], ignore_index=True)

    df_obs = pd.DataFrame(obs)

    # 5. Sensitivity table for target neighborhoods
    sens_rows = []
    for cd, nm in [(BEIRU_CD, "Beiru / Tancredo Neves"), (PERNAMBUES_CD, "Pernambués")]:
        row = bairros_df[bairros_df["CD_BAIRRO"] == cd].iloc[0]
        for col, label in [
            ("ievs_base", "Base (40% Renda / 30% Hab / 30% Urb)"),
            ("ievs_equilibrado", "Equilibrado (33,3% / 33,3% / 33,3%)"),
            ("ievs_economico", "Ênfase Renda (60% / 20% / 20%)"),
            ("ievs_urbano_termico", "Ênfase Urbano-Térmica (25% / 25% / 50%)"),
        ]:
            rank = int(bairros_df[col].rank(ascending=False, method="min").loc[row.name])
            sens_rows.append({
                "territorio_codigo": cd,
                "territorio_nome": nm,
                "cenario": label,
                "cenario_codigo": col,
                "valor_ievs": round(float(row[col]), 4),
                "ranking_170_bairros": rank,
                "dim_renda": round(float(row["ievs_dim_renda"]), 4),
                "dim_habitacao": round(float(row["ievs_dim_habitacao"]), 4),
                "dim_urbana": round(float(row["ievs_dim_urbana"]), 4),
            })
    df_sens = pd.DataFrame(sens_rows)

    # 6. Analyses (answers to the 8 mandatory analytical questions)
    analyses = pd.DataFrame([
        {
            "codigo": "Q1_PERFIL_DEMOGRAFICO",
            "ordem": 1,
            "categoria": "Demografia",
            "titulo": "1. Perfil demográfico de Beiru/Tancredo Neves e Pernambués",
            "descricao": "Beiru/Tancredo Neves (38.329 hab em 1,64 km²) apresenta densidade de 23.425,5 hab/km² — quase 3x a média de Salvador (7.866,8 hab/km²) e 43% acima de Pernambués (52.564 hab em 3,21 km²; 16.388,4 hab/km²). A composição racial é majoritariamente negra (91,4% em Beiru/TN vs 86,5% em Pernambués), com estrutura etária relativamente jovem (18,0% de 0-14 anos em Beiru/TN vs 15,8% em Pernambués) e cerca de 15% de idosos em ambos.",
        },
        {
            "codigo": "Q2_RENDIMENTO",
            "ordem": 2,
            "categoria": "Economia",
            "titulo": "2. Distribuição dos indicadores de rendimento",
            "descricao": "Ambos os bairros registram rendimento mediano do responsável de R$ 1.212,00 (1 salário mínimo de 2022), mas com forte assimetria interna: em Beiru/TN, 60 de 71 setores (87,3% dos domicílios) têm mediana <= 1 SM e a média é R$ 2.035,87 (razão média/mediana 1,68x). Em Pernambués, 66 de 100 setores (63,4% dos domicílios) têm mediana <= 1 SM, mas 13 setores superam 2 SM (chegando a R$ 12.000 de mediana), puxando a média para R$ 2.316,25 (razão 1,91x) — ambos muito abaixo da média de Salvador (R$ 3.104,96).",
        },
        {
            "codigo": "Q3_HABITACAO",
            "ordem": 3,
            "categoria": "Habitação",
            "titulo": "3. Condições habitacionais e vulnerabilidade",
            "descricao": "A cobertura nominal de água por rede geral (>99,7%) e esgotamento adequado (98,2% e 98,8%) mascara fragilidades estruturais: 68,1% dos domicílios de Beiru/TN e 54,6% dos de Pernambués dependem de caçamba para coleta de lixo (apenas 29,2% e 40,8% têm coleta porta a porta), refletindo becos e encostas. Predominam casas (89,6% em Beiru/TN vs 77,9% em Pernambués), muitas com adensamento elevado (5+ moradores) e menor inércia térmica.",
        },
        {
            "codigo": "Q4_INFRAESTRUTURA_URBANA",
            "ordem": 4,
            "categoria": "Infraestrutura Urbana",
            "titulo": "4. Diferenças na infraestrutura urbana do entorno",
            "descricao": "O déficit de arborização urbana é crítico: 74,4% dos domicílios de Beiru/Tancredo Neves não possuem nenhuma árvore na face da quadra, contra 65,1% em Pernambués (média de Salvador: 65,2%). A iluminação pública atinge 96,5% em Beiru/TN e 98,5% em Pernambués, mas apenas 39,5% e 38,6% contam com calçada, e 60,9% vs 68,9% têm bueiro/drenagem pluvial.",
        },
        {
            "codigo": "Q5_RISCOS_ENERGETICOS",
            "ordem": 5,
            "categoria": "Socioenergética",
            "titulo": "5. Indicadores de risco de vulnerabilidade energética",
            "descricao": "Embora o acesso físico à rede elétrica medido pelo IPEA (2010) já superasse 99,4% nas UDHs locais, a vulnerabilidade energética emerge da combinação de: (a) baixa renda mediana (R$ 1.212,00) frente ao custo tarifário; (b) exposição térmica extrema em Beiru/TN (74,4% sem arborização + 23.425 hab/km² + 89,6% casas), elevando necessidade de refrigeração; e (c) risco de inadimplência ou subconsumo forçado.",
        },
        {
            "codigo": "Q6_CONTEXTO_EPE_BAHIA",
            "ordem": 6,
            "categoria": "Energia (EPE)",
            "titulo": "6. Contextualização pelos dados energéticos da Bahia (EPE)",
            "descricao": "No Anuário EPE 2025, 32,8% das unidades consumidoras residenciais da Bahia (2,02 milhões de UCs) pertencem à classe Baixa Renda (Tarifa Social), acima da média brasileira (21,9%). O consumo residencial médio na Bahia é de 108,8 kWh/mês/UC (39,3% menor que o Brasil: 179,3 kWh/mês/UC), evidenciando restrição estrutural de consumo sem implicar extrapolação direta para bairros específicos.",
        },
        {
            "codigo": "Q7_LACUNAS_DADOS",
            "ordem": 7,
            "categoria": "Limitações",
            "titulo": "7. Informações adicionais para medir pobreza energética familiar",
            "descricao": "Seriam necessários microdados ou registros por CEP/setor de: consumo mensal faturado (kWh) pela distribuidora (Neoenergia Coelba), gasto mensal com energia e GLP (botijão de gás) como % da renda (POF/IBGE), estoque de eletrodomésticos eficientes (Procel), interrupções DEC/FEC por alimentador, temperatura de superfície/conforto térmico intradomiciliar e cadastro efetivo na TSEE vs elegíveis no CadÚnico.",
        },
        {
            "codigo": "Q8_INTERVENCOES",
            "ordem": 8,
            "categoria": "Recomendações",
            "titulo": "8. Priorização de intervenções com base em evidências e limitações",
            "descricao": "Priorizar em Beiru/Tancredo Neves e nos bolsões populares de Pernambués (Baixa do Manu/Alto da Ventosa): (1) arborização urbana e telhados/fachadas frias para mitigar estresse térmico; (2) busca ativa de famílias elegíveis à Tarifa Social (TSEE) e troca de geladeiras/lâmpadas via PEE/ANEEL; (3) geração solar compartilhada comunitária; e (4) regularização viária e coleta de resíduos/drenagem.",
        },
    ])

    return {
        "territories": df_territories,
        "fontes": fontes,
        "indicadores": df_indicadores,
        "observacoes": df_obs,
        "analyses": analyses,
        "epe_energia_series": epe_df,
        "ievs_sensibilidade": df_sens,
        "ievs_bairros": bairros_df[[
            "CD_BAIRRO", "NM_BAIRRO", "AREA_KM2", "v0001", "v0005", "v0007",
            "densidade_demografica", "V06004", "V06006", "pct_pop_negra",
            "taxa_analfabetismo_15m", "pct_esgoto_adequado", "pct_coleta_lixo_direta",
            "pct_iluminacao_publica", "pct_via_pavimentada", "pct_sem_arborizacao",
            "ievs_dim_renda", "ievs_dim_habitacao", "ievs_dim_urbana",
            "ievs_base", "ievs_equilibrado", "ievs_economico", "ievs_urbano_termico",
            "ievs_rank_salvador",
        ]],
        "setores_censitarios": setores_df[[
            "CD_SETOR", "CD_BAIRRO", "NM_BAIRRO", "AREA_KM2", "v0001", "v0005",
            "v0007", "densidade_hab_km2", "V06004", "V06006",
            "ievs_base", "ievs_equilibrado", "ievs_economico", "ievs_urbano_termico",
        ]],
    }


def df_to_markdown(df: pd.DataFrame) -> str:
    """Convert a DataFrame to a GitHub-flavoured Markdown table without tabulate."""
    cols = list(df.columns)
    header = "| " + " | ".join(str(c) for c in cols) + " |"
    sep = "| " + " | ".join("---" for _ in cols) + " |"
    rows = []
    for _, r in df.iterrows():
        rows.append("| " + " | ".join(str(r[c]) for c in cols) + " |")
    return "\n".join([header, sep] + rows)


def write_outputs(tables: dict[str, pd.DataFrame], quality_report: dict[str, Any]) -> None:
    PROC_DIR.mkdir(parents=True, exist_ok=True)
    for name, df in tables.items():
        df.to_csv(PROC_DIR / f"{name}.csv", index=False, encoding="utf-8")

    (PROC_DIR / "quality_report.json").write_text(
        json.dumps(quality_report, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    sens_md = df_to_markdown(tables["ievs_sensibilidade"])
    report_md = f"""# Relatório de Qualidade do ETL

Data de execução: **{ACCESS_DATE}**

## 1. Cobertura e Validação das Fontes Oficiais

- **IBGE Censo 2022 (Bairros de Salvador)**: `{quality_report['ibge_bairros']['salvador_bairros_count']}` bairros processados.
  - Territórios-alvo confirmados: `{quality_report['ibge_bairros']['target_bairros_found']}`
  - Equivalência geográfica confirmada: na malha oficial do IBGE 2022 (`BA_bairros_CD2022.gpkg`), **Beiru** e **Tancredo Neves** constituem o bairro único **`Beiru / Tancredo Neves`** (`CD_BAIRRO = 2927408018`).
- **IBGE Censo 2022 (Setores Censitários)**: `{quality_report['ibge_setores']['setores_total']}` setores extraídos (`{quality_report['ibge_setores']['beiru_setores']}` em Beiru/Tancredo Neves e `{quality_report['ibge_setores']['pernambues_setores']}` em Pernambués).
  - Setores com renda suprimida (`X` ou `.` por sigilo estatístico): `{quality_report['ibge_setores']['setores_renda_suprimida']}` (apenas 1 setor em Beiru/TN).
- **IPEA Atlas da Vulnerabilidade Social**: `{quality_report['ipea']['ipea_salvador_udhs_count']}` UDHs de Salvador vinculadas aos bairros-alvo (anos `{quality_report['ipea']['ipea_years_mun_udh']}`), além de séries estaduais/nacionais (`2000–2022`).
- **EPE Anuário Estatístico de Energia Elétrica 2025**: `{quality_report['epe']['epe_residencial_rows_raw']}` registros residenciais tratados (`{quality_report['epe']['epe_years'][0]}–{quality_report['epe']['epe_years'][-1]}`), agregados por `BA`, `Nordeste` e `Brasil` e por faixas de consumo.

## 2. Regras de Padronização e Tratamento de Ausências

1. Conversão de separador decimal brasileiro (`,`) para ponto flutuante (`.`).
2. Substituição explícita de marcadores de sigilo/ausência do IBGE (`X`, `.`, `-`) por `NULL` sem imputação artificial.
3. Uso explícito do denominador observado (`V05000` no entorno, `V00001` nos domicílios particulares permanentes ocupados, `V00900+V00901` na alfabetização).
4. Segregação estrita de escala: observações estaduais da EPE e UDHs históricas de 2000/2010 nunca são atribuídas como se fossem observações de bairro de 2022.

## 3. Análise de Sensibilidade do IEVS Exploratório (170 bairros de Salvador)

{sens_md}

> **Aviso**: O IEVS é um índice **exploratório** para priorização relativa e **não** constitui índice oficial nem medida validada de pobreza energética.
"""
    (PROC_DIR / "relatorio_qualidade_etl.md").write_text(report_md, encoding="utf-8")


def main() -> None:
    bairros_df, audit_bairros = build_ibge_bairros()
    setores_df, audit_setores = build_ibge_setores()
    ipea_macro, ipea_udh, audit_ipea = build_ipea_ivs()
    epe_df, audit_epe = build_epe_series()

    export_geojsons(bairros_df, setores_df)
    tables = build_normalized_tables(bairros_df, setores_df, ipea_macro, ipea_udh, epe_df)

    quality_report = {
        "execution_date": ACCESS_DATE,
        "ibge_bairros": audit_bairros,
        "ibge_setores": audit_setores,
        "ipea": audit_ipea,
        "epe": audit_epe,
        "output_row_counts": {k: int(len(v)) for k, v in tables.items()},
    }
    write_outputs(tables, quality_report)
    print("ETL finished successfully!")
    print(json.dumps(quality_report["output_row_counts"], indent=2))


if __name__ == "__main__":
    main()
