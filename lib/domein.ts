import { supabase } from "./supabase";
import type { HorizonscanMiddel } from "./horizonscan";
import type { Trial } from "./trials";
import type { IndicatieRow, LopendRow, TrendRow } from "./doorlooptijden-types";

// ── 8 Horizonscan-aligned domains ─────────────────────────────────────────────

export const DOMEINEN: Record<string, string> = {
  "oncologie":                       "Oncologie",
  "hematologie":                     "Hematologie",
  "chronische-immuunziekten":        "Chronische immuunziekten",
  "neurologische-aandoeningen":      "Neurologische aandoeningen",
  "cardiovasculaire-aandoeningen":   "Cardiovasculaire aandoeningen",
  "stofwisseling-en-endocrinologie": "Stofwisseling en endocrinologie",
  "infectieziekten":                 "Infectieziekten",
  "longziekten-algemeen":            "Longziekten algemeen",
};

// ── Centrale mapping: display naam → exacte DB-waarde per databron ────────────
//
// Spiegelt de Supabase-tabel `domein_indicatie_mapping`:
//   horizonscan_domein | doorlooptijden_indicatiegebied | clinical_trials_indicatiegebied

const DOMEIN_HORIZONSCAN: Record<string, string> = {
  "Oncologie":                     "Oncologie",
  "Hematologie":                   "Hematologie",
  "Chronische immuunziekten":      "Immunologie",
  "Neurologische aandoeningen":    "Neurologie",
  "Cardiovasculaire aandoeningen": "Cardiologie",
  "Stofwisseling en endocrinologie": "Endocrinologie / Metabolisme",
  "Infectieziekten":               "Infectieziekten",
  "Longziekten algemeen":          "Respiratoire Ziekten",
};

export const DOMEIN_DOORLOOPTIJDEN_INDICATIE: Record<string, string> = {
  "Oncologie":                     "Oncologie",
  "Hematologie":                   "Hematologie",
  "Chronische immuunziekten":      "Immuunziekten",
  "Neurologische aandoeningen":    "Neurologische aandoeningen",
  "Cardiovasculaire aandoeningen": "Hart- en vaatziekten",
  "Stofwisseling en endocrinologie": "Stofwisselingsziekten",
  "Infectieziekten":               "Infectieziekten",
  "Longziekten algemeen":          "Longziekten",
};

export const DOMEIN_TRIALS_INDICATIE: Record<string, string> = {
  "Oncologie":                     "oncologie",
  "Hematologie":                   "hematologie",
  "Chronische immuunziekten":      "immunologie_reumatologie",
  "Neurologische aandoeningen":    "neurologie",
  "Cardiovasculaire aandoeningen": "hart_en_vaat",
  "Stofwisseling en endocrinologie": "metabolisme_endocrinologie",
  "Infectieziekten":               "infectieziekten",
  "Longziekten algemeen":          "longziekten",
};

// ── Backward-compat (voor stofnaam-detailpagina's via ilike) ──────────────────

const DOMEIN_DB_ZOEKTERM: Record<string, string> = {
  "Chronische immuunziekten":        "Immunologie",
  "Neurologische aandoeningen":      "Neurologie",
  "Cardiovasculaire aandoeningen":   "Cardiologie",
  "Stofwisseling en endocrinologie": "Endocrinologie",
  "Longziekten algemeen":            "Respiratoir",
  "Endocrinologie / Metabolisme":    "Endocrinologie",
  "Respiratoire Ziekten":            "Respiratoir",
};

export const HORIZONSCAN_DOMEIN_SLUG: Record<string, string> = {
  "Oncologie":                    "oncologie",
  "Hematologie":                  "hematologie",
  "Immunologie":                  "chronische-immuunziekten",
  "Neurologie":                   "neurologische-aandoeningen",
  "Cardiologie":                  "cardiovasculaire-aandoeningen",
  "Endocrinologie / Metabolisme": "stofwisseling-en-endocrinologie",
  "Infectieziekten":              "infectieziekten",
  "Respiratoire Ziekten":         "longziekten-algemeen",
};

export function domeinZoekterm(domein: string): string {
  if (DOMEIN_DB_ZOEKTERM[domein]) return DOMEIN_DB_ZOEKTERM[domein];
  return domein.split(" / ")[0].trim();
}

export function domeinToSlug(domein: string): string {
  if (HORIZONSCAN_DOMEIN_SLUG[domein]) return HORIZONSCAN_DOMEIN_SLUG[domein];
  const first = domein.split(" / ")[0].trim();
  if (HORIZONSCAN_DOMEIN_SLUG[first]) return HORIZONSCAN_DOMEIN_SLUG[first];
  return domein.toLowerCase().replace(/ \/ /g, "-").replace(/ /g, "-");
}

// ── Data-ophaalfuncties ────────────────────────────────────────────────────────

export async function getHorizonscanVoorDomein(domein: string): Promise<HorizonscanMiddel[]> {
  const dbDomein = DOMEIN_HORIZONSCAN[domein] ?? domein;
  const { data, error } = await supabase
    .from("horizonscan_middelen")
    .select(
      "stofnaam, merknaam, fabrikant, domein, registratiefase, verwachte_registratie_jaar, " +
      "geneesmiddelensluis, weesgeneesmiddel, atmp, reden_van_opname, uitgebreide_indicatie, " +
      "totale_kosten_str, patientvolume_max"
    )
    .eq("domein", dbDomein)
    .order("verwachte_registratie_jaar", { ascending: true, nullsFirst: false });

  if (error) return [];
  return (data ?? []) as unknown as HorizonscanMiddel[];
}

export interface StudieAnalytics {
  sponsor:           string;
  sponsor_type:      string | null;
  start_datum:       string | null;
  nl_instellingen:   string | null;
  nl_steden:         string | null;
  aantal_deelnemers: number | null;
  fase:              string | null;
}

// Alle records, alleen analytics-velden (geen limiet).
export async function getStudiesAnalyticsVoorDomein(domein: string): Promise<StudieAnalytics[]> {
  const indicatie = DOMEIN_TRIALS_INDICATIE[domein] ?? domein.toLowerCase();
  const { data, error } = await supabase
    .from("trials_nl")
    .select("sponsor, sponsor_type, start_datum, nl_instellingen, nl_steden, aantal_deelnemers, fase")
    .eq("indicatiegebied", indicatie)
    .limit(9999);
  if (error) return [];
  return (data ?? []) as StudieAnalytics[];
}

// Geeft de eerste 100 studies terug; gebruik getStudiesCountVoorDomein voor het totaal.
export async function getStudiesVoorDomein(domein: string): Promise<Trial[]> {
  const indicatie = DOMEIN_TRIALS_INDICATIE[domein] ?? domein.toLowerCase();
  const { data, error } = await supabase
    .from("trials_nl")
    .select(
      "nct_id, titel, status, fase, conditie, indicatiegebied, sponsor, sponsor_type, " +
      "interventie, start_datum, einddatum_primair, eerste_publicatie, laatste_update, " +
      "nl_steden, nl_instellingen, nl_vestigingen, nl_locaties_detail, aantal_deelnemers"
    )
    .eq("indicatiegebied", indicatie)
    .order("start_datum", { ascending: false })
    .limit(100);

  if (error) return [];
  return (data ?? []) as unknown as Trial[];
}

// Exacte telling via HEAD-request (geen data-overdracht).
export async function getStudiesCountVoorDomein(domein: string): Promise<number> {
  const indicatie = DOMEIN_TRIALS_INDICATIE[domein] ?? domein.toLowerCase();
  const { count } = await supabase
    .from("trials_nl")
    .select("*", { count: "exact", head: true })
    .eq("indicatiegebied", indicatie);
  return count ?? 0;
}

export async function getVergoedingVoorDomein(
  domein: string,
): Promise<{ indicaties: IndicatieRow[]; lopend: LopendRow[] }> {
  const indicatie = DOMEIN_DOORLOOPTIJDEN_INDICATIE[domein] ?? domein;

  const [indicatiesRes, lopendRes] = await Promise.all([
    supabase
      .from("doorlooptijden_indicaties")
      .select(
        "id, stofnaam, merknaam, marktvergunninghouder, categorie, route, indicatiegebied, " +
        "indicatie_verkort, indicatie_volledig, vergoeding_status, einddatum_arrangement, " +
        "uitgesloten_criterium, datum_chmp_opinie, datum_eu_handelsvergunning, " +
        "datum_sluisplaatsing, datum_dossier_compleet, datum_uitvoeringstoets, " +
        "datum_pakketadvies, datum_publicatie_staatscourant, wachttijd_vig_dagen, " +
        "doorlooptijd_indiening_dagen, doorlooptijd_beoordeling_dagen, " +
        "doorlooptijd_onderhandeling_dagen, doorlooptijd_totaal_dagen, besluit_jaar"
      )
      .eq("indicatiegebied", indicatie)
      .order("besluit_jaar", { ascending: false }),

    supabase
      .from("doorlooptijden_lopend")
      .select(
        "id, stofnaam, merknaam, marktvergunninghouder, categorie, indicatiegebied, " +
        "indicatie_verkort, huidige_status, datum_eu_handelsvergunning, " +
        "datum_sluisplaatsing, datum_dossier_compleet, datum_pakketadvies, " +
        "wachttijd_tot_vandaag_dagen, wachttijd_in_sluis_dagen, wachttijd_bij_zin_dagen, " +
        "wachttijd_bij_vws_dagen, benchmark_indicatiegebied_dagen, boven_benchmark, " +
        "verschil_met_benchmark_dagen, peildatum"
      )
      .eq("indicatiegebied", indicatie),
  ]);

  return {
    indicaties: (indicatiesRes.data ?? []) as unknown as IndicatieRow[],
    lopend:     (lopendRes.data ?? []) as unknown as LopendRow[],
  };
}

export async function getDoorlooptijdenKpiVoorDomein(domein: string): Promise<TrendRow | null> {
  const indicatie = DOMEIN_DOORLOOPTIJDEN_INDICATIE[domein] ?? domein;
  const { data, error } = await supabase
    .from("doorlooptijden_trends")
    .select("*")
    .eq("indicatiegebied", indicatie)
    .order("besluit_jaar", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  return data as unknown as TrendRow;
}
