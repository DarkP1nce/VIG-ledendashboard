import { supabase } from "./supabase";
import { companies } from "@/data/companies";

// Supabase kapt per request af op 1000 rijen. Deze helper haalt alle rijen op in batches.
async function fetchAllRows<T>(
  makeQuery: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const BATCH = 1000;
  const all: T[] = [];
  let from = 0;
  while (true) {
    const { data, error } = await makeQuery(from, from + BATCH - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    all.push(...rows);
    if (rows.length < BATCH) break;
    from += BATCH;
  }
  return all;
}

// ──────────────────────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────────────────────

export interface Trial {
  nct_id:             string;
  titel:              string;
  status:             string;
  fase:               string;
  conditie:           string;
  indicatiegebied:    string;
  sponsor:            string;
  sponsor_type:       string;
  interventie:        string;
  start_datum:        string | null;
  einddatum_primair:  string | null;
  eerste_publicatie:  string | null;
  laatste_update:     string | null;
  nl_steden:          string;
  nl_instellingen:    string;
  nl_vestigingen:     string;
  nl_locaties_detail: string;
  aantal_deelnemers:  number | null;
}

export type SponsorType = "Industrie" | "Academisch / Overig" | "Overheid" | string;

export interface TrialFilters {
  indicatiegebied?: string;
  status?:          string;
  sponsor_type?:    string;
  search?:          string;
  page?:            number;
  pageSize?:        number;
}

export interface TrialStats {
  total:         number;
  byIndicatie:   Record<string, number>;
  byStatus:      Record<string, number>;
  bySponsorType: Record<string, number>;
}

export interface PagedTrials {
  data:  Trial[];
  count: number;
}

// Vaste volgorde voor de indicatiegebied-legenda
export const INDICATIE_ORDER = [
  "oncologie",
  "infectieziekten",
  "hart en vaat",
  "neurologie",
  "immunologie",
  "metabolisme",
  "zeldzame ziekten",
  "psychiatrie",
  "longziekten",
  "overig",
] as const;

export type Indicatiegebied = (typeof INDICATIE_ORDER)[number];

// ──────────────────────────────────────────────────────────────────────────────
// Data-ophaalfuncties
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Haal een gepagineerde lijst van studies op met optionele filters.
 * Gesorteerd op startdatum (nieuwste eerst).
 */
export async function getTrials(filters: TrialFilters = {}): Promise<PagedTrials> {
  const { indicatiegebied, status, sponsor_type, search, page = 1, pageSize = 50 } = filters;
  const from = (page - 1) * pageSize;
  const to   = from + pageSize - 1;

  let query = supabase
    .from("trials_nl")
    .select("*", { count: "exact" })
    .order("start_datum", { ascending: false })
    .range(from, to);

  if (indicatiegebied) query = query.eq("indicatiegebied", indicatiegebied);
  if (status)          query = query.eq("status", status);
  if (sponsor_type)    query = query.eq("sponsor_type", sponsor_type);
  if (search) {
    query = query.or(
      `titel.ilike.%${search}%,conditie.ilike.%${search}%,sponsor.ilike.%${search}%,nl_vestigingen.ilike.%${search}%`
    );
  }

  const { data, error, count } = await query;
  if (error) throw new Error(`Supabase fout (getTrials): ${error.message}`);

  return { data: (data ?? []) as Trial[], count: count ?? 0 };
}

/**
 * Haal geaggregeerde statistieken op voor de samenvattingskaartjes.
 * Laadt alleen de drie benodigde kolommen (snel).
 */
export async function getTrialStats(): Promise<TrialStats> {
  const BATCH = 1000;

  // Stap 1: haal exact totaalaantal op (HEAD-request, geen rijen)
  const { count: total, error: countErr } = await supabase
    .from("trials_nl")
    .select("*", { count: "exact", head: true });

  if (countErr) throw new Error(`Supabase fout (getTrialStats count): ${countErr.message}`);

  // Stap 2: haal alle rijen op in parallelle batches van 1000
  const numBatches = Math.ceil((total ?? 0) / BATCH);
  const batches = await Promise.all(
    Array.from({ length: numBatches }, (_, i) =>
      supabase
        .from("trials_nl")
        .select("indicatiegebied, status, sponsor_type")
        .range(i * BATCH, (i + 1) * BATCH - 1)
    )
  );

  const byIndicatie:   Record<string, number> = {};
  const byStatus:      Record<string, number> = {};
  const bySponsorType: Record<string, number> = {};

  for (const { data, error } of batches) {
    if (error) throw new Error(`Supabase fout (getTrialStats batch): ${error.message}`);
    for (const row of (data ?? []) as Pick<Trial, "indicatiegebied" | "status" | "sponsor_type">[]) {
      byIndicatie[row.indicatiegebied] = (byIndicatie[row.indicatiegebied] ?? 0) + 1;
      byStatus[row.status]             = (byStatus[row.status] ?? 0) + 1;
      bySponsorType[row.sponsor_type]  = (bySponsorType[row.sponsor_type] ?? 0) + 1;
    }
  }

  return { total: total ?? 0, byIndicatie, byStatus, bySponsorType };
}

/**
 * Haal één studie op via NCT-ID.
 * Handig voor een toekomstige detailpagina.
 */
export async function getTrialById(nctId: string): Promise<Trial | null> {
  const { data, error } = await supabase
    .from("trials_nl")
    .select("*")
    .eq("nct_id", nctId)
    .maybeSingle();

  if (error) throw new Error(`Supabase fout (getTrialById): ${error.message}`);
  return data as Trial | null;
}

export interface JaarFaseData {
  jaar:      number;
  "Fase 1":  number;
  "Fase 2":  number;
  "Fase 3":  number;
  "Fase 4":  number;
  "N/A":     number;
}

export type IndustrieChartData = Record<string, JaarFaseData[]>;

export interface VigLidJaarData {
  jaarFase:    JaarFaseData[];
  byIndicatie: Record<string, number>;
}

export type VigLidChartData = Record<string, VigLidJaarData>;

function bucketFase(fase: string): keyof Omit<JaarFaseData, "jaar"> {
  if (fase.startsWith("Fase 1") || fase.startsWith("Vroege fase 1")) return "Fase 1";
  if (fase.startsWith("Fase 2")) return "Fase 2";
  if (fase.startsWith("Fase 3")) return "Fase 3";
  if (fase.startsWith("Fase 4")) return "Fase 4";
  return "N/A";
}

/**
 * Industrie-gesponsorde studies per indicatiegebied, jaar en fase (2020–2025).
 * Retourneert alle indicaties in één query zodat de client zonder extra verzoeken
 * kan wisselen tussen indicatiegebieden.
 */
export async function getIndustrieJaarFaseData(): Promise<IndustrieChartData> {
  const rows = await fetchAllRows<{ start_datum: string; fase: string; indicatiegebied: string }>(
    (from, to) => supabase.from("trials_nl")
      .select("start_datum, fase, indicatiegebied")
      .eq("sponsor_type", "Industrie")
      .not("start_datum", "is", null)
      .range(from, to)
  );
  const empty = (): Omit<JaarFaseData, "jaar"> => ({ "Fase 1": 0, "Fase 2": 0, "Fase 3": 0, "Fase 4": 0, "N/A": 0 });

  const result: IndustrieChartData = {};

  for (const ind of INDICATIE_ORDER) {
    const tally: Record<number, Omit<JaarFaseData, "jaar">> = {
      2020: empty(), 2021: empty(), 2022: empty(), 2023: empty(), 2024: empty(), 2025: empty(),
    };
    for (const row of rows) {
      if (row.indicatiegebied !== ind) continue;
      const jaar = parseInt(row.start_datum.slice(0, 4), 10);
      if (!(jaar in tally)) continue;
      tally[jaar][bucketFase(row.fase)]++;
    }
    result[ind] = Object.entries(tally).map(([j, v]) => ({ jaar: Number(j), ...v }));
  }

  return result;
}

/**
 * Studies per VIG-lid, jaar en fase (2020–2025).
 * Eén query: alle industrie-studies met sponsor + datum + fase, daarna client-side
 * gematcht op VIG_SPONSOR_SEARCH zodat we kunnen wisselen zonder extra requests.
 */
export async function getVigLidJaarFaseData(): Promise<VigLidChartData> {
  const rows = await fetchAllRows<{ sponsor: string; start_datum: string; fase: string; indicatiegebied: string }>(
    (from, to) => supabase.from("trials_nl")
      .select("sponsor, start_datum, fase, indicatiegebied")
      .eq("sponsor_type", "Industrie")
      .not("start_datum", "is", null)
      .range(from, to)
  );
  const empty = (): Omit<JaarFaseData, "jaar"> => ({ "Fase 1": 0, "Fase 2": 0, "Fase 3": 0, "Fase 4": 0, "N/A": 0 });
  const result: VigLidChartData = {};

  for (const c of companies) {
    const terms = getVigTerms(c.shortName).map((t) => t.toLowerCase());
    const tally: Record<number, Omit<JaarFaseData, "jaar">> = {
      2020: empty(), 2021: empty(), 2022: empty(), 2023: empty(), 2024: empty(), 2025: empty(),
    };
    const byIndicatie: Record<string, number> = {};

    for (const row of rows) {
      if (!terms.some((t) => row.sponsor.toLowerCase().includes(t))) continue;
      const jaar = parseInt(row.start_datum.slice(0, 4), 10);
      if (jaar in tally) tally[jaar][bucketFase(row.fase)]++;
      if (row.indicatiegebied) {
        byIndicatie[row.indicatiegebied] = (byIndicatie[row.indicatiegebied] ?? 0) + 1;
      }
    }
    result[c.shortName] = {
      jaarFase:    Object.entries(tally).map(([j, v]) => ({ jaar: Number(j), ...v })),
      byIndicatie,
    };
  }

  return result;
}

/**
 * Haal de unieke waarden op voor filterdropdowns.
 */
// Mapping van VIG shortName → één of meer zoektermen in het sponsor-veld (ClinicalTrials.gov)
export const VIG_SPONSOR_SEARCH: Record<string, string[]> = {
  "Johnson & Johnson":        ["Janssen"],
  "Merck & Co.":              ["Merck Sharp"],
  "Eli Lilly":                ["Lilly"],
  "Astellas Pharma":          ["Astellas"],
  "Gilead Sciences":          ["Gilead"],
  "Bristol Myers Squibb":     ["Bristol-Myers"],
  "Swedish Orphan Biovitrum": ["Swedish Orphan", "SOBI"],
  "GSK":                      ["GlaxoSmithKline", "GSK"],
};

function getVigTerms(shortName: string): string[] {
  return VIG_SPONSOR_SEARCH[shortName] ?? [shortName];
}

/**
 * Haalt alle industrie-gesponsorde VIG-studies op en groepeert de NCT-IDs per bedrijf.
 * JS-side geëvalueerd om PostgREST AND+OR-problemen te vermijden.
 * Retourneert ook het totaalaantal voor de statistiekenkaart.
 */
export async function getVigStudyData(): Promise<{
  count:     number;
  byCompany: Record<string, string[]>;
}> {
  let rows: { nct_id: string; sponsor: string; sponsor_type: string }[];
  try {
    rows = await fetchAllRows<{ nct_id: string; sponsor: string; sponsor_type: string }>(
      (from, to) => supabase.from("trials_nl")
        .select("nct_id, sponsor, sponsor_type")
        .range(from, to)
    );
  } catch { return { count: 0, byCompany: {} }; }
  const byCompany: Record<string, string[]> = {};

  for (const row of rows) {
    const lower = row.sponsor?.toLowerCase() ?? "";
    for (const c of companies) {
      const terms = getVigTerms(c.shortName).map((t) => t.toLowerCase());
      if (terms.some((t) => lower.includes(t))) {
        (byCompany[c.shortName] ??= []).push(row.nct_id);
        break;
      }
    }
  }

  const count = Object.values(byCompany).reduce((s, ids) => s + ids.length, 0);
  return { count, byCompany };
}

export async function getFilterOptions(): Promise<{
  statussen:     string[];
  sponsorTypes:  string[];
  fasen:         string[];
  ziekenhuizen:  string[];
}> {
  const rows = await fetchAllRows<Pick<Trial, "status" | "sponsor_type" | "fase" | "nl_vestigingen">>(
    (from, to) => supabase.from("trials_nl")
      .select("status, sponsor_type, fase, nl_vestigingen")
      .range(from, to)
  );

  const statussen    = [...new Set(rows.map((r) => r.status).filter(Boolean))].sort();
  const sponsorTypes = [...new Set(rows.map((r) => r.sponsor_type).filter(Boolean))].sort();
  const fasen        = [...new Set(
    rows.map((r) => r.fase).filter((f) => f && f !== "N/A")
  )].sort();

  const ziekenhuizenSet = new Set<string>();
  for (const row of rows) {
    if (!row.nl_vestigingen) continue;
    for (const inst of row.nl_vestigingen.split(";")) {
      const trimmed = inst.trim();
      if (trimmed && trimmed.toLowerCase() !== "onbekend") ziekenhuizenSet.add(trimmed);
    }
  }
  const ziekenhuizen = [...ziekenhuizenSet].sort();

  return { statussen, sponsorTypes, fasen, ziekenhuizen };
}
