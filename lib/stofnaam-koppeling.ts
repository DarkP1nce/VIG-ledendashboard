import { supabase } from "./supabase";
import type { Trial } from "./trials";
import type { IndicatieRow, LopendRow } from "./doorlooptijden-types";

// ── Types ──────────────────────────────────────────────────────────────────────

export interface StofnaamKoppeling {
  inn_naam:       string;
  merknamen:      string[];
  ontwikkelcodes: string[];
  synoniemen:     string[];
  fabrikant:      string | null;
  chembl_id:      string | null;
  domein:         string | null;
  created_at:     string;
  updated_at:     string;
}

export type MatchType = "exact_inn" | "merknaam" | "ontwikkelcode" | "synoniem";

export type TrialMetMatch = Trial & { match_type: MatchType };

export interface VergoedingsData {
  indicaties: IndicatieRow[];
  lopend:     LopendRow[];
}

// ── Koppeling ophalen ─────────────────────────────────────────────────────────

export async function getKoppeling(stofnaam: string): Promise<StofnaamKoppeling | null> {
  const { data, error } = await supabase
    .from("stofnaam_koppeltabel")
    .select("*")
    .eq("inn_naam", stofnaam.toLowerCase())
    .single();

  if (error || !data) return null;
  return data as StofnaamKoppeling;
}

// ── Klinische studies zoeken (met match type) ─────────────────────────────────

const TRIAL_SELECT =
  "nct_id, titel, status, fase, conditie, indicatiegebied, sponsor, sponsor_type, " +
  "interventie, start_datum, einddatum_primair, nl_steden, nl_instellingen, nl_vestigingen, aantal_deelnemers";

export async function zoekStudiesVoorStof(
  stofnaam: string,
  koppeling: StofnaamKoppeling | null,
): Promise<TrialMetMatch[]> {
  const innLower     = stofnaam.toLowerCase();
  const merknamen    = (koppeling?.merknamen    ?? []).map((m) => m.toLowerCase()).filter(Boolean);
  const codes        = (koppeling?.ontwikkelcodes ?? []).map((c) => c.toLowerCase()).filter(Boolean);
  const synoniemen   = (koppeling?.synoniemen   ?? []).map((s) => s.toLowerCase()).filter(Boolean);

  // Alle zoektermen samenvoegen (uniek, min 2 tekens) — fabrikant NIET meer hierin
  const allTerms = [innLower, ...merknamen, ...codes, ...synoniemen]
    .filter((t, i, arr) => t.length > 1 && arr.indexOf(t) === i);

  if (allTerms.length === 0) return [];

  const orFilter = allTerms
    .map((t) => `interventie.ilike.%${t}%,titel.ilike.%${t}%`)
    .join(",");

  const { data, error } = await supabase
    .from("trials_nl")
    .select(TRIAL_SELECT)
    .or(orFilter)
    .order("start_datum", { ascending: false })
    .limit(25);

  if (error || !data) return [];

  // ── Bepaal match_type per trial via post-processing ──
  return (data as unknown as Trial[]).map((trial) => {
    const inInterventie = (trial.interventie ?? "").toLowerCase();
    const inTitel       = (trial.titel       ?? "").toLowerCase();

    const hits = (term: string) =>
      inInterventie.includes(term) || inTitel.includes(term);

    let match_type: MatchType = "synoniem"; // laagste prioriteit als fallback

    if (hits(innLower)) {
      match_type = "exact_inn";
    } else if (merknamen.some(hits)) {
      match_type = "merknaam";
    } else if (codes.some(hits)) {
      match_type = "ontwikkelcode";
    } else if (synoniemen.some(hits)) {
      match_type = "synoniem";
    }

    return { ...trial, match_type };
  });
}

// ── Studies van dezelfde fabrikant (aparte sectie) ────────────────────────────

export async function zoekStudiesVanFabrikant(
  fabrikant: string,
  excludeNctIds: string[],
): Promise<Trial[]> {
  let query = supabase
    .from("trials_nl")
    .select("nct_id, titel, status, fase, indicatiegebied, sponsor, start_datum, nl_instellingen")
    .ilike("sponsor", `%${fabrikant}%`)
    .order("start_datum", { ascending: false })
    .limit(excludeNctIds.length + 5); // haal iets extra op om exclude te compenseren

  const { data, error } = await query;
  if (error || !data) return [];

  // Filter al gevonden studies eruit en beperk tot max 5
  return (data as unknown as Trial[])
    .filter((t) => !excludeNctIds.includes(t.nct_id))
    .slice(0, 5);
}

// ── Vergoedingsdata ophalen uit doorlooptijden tabellen ───────────────────────

export async function getVergoedingsData(stofnaam: string): Promise<VergoedingsData> {
  const [indicatiesRes, lopendRes] = await Promise.all([
    supabase
      .from("doorlooptijden_indicaties")
      .select(
        "id, stofnaam, merknaam, marktvergunninghouder, categorie, indicatiegebied, " +
        "indicatie_verkort, vergoeding_status, datum_eu_handelsvergunning, " +
        "datum_sluisplaatsing, datum_pakketadvies, datum_publicatie_staatscourant, " +
        "wachttijd_vig_dagen, besluit_jaar"
      )
      .ilike("stofnaam", stofnaam)
      .order("besluit_jaar", { ascending: false }),

    supabase
      .from("doorlooptijden_lopend")
      .select(
        "id, stofnaam, merknaam, marktvergunninghouder, categorie, indicatiegebied, " +
        "indicatie_verkort, huidige_status, datum_eu_handelsvergunning, " +
        "datum_sluisplaatsing, wachttijd_tot_vandaag_dagen, boven_benchmark, peildatum"
      )
      .ilike("stofnaam", stofnaam),
  ]);

  return {
    indicaties: (indicatiesRes.data ?? []) as unknown as IndicatieRow[],
    lopend:     (lopendRes.data ?? []) as unknown as LopendRow[],
  };
}
