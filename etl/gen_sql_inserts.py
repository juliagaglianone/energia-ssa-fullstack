"""Generate SQL INSERT files from processed CSVs for Supabase loading."""
from __future__ import annotations
from pathlib import Path
import pandas as pd

PROC = Path(__file__).parent / "data" / "processed"
OUT = Path(__file__).parent / "data" / "sql_inserts"
OUT.mkdir(parents=True, exist_ok=True)


def esc(v: str | None, is_num: bool = False) -> str:
    if v is None or str(v) in ("nan", "None", ""):
        return "NULL"
    if is_num:
        try:
            float(v)
            return str(float(v))
        except (ValueError, TypeError):
            return "NULL"
    return "'" + str(v).replace("'", "''") + "'"


def csv_to_insert_file(
    csv_path: Path,
    table: str,
    num_cols: set[str] | None = None,
    int_cols: set[str] | None = None,
    col_map: dict[str, str] | None = None,
    batch: int = 200,
) -> None:
    df = pd.read_csv(csv_path, dtype=str)
    if col_map:
        df = df.rename(columns=col_map)
    cols = list(df.columns)
    sql_parts: list[str] = []

    rows: list[str] = []
    for _, r in df.iterrows():
        vals = []
        for c in cols:
            v = str(r[c]) if pd.notna(r[c]) else None
            if v in ("nan", "None", ""):
                v = None
            if int_cols and c in int_cols and v is not None:
                try:
                    vals.append(str(int(float(v))))
                except (ValueError, TypeError):
                    vals.append("NULL")
            elif num_cols and c in num_cols:
                vals.append(esc(v, is_num=True))
            else:
                vals.append(esc(v))
        rows.append("(" + ",".join(vals) + ")")

    col_str = ",".join(cols)
    for i in range(0, len(rows), batch):
        chunk = rows[i : i + batch]
        sql_parts.append(f"INSERT INTO {table} ({col_str}) VALUES\n" + ",\n".join(chunk) + ";")

    out_file = OUT / f"{table}.sql"
    out_file.write_text("\n\n".join(sql_parts), encoding="utf-8")
    print(f"  {table}: {len(rows)} rows -> {len(sql_parts)} batch(es) -> {out_file.name}")


if __name__ == "__main__":
    print("Generating SQL inserts...")

    csv_to_insert_file(
        PROC / "territories.csv", "territories",
        num_cols={"area_km2"},
    )
    csv_to_insert_file(
        PROC / "fontes.csv", "fontes",
    )
    csv_to_insert_file(
        PROC / "indicadores.csv", "indicadores",
    )
    csv_to_insert_file(
        PROC / "analyses.csv", "analyses",
        int_cols={"ordem"},
    )
    csv_to_insert_file(
        PROC / "ievs_sensibilidade.csv", "ievs_sensibilidade",
        num_cols={"valor_ievs", "dim_renda", "dim_habitacao", "dim_urbana"},
        int_cols={"ranking_170_bairros"},
    )
    csv_to_insert_file(
        PROC / "ievs_bairros.csv", "ievs_bairros",
        col_map={
            "CD_BAIRRO": "cd_bairro",
            "NM_BAIRRO": "nm_bairro",
            "AREA_KM2": "area_km2",
            "v0001": "pop_total",
            "v0005": "media_moradores",
            "v0007": "domicilios",
            "V06004": "renda_media",
            "V06006": "renda_mediana",
        },
        num_cols={
            "area_km2", "pop_total", "media_moradores", "domicilios",
            "densidade_demografica", "renda_media", "renda_mediana",
            "pct_pop_negra", "taxa_analfabetismo_15m", "pct_esgoto_adequado",
            "pct_coleta_lixo_direta", "pct_iluminacao_publica", "pct_via_pavimentada",
            "pct_sem_arborizacao", "ievs_dim_renda", "ievs_dim_habitacao", "ievs_dim_urbana",
            "ievs_base", "ievs_equilibrado", "ievs_economico", "ievs_urbano_termico",
            "ievs_rank_salvador",
        },
    )
    csv_to_insert_file(
        PROC / "setores_censitarios.csv", "setores_censitarios",
        col_map={
            "CD_SETOR": "cd_setor",
            "CD_BAIRRO": "cd_bairro",
            "NM_BAIRRO": "nm_bairro",
            "AREA_KM2": "area_km2",
            "v0001": "pop_total",
            "v0005": "media_moradores",
            "v0007": "domicilios",
            "V06004": "renda_media",
            "V06006": "renda_mediana",
        },
        num_cols={
            "area_km2", "pop_total", "media_moradores", "domicilios",
            "densidade_hab_km2", "renda_media", "renda_mediana",
            "ievs_base", "ievs_equilibrado", "ievs_economico", "ievs_urbano_termico",
        },
    )
    csv_to_insert_file(
        PROC / "epe_energia_series.csv", "epe_energia_series",
        num_cols={"consumidores_medio", "consumo_mwh", "consumo_medio_kwh_mes"},
        int_cols={"ano"},
    )
    csv_to_insert_file(
        PROC / "observacoes.csv", "observacoes",
        num_cols={"valor"},
        int_cols={"ano"},
    )

    print("Done!")
