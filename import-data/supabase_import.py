#!/usr/bin/env python3
"""
Importeert horizonscan JSON-bestanden in Supabase.
Maakt tabellen aan, voert data in batches in, en plaatst indexes.
"""

import json
import sys
import requests

PROJECT_REF   = "YOUR_PROJECT_REF"
ACCESS_TOKEN  = "YOUR_SUPABASE_ACCESS_TOKEN"
MGMT_URL      = f"https://api.supabase.com/v1/projects/{PROJECT_REF}/database/query"
HEADERS       = {"Authorization": f"Bearer {ACCESS_TOKEN}", "Content-Type": "application/json"}

BATCH_SIZE = 40   # rijen per INSERT-aanroep


# ── SQL helpers ────────────────────────────────────────────────────────────────

def run_sql(sql: str, label: str = ""):
    resp = requests.post(MGMT_URL, headers=HEADERS, json={"query": sql}, timeout=30)
    if not resp.ok:
        print(f"  ✗ SQL-fout{' (' + label + ')' if label else ''}: {resp.status_code}")
        print(f"    {resp.text[:400]}")
        sys.exit(1)
    return resp.json()


def sql_val(v) -> str:
    """Converteert Python-waarde naar SQL-literal."""
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "TRUE" if v else "FALSE"
    if isinstance(v, int):
        return str(v)
    if isinstance(v, float):
        return str(v)
    if isinstance(v, str):
        escaped = v.replace("'", "''")   # standaard SQL single-quote escaping
        return f"'{escaped}'"
    return "NULL"


def insert_batch(table: str, rows: list, cols: list):
    values_parts = []
    for row in rows:
        vals = ", ".join(sql_val(row.get(c)) for c in cols)
        values_parts.append(f"({vals})")
    col_list = ", ".join(cols)
    sql = f"INSERT INTO {table} ({col_list}) VALUES\n" + ",\n".join(values_parts) + ";"
    run_sql(sql, f"insert batch {table}")


# ── DDL ────────────────────────────────────────────────────────────────────────

DDL_MIDDELEN = """\
DROP TABLE IF EXISTS horizonscan_middelen CASCADE;
CREATE TABLE horizonscan_middelen (
  id                         UUID PRIMARY KEY,
  stofnaam                   TEXT,
  stofnaam_origineel         TEXT,
  stofnaam_genormaliseerd    BOOLEAN,
  merknaam                   TEXT,
  fabrikant                  TEXT,
  portfoliohouder            TEXT,
  domein                     TEXT,
  hoofdindicatie             TEXT,
  uitgebreide_indicatie      TEXT,
  reden_van_opname           TEXT,
  werkingsmechanisme         TEXT,
  toedieningsweg             TEXT,
  toedieningsvorm            TEXT,
  bekostigingskader          TEXT,
  atmp                       BOOLEAN,
  weesgeneesmiddel           BOOLEAN,
  registratieroute           TEXT,
  registratiefase            TEXT,
  type_traject               TEXT,
  bijzonderheid              TEXT,
  indieningsdatum_str        TEXT,
  indieningsdatum_jaar       INTEGER,
  indieningsdatum_maand      INTEGER,
  verwachte_registratie_str  TEXT,
  verwachte_registratie_jaar INTEGER,
  verwachte_registratie_maand INTEGER,
  vergoeding                 TEXT,
  geneesmiddelensluis        TEXT,
  financieel_arrangement     TEXT,
  expertisecentrum           BOOLEAN,
  therapeutische_waarde      TEXT,
  onderbouwing               TEXT,
  huidige_behandelopties     TEXT,
  behandelduur               TEXT,
  toedieningsfrequentie      TEXT,
  dosis_per_toediening       TEXT,
  patientvolume_str          TEXT,
  patientvolume_min          BIGINT,
  patientvolume_max          BIGINT,
  patientvolume_sluis_str    TEXT,
  patientvolume_sluis_max    BIGINT,
  kosten_str                 TEXT,
  kosten_min                 NUMERIC,
  kosten_max                 NUMERIC,
  totale_kosten_str          TEXT,
  totale_kosten_min          NUMERIC,
  totale_kosten_max          NUMERIC,
  totale_kosten_sluis_str    TEXT,
  totale_kosten_sluis_min    NUMERIC,
  totale_kosten_sluis_max    NUMERIC,
  voorlopige_rekenwaarden    BOOLEAN,
  off_label_gebruik          TEXT,
  indicatieuitbreiding       TEXT,
  status                     TEXT,
  publicatiedatum            DATE
);"""

# sluiskandidaten heeft hetzelfde schema
DDL_SLUISKANDIDATEN = DDL_MIDDELEN.replace(
    "horizonscan_middelen", "horizonscan_sluiskandidaten"
)

DDL_PIPELINE = """\
DROP TABLE IF EXISTS horizonscan_pipeline CASCADE;
CREATE TABLE horizonscan_pipeline (
  id                      BIGSERIAL PRIMARY KEY,
  jaar                    INTEGER,
  domein                  TEXT,
  totaal                  INTEGER,
  nieuwe_middelen         INTEGER,
  indicatie_uitbreidingen INTEGER,
  biosimilars             INTEGER,
  generiek                INTEGER,
  sluiskandidaten         INTEGER,
  atmp                    INTEGER,
  weesgeneesmiddel        INTEGER,
  intramuraal             INTEGER,
  extramuraal             INTEGER
);"""

# ── Indexes ────────────────────────────────────────────────────────────────────

INDEXES = [
    # horizonscan_middelen
    "CREATE INDEX idx_hs_m_stofnaam     ON horizonscan_middelen (stofnaam)",
    "CREATE INDEX idx_hs_m_domein       ON horizonscan_middelen (domein)",
    "CREATE INDEX idx_hs_m_fase         ON horizonscan_middelen (registratiefase)",
    "CREATE INDEX idx_hs_m_sluis        ON horizonscan_middelen (geneesmiddelensluis)",
    "CREATE INDEX idx_hs_m_reg_jaar     ON horizonscan_middelen (verwachte_registratie_jaar)",
    "CREATE INDEX idx_hs_m_pubdatum     ON horizonscan_middelen (publicatiedatum)",
    # horizonscan_sluiskandidaten
    "CREATE INDEX idx_hs_s_stofnaam     ON horizonscan_sluiskandidaten (stofnaam)",
    "CREATE INDEX idx_hs_s_domein       ON horizonscan_sluiskandidaten (domein)",
    "CREATE INDEX idx_hs_s_fase         ON horizonscan_sluiskandidaten (registratiefase)",
    "CREATE INDEX idx_hs_s_sluis        ON horizonscan_sluiskandidaten (geneesmiddelensluis)",
    "CREATE INDEX idx_hs_s_reg_jaar     ON horizonscan_sluiskandidaten (verwachte_registratie_jaar)",
    "CREATE INDEX idx_hs_s_pubdatum     ON horizonscan_sluiskandidaten (publicatiedatum)",
    # horizonscan_pipeline
    "CREATE INDEX idx_hs_p_domein       ON horizonscan_pipeline (domein)",
    "CREATE INDEX idx_hs_p_jaar         ON horizonscan_pipeline (jaar)",
]

# ── Kolomvolgorde voor INSERT ──────────────────────────────────────────────────

COLS_MIDDELEN = [
    "id", "stofnaam", "stofnaam_origineel", "stofnaam_genormaliseerd",
    "merknaam", "fabrikant", "portfoliohouder", "domein", "hoofdindicatie",
    "uitgebreide_indicatie", "reden_van_opname", "werkingsmechanisme",
    "toedieningsweg", "toedieningsvorm", "bekostigingskader", "atmp",
    "weesgeneesmiddel", "registratieroute", "registratiefase", "type_traject",
    "bijzonderheid", "indieningsdatum_str", "indieningsdatum_jaar",
    "indieningsdatum_maand", "verwachte_registratie_str",
    "verwachte_registratie_jaar", "verwachte_registratie_maand", "vergoeding",
    "geneesmiddelensluis", "financieel_arrangement", "expertisecentrum",
    "therapeutische_waarde", "onderbouwing", "huidige_behandelopties",
    "behandelduur", "toedieningsfrequentie", "dosis_per_toediening",
    "patientvolume_str", "patientvolume_min", "patientvolume_max",
    "patientvolume_sluis_str", "patientvolume_sluis_max", "kosten_str",
    "kosten_min", "kosten_max", "totale_kosten_str", "totale_kosten_min",
    "totale_kosten_max", "totale_kosten_sluis_str", "totale_kosten_sluis_min",
    "totale_kosten_sluis_max", "voorlopige_rekenwaarden", "off_label_gebruik",
    "indicatieuitbreiding", "status", "publicatiedatum",
]

COLS_PIPELINE = [
    "jaar", "domein", "totaal", "nieuwe_middelen", "indicatie_uitbreidingen",
    "biosimilars", "generiek", "sluiskandidaten", "atmp", "weesgeneesmiddel",
    "intramuraal", "extramuraal",
]


# ── Import functie ─────────────────────────────────────────────────────────────

def importeer(table: str, json_pad: str, cols: list):
    with open(json_pad, encoding="utf-8") as f:
        rows = json.load(f)
    total = len(rows)
    print(f"  → {table}: {total} rijen laden...", end="", flush=True)
    for i in range(0, total, BATCH_SIZE):
        insert_batch(table, rows[i : i + BATCH_SIZE], cols)
        pct = min(i + BATCH_SIZE, total)
        print(f"\r  → {table}: {pct}/{total}", end="", flush=True)
    result = run_sql(f"SELECT COUNT(*) AS n FROM {table};")
    ingevoerd = result[0]["n"]
    status = "✓" if int(ingevoerd) == total else "⚠"
    print(f"\r  {status} {table}: {ingevoerd}/{total} rijen ingevoerd")
    return int(ingevoerd)


# ── Main ───────────────────────────────────────────────────────────────────────

def main():
    base = "import-data"

    print("\nStap 1 — Tabellen aanmaken")
    for ddl, naam in [
        (DDL_MIDDELEN,        "horizonscan_middelen"),
        (DDL_SLUISKANDIDATEN, "horizonscan_sluiskandidaten"),
        (DDL_PIPELINE,        "horizonscan_pipeline"),
    ]:
        run_sql(ddl, naam)
        print(f"  ✓ {naam}")

    print("\nStap 2 — Data importeren")
    n_m = importeer("horizonscan_middelen",       f"{base}/horizonscan_middelen.json",       COLS_MIDDELEN)
    n_s = importeer("horizonscan_sluiskandidaten", f"{base}/horizonscan_sluiskandidaten.json", COLS_MIDDELEN)
    n_p = importeer("horizonscan_pipeline",        f"{base}/horizonscan_pipeline.json",        COLS_PIPELINE)

    print("\nStap 3 — Indexes aanmaken")
    for idx_sql in INDEXES:
        run_sql(idx_sql + ";")
    print(f"  ✓ {len(INDEXES)} indexes aangemaakt")

    print(f"""
╔══════════════════════════════════════════════════════╗
║  Import voltooid                                     ║
╠══════════════════════════════════════════════════════╣
║  horizonscan_middelen         {n_m:>5} rijen          ║
║  horizonscan_sluiskandidaten  {n_s:>5} rijen          ║
║  horizonscan_pipeline         {n_p:>5} rijen          ║
╚══════════════════════════════════════════════════════╝
""")


if __name__ == "__main__":
    main()
