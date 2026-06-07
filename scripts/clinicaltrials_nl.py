#!/usr/bin/env python3
"""
clinicaltrials_nl.py
────────────────────
Haalt alle klinische studies op van ClinicalTrials.gov waarbij Nederland
een studielocatie is en de startdatum ≥ 2020-01-01.

Wat dit script doet:
  1. Haal alle NL-studies op via de ClinicalTrials.gov API v2 (met paginering)
  2. Filter op startdatum ≥ 2020-01-01
  3. Classificeer elke studie naar indicatiegebied
  4. Normaliseer ziekenhuisnamen (instelling + vestiging)
  5. Dedupliceer nl_instellingen (instelling telt maar één keer per studie)
  6. Sla op als output/trials_nl.json en output/trials_nl.csv

Gebruik:
  pip install -r requirements.txt
  python clinicaltrials_nl.py

Om de ziekenhuistabel uit te breiden:
  Voeg sleutel-waardeparen toe aan HOSPITAL_MAP onderaan dit bestand.
  Sleutel = (deel van) de naam zoals ClinicalTrials.gov die opslaat, lowercase.
  Waarde  = ("Instelling", "Vestiging")
"""

import csv
import json
import sys
import time
from collections import Counter
from pathlib import Path

import requests

# ──────────────────────────────────────────────────────────────────────────────
# Configuratie
# ──────────────────────────────────────────────────────────────────────────────
API_BASE      = "https://clinicaltrials.gov/api/v2/studies"
START_FROM    = "2020-01-01"   # inclusief ondergrens startdatum
PAGE_SIZE     = 1000           # max. per verzoek (API-limiet)
REQUEST_DELAY = 0.35           # seconden pauze tussen pagina-verzoeken
OUTPUT_DIR    = Path(__file__).parent / "output"

# Kolommen en volgorde in de CSV-uitvoer
COLUMNS = [
    "nct_id", "titel", "status", "fase", "conditie", "indicatiegebied",
    "sponsor", "sponsor_type", "interventie",
    "start_datum", "einddatum_primair", "eerste_publicatie", "laatste_update",
    "nl_steden", "nl_instellingen", "nl_vestigingen", "nl_locaties_detail",
    "aantal_deelnemers",
]

# ──────────────────────────────────────────────────────────────────────────────
# Vertalingstabellen (API-codes → leesbaar Nederlands)
# ──────────────────────────────────────────────────────────────────────────────
STATUS_NL: dict[str, str] = {
    "RECRUITING":               "Wervend",
    "ACTIVE_NOT_RECRUITING":    "Actief (geen werving)",
    "COMPLETED":                "Afgerond",
    "TERMINATED":               "Gestopt",
    "WITHDRAWN":                "Ingetrokken",
    "SUSPENDED":                "Opgeschort",
    "NOT_YET_RECRUITING":       "Nog niet wervend",
    "ENROLLING_BY_INVITATION":  "Werving op uitnodiging",
    "AVAILABLE":                "Beschikbaar",
    "NO_LONGER_AVAILABLE":      "Niet meer beschikbaar",
    "TEMPORARILY_NOT_AVAILABLE":"Tijdelijk niet beschikbaar",
    "WITHHELD":                 "Teruggehouden",
    "UNKNOWN":                  "Onbekend",
}

PHASE_NL: dict[str, str] = {
    "EARLY_PHASE1": "Vroege fase 1",
    "PHASE1":       "Fase 1",
    "PHASE2":       "Fase 2",
    "PHASE3":       "Fase 3",
    "PHASE4":       "Fase 4",
    "NA":           "Niet van toepassing",
}

SPONSOR_TYPE_NL: dict[str, str] = {
    "INDUSTRY":   "Industrie",
    "NIH":        "NIH",
    "OTHER_GOV":  "Overheid",
    "FED":        "Federaal",
    "INDIV":      "Individueel",
    "NETWORK":    "Netwerk",
    "OTHER":      "Academisch / Overig",
    "UNKNOWN":    "Onbekend",
}

# Landen die we accepteren als "Nederland" (ClinicalTrials.gov is inconsistent)
NL_COUNTRY_ALIASES = frozenset({"netherlands", "the netherlands", "nederland", "nl"})

# ──────────────────────────────────────────────────────────────────────────────
# Indicatiegebied-classificatie
# ─────────────────────────────────────────────────────────────────────────────
# Regels worden op volgorde getoetst — eerste match wint.
# Zoektermen worden vergeleken met de samengevoegde condities + zoekwoorden,
# omgezet naar lowercase en omringd door spaties (om deelwoordmatches te voorkomen).
# ──────────────────────────────────────────────────────────────────────────────
INDICATION_RULES: list[tuple[str, list[str]]] = [
    ("oncologie", [
        "cancer", "carcinoma", "tumour", "tumor", "leukemia", "leukaemia",
        "lymphoma", "melanoma", "sarcoma", "neoplasm", "neoplasia",
        "malignant", "malignancy", "myeloma", "glioma", "glioblastoma",
        "mesothelioma", "neuroblastoma", "retinoblastoma", "adenocarcinoma",
        "hepatocellular", "metastatic", "oncology", "oncologie",
        "squamous cell carcinoma", "basal cell carcinoma",
    ]),
    ("infectieziekten", [
        " hiv ", "human immunodeficiency virus", " aids", "hepatitis a",
        "hepatitis b", "hepatitis c", "hepatitis d", "hepatitis e",
        "tuberculosis", "covid-19", "sars-cov", "influenza",
        "respiratory syncytial virus", " rsv ", "sepsis", "bacteremia",
        "bacteraemia", "bacterial infection", "viral infection",
        "fungal infection", "malaria", "dengue fever", "herpes zoster",
        "cytomegalovirus", " cmv ", "endocarditis", "meningitis",
        "encephalitis", "lyme disease", "clostridioides difficile",
        "candida", "aspergillosis",
    ]),
    ("psychiatrie", [
        "major depressive disorder", "depressive disorder", "depression",
        "anxiety disorder", "schizophrenia", "bipolar disorder",
        "psychosis", "psychotic disorder",
        "attention deficit hyperactivity", "adhd",
        "autism spectrum disorder", "autistic",
        "post-traumatic stress disorder", "ptsd",
        "obsessive-compulsive disorder", " ocd",
        "anorexia nervosa", "bulimia nervosa", "eating disorder",
        "insomnia disorder", "substance use disorder",
        "alcohol use disorder", "psychiatric disorder",
    ]),
    ("neurologie", [
        "alzheimer", "parkinson", "multiple sclerosis",
        "amyotrophic lateral sclerosis", " als ", "epilepsy", "epileptic",
        "seizure disorder", "dementia", "migraine disorder",
        "peripheral neuropathy", "neuropathic pain",
        "cerebral palsy", "cerebellar ataxia", "spinal cord injury",
        "huntington disease", "neurodegenerative",
        "myasthenia gravis", "guillain-barre syndrome",
        "transverse myelitis", "chronic inflammatory demyelinating",
        "brain tumor", "intracranial",
    ]),
    ("immunologie", [
        "rheumatoid arthritis", "systemic lupus erythematosus",
        "inflammatory bowel disease", "crohn's disease", "crohn disease",
        "ulcerative colitis", "psoriasis", "psoriatic arthritis",
        "atopic dermatitis", "ankylosing spondylitis",
        "systemic vasculitis", "scleroderma", "systemic sclerosis",
        "sjogren", "autoimmune hepatitis", "primary biliary",
        "allograft rejection", "transplant rejection",
        "graft-versus-host disease", "gvhd",
        "immune thrombocytopenia", "itp",
        "juvenile idiopathic arthritis",
    ]),
    ("zeldzame ziekten", [
        "rare disease", "orphan disease", "rare genetic",
        "hemophilia", "haemophilia",
        "lysosomal storage disease", "gaucher disease", "fabry disease",
        "pompe disease", "niemann-pick disease", "phenylketonuria", " pku",
        "spinal muscular atrophy", " sma type",
        "duchenne muscular dystrophy", "becker muscular dystrophy",
        "fragile x syndrome", "marfan syndrome", "ehlers-danlos syndrome",
        "wilson's disease", "alpha-1 antitrypsin deficiency",
        "hereditary angioedema", "paroxysmal nocturnal hemoglobinuria",
        " pnh ", "transthyretin amyloidosis", "achondroplasia",
        "cystic fibrosis",
    ]),
    ("hart en vaat", [
        "heart failure", "coronary artery disease", "myocardial infarction",
        "acute coronary syndrome", "atrial fibrillation", "atrial flutter",
        "cardiac arrhythmia", "hypertension", "aortic stenosis",
        "aortic aneurysm", "peripheral arterial disease",
        "deep vein thrombosis", "pulmonary embolism", "atherosclerosis",
        "stable angina", "unstable angina", "pericarditis",
        "cardiomyopathy", "valvular heart disease",
        "endovascular", "cardiovascular disease",
        "stroke", "transient ischemic attack", "cerebrovascular",
        "ventricular tachycardia", "ventricular fibrillation",
    ]),
    ("longziekten", [
        "asthma", "chronic obstructive pulmonary disease", " copd",
        "pulmonary fibrosis", "idiopathic pulmonary fibrosis",
        "interstitial lung disease", "bronchiectasis",
        "obstructive sleep apnea", "sleep apnea",
        "sarcoidosis", "pleural effusion", "pneumothorax",
        "lung disease", "respiratory failure", "chronic bronchitis",
        "non-cystic fibrosis bronchiectasis", "pulmonary arterial hypertension",
    ]),
    ("metabolisme", [
        "type 1 diabetes", "type 2 diabetes", "diabetes mellitus",
        "diabetic", "obesity", "overweight",
        "metabolic syndrome", "non-alcoholic fatty liver disease",
        " nafld", " nash", "non-alcoholic steatohepatitis",
        "hypothyroidism", "hyperthyroidism", "thyroid disease",
        "adrenal insufficiency", "cushing",
        "osteoporosis", "osteopenia",
        "hypercholesterolemia", "dyslipidemia", "dyslipidaemia",
        "hyperuricemia", "gout", "insulin resistance",
        "glycemic control", "glycaemic control",
        "growth hormone deficiency",
    ]),
]

FALLBACK_INDICATION = "overig"


def classify_indication(conditions: list[str], keywords: list[str]) -> str:
    """Classificeer indicatiegebied op basis van condities en zoekwoorden."""
    # Omring tekst met spaties zodat zoektermen als " hiv " correct matchen
    text = " " + " ".join(conditions + keywords).lower() + " "
    for indication, terms in INDICATION_RULES:
        for term in terms:
            if term in text:
                return indication
    return FALLBACK_INDICATION


# ──────────────────────────────────────────────────────────────────────────────
# Ziekenhuis-normalisatietabel
# ──────────────────────────────────────────────────────────────────────────────
# Sleutel = (deel van) de naam zoals ClinicalTrials.gov die opslaat, lowercase.
# Waarde  = ("Instelling", "Vestiging")
#
# Matching-strategie (in volgorde):
#   1. Exacte sleutelovereenkomst
#   2. Sleutel is een deelstring van de ruwe naam (langste match wint)
#   3. Fallback: ("Onbekend", ruwe naam)
#
# TODO: uitbreiden met de volledige officiële Nederlandse ziekenhuislijst.
# ──────────────────────────────────────────────────────────────────────────────
HOSPITAL_MAP: dict[str, tuple[str, str]] = {

    # ── Universitair Medische Centra (UMCs) ───────────────────────────────────
    "amsterdam umc":                            ("Amsterdam UMC", "Amsterdam UMC"),
    "amsterdam university medical center":      ("Amsterdam UMC", "Amsterdam UMC"),
    "amsterdam university medical centre":      ("Amsterdam UMC", "Amsterdam UMC"),
    "academic medical center":                  ("Amsterdam UMC", "Amsterdam UMC - AMC"),
    "academic medical centre":                  ("Amsterdam UMC", "Amsterdam UMC - AMC"),
    "academisch medisch centrum":               ("Amsterdam UMC", "Amsterdam UMC - AMC"),
    "amc amsterdam":                            ("Amsterdam UMC", "Amsterdam UMC - AMC"),
    "vumc":                                     ("Amsterdam UMC", "Amsterdam UMC - VUmc"),
    "vu medical center":                        ("Amsterdam UMC", "Amsterdam UMC - VUmc"),
    "vu medical centre":                        ("Amsterdam UMC", "Amsterdam UMC - VUmc"),
    "vu university medical center":             ("Amsterdam UMC", "Amsterdam UMC - VUmc"),
    "vu university medical centre":             ("Amsterdam UMC", "Amsterdam UMC - VUmc"),
    "vu medisch centrum":                       ("Amsterdam UMC", "Amsterdam UMC - VUmc"),
    "vrije universiteit medisch centrum":       ("Amsterdam UMC", "Amsterdam UMC - VUmc"),
    "emma children's hospital":                 ("Amsterdam UMC", "Amsterdam UMC - Emma Kinderziekenhuis"),
    "emma kinderziekenhuis":                    ("Amsterdam UMC", "Amsterdam UMC - Emma Kinderziekenhuis"),

    "erasmus mc":                               ("Erasmus MC", "Erasmus MC"),
    "erasmus university medical center":        ("Erasmus MC", "Erasmus MC"),
    "erasmus university medical centre":        ("Erasmus MC", "Erasmus MC"),
    "erasmus medical center":                   ("Erasmus MC", "Erasmus MC"),
    "erasmus medical centre":                   ("Erasmus MC", "Erasmus MC"),
    "sophia children's hospital":               ("Erasmus MC", "Erasmus MC - Sophia Kinderziekenhuis"),
    "sophia kinderziekenhuis":                  ("Erasmus MC", "Erasmus MC - Sophia Kinderziekenhuis"),
    "daniel den hoed":                          ("Erasmus MC", "Erasmus MC - Daniel den Hoed"),

    "radboudumc":                               ("Radboudumc", "Radboudumc"),
    "radboud university medical center":        ("Radboudumc", "Radboudumc"),
    "radboud university medical centre":        ("Radboudumc", "Radboudumc"),
    "radboud university nijmegen medical":      ("Radboudumc", "Radboudumc"),
    "radboud umc":                              ("Radboudumc", "Radboudumc"),

    "lumc":                                     ("LUMC", "LUMC"),
    "leiden university medical center":         ("LUMC", "LUMC"),
    "leiden university medical centre":         ("LUMC", "LUMC"),
    "leids universitair medisch centrum":       ("LUMC", "LUMC"),

    "umc utrecht":                              ("UMC Utrecht", "UMC Utrecht"),
    "university medical center utrecht":        ("UMC Utrecht", "UMC Utrecht"),
    "universitair medisch centrum utrecht":     ("UMC Utrecht", "UMC Utrecht"),
    "wilhelmina kinderziekenhuis":              ("UMC Utrecht", "UMC Utrecht - Wilhelmina Kinderziekenhuis"),
    "wilhelmina children's hospital":           ("UMC Utrecht", "UMC Utrecht - Wilhelmina Kinderziekenhuis"),

    "umcg":                                     ("UMCG", "UMCG"),
    "university medical center groningen":      ("UMCG", "UMCG"),
    "universitair medisch centrum groningen":   ("UMCG", "UMCG"),
    "beatrix children's hospital":              ("UMCG", "UMCG - Beatrix Kinderkliniek"),
    "beatrix kinderkliniek":                    ("UMCG", "UMCG - Beatrix Kinderkliniek"),

    "maastricht umc":                           ("Maastricht UMC+", "Maastricht UMC+"),
    "maastricht university medical center":     ("Maastricht UMC+", "Maastricht UMC+"),
    "maastricht university medical centre":     ("Maastricht UMC+", "Maastricht UMC+"),
    "mumc+":                                    ("Maastricht UMC+", "Maastricht UMC+"),
    "academisch ziekenhuis maastricht":         ("Maastricht UMC+", "Maastricht UMC+"),

    # ── Gespecialiseerde instituten ───────────────────────────────────────────
    "nki":                                      ("NKI-AVL", "NKI-AVL Amsterdam"),
    "netherlands cancer institute":             ("NKI-AVL", "NKI-AVL Amsterdam"),
    "the netherlands cancer institute":         ("NKI-AVL", "NKI-AVL Amsterdam"),
    "nederlands kanker instituut":              ("NKI-AVL", "NKI-AVL Amsterdam"),
    "antoni van leeuwenhoek":                   ("NKI-AVL", "NKI-AVL Amsterdam"),
    "avl":                                      ("NKI-AVL", "NKI-AVL Amsterdam"),

    "prinses maxima centrum":                   ("Prinses Máxima Centrum", "Prinses Máxima Centrum Utrecht"),
    "princess maxima center":                   ("Prinses Máxima Centrum", "Prinses Máxima Centrum Utrecht"),
    "princess máxima center":                   ("Prinses Máxima Centrum", "Prinses Máxima Centrum Utrecht"),
    "prinsessa maxima":                         ("Prinses Máxima Centrum", "Prinses Máxima Centrum Utrecht"),

    # ── STZ- en topklinische ziekenhuizen ─────────────────────────────────────
    "isala":                                    ("Isala", "Isala Zwolle"),
    "isala klinieken":                          ("Isala", "Isala Zwolle"),

    "albert schweitzer":                        ("Albert Schweitzer Ziekenhuis", "ASZ Dordrecht"),
    "asz dordrecht":                            ("Albert Schweitzer Ziekenhuis", "ASZ Dordrecht"),

    "amphia":                                   ("Amphia Ziekenhuis", "Amphia Ziekenhuis Breda"),

    "st. antonius ziekenhuis":                  ("St. Antonius Ziekenhuis", "St. Antonius Ziekenhuis Nieuwegein"),
    "st antonius ziekenhuis":                   ("St. Antonius Ziekenhuis", "St. Antonius Ziekenhuis Nieuwegein"),
    "saint antonius hospital":                  ("St. Antonius Ziekenhuis", "St. Antonius Ziekenhuis Nieuwegein"),
    "st. antonius hospital":                    ("St. Antonius Ziekenhuis", "St. Antonius Ziekenhuis Nieuwegein"),

    "antonius ziekenhuis sneek":                ("Antonius Ziekenhuis", "Antonius Ziekenhuis Sneek"),
    "antonius ziekenhuis emmeloord":            ("Antonius Ziekenhuis", "Antonius Ziekenhuis Emmeloord"),

    "bravis":                                   ("Bravis Ziekenhuis", "Bravis Ziekenhuis"),
    "lievensberg":                              ("Bravis Ziekenhuis", "Bravis Ziekenhuis Bergen op Zoom"),

    "catharina":                                ("Catharina Ziekenhuis", "Catharina Ziekenhuis Eindhoven"),

    "canisius wilhelmina":                      ("CWZ", "CWZ Nijmegen"),
    "cwz":                                      ("CWZ", "CWZ Nijmegen"),

    "diakonessenhuis":                          ("Diakonessenhuis", "Diakonessenhuis Utrecht"),
    "diakonessenhuis zeist":                    ("Diakonessenhuis", "Diakonessenhuis Zeist"),

    "etz":                                      ("ETZ", "ETZ Tilburg"),
    "elisabeth-tweesteden":                     ("ETZ", "ETZ Tilburg"),
    "elisabeth tweesteden":                     ("ETZ", "ETZ Tilburg"),
    "twee steden ziekenhuis":                   ("ETZ", "ETZ Tilburg"),

    "franciscus gasthuis & vlietland":          ("Franciscus Gasthuis & Vlietland", "Franciscus Gasthuis Rotterdam"),
    "franciscus gasthuis":                      ("Franciscus Gasthuis & Vlietland", "Franciscus Gasthuis Rotterdam"),
    "franciscus vlietland":                     ("Franciscus Gasthuis & Vlietland", "Franciscus Vlietland Schiedam"),
    "sint franciscus gasthuis":                 ("Franciscus Gasthuis & Vlietland", "Franciscus Gasthuis Rotterdam"),
    "vlietland ziekenhuis":                     ("Franciscus Gasthuis & Vlietland", "Franciscus Vlietland Schiedam"),

    "gelre ziekenhuizen":                       ("Gelre Ziekenhuizen", "Gelre Ziekenhuizen"),
    "gelre apeldoorn":                          ("Gelre Ziekenhuizen", "Gelre Ziekenhuizen Apeldoorn"),
    "gelre zutphen":                            ("Gelre Ziekenhuizen", "Gelre Ziekenhuizen Zutphen"),

    "haaglanden medisch centrum":               ("HMC Haaglanden", "HMC Den Haag"),
    "hmc haaglanden":                           ("HMC Haaglanden", "HMC Den Haag"),
    " hmc ":                                    ("HMC Haaglanden", "HMC Den Haag"),
    "hagaziekenhuis":                           ("HMC Haaglanden", "HMC HagaZiekenhuis Den Haag"),
    "haga ziekenhuis":                          ("HMC Haaglanden", "HMC HagaZiekenhuis Den Haag"),
    "haga hospital":                            ("HMC Haaglanden", "HMC HagaZiekenhuis Den Haag"),
    "bronovo":                                  ("HMC Haaglanden", "HMC Bronovo Den Haag"),
    "langeland ziekenhuis":                     ("HMC Haaglanden", "HMC Langeland Zoetermeer"),

    "ikazia":                                   ("Ikazia Ziekenhuis", "Ikazia Ziekenhuis Rotterdam"),

    "jeroen bosch ziekenhuis":                  ("Jeroen Bosch Ziekenhuis", "Jeroen Bosch Ziekenhuis Den Bosch"),
    "jeroen bosch hospital":                    ("Jeroen Bosch Ziekenhuis", "Jeroen Bosch Ziekenhuis Den Bosch"),
    " jbz ":                                    ("Jeroen Bosch Ziekenhuis", "Jeroen Bosch Ziekenhuis Den Bosch"),

    "maasstad ziekenhuis":                      ("Maasstad Ziekenhuis", "Maasstad Ziekenhuis Rotterdam"),
    "maasstad hospital":                        ("Maasstad Ziekenhuis", "Maasstad Ziekenhuis Rotterdam"),

    "martini ziekenhuis":                       ("Martini Ziekenhuis", "Martini Ziekenhuis Groningen"),
    "martini hospital":                         ("Martini Ziekenhuis", "Martini Ziekenhuis Groningen"),

    "maxima medisch centrum":                   ("Máxima MC", "Máxima MC Veldhoven"),
    "maxima medical center":                    ("Máxima MC", "Máxima MC Veldhoven"),
    "maxima medical centre":                    ("Máxima MC", "Máxima MC Veldhoven"),
    "mmc veldhoven":                            ("Máxima MC", "Máxima MC Veldhoven"),

    "medisch centrum leeuwarden":               ("MCL", "MCL Leeuwarden"),
    "medical center leeuwarden":                ("MCL", "MCL Leeuwarden"),
    " mcl ":                                    ("MCL", "MCL Leeuwarden"),

    "medisch spectrum twente":                  ("MST", "MST Enschede"),
    "medical spectrum twente":                  ("MST", "MST Enschede"),
    " mst enschede":                            ("MST", "MST Enschede"),

    "noordwest ziekenhuisgroep":                ("Noordwest Ziekenhuisgroep", "Noordwest Ziekenhuisgroep Alkmaar"),
    "northwest clinics":                        ("Noordwest Ziekenhuisgroep", "Noordwest Ziekenhuisgroep Alkmaar"),
    "medisch centrum alkmaar":                  ("Noordwest Ziekenhuisgroep", "Noordwest Ziekenhuisgroep Alkmaar"),

    "olvg":                                     ("OLVG", "OLVG Amsterdam"),
    "onze lieve vrouwe gasthuis":               ("OLVG", "OLVG Amsterdam"),
    "onze lieve vrouwe":                        ("OLVG", "OLVG Amsterdam"),

    "reinier de graaf":                         ("Reinier de Graaf", "Reinier de Graaf Delft"),
    "reinier haga":                             ("Reinier de Graaf", "Reinier de Graaf Delft"),

    "rijnstate":                                ("Rijnstate", "Rijnstate Arnhem"),

    "rode kruis ziekenhuis":                    ("Rode Kruis Ziekenhuis", "Rode Kruis Ziekenhuis Beverwijk"),
    "red cross hospital beverwijk":             ("Rode Kruis Ziekenhuis", "Rode Kruis Ziekenhuis Beverwijk"),

    "slingeland ziekenhuis":                    ("Slingeland Ziekenhuis", "Slingeland Ziekenhuis Doetinchem"),

    "spaarne gasthuis":                         ("Spaarne Gasthuis", "Spaarne Gasthuis"),
    "spaarne hospital":                         ("Spaarne Gasthuis", "Spaarne Gasthuis"),
    "kennemer gasthuis":                        ("Spaarne Gasthuis", "Spaarne Gasthuis Haarlem"),

    "tergooi":                                  ("Tergooi MC", "Tergooi MC"),

    "treant":                                   ("Treant Zorggroep", "Treant Zorggroep"),
    "scheper ziekenhuis":                       ("Treant Zorggroep", "Treant Zorggroep Emmen"),
    "bethesda ziekenhuis":                      ("Treant Zorggroep", "Treant Zorggroep Hoogeveen"),
    "saxenburgh":                               ("Treant Zorggroep", "Treant Zorggroep Hardenberg"),
    "wilhelmina ziekenhuis assen":              ("Treant Zorggroep", "Treant Zorggroep Assen"),

    "viecuri":                                  ("VieCuri MC", "VieCuri MC Venlo"),
    "vie curi":                                 ("VieCuri MC", "VieCuri MC Venlo"),
    "viecuri venray":                           ("VieCuri MC", "VieCuri MC Venray"),

    "waterland ziekenhuis":                     ("Waterland Ziekenhuis", "Waterland Ziekenhuis Purmerend"),

    "westfriesgasthuis":                        ("Westfriesgasthuis", "Westfriesgasthuis Hoorn"),
    "westfries gasthuis":                       ("Westfriesgasthuis", "Westfriesgasthuis Hoorn"),
    "west fries gasthuis":                      ("Westfriesgasthuis", "Westfriesgasthuis Hoorn"),

    "ziekenhuisgroep twente":                   ("ZGT", "ZGT"),
    "zgt almelo":                               ("ZGT", "ZGT Almelo"),
    "zgt hengelo":                              ("ZGT", "ZGT Hengelo"),

    "zuyderland":                               ("Zuyderland MC", "Zuyderland MC"),
    "atrium medisch centrum":                   ("Zuyderland MC", "Zuyderland MC Heerlen"),
    "orbis medisch centrum":                    ("Zuyderland MC", "Zuyderland MC Sittard-Geleen"),

    # ── Overige ziekenhuizen ──────────────────────────────────────────────────
    "alrijne":                                  ("Alrijne Zorggroep", "Alrijne Zorggroep"),
    "rijnland ziekenhuis":                      ("Alrijne Zorggroep", "Alrijne Zorggroep Leiderdorp"),

    "amstelland":                               ("Amstelland Ziekenhuis", "Amstelland Ziekenhuis Amstelveen"),

    "bernhoven":                                ("Bernhoven", "Bernhoven Uden"),

    "bovenij ziekenhuis":                       ("BovenIJ Ziekenhuis", "BovenIJ Ziekenhuis Amsterdam"),
    "boven-ij ziekenhuis":                      ("BovenIJ Ziekenhuis", "BovenIJ Ziekenhuis Amsterdam"),

    "dijklander":                               ("Dijklander Ziekenhuis", "Dijklander Ziekenhuis"),

    "elkerliek":                                ("Elkerliek Ziekenhuis", "Elkerliek Ziekenhuis Helmond"),

    "groene hart ziekenhuis":                   ("Groene Hart Ziekenhuis", "Groene Hart Ziekenhuis Gouda"),

    "havenziekenhuis":                          ("Havenziekenhuis", "Havenziekenhuis Rotterdam"),

    "ijsselland ziekenhuis":                    ("IJsselland Ziekenhuis", "IJsselland Ziekenhuis Capelle aan den IJssel"),

    "laurentius ziekenhuis":                    ("Laurentius Ziekenhuis", "Laurentius Ziekenhuis Roermond"),

    "mc slotervaart":                           ("MC Slotervaart (gesloten 2018)", "MC Slotervaart Amsterdam"),

    "meander medisch centrum":                  ("Meander MC", "Meander MC Amersfoort"),
    "meander medical center":                   ("Meander MC", "Meander MC Amersfoort"),

    "nij smellinghe":                           ("Nij Smellinghe", "Nij Smellinghe Drachten"),

    "ommelander ziekenhuis":                    ("Ommelander Ziekenhuis", "Ommelander Ziekenhuis Scheemda"),

    "reade":                                    ("Reade", "Reade Amsterdam"),

    "ziekenhuis rivierenland":                  ("Ziekenhuis Rivierenland", "Ziekenhuis Rivierenland Tiel"),

    "tjongerschans":                            ("Tjongerschans Ziekenhuis", "Tjongerschans Ziekenhuis Heerenveen"),

    "zuwe hofpoort":                            ("Zuwe Hofpoort Ziekenhuis", "Zuwe Hofpoort Ziekenhuis Woerden"),
}

# Gesorteerde sleutels (langste eerst) voor efficiënte deelstring-matching
_HOSPITAL_KEYS_SORTED = sorted(HOSPITAL_MAP, key=len, reverse=True)


def normalize_facility(raw_name: str) -> tuple[str, str]:
    """
    Zet een ruwe faciliteitnaam om naar (instelling, vestiging).
    Volgorde: exacte match → deelstring-match (langste sleutel eerst) → fallback.
    """
    if not raw_name:
        return ("Onbekend", "")
    lowered = " " + raw_name.lower().strip() + " "

    # Exacte overeenkomst (na trim)
    trimmed = lowered.strip()
    if trimmed in HOSPITAL_MAP:
        return HOSPITAL_MAP[trimmed]

    # Deelstring-overeenkomst — langste sleutel wint voor specifiekste match
    for key in _HOSPITAL_KEYS_SORTED:
        if key in lowered:
            return HOSPITAL_MAP[key]

    return ("Onbekend", raw_name.strip())


# ──────────────────────────────────────────────────────────────────────────────
# Hulpfuncties
# ──────────────────────────────────────────────────────────────────────────────

def fmt_phases(phases: list[str]) -> str:
    """Zet een lijst van fase-codes om naar leesbaar Nederlands."""
    if not phases:
        return "N/A"
    return " / ".join(PHASE_NL.get(p, p) for p in phases)


def parse_study(study: dict) -> dict | None:
    """
    Transformeer een ruwe ClinicalTrials.gov v2-studie naar een genormaliseerde rij.
    Retourneert None als de studie geen Nederlandse locatie bevat.
    """
    ps = study.get("protocolSection", {})

    # ── Identificatie ──────────────────────────────────────────────────────────
    ident  = ps.get("identificationModule", {})
    nct_id = ident.get("nctId", "")
    title  = ident.get("briefTitle", "")

    # ── Status & datums ────────────────────────────────────────────────────────
    status_mod   = ps.get("statusModule", {})
    raw_status   = status_mod.get("overallStatus", "")
    status       = STATUS_NL.get(raw_status, raw_status)
    start_datum  = status_mod.get("startDateStruct", {}).get("date", "")
    eind_primair = status_mod.get("primaryCompletionDateStruct", {}).get("date", "")
    eerste_pub   = status_mod.get("studyFirstPostDateStruct", {}).get("date", "")
    laatste_upd  = status_mod.get("lastUpdatePostDateStruct", {}).get("date", "")

    # ── Design ────────────────────────────────────────────────────────────────
    design_mod = ps.get("designModule", {})
    fase       = fmt_phases(design_mod.get("phases", []))
    enrollment = design_mod.get("enrollmentInfo", {}).get("count")

    # ── Condities & indicatiegebied ────────────────────────────────────────────
    cond_mod   = ps.get("conditionsModule", {})
    conditions = cond_mod.get("conditions", [])
    keywords   = cond_mod.get("keywords", [])
    conditie   = "; ".join(conditions)
    indicatie  = classify_indication(conditions, keywords)

    # ── Sponsor ───────────────────────────────────────────────────────────────
    sponsor_mod  = ps.get("sponsorCollaboratorsModule", {})
    lead         = sponsor_mod.get("leadSponsor", {})
    sponsor      = lead.get("name", "")
    sponsor_type = SPONSOR_TYPE_NL.get(lead.get("class", ""), lead.get("class", ""))

    # ── Interventies ──────────────────────────────────────────────────────────
    arms    = ps.get("armsInterventionsModule", {})
    intervs = [i.get("name", "") for i in arms.get("interventions", []) if i.get("name")]
    interventie = "; ".join(intervs[:8])  # max. 8 om de cel leesbaar te houden

    # ── Nederlandse locaties ───────────────────────────────────────────────────
    locs_mod = ps.get("contactsLocationsModule", {})
    all_locs = locs_mod.get("locations", [])
    nl_locs  = [
        loc for loc in all_locs
        if loc.get("country", "").lower() in NL_COUNTRY_ALIASES
    ]
    if not nl_locs:
        return None  # geen NL-locatie aanwezig → studie overslaan

    nl_steden = sorted({loc.get("city", "") for loc in nl_locs if loc.get("city")})

    # Normaliseer per locatie (behoud invoegvolgorde, verwijder duplicaten)
    vestigingen_list:  list[str] = []
    instellingen_list: list[str] = []
    locaties_detail:   list[str] = []

    for loc in nl_locs:
        raw_facility = loc.get("facility", "").strip()
        city         = loc.get("city", "").strip()
        loc_status   = loc.get("status", "")

        instelling, vestiging = normalize_facility(raw_facility or city)

        if vestiging and vestiging not in vestigingen_list:
            vestigingen_list.append(vestiging)
        # Dedupliceer instelling (één instelling per studie, ook bij meerdere vestigingen)
        if instelling and instelling not in instellingen_list:
            instellingen_list.append(instelling)

        # Detailregel: "Faciliteit – Stad (status)"
        detail_parts = [raw_facility or city]
        if city and raw_facility and city.lower() not in raw_facility.lower():
            detail_parts.append(city)
        if loc_status:
            detail_parts.append(f"({loc_status})")
        locaties_detail.append(" – ".join(p for p in detail_parts if p))

    return {
        "nct_id":             nct_id,
        "titel":              title,
        "status":             status,
        "fase":               fase,
        "conditie":           conditie,
        "indicatiegebied":    indicatie,
        "sponsor":            sponsor,
        "sponsor_type":       sponsor_type,
        "interventie":        interventie,
        "start_datum":        start_datum,
        "einddatum_primair":  eind_primair,
        "eerste_publicatie":  eerste_pub,
        "laatste_update":     laatste_upd,
        "nl_steden":          "; ".join(nl_steden),
        "nl_instellingen":    "; ".join(instellingen_list),
        "nl_vestigingen":     "; ".join(vestigingen_list),
        "nl_locaties_detail": "; ".join(locaties_detail),
        "aantal_deelnemers":  enrollment,
    }


# ──────────────────────────────────────────────────────────────────────────────
# API-ophaallogica
# ──────────────────────────────────────────────────────────────────────────────

def fetch_all_nl_studies() -> list[dict]:
    """
    Haal alle NL-studies op van ClinicalTrials.gov via paginering.
    Filtert op locatie=Nederland en startdatum ≥ START_FROM.
    """
    session = requests.Session()
    session.headers.update({"Accept": "application/json", "User-Agent": "VIG-Dashboard/1.0"})

    params: dict = {
        "query.locn":      "Netherlands",
        "filter.advanced": f"AREA[StartDate]RANGE[{START_FROM}, MAX]",
        "pageSize":        PAGE_SIZE,
        "format":          "json",
    }

    all_raw: list[dict] = []
    page_num = 0

    while True:
        page_num += 1
        print(f"  Pagina {page_num} ophalen…", end=" ", flush=True)

        try:
            resp = session.get(API_BASE, params=params, timeout=60)
            resp.raise_for_status()
        except requests.Timeout:
            print(f"\n  ✗ Timeout op pagina {page_num}. Probeer het script opnieuw.")
            sys.exit(1)
        except requests.HTTPError as exc:
            print(f"\n  ✗ HTTP-fout {exc.response.status_code}: {exc.response.text[:200]}")
            sys.exit(1)
        except requests.RequestException as exc:
            print(f"\n  ✗ Netwerkfout: {exc}")
            sys.exit(1)

        data  = resp.json()
        batch = data.get("studies", [])
        all_raw.extend(batch)
        total = data.get("totalCount", "?")
        print(f"{len(batch)} studies (totaal: {len(all_raw)} / {total})")

        next_token = data.get("nextPageToken")
        if not next_token:
            break
        params["pageToken"] = next_token
        time.sleep(REQUEST_DELAY)

    return all_raw


# ──────────────────────────────────────────────────────────────────────────────
# Uitvoer
# ──────────────────────────────────────────────────────────────────────────────

def save_output(rows: list[dict]) -> None:
    """Sla verwerkte rijen op als JSON en CSV in OUTPUT_DIR."""
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    # JSON — volledig, zonder informatieverlies
    json_path = OUTPUT_DIR / "trials_nl.json"
    with json_path.open("w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, indent=2, default=str)
    print(f"  ✓ JSON: {json_path}  ({len(rows)} records, {json_path.stat().st_size // 1024} KB)")

    # CSV — UTF-8 met BOM voor correcte weergave in Excel
    csv_path = OUTPUT_DIR / "trials_nl.csv"
    with csv_path.open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=COLUMNS, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)
    print(f"  ✓ CSV:  {csv_path}  ({len(rows)} records, {csv_path.stat().st_size // 1024} KB)")


# ──────────────────────────────────────────────────────────────────────────────
# Main
# ──────────────────────────────────────────────────────────────────────────────

def main() -> None:
    print("═" * 60)
    print("  ClinicalTrials.gov – Nederlandse studies")
    print(f"  Startdatum filter : ≥ {START_FROM}")
    print(f"  Uitvoermap        : {OUTPUT_DIR.resolve()}")
    print("═" * 60)

    # 1. Ophalen ───────────────────────────────────────────────────────────────
    print("\n[1/3] Studies ophalen van ClinicalTrials.gov…")
    raw_studies = fetch_all_nl_studies()
    print(f"\n  ✓ {len(raw_studies)} ruwe studies ontvangen van de API")

    # 2. Verwerken ─────────────────────────────────────────────────────────────
    print("\n[2/3] Studies verwerken en normaliseren…")
    rows:          list[dict] = []
    seen_nct_ids:  set[str]   = set()
    skipped_no_nl: int        = 0
    skipped_dup:   int        = 0

    for study in raw_studies:
        row = parse_study(study)
        if row is None:
            skipped_no_nl += 1
            continue
        if row["nct_id"] in seen_nct_ids:
            skipped_dup += 1
            continue
        seen_nct_ids.add(row["nct_id"])
        rows.append(row)

    print(f"  ✓ {len(rows)} unieke studies verwerkt")
    if skipped_no_nl:
        print(f"  ℹ  {skipped_no_nl} overgeslagen: geen NL-locatie in locatiedata")
    if skipped_dup:
        print(f"  ℹ  {skipped_dup} overgeslagen: duplicaat NCT-ID")

    # Verdeling per indicatiegebied
    dist = Counter(r["indicatiegebied"] for r in rows)
    print("\n  Verdeling indicatiegebieden:")
    for ind, count in sorted(dist.items(), key=lambda x: -x[1]):
        bar = "█" * (count * 30 // max(dist.values()))
        print(f"    {ind:<28} {count:>5}  {bar}")

    # Sponsortype-verdeling
    dist_sponsor = Counter(r["sponsor_type"] for r in rows)
    print("\n  Verdeling sponsortype:")
    for stype, count in sorted(dist_sponsor.items(), key=lambda x: -x[1]):
        print(f"    {stype:<28} {count:>5}")

    # Onbekende instellingen (niet genormaliseerd)
    unknown_facilities: Counter = Counter()
    for r in rows:
        for vestiging in r["nl_vestigingen"].split("; "):
            if vestiging and "Onbekend" in r["nl_instellingen"]:
                unknown_facilities[vestiging] += 1
    if unknown_facilities:
        print(f"\n  ⚠  {len(unknown_facilities)} unieke niet-herkende faciliteiten (top 10):")
        for name, cnt in unknown_facilities.most_common(10):
            print(f"    [{cnt:>3}×]  {name}")
        print("     → Voeg toe aan HOSPITAL_MAP in dit script om ze te normaliseren.")

    # 3. Opslaan ───────────────────────────────────────────────────────────────
    print("\n[3/3] Opslaan…")
    save_output(rows)

    print("\n✓ Klaar!\n")


if __name__ == "__main__":
    main()
