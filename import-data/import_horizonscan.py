"""
import_horizonscan.py

Verwerkt de Horizonscan Geneesmiddelen CSV (Zorginstituut Nederland)
naar gestructureerde JSON bestanden voor import in Supabase.

Bevat:
- Normalisatie van stofnamen voor koppeling met doorlooptijden en ClinicalTrials
- Fuzzy matching voor synoniemen
- Logging van niet-gekoppelde middelen

Gebruik:
    pip install pandas rapidfuzz
    python import_horizonscan.py --input horizonscan.csv

Output:
    horizonscan_middelen.json      — alle 680 rijen volledig
    horizonscan_sluiskandidaten.json — gefilterd op sluisrelevante middelen
    horizonscan_pipeline.json      — per jaar per domein (voor grafieken)
    horizonscan_niet_gekoppeld.json — middelen zonder INN match (voor handmatige review)
"""

import pandas as pd
import json
import re
import argparse
from pathlib import Path
from datetime import datetime

try:
    from rapidfuzz import fuzz
    FUZZY_BESCHIKBAAR = True
except ImportError:
    FUZZY_BESCHIKBAAR = False
    print("Tip: installeer rapidfuzz voor betere synoniem matching:")
    print("     pip install rapidfuzz")

# ─────────────────────────────────────────────
# CONFIGURATIE
# ─────────────────────────────────────────────

OUTPUT_DIR = Path("output")
OUTPUT_DIR.mkdir(exist_ok=True)

PUBLICATIEDATUM = "2026-06-04"
FUZZY_DREMPEL   = 90  # Minimale score voor fuzzy match (0-100)

# ─────────────────────────────────────────────
# STOFNAAM NORMALISATIE
# ─────────────────────────────────────────────
# Koppelt varianten (merknamen, codes, schrijfwijzen)
# aan de gestandaardiseerde INN naam.
# Uitbreidbaar — voeg nieuwe varianten toe na
# het bekijken van horizonscan_niet_gekoppeld.json

STOFNAAM_NORMALISATIE = {
    # Oncologie
    "keytruda":                     "pembrolizumab",
    "mk-3475":                      "pembrolizumab",
    "mk3475":                       "pembrolizumab",
    "opdivo":                       "nivolumab",
    "bms-936558":                   "nivolumab",
    "tecentriq":                    "atezolizumab",
    "imfinzi":                      "durvalumab",
    "libtayo":                      "cemiplimab",
    "bavencio":                     "avelumab",
    "tagrisso":                     "osimertinib",
    "calquence":                    "acalabrutinib",
    "imbruvica":                    "ibrutinib",
    "venclexta":                    "venetoclax",
    "venclyxto":                    "venetoclax",
    "ibrance":                      "palbociclib",
    "kisqali":                      "ribociclib",
    "verzenios":                    "abemaciclib",
    "enhertu":                      "trastuzumab deruxtecan",
    "ds-8201":                      "trastuzumab deruxtecan",
    "lumykras":                     "sotorasib",
    "krazati":                      "adagrasib",
    "rybrevant":                    "amivantamab",

    # Metabolisme
    "ozempic":                      "semaglutide",
    "wegovy":                       "semaglutide",
    "rybelsus":                     "semaglutide",
    "victoza":                      "liraglutide",
    "saxenda":                      "liraglutide",
    "trulicity":                    "dulaglutide",
    "mounjaro":                     "tirzepatide",
    "jardiance":                    "empagliflozin",
    "forxiga":                      "dapagliflozin",
    "invokana":                     "canagliflozin",

    # Hematologie
    "darzalex":                     "daratumumab",
    "revlimid":                     "lenalidomide",
    "velcade":                      "bortezomib",
    "jakavi":                       "ruxolitinib",
    "calr":                         "calreticulin",

    # Immunologie
    "dupixent":                     "dupilumab",
    "humira":                       "adalimumab",
    "stelara":                      "ustekinumab",
    "skyrizi":                      "risankizumab",
    "tremfya":                      "guselkumab",
    "cosentyx":                     "secukinumab",
    "taltz":                        "ixekizumab",

    # Neurologie
    "ocrevus":                      "ocrelizumab",
    "kesimpta":                     "ofatumumab",
    "tysabri":                      "natalizumab",
    "spinraza":                     "nusinersen",
    "zolgensma":                    "onasemnogene abeparvovec",

    # Cardiovasculair
    "repatha":                      "evolocumab",
    "praluent":                     "alirocumab",
    "entresto":                     "sacubitril/valsartan",
    "verquvo":                      "vericiguat",

    # Infectieziekten
    "paxlovid":                     "nirmatrelvir/ritonavir",
    "veklury":                      "remdesivir",
    "lagevrio":                     "molnupiravir",
}


def normaliseer_stofnaam(naam: str) -> str:
    """
    Normaliseert een stofnaam naar de gestandaardiseerde INN variant.
    Probeert exacte match, daarna fuzzy match.
    """
    if not naam or pd.isna(naam):
        return ""

    naam_lower = naam.lower().strip()

    # Exacte match in normalisatietabel
    if naam_lower in STOFNAAM_NORMALISATIE:
        return STOFNAAM_NORMALISATIE[naam_lower]

    # Gedeeltelijke match — naam bevat een bekende variant
    for variant, inn in STOFNAAM_NORMALISATIE.items():
        if variant in naam_lower:
            return inn

    # Fuzzy match als rapidfuzz beschikbaar is
    if FUZZY_BESCHIKBAAR:
        beste_score = 0
        beste_match = None
        for variant, inn in STOFNAAM_NORMALISATIE.items():
            score = fuzz.ratio(naam_lower, variant)
            if score > beste_score:
                beste_score = score
                beste_match = inn
        if beste_score >= FUZZY_DREMPEL:
            return beste_match

    # Geen match — geef originele naam terug
    return naam.strip()


# ─────────────────────────────────────────────
# DATUM VERWERKING
# ─────────────────────────────────────────────

def verwerk_datum(waarde) -> dict:
    """
    Verwerkt datumformaten zoals '07-2027', '2027', '01-2026'
    naar jaar en maand als aparte velden.
    """
    if pd.isna(waarde) or not str(waarde).strip():
        return {"datum_str": None, "jaar": None, "maand": None}

    waarde_str = str(waarde).strip()

    # Formaat MM-JJJJ
    match_mj = re.match(r"^(\d{2})-(\d{4})$", waarde_str)
    if match_mj:
        return {
            "datum_str": waarde_str,
            "jaar":      int(match_mj.group(2)),
            "maand":     int(match_mj.group(1)),
        }

    # Formaat JJJJ alleen
    match_j = re.match(r"^(\d{4})$", waarde_str)
    if match_j:
        return {
            "datum_str": waarde_str,
            "jaar":      int(match_j.group(1)),
            "maand":     None,
        }

    return {"datum_str": waarde_str, "jaar": None, "maand": None}


# ─────────────────────────────────────────────
# FINANCIËLE DATA VERWERKING
# ─────────────────────────────────────────────

def verwerk_kosten(waarde) -> dict:
    """
    Verwerkt kostennotaties zoals:
    '€ 54.000,00 - € 55.000,00'
    '< € 62.800,00'
    '> € 100.000,00'
    naar numerieke velden.
    """
    if pd.isna(waarde) or not str(waarde).strip():
        return {"kosten_str": None, "kosten_min": None, "kosten_max": None}

    waarde_str = str(waarde).strip()

    def parse_bedrag(tekst: str) -> float | None:
        """Extraheert een getal uit een bedragnotatie."""
        tekst = tekst.replace("€", "").replace(".", "").replace(",", ".").strip()
        try:
            return float(re.sub(r"[^\d.]", "", tekst))
        except (ValueError, TypeError):
            return None

    # Range notatie: € X - € Y
    if " - " in waarde_str:
        delen = waarde_str.split(" - ")
        return {
            "kosten_str": waarde_str,
            "kosten_min": parse_bedrag(delen[0]),
            "kosten_max": parse_bedrag(delen[1]),
        }

    # Kleiner dan: < € X
    if "<" in waarde_str:
        return {
            "kosten_str": waarde_str,
            "kosten_min": None,
            "kosten_max": parse_bedrag(waarde_str),
        }

    # Groter dan: > € X
    if ">" in waarde_str:
        return {
            "kosten_str": waarde_str,
            "kosten_min": parse_bedrag(waarde_str),
            "kosten_max": None,
        }

    # Exact bedrag
    bedrag = parse_bedrag(waarde_str)
    return {
        "kosten_str": waarde_str,
        "kosten_min": bedrag,
        "kosten_max": bedrag,
    }


def verwerk_volume(waarde) -> dict:
    """Verwerkt patiëntvolume notaties zoals '< 663', '800'."""
    if pd.isna(waarde) or not str(waarde).strip():
        return {"volume_str": None, "volume_min": None, "volume_max": None}

    waarde_str = str(waarde).strip()

    def parse_getal(tekst: str) -> int | None:
        try:
            return int(re.sub(r"[^\d]", "", tekst))
        except (ValueError, TypeError):
            return None

    if "<" in waarde_str:
        return {
            "volume_str": waarde_str,
            "volume_min": None,
            "volume_max": parse_getal(waarde_str),
        }

    if ">" in waarde_str:
        return {
            "volume_str": waarde_str,
            "volume_min": parse_getal(waarde_str),
            "volume_max": None,
        }

    getal = parse_getal(waarde_str)
    return {
        "volume_str": waarde_str,
        "volume_min": getal,
        "volume_max": getal,
    }


# ─────────────────────────────────────────────
# INLEZEN & OPSCHONEN
# ─────────────────────────────────────────────

def lees_csv(pad: str) -> pd.DataFrame:
    df = pd.read_csv(pad, sep=None, engine="python")
    df.columns = df.columns.str.strip().str.replace("\ufeff", "", regex=False)
    return df


# ─────────────────────────────────────────────
# VERWERKEN — VOLLEDIG MIDDELNIVEAU
# ─────────────────────────────────────────────

def verwerk_middelen(df: pd.DataFrame) -> tuple[list[dict], list[dict]]:
    """
    Verwerkt alle rijen naar gestructureerde records.
    Returnt: (middelen_records, niet_gekoppeld_records)
    """
    records         = []
    niet_gekoppeld  = []

    for _, rij in df.iterrows():

        def veld(kolom):
            waarde = rij.get(kolom)
            if pd.isna(waarde) if not isinstance(waarde, str) else False:
                return None
            return str(waarde).strip() if waarde else None

        def bool_veld(kolom):
            waarde = veld(kolom)
            if not waarde:
                return None
            return waarde.lower() == "ja"

        # Stofnaam normaliseren
        stofnaam_origineel  = veld("Werkzame stof") or ""
        stofnaam_genorm     = normaliseer_stofnaam(stofnaam_origineel)
        was_genormaliseerd  = stofnaam_genorm.lower() != stofnaam_origineel.lower()

        # Datums verwerken
        verwachte_reg  = verwerk_datum(veld("Verwachte registratie"))
        indieningsdatum = verwerk_datum(veld("Indieningsdatum"))

        # Financiële data verwerken
        kosten         = verwerk_kosten(veld("Kosten"))
        totale_kosten  = verwerk_kosten(veld("Totale kosten"))
        kosten_sluis   = verwerk_kosten(veld("Totale kosten voor sluis"))
        volume         = verwerk_volume(veld("Patiëntvolume"))
        volume_sluis   = verwerk_volume(veld("Maximaal patiëntvolume voor sluis"))

        record = {
            # Identiteit
            "id":                           veld("id"),
            "stofnaam":                     stofnaam_genorm,
            "stofnaam_origineel":           stofnaam_origineel,
            "stofnaam_genormaliseerd":      was_genormaliseerd,
            "merknaam":                     veld("Merknaam"),
            "fabrikant":                    veld("Fabrikant"),
            "portfoliohouder":              veld("Portfoliohouder"),

            # Indicatie
            "domein":                       veld("Domein"),
            "hoofdindicatie":               veld("Hoofdindicatie"),
            "uitgebreide_indicatie":        veld("Uitgebreide indicatie"),
            "reden_van_opname":             veld("Reden van opname"),

            # Farmacologie
            "werkingsmechanisme":           veld("Werkingsmechanisme"),
            "toedieningsweg":               veld("Toedieningsweg"),
            "toedieningsvorm":              veld("Toedieningsvorm"),
            "bekostigingskader":            veld("Bekostigingskader"),
            "atmp":                         bool_veld("ATMP"),
            "weesgeneesmiddel":             bool_veld("Weesgeneesmiddel"),

            # Registratie
            "registratieroute":             veld("Registratieroute"),
            "registratiefase":              veld("Registratiefase"),
            "type_traject":                 veld("Type traject"),
            "bijzonderheid":                veld("Bijzonderheid"),
            "indieningsdatum_str":          indieningsdatum["datum_str"],
            "indieningsdatum_jaar":         indieningsdatum["jaar"],
            "indieningsdatum_maand":        indieningsdatum["maand"],
            "verwachte_registratie_str":    verwachte_reg["datum_str"],
            "verwachte_registratie_jaar":   verwachte_reg["jaar"],
            "verwachte_registratie_maand":  verwachte_reg["maand"],

            # Vergoeding & sluis
            "vergoeding":                   veld("Vergoeding"),
            "geneesmiddelensluis":          veld("Geneesmiddelensluis"),
            "financieel_arrangement":       veld("Voor dit geneesmiddel bestaat een financieel arrangement"),
            "expertisecentrum":             bool_veld("Expertisecentrum"),

            # Therapeutische waarde
            "therapeutische_waarde":        veld("Therapeutische waarde"),
            "onderbouwing":                 veld("Onderbouwing"),
            "huidige_behandelopties":       veld("Huidige behandelopties"),

            # Behandeling
            "behandelduur":                 veld("Behandelduur"),
            "toedieningsfrequentie":        veld("Toedieningsfrequentie"),
            "dosis_per_toediening":         veld("Dosis per toediening"),

            # Patiëntvolume
            "patientvolume_str":            volume["volume_str"],
            "patientvolume_min":            volume["volume_min"],
            "patientvolume_max":            volume["volume_max"],
            "patientvolume_sluis_str":      volume_sluis["volume_str"],
            "patientvolume_sluis_max":      volume_sluis["volume_max"],

            # Kosten
            "kosten_str":                   kosten["kosten_str"],
            "kosten_min":                   kosten["kosten_min"],
            "kosten_max":                   kosten["kosten_max"],
            "totale_kosten_str":            totale_kosten["kosten_str"],
            "totale_kosten_min":            totale_kosten["kosten_min"],
            "totale_kosten_max":            totale_kosten["kosten_max"],
            "totale_kosten_sluis_str":      kosten_sluis["kosten_str"],
            "totale_kosten_sluis_min":      kosten_sluis["kosten_min"],
            "totale_kosten_sluis_max":      kosten_sluis["kosten_max"],
            "voorlopige_rekenwaarden":      bool_veld("Bovenstaand waarden zijn voorlopige rekenwaarden."),

            # Off-label & indicatie-uitbreidingen
            "off_label_gebruik":            veld("Off-label gebruik"),
            "indicatieuitbreiding":         veld("Indicatieuitbreiding"),

            # Status & publicatie
            "status":                       veld("status"),
            "publicatiedatum":              PUBLICATIEDATUM,
        }

        records.append(record)

        # Log alleen middelen waarbij een merknaam als stofnaam gebruikt wordt
        # De meeste stofnamen zijn al INN namen — die hoeven niet genormaliseerd
        # Alleen loggen als de stofnaam voorkomt in de normalisatietabel als VARIANT
        # (dat betekent het was een merknaam of code die genormaliseerd moest worden)
        merknaam = veld("Merknaam") or ""
        if (stofnaam_origineel.lower() in STOFNAAM_NORMALISATIE and
                stofnaam_genorm != stofnaam_origineel):
            niet_gekoppeld.append({
                "stofnaam_origineel":   stofnaam_origineel,
                "stofnaam_genorm":      stofnaam_genorm,
                "merknaam":             merknaam,
                "domein":               veld("Domein"),
                "reden":                "Merknaam of code genormaliseerd naar INN",
                "actie":                "Controleer of normalisatie correct is",
            })
        # Log ook stofnamen die een merknaam als stofnaam hebben maar niet in tabel staan
        elif merknaam and stofnaam_origineel.lower() == merknaam.lower():
            niet_gekoppeld.append({
                "stofnaam_origineel":   stofnaam_origineel,
                "stofnaam_genorm":      stofnaam_genorm,
                "merknaam":             merknaam,
                "domein":               veld("Domein"),
                "reden":                "Stofnaam is gelijk aan merknaam — mogelijk geen INN",
                "actie":                "Voeg toe aan STOFNAAM_NORMALISATIE indien nodig",
            })

    return records, niet_gekoppeld


# ─────────────────────────────────────────────
# PIPELINE DATA — VOOR GRAFIEKEN
# ─────────────────────────────────────────────

def bereken_pipeline(records: list[dict]) -> list[dict]:
    """
    Berekent pipeline overzicht per jaar per domein.
    Basis voor de gestapelde staafgrafiek in het dashboard.
    """
    pipeline = {}

    for r in records:
        jaar  = r.get("verwachte_registratie_jaar")
        domein = r.get("domein")

        if not jaar or not domein:
            continue

        sleutel = (jaar, domein)
        if sleutel not in pipeline:
            pipeline[sleutel] = {
                "jaar":                     jaar,
                "domein":                   domein,
                "totaal":                   0,
                "nieuwe_middelen":          0,
                "indicatie_uitbreidingen":  0,
                "biosimilars":              0,
                "generiek":                 0,
                "sluiskandidaten":          0,
                "atmp":                     0,
                "weesgeneesmiddel":         0,
                "intramuraal":              0,
                "extramuraal":              0,
            }

        p = pipeline[sleutel]
        p["totaal"] += 1

        reden = r.get("reden_van_opname", "")
        if "Nieuw middel" in (reden or ""):
            p["nieuwe_middelen"] += 1
        elif "Indicatieuitbreiding" in (reden or ""):
            p["indicatie_uitbreidingen"] += 1
        elif "Biosimilar" in (reden or ""):
            p["biosimilars"] += 1
        elif "Generiek" in (reden or ""):
            p["generiek"] += 1

        sluis = r.get("geneesmiddelensluis", "")
        if sluis in ("Sluiskandidaat", "Opgenomen in de sluis"):
            p["sluiskandidaten"] += 1

        if r.get("atmp"):
            p["atmp"] += 1
        if r.get("weesgeneesmiddel"):
            p["weesgeneesmiddel"] += 1

        kader = r.get("bekostigingskader", "")
        if "Intramuraal" in (kader or ""):
            p["intramuraal"] += 1
        elif "Extramuraal" in (kader or ""):
            p["extramuraal"] += 1

    return sorted(pipeline.values(), key=lambda x: (x["jaar"], x["domein"]))


# ─────────────────────────────────────────────
# SLUISKANDIDATEN FILTER
# ─────────────────────────────────────────────

def filter_sluiskandidaten(records: list[dict]) -> list[dict]:
    """
    Filtert op middelen die relevant zijn voor de sluis:
    - Sluiskandidaat
    - Opgenomen in de sluis
    - Uit de sluis
    - Afgewezen
    """
    relevante_statussen = {
        "Sluiskandidaat",
        "Opgenomen in de sluis",
        "Uit de sluis",
        "Afgewezen",
    }
    return [
        r for r in records
        if r.get("geneesmiddelensluis") in relevante_statussen
    ]


# ─────────────────────────────────────────────
# OPSLAAN
# ─────────────────────────────────────────────

def sla_op(data: list, bestandsnaam: str):
    pad = OUTPUT_DIR / bestandsnaam
    with open(pad, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False, default=str)
    print(f"  Opgeslagen: {pad} ({len(data)} records)")
    return pad


# ─────────────────────────────────────────────
# SAMENVATTING
# ─────────────────────────────────────────────

def print_samenvatting(
    middelen: list[dict],
    sluiskandidaten: list[dict],
    pipeline: list[dict],
    niet_gekoppeld: list[dict],
):
    print("\n" + "═" * 60)
    print("SAMENVATTING HORIZONSCAN")
    print("═" * 60)
    print(f"Publicatiedatum:             {PUBLICATIEDATUM}")
    print(f"Totaal middelen:             {len(middelen)}")
    print(f"Sluisrelevante middelen:     {len(sluiskandidaten)}")
    print(f"Pipeline records:            {len(pipeline)}")
    print(f"Niet gekoppeld (review):     {len(niet_gekoppeld)}")

    print(f"\nPer domein:")
    domeinen = {}
    for r in middelen:
        d = r.get("domein", "Onbekend")
        domeinen[d] = domeinen.get(d, 0) + 1
    for d, n in sorted(domeinen.items(), key=lambda x: -x[1]):
        print(f"  {d:<40} {n}")

    print(f"\nRegistratiefase:")
    fases = {}
    for r in middelen:
        f = r.get("registratiefase", "Onbekend")
        fases[f] = fases.get(f, 0) + 1
    for f, n in sorted(fases.items(), key=lambda x: -x[1]):
        print(f"  {f:<40} {n}")

    print(f"\nVerwachte registraties per jaar:")
    jaren = {}
    for r in middelen:
        j = r.get("verwachte_registratie_jaar")
        if j:
            jaren[j] = jaren.get(j, 0) + 1
    for j in sorted(jaren):
        print(f"  {j}: {jaren[j]} middelen")

    print(f"\nSluisstatus:")
    statussen = {}
    for r in middelen:
        s = r.get("geneesmiddelensluis") or "Niet van toepassing"
        statussen[s] = statussen.get(s, 0) + 1
    for s, n in sorted(statussen.items(), key=lambda x: -x[1]):
        print(f"  {s:<40} {n}")

    if niet_gekoppeld:
        print(f"\nEerste 10 middelen voor handmatige review:")
        for r in niet_gekoppeld[:10]:
            print(f"  {r['stofnaam_origineel']:<35} [{r['domein']}]")
        print(f"  → Zie horizonscan_niet_gekoppeld.json voor volledig overzicht")


# ─────────────────────────────────────────────
# MAIN
# ─────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", default="horizonscan.csv")
    args = parser.parse_args()

    print("=" * 60)
    print("Horizonscan Geneesmiddelen — Import Script")
    print(f"Publicatiedatum: {PUBLICATIEDATUM}")
    print(f"Gestart: {datetime.now().strftime('%Y-%m-%d %H:%M')}")
    print("=" * 60)

    print(f"\nInlezen: {args.input}")
    df = lees_csv(args.input)
    print(f"  {len(df)} rijen geladen")

    print("\nVerwerken...")
    middelen, niet_gekoppeld = verwerk_middelen(df)
    sluiskandidaten          = filter_sluiskandidaten(middelen)
    pipeline                 = bereken_pipeline(middelen)

    print("\nOpslaan...")
    sla_op(middelen,         "horizonscan_middelen.json")
    sla_op(sluiskandidaten,  "horizonscan_sluiskandidaten.json")
    sla_op(pipeline,         "horizonscan_pipeline.json")
    sla_op(niet_gekoppeld,   "horizonscan_niet_gekoppeld.json")

    print_samenvatting(middelen, sluiskandidaten, pipeline, niet_gekoppeld)

    print("\n✓ Klaar — importeer de JSON bestanden in Supabase")
    print("\nSupabase tabelnamen:")
    print("  horizonscan_middelen         ← alle 680 middelen volledig")
    print("  horizonscan_sluiskandidaten  ← gefilterd op sluisrelevante middelen")
    print("  horizonscan_pipeline         ← per jaar per domein voor grafieken")
    print("  horizonscan_niet_gekoppeld   ← review en uitbreiden normalisatietabel")


if __name__ == "__main__":
    main()
