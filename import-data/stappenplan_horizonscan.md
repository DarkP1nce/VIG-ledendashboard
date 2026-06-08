# Stappenplan — Horizonscan Geneesmiddelen in Dashboard

## Wat er klaar is
- ✅ CSV gedownload van horizonscangeneesmiddelen.nl (publicatie juni 2026)
- ✅ Import script gebouwd en getest
- ✅ Vier JSON bestanden gegenereerd
- ✅ Stofnaam normalisatietabel ingebouwd voor koppelingen

---

## De vier JSON bestanden

| Bestand | Inhoud | Supabase tabel |
|---------|--------|----------------|
| horizonscan_middelen.json | Alle 680 middelen volledig | horizonscan_middelen |
| horizonscan_sluiskandidaten.json | 111 sluisrelevante middelen | horizonscan_sluiskandidaten |
| horizonscan_pipeline.json | 43 pipeline records per jaar per domein | horizonscan_pipeline |
| horizonscan_niet_gekoppeld.json | Middelen voor handmatige review | — (alleen ter controle) |

---

## Stap 1 — JSON bestanden in Supabase zetten

Upload de vier JSON bestanden in Claude Code en geef deze prompt:

```
Ik wil vier JSON bestanden importeren in mijn 
Supabase database als nieuwe tabellen.

Maak de volgende tabellen aan en importeer de data:
- horizonscan_middelen         (680 rijen)
- horizonscan_sluiskandidaten  (111 rijen)
- horizonscan_pipeline         (43 rijen)

Gebruik mijn bestaande Supabase connectie.
Bevestig hoeveel rijen per tabel zijn ingevoerd.

Belangrijke velden voor indexering:
- stofnaam (koppelsleutel met andere tabellen)
- domein (voor filtering)
- registratiefase (voor filtering)
- geneesmiddelensluis (voor filtering)
- verwachte_registratie_jaar (voor grafieken)
- publicatiedatum (voor historische vergelijking)
```

---

## Stap 2 — Koppelingen leggen met bestaande tabellen

Dit is de meest waardevolle stap. Geef deze prompt:

```
Maak een view aan in Supabase die de drie datasets 
koppelt op basis van stofnaam (lowercase vergelijking):

VIEW: geneesmiddel_volledig

Koppelt per stofnaam:
1. horizonscan_middelen
   → domein, registratiefase, verwachte_registratie_jaar,
     geneesmiddelensluis, therapeutische_waarde,
     totale_kosten_min, totale_kosten_max,
     patientvolume_max, fabrikant

2. doorlooptijden_indicaties (LEFT JOIN op stofnaam)
   → vergoeding_status, wachttijd_vig_dagen,
     besluit_jaar, datum_publicatie_staatscourant

3. doorlooptijden_lopend (LEFT JOIN op stofnaam)
   → huidige_status, wachttijd_tot_vandaag_dagen,
     boven_benchmark

De view maakt het mogelijk om per middel te zien:
- Waar het nu staat in de Horizonscan
- Of het al in de sluis zit of heeft gezeten
- Of het al vergoed is of nog in behandeling

Gebruik lowercase vergelijking voor stofnamen:
LOWER(h.stofnaam) = LOWER(d.stofnaam)
```

---

## Stap 3 — Overzichtspagina bouwen

Geef deze prompt aan Claude Code:

```
Maak een nieuwe pagina /horizonscan in mijn 
Next.js dashboard.

SECTIE 1 — Vijf KPI kaarten bovenaan:
- Totaal middelen in pipeline
  (bron: horizonscan_middelen, totaal rijen)
- Verwacht EMA goedkeuring in 2026-2027
  (veld: verwachte_registratie_jaar in [2026, 2027])
- Aantal sluiskandidaten
  (veld: geneesmiddelensluis = Sluiskandidaat of
   Opgenomen in de sluis)
- Aantal weesgeneesmiddelen
  (veld: weesgeneesmiddel = true)
- Aantal ATMP's
  (veld: atmp = true)

SECTIE 2 — Drie grafieken naast elkaar (recharts):

Grafiek 1 — Verwachte EMA registraties per jaar
(gestapelde staafgrafiek):
- X-as: verwachte_registratie_jaar (2025-2028)
- Y-as: aantal middelen
- Segmenten: nieuwe_middelen, indicatie_uitbreidingen,
  biosimilars, generiek
- Bron: horizonscan_pipeline

Grafiek 2 — Pipeline per domein
(horizontale staafgrafiek):
- Y-as: domein
- X-as: aantal middelen
- Gesplitst op registratiefase met kleurcodering:
  Klinische studies — blauw
  Registratieaanvraag — oranje
  Positieve CHMP opinie — groen
  Geregistreerd — grijs
- Bron: horizonscan_middelen

Grafiek 3 — Sluisstatus per domein
(gestapelde staafgrafiek):
- X-as: domein
- Y-as: aantal middelen
- Segmenten per sluisstatus met kleurcodering
- Bron: horizonscan_middelen
- Alleen rijen waar geneesmiddelensluis niet null is

SECTIE 3 — Filterbar:
- Domein (dropdown, multiselect)
- Registratiefase (dropdown)
- Sluisstatus (dropdown)
- Bekostigingskader (intramuraal / extramuraal)
- Weesgeneesmiddel (toggle)
- ATMP (toggle)
- Verwacht registratiejaar (slider 2025-2028)

SECTIE 4 — Datatable alle middelen:
Kolommen: stofnaam, merknaam, fabrikant, domein,
registratiefase, verwachte_registratie_jaar,
geneesmiddelensluis, therapeutische_waarde,
weesgeneesmiddel, atmp
Gefilterd op bovenstaande filters
Klikbaar naar detailpagina per middel
Bron: horizonscan_middelen

Bronvermelding onderaan:
Bron: Horizonscan Geneesmiddelen, Zorginstituut Nederland.
Publicatiedatum: juni 2026. Peildatum: 04-06-2026.
De Horizonscan is een momentopname en betreft inschattingen.

Gebruik de bestaande styling van het dashboard.
```

---

## Stap 4 — Detailpagina per middel

Geef deze prompt:

```
Maak een detailpagina /horizonscan/[stofnaam]

Combineer data uit:
- horizonscan_middelen (gefilterd op stofnaam)
- doorlooptijden_indicaties (LEFT JOIN op stofnaam)
- doorlooptijden_lopend (LEFT JOIN op stofnaam)

SECTIE 1 — Header:
Stofnaam, merknaam, fabrikant, domein, ATMP badge,
weesgeneesmiddel badge

SECTIE 2 — Tijdlijn (visueel):
Toon de volledige tijdlijn met beschikbare datums:

[Klinische studie NL] → [EMA aanvraag] → 
[EMA goedkeuring] → [Sluisplaatsing] → 
[ZIN beoordeling] → [VWS besluit]

Markeer welke stappen al doorlopen zijn
en welke nog verwacht worden.
Datums waar beschikbaar, anders verwachte datum
uit Horizonscan.

SECTIE 3 — Vier informatieblokken naast elkaar:

Blok 1 — Registratie:
registratiefase, registratieroute,
verwachte_registratie_str, indieningsdatum_str,
type_traject, bijzonderheid

Blok 2 — Therapeutische waarde:
therapeutische_waarde, onderbouwing (ingeklapt),
huidige_behandelopties

Blok 3 — Financieel:
totale_kosten_str, kosten_str (per patiënt),
patientvolume_str, geneesmiddelensluis,
voorlopige_rekenwaarden badge indien van toepassing

Blok 4 — Vergoedingsstatus (uit doorlooptijden):
vergoeding_status (indien beschikbaar),
wachttijd_vig_dagen, huidige_status (indien lopend),
wachttijd_tot_vandaag_dagen, boven_benchmark

SECTIE 4 — Lopende Nederlandse studies:
Haal op uit tabel clinical_trials waar
LOWER(sponsor) LIKE LOWER(fabrikant)
OF interventie LIKE stofnaam
Toon: titel, fase, status, nl_ziekenhuizen,
start_datum

SECTIE 5 — Vergelijkbare middelen:
Andere middelen in hetzelfde domein met
vergelijkbare registratiefase
```

---

## Stap 5 — Koppeling aan bedrijfspagina

Geef deze prompt:

```
Voeg op de bestaande bedrijfspagina een nieuw blok 
toe: Pipeline Nederland

Toon voor het geselecteerde bedrijf op basis van 
fabrikant naam:

Drie KPI kaarten:
- Middelen in pipeline (horizonscan_middelen)
- Sluiskandidaten (geneesmiddelensluis = kandidaat)
- Verwacht in 2026-2027

Tabel van pipeline middelen:
stofnaam, domein, registratiefase,
verwachte_registratie_jaar, geneesmiddelensluis,
totale_kosten_str
Klikbaar naar detailpagina /horizonscan/[stofnaam]

Schrijf een normalisatiefunctie voor bedrijfsnamen
zodat varianten aan elkaar gekoppeld worden.
Bron: horizonscan_middelen gefilterd op fabrikant.
```

---

## Stap 6 — Synoniem koppeling ClinicalTrials (later)

Dit is ronde 2 van de synoniem mapping — doe dit nadat 
de basisimplementatie werkt.

```
Bouw een koppelfunctie die middelen uit 
horizonscan_middelen koppelt aan studies in 
clinical_trials op basis van:

1. Exacte stofnaam match (lowercase)
2. Merknaam match
3. Fuzzy match met drempel 90%

Sla de koppeling op als aparte tabel:
horizonscan_clinical_trials_koppeling
- horizonscan_stofnaam
- clinical_trial_nct_id
- match_type (exact/merknaam/fuzzy)
- match_score

Gebruik de STOFNAAM_NORMALISATIE tabel uit 
import_horizonscan.py als basis.
```

---

## Stap 7 — Historische scans bewaren (halverwege 2026)

Wanneer de volgende Horizonscan verschijnt (december 2026):

```
Voeg een publicatiedatum kolom toe aan 
horizonscan_middelen zodat meerdere scans 
naast elkaar kunnen bestaan.

Download de nieuwe CSV en voer het script opnieuw uit:
python import_horizonscan.py --input horizonscan_dec2026.csv

Importeer met UPSERT op basis van id + publicatiedatum
zodat historische data bewaard blijft.

Voeg een vergelijkingsgrafiek toe aan de 
overzichtspagina: pipeline groei over tijd
(juni 2026 vs december 2026).
```

---

## Volgorde en tijdsinschatting

| Stap | Wat | Tijd |
|------|-----|------|
| 1 | Supabase import | 15 min |
| 2 | Koppelingen via SQL view | 30 min |
| 3 | Overzichtspagina | 1-2 uur |
| 4 | Detailpagina | 1 uur |
| 5 | Bedrijfspagina uitbreiding | 30 min |
| 6 | ClinicalTrials koppeling | 1 uur |
| 7 | Historische scans | Bij volgende publicatie |

---

## Belangrijke aandachtspunten

**Stofnaam koppeling is case-sensitive**
Gebruik altijd LOWER() bij SQL joins en 
str.lower() in Python.

**Horizonscan is een momentopname**
Vermeld altijd de publicatiedatum bij grafieken.
Data veroudert binnen 6 maanden.

**Financiële data is indicatief**
Veel kostenwaarden zijn ranges of voorlopige 
rekenwaarden. Toon altijd de bronvermelding
en de disclaimer bij financiële velden.

**Fabrikant vs marktvergunninghouder**
In de Horizonscan staat Fabrikant,
in de doorlooptijden staat Marktvergunninghouder.
Dit kunnen verschillende namen zijn voor 
hetzelfde bedrijf. De normalisatiefunctie 
voor bedrijfsnamen is essentieel.
