import { supabase } from "./supabase";
import { normaliseerMerknaam } from "./doorlooptijden-normalisatie";

// ── Types ──────────────────────────────────────────────────────────────────────

export interface HorizonscanStats {
  totaal:             number;
  verwacht_2026_2027: number;
  sluiskandidaten:    number;
  weesgeneesmiddelen: number;
  atmps:              number;
}

export interface PipelineJaarRij {
  jaar:                    number;
  nieuwe_middelen:         number;
  indicatie_uitbreidingen: number;
  biosimilars:             number;
  generiek:                number;
}

export type DomeinFaseRij  = { domein: string } & { [fase: string]: string | number };
export type DomeinSluisRij = { domein: string } & { [status: string]: string | number };

export interface HorizonscanMiddel {
  stofnaam:                   string;
  merknaam:                   string | null;
  fabrikant:                  string | null;
  domein:                     string | null;
  registratiefase:            string | null;
  verwachte_registratie_jaar: number | null;
  geneesmiddelensluis:        string | null;
  therapeutische_waarde:      string | null;
  weesgeneesmiddel:           boolean | null;
  atmp:                       boolean | null;
  bekostigingskader:          string | null;
  uitgebreide_indicatie:      string | null;
  reden_van_opname:           string | null;
  totale_kosten_str:          string | null;
  patientvolume_str:          string | null;
  patientvolume_max:          number | null;
}

export interface HorizonscanIndicatie {
  uitgebreide_indicatie: string | null;
  reden_van_opname:      string | null;
  bekostigingskader:     string | null;
  therapeutische_waarde: string | null;
  totale_kosten_str:     string | null;
  patientvolume_str:     string | null;
  patientvolume_max:     number | null;
}

export interface HorizonscanGroep {
  stofnaam:                   string;
  merknaam:                   string | null;
  fabrikant:                  string | null;   // primaire fabrikant (URL routing)
  fabrikanten:                string[];        // alle fabrikanten in groep
  domein:                     string | null;
  registratiefase:            string | null;
  verwachte_registratie_jaar: number | null;
  geneesmiddelensluis:        string | null;
  therapeutische_waarde:      string | null;
  weesgeneesmiddel:           boolean | null;
  atmp:                       boolean | null;
  indicaties:                 HorizonscanIndicatie[];
}

export interface HorizonscanPageData {
  stats:           HorizonscanStats;
  domeinFaseData:  DomeinFaseRij[];
  domeinSluisData: DomeinSluisRij[];
  alleGroepen:     HorizonscanGroep[];
}

// ── Kleurconstanten (geëxporteerd voor chart-componenten) ──────────────────────

export const FASE_VOLGORDE = [
  "Klinische studies",
  "Registratieaanvraag in behandeling",
  "Positieve CHMP opinie",
  "Geregistreerd",
  "Overig",
] as const;

export type Fase = (typeof FASE_VOLGORDE)[number];

export const FASE_KLEUREN: Record<string, string> = {
  "Klinische studies":                  "#9BC2D2",
  "Registratieaanvraag in behandeling": "#E8683C",
  "Positieve CHMP opinie":              "#1B5D4C",
  "Geregistreerd":                      "#BEBEBE",
  "Overig":                             "#C5BA7A",
};

export const SLUIS_VOLGORDE = [
  "Sluiskandidaat",
  "Opgenomen in de sluis",
  "Uit de sluis",
  "Afgewezen",
] as const;

export const SLUIS_KLEUREN: Record<string, string> = {
  "Sluiskandidaat":        "#E8683C",
  "Opgenomen in de sluis": "#003087",
  "Uit de sluis":          "#1B5D4C",
  "Afgewezen":             "#7A1D4A",
};

// ── Gecombineerde fetch — één DB-call voor alles op de horizonscanpagina ───────

const FASE_SET  = new Set<string>(FASE_VOLGORDE.slice(0, 4));
const SLUIS_SET = new Set<string>(SLUIS_VOLGORDE);

export async function getHorizonscanPageData(): Promise<HorizonscanPageData> {
  const { data, error } = await supabase
    .from("horizonscan_middelen")
    .select(
      "stofnaam, merknaam, fabrikant, domein, registratiefase, verwachte_registratie_jaar, " +
      "geneesmiddelensluis, therapeutische_waarde, weesgeneesmiddel, atmp, bekostigingskader, " +
      "uitgebreide_indicatie, reden_van_opname, totale_kosten_str, patientvolume_str, patientvolume_max"
    )
    .order("stofnaam");

  if (error) throw new Error(error.message);

  const rows = (data ?? []) as unknown as HorizonscanMiddel[];

  // ── KPI-statistieken uit rijen berekenen ──
  let verwacht_2026_2027 = 0;
  let sluiskandidaten    = 0;
  let weesgeneesmiddelen = 0;
  let atmps              = 0;

  const faseTally:  Record<string, Record<string, number>> = {};
  const sluisTally: Record<string, Record<string, number>> = {};

  for (const row of rows) {
    const jaar  = row.verwachte_registratie_jaar;
    const sluis = row.geneesmiddelensluis;

    if (jaar === 2026 || jaar === 2027) verwacht_2026_2027++;
    if (sluis === "Sluiskandidaat" || sluis === "Opgenomen in de sluis") sluiskandidaten++;
    if (row.weesgeneesmiddel === true) weesgeneesmiddelen++;
    if (row.atmp === true) atmps++;

    // Grafiek 2 — fase per domein
    const domein = row.domein ?? "Onbekend";
    const fase   = FASE_SET.has(row.registratiefase ?? "") ? (row.registratiefase as string) : "Overig";
    if (!faseTally[domein]) faseTally[domein] = {};
    faseTally[domein][fase] = (faseTally[domein][fase] ?? 0) + 1;

    // Grafiek 3 — sluis per domein
    if (sluis && SLUIS_SET.has(sluis)) {
      if (!sluisTally[domein]) sluisTally[domein] = {};
      sluisTally[domein][sluis] = (sluisTally[domein][sluis] ?? 0) + 1;
    }
  }

  const stats: HorizonscanStats = {
    totaal: rows.length,
    verwacht_2026_2027,
    sluiskandidaten,
    weesgeneesmiddelen,
    atmps,
  };

  const domeinFaseData: DomeinFaseRij[] = Object.entries(faseTally)
    .map(([domein, counts]) => {
      const total = Object.values(counts).reduce((s, n) => s + n, 0);
      const rij: Record<string, string | number> = { domein };
      for (const f of FASE_VOLGORDE) rij[f] = counts[f] ?? 0;
      return { rij, total };
    })
    .sort((a, b) => b.total - a.total)
    .map(({ rij }) => rij) as DomeinFaseRij[];

  const domeinSluisData: DomeinSluisRij[] = Object.entries(sluisTally)
    .map(([domein, counts]) => {
      const total = Object.values(counts).reduce((s, n) => s + n, 0);
      const rij: Record<string, string | number> = { domein };
      for (const s of SLUIS_VOLGORDE) rij[s] = counts[s] ?? 0;
      return { rij, total };
    })
    .sort((a, b) => b.total - a.total)
    .map(({ rij }) => rij) as DomeinSluisRij[];

  // ── Groepeer op stofnaam + merknaam; fallback op fabrikant bij null merknaam ──
  const groepenMap = new Map<string, HorizonscanGroep>();
  for (const row of rows) {
    const normMerk = normaliseerMerknaam(row.merknaam);
    const key = normMerk
      ? `${row.stofnaam.toLowerCase()}::${normMerk}`
      : `${row.stofnaam.toLowerCase()}::fab:${row.fabrikant ?? ""}`;
    if (!groepenMap.has(key)) {
      groepenMap.set(key, {
        stofnaam:                   row.stofnaam,
        merknaam:                   normMerk,
        fabrikant:                  row.fabrikant,
        fabrikanten:                [],
        domein:                     row.domein,
        registratiefase:            row.registratiefase,
        verwachte_registratie_jaar: row.verwachte_registratie_jaar,
        geneesmiddelensluis:        row.geneesmiddelensluis,
        therapeutische_waarde:      row.therapeutische_waarde,
        weesgeneesmiddel:           row.weesgeneesmiddel,
        atmp:                       row.atmp,
        indicaties:                 [],
      });
    }
    const g = groepenMap.get(key)!;
    if (row.fabrikant && !g.fabrikanten.includes(row.fabrikant)) {
      g.fabrikanten.push(row.fabrikant);
    }
    g.indicaties.push({
      uitgebreide_indicatie: row.uitgebreide_indicatie,
      reden_van_opname:      row.reden_van_opname,
      bekostigingskader:     row.bekostigingskader,
      therapeutische_waarde: row.therapeutische_waarde,
      totale_kosten_str:     row.totale_kosten_str,
      patientvolume_str:     row.patientvolume_str,
      patientvolume_max:     row.patientvolume_max ?? null,
    });
  }
  const alleGroepen = Array.from(groepenMap.values());

  return { stats, domeinFaseData, domeinSluisData, alleGroepen };
}

// ── Enkelvoudige stofnaam ophalen voor detailpagina ───────────────────────────

export async function getHorizonscanGroep(
  stofnaam: string,
  fabrikant?: string,
): Promise<HorizonscanGroep | null> {
  let req = supabase
    .from("horizonscan_middelen")
    .select(
      "stofnaam, merknaam, fabrikant, domein, registratiefase, verwachte_registratie_jaar, " +
      "geneesmiddelensluis, therapeutische_waarde, weesgeneesmiddel, atmp, bekostigingskader, " +
      "uitgebreide_indicatie, reden_van_opname, totale_kosten_str, patientvolume_str, patientvolume_max"
    )
    .ilike("stofnaam", stofnaam);

  if (fabrikant) req = req.ilike("fabrikant", fabrikant);

  const { data, error } = await req;

  if (error || !data || data.length === 0) return null;

  const rows = data as unknown as HorizonscanMiddel[];
  const first = rows[0];

  const groep: HorizonscanGroep = {
    stofnaam:                   first.stofnaam,
    merknaam:                   first.merknaam,
    fabrikant:                  first.fabrikant,
    fabrikanten:                [...new Set(rows.map((r) => r.fabrikant).filter(Boolean) as string[])],
    domein:                     first.domein,
    registratiefase:            first.registratiefase,
    verwachte_registratie_jaar: first.verwachte_registratie_jaar,
    geneesmiddelensluis:        first.geneesmiddelensluis,
    therapeutische_waarde:      first.therapeutische_waarde,
    weesgeneesmiddel:           first.weesgeneesmiddel,
    atmp:                       first.atmp,
    indicaties:                 rows.map((r) => ({
      uitgebreide_indicatie: r.uitgebreide_indicatie,
      reden_van_opname:      r.reden_van_opname,
      bekostigingskader:     r.bekostigingskader,
      therapeutische_waarde: r.therapeutische_waarde,
      totale_kosten_str:     r.totale_kosten_str,
      patientvolume_str:     r.patientvolume_str,
      patientvolume_max:     r.patientvolume_max ?? null,
    })),
  };

  return groep;
}

// ── Grafiek 1 — Pipeline per jaar (aparte tabel) ───────────────────────────────

export async function getPipelineJaarData(): Promise<PipelineJaarRij[]> {
  const { data, error } = await supabase
    .from("horizonscan_pipeline")
    .select("jaar, nieuwe_middelen, indicatie_uitbreidingen, biosimilars, generiek")
    .gte("jaar", 2025)
    .lte("jaar", 2028)
    .order("jaar");

  if (error) throw new Error(error.message);

  const byYear: Record<number, PipelineJaarRij> = {};
  for (const r of (data ?? []) as PipelineJaarRij[]) {
    const y = r.jaar;
    if (!byYear[y]) {
      byYear[y] = { jaar: y, nieuwe_middelen: 0, indicatie_uitbreidingen: 0, biosimilars: 0, generiek: 0 };
    }
    byYear[y].nieuwe_middelen         += Number(r.nieuwe_middelen)         || 0;
    byYear[y].indicatie_uitbreidingen += Number(r.indicatie_uitbreidingen) || 0;
    byYear[y].biosimilars             += Number(r.biosimilars)             || 0;
    byYear[y].generiek                += Number(r.generiek)                || 0;
  }
  return Object.values(byYear).sort((a, b) => a.jaar - b.jaar);
}

// ── Snapshots ─────────────────────────────────────────────────────────────────
//
// SQL om de tabel aan te maken in Supabase:
//
//   CREATE TABLE horizonscan_snapshots (
//     id                    SERIAL PRIMARY KEY,
//     snapshot_datum        DATE    NOT NULL DEFAULT CURRENT_DATE,
//     domein                TEXT,           -- NULL = totaalrij
//     sluiskandidaten_count INTEGER NOT NULL DEFAULT 0,
//     opgenomen_count       INTEGER NOT NULL DEFAULT 0,
//     uit_sluis_count       INTEGER NOT NULL DEFAULT 0,
//     afgewezen_count       INTEGER NOT NULL DEFAULT 0,
//     verwacht_2jaar_count  INTEGER NOT NULL DEFAULT 0,
//     patientvolume_totaal  NUMERIC
//   );
//
// CRON: Koppel insertHorizonscanSnapshot() aan een Supabase Edge Function cron
// of een API-route die getriggerd wordt na elke nieuwe Horizonscan-publicatie
// van Zorginstituut Nederland (doorgaans elk half jaar).

export interface HorizonscanSnapshotRij {
  snapshot_datum:        string;
  domein:                string | null;
  sluiskandidaten_count: number;
  opgenomen_count:       number;
  uit_sluis_count:       number;
  afgewezen_count:       number;
  verwacht_2jaar_count:  number;
  patientvolume_totaal:  number | null;
}

const VERWACHT_2JAAR_FASEN = new Set(["Positieve CHMP opinie", "Geregistreerd"]);

export async function insertHorizonscanSnapshot(): Promise<void> {
  const { alleGroepen } = await getHorizonscanPageData();
  const datum = new Date().toISOString().split("T")[0];

  const tally: Record<string, {
    kandidaat: number; opgenomen: number; uitSluis: number;
    afgewezen: number; verwacht2j: number; volume: number;
  }> = {};

  for (const g of alleGroepen) {
    const domein = g.domein ?? "Onbekend";
    if (!tally[domein]) tally[domein] = { kandidaat: 0, opgenomen: 0, uitSluis: 0, afgewezen: 0, verwacht2j: 0, volume: 0 };

    if (g.geneesmiddelensluis === "Sluiskandidaat")        tally[domein].kandidaat++;
    if (g.geneesmiddelensluis === "Opgenomen in de sluis") tally[domein].opgenomen++;
    if (g.geneesmiddelensluis === "Uit de sluis")          tally[domein].uitSluis++;
    if (g.geneesmiddelensluis === "Afgewezen")             tally[domein].afgewezen++;

    if (
      VERWACHT_2JAAR_FASEN.has(g.registratiefase ?? "") &&
      (g.verwachte_registratie_jaar === 2026 || g.verwachte_registratie_jaar === 2027)
    ) tally[domein].verwacht2j++;

    for (const ind of g.indicaties) {
      if (ind.patientvolume_max != null) tally[domein].volume += ind.patientvolume_max;
    }
  }

  const domeinRijen: HorizonscanSnapshotRij[] = Object.entries(tally).map(([domein, c]) => ({
    snapshot_datum:        datum,
    domein,
    sluiskandidaten_count: c.kandidaat,
    opgenomen_count:       c.opgenomen,
    uit_sluis_count:       c.uitSluis,
    afgewezen_count:       c.afgewezen,
    verwacht_2jaar_count:  c.verwacht2j,
    patientvolume_totaal:  c.volume || null,
  }));

  // Totaalrij (domein = null)
  const totaal: HorizonscanSnapshotRij = {
    snapshot_datum:        datum,
    domein:                null,
    sluiskandidaten_count: domeinRijen.reduce((s, r) => s + r.sluiskandidaten_count, 0),
    opgenomen_count:       domeinRijen.reduce((s, r) => s + r.opgenomen_count,       0),
    uit_sluis_count:       domeinRijen.reduce((s, r) => s + r.uit_sluis_count,       0),
    afgewezen_count:       domeinRijen.reduce((s, r) => s + r.afgewezen_count,       0),
    verwacht_2jaar_count:  domeinRijen.reduce((s, r) => s + r.verwacht_2jaar_count,  0),
    patientvolume_totaal:  domeinRijen.reduce((s, r) => s + (r.patientvolume_totaal ?? 0), 0) || null,
  };

  const { error } = await supabase
    .from("horizonscan_snapshots")
    .insert([...domeinRijen, totaal]);

  if (error) throw new Error(error.message);
}
