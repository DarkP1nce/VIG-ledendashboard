import type { Metadata } from "next";
import Link from "next/link";
import { Activity, ChevronRight } from "lucide-react";
import { getHorizonscanPageData, getPipelineJaarData } from "@/lib/horizonscan";
import { AnimatedStat }     from "@/components/animated-stat";
import { PipelineJaarChart } from "@/components/horizonscan/pipeline-jaar-chart";
import { DomeinFaseChart }   from "@/components/horizonscan/domein-fase-chart";
import { SluisDomeinChart }  from "@/components/horizonscan/sluis-domein-chart";
import { MiddelenBrowser }   from "@/components/horizonscan/middelen-browser";
import {
  InstroomJaarDomeinChart,
  SluisStatusDomeinChart,
  InstroomKomend2JaarChart,
  domeinKleur,
  type InstroomJaarDomeinRij,
  type InstroomKomendRij,
} from "@/components/horizonscan/sluisdruk-charts";

export const metadata: Metadata = {
  title: "Horizonscan",
  description:
    "Horizonscan Geneesmiddelen — vroege signalering van verwachte EMA-registraties, sluiskandidaten en therapeutische innovaties in Nederland.",
};

export const revalidate = 3600;

// ── Helpers ───────────────────────────────────────────────────────────────────

const SLUISRELEVANT_FASEN = new Set([
  "Positieve CHMP opinie",
  "Registratieaanvraag in behandeling",
  "Geregistreerd",
]);

const VERWACHT_INSTROOM_FASEN = new Set(["Positieve CHMP opinie", "Geregistreerd"]);

const JAREN = [2025, 2026, 2027, 2028];
const TOP_DOMEINEN_N = 8;

export default async function HorizonscanPage() {
  const [{ stats, domeinFaseData, domeinSluisData, alleGroepen }, pipelineData] =
    await Promise.all([
      getHorizonscanPageData(),
      getPipelineJaarData(),
    ]);

  // ── Sluisdruk KPI's ──
  const inOfRichtingSluis = alleGroepen.filter(
    (g) => g.geneesmiddelensluis === "Sluiskandidaat" || g.geneesmiddelensluis === "Opgenomen in de sluis",
  ).length;

  const verwachtBinnen2Jaar = alleGroepen.filter(
    (g) =>
      VERWACHT_INSTROOM_FASEN.has(g.registratiefase ?? "") &&
      (g.geneesmiddelensluis === "Sluiskandidaat" || g.geneesmiddelensluis == null),
  ).length;

  const uitSluisCount = alleGroepen.filter(
    (g) => g.geneesmiddelensluis === "Uit de sluis" || g.geneesmiddelensluis === "Afgewezen",
  ).length;

  const patientvolumeTotaal = alleGroepen
    .flatMap((g) => g.indicaties)
    .reduce((s, ind) => s + (ind.patientvolume_max ?? 0), 0);

  // ── Grafiek 1: Instroom per jaar per domein ──
  const sluisrelevant = alleGroepen.filter(
    (g) => g.geneesmiddelensluis != null || SLUISRELEVANT_FASEN.has(g.registratiefase ?? ""),
  );

  const jaarDomeinTally: Record<number, Record<string, number>> = {};
  for (const g of sluisrelevant) {
    const jaar = g.verwachte_registratie_jaar;
    if (!jaar || !JAREN.includes(jaar)) continue;
    const domein = g.domein ?? "Onbekend";
    if (!jaarDomeinTally[jaar]) jaarDomeinTally[jaar] = {};
    jaarDomeinTally[jaar][domein] = (jaarDomeinTally[jaar][domein] ?? 0) + 1;
  }

  // Top N domeinen op totaal volume
  const domeinTotals: Record<string, number> = {};
  for (const counts of Object.values(jaarDomeinTally)) {
    for (const [domein, n] of Object.entries(counts)) {
      domeinTotals[domein] = (domeinTotals[domein] ?? 0) + n;
    }
  }
  const topDomeinen = Object.entries(domeinTotals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, TOP_DOMEINEN_N)
    .map(([d]) => d);

  const instroomDomeinData: InstroomJaarDomeinRij[] = JAREN.map((jaar) => {
    const rij: InstroomJaarDomeinRij = { jaar: String(jaar) };
    const counts = jaarDomeinTally[jaar] ?? {};
    let overig = 0;
    for (const [domein, n] of Object.entries(counts)) {
      if (topDomeinen.includes(domein)) rij[domein] = n;
      else overig += n;
    }
    for (const d of topDomeinen) if (!(d in rij)) rij[d] = 0;
    if (overig > 0) rij["Overig"] = overig;
    return rij;
  });

  const heeftOverig = instroomDomeinData.some((r) => (r["Overig"] as number) > 0);
  const instroomDomeinen = [...topDomeinen, ...(heeftOverig ? ["Overig"] : [])];

  // ── Grafiek 3: Verwachte instroom 2026-2027 per domein ──
  const instroom2jTally: Record<string, number> = {};
  for (const g of alleGroepen) {
    if (!VERWACHT_INSTROOM_FASEN.has(g.registratiefase ?? "")) continue;
    if (g.verwachte_registratie_jaar !== 2026 && g.verwachte_registratie_jaar !== 2027) continue;
    const domein = g.domein ?? "Onbekend";
    instroom2jTally[domein] = (instroom2jTally[domein] ?? 0) + 1;
  }
  const instroomKomend: InstroomKomendRij[] = Object.entries(instroom2jTally)
    .map(([domein, count]) => ({ domein, count }))
    .sort((a, b) => b.count - a.count);

  // Domein sluisdata voor Grafiek 2 (reeds berekend, filter op rijen met sluisstatus)
  const domeinSluisFiltered = domeinSluisData.filter(
    (r) =>
      (r["Sluiskandidaat"] as number) > 0 ||
      (r["Opgenomen in de sluis"] as number) > 0 ||
      (r["Uit de sluis"] as number) > 0 ||
      (r["Afgewezen"] as number) > 0,
  );

  return (
    <div className="pb-24">

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <section className="pb-8 pt-12 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-vig-navy dark:text-zinc-400">
          Zorginstituut Nederland · Vroege signalering
        </p>
        <h1 className="font-display mx-auto mt-4 max-w-2xl text-4xl font-bold tracking-tight text-vig-orange sm:text-5xl">
          Horizonscan
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-zinc-500 dark:text-zinc-400">
          Vroege signalering van geneesmiddelen in klinische ontwikkeling — verwachte
          EMA-registraties, sluiskandidaten en therapeutische innovaties.
        </p>
      </section>

      {/* ── KPI kaarten ─────────────────────────────────────────────────── */}
      <div className="mx-auto grid max-w-5xl grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 sm:gap-6">
        <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]">
          <AnimatedStat value={stats.totaal}          label="Middelen in pipeline"  sublabel="alle registratiefasen"     />
        </div>
        <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]">
          <AnimatedStat value={stats.verwacht_2026_2027} label="Verwacht 2026–2027" sublabel="EMA-goedkeuring verwacht"  />
        </div>
        <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]">
          <AnimatedStat value={stats.sluiskandidaten}  label="Sluiskandidaten"      sublabel="in of richting de sluis"  />
        </div>
        <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]">
          <AnimatedStat value={stats.weesgeneesmiddelen} label="Weesgeneesmiddelen" sublabel="zeldzame aandoeningen"    />
        </div>
        <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03] col-span-2 sm:col-span-1">
          <AnimatedStat value={stats.atmps}            label="ATMPs"                sublabel="geavanceerde therapieën"  />
        </div>
      </div>

      {/* ── Grafiek 1 — Pipeline per jaar ───────────────────────────────── */}
      <div className="mt-6">
        <PipelineJaarChart data={pipelineData} />
      </div>

      {/* ── Grafiek 2 + 3 — Domein charts ───────────────────────────────── */}
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <DomeinFaseChart  data={domeinFaseData}  />
        <SluisDomeinChart data={domeinSluisData} />
      </div>

      {/* ── Filterbar + Datatable ────────────────────────────────────────── */}
      <div className="mt-14">
        <MiddelenBrowser groepen={alleGroepen} />
      </div>

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* ── Sluisdruk Monitor ────────────────────────────────────────────── */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      <div className="mt-14">

        {/* Sectie-header */}
        <Link href="/horizonscan/sluisdruk" className="group mb-6 flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-vig-orange/10 transition-colors group-hover:bg-vig-orange/20">
            <Activity className="h-4 w-4 text-vig-orange" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-vig-navy underline-offset-2 group-hover:underline dark:text-zinc-100">Sluisdruk monitor</h2>
            <p className="text-xs text-zinc-400">
              Instroom, verdeling en verwachte druk op de geneesmiddelensluis
            </p>
          </div>
          <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-vig-orange dark:text-zinc-600" />
        </Link>

        {/* Sluisdruk KPI's */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6">
          <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]">
            <AnimatedStat
              value={inOfRichtingSluis}
              label="In of richting sluis"
              sublabel="kandidaat + opgenomen"
            />
          </div>
          <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]">
            <AnimatedStat
              value={verwachtBinnen2Jaar}
              label="Verwacht binnen 2 jaar"
              sublabel="CHMP-opinie of geregistreerd"
            />
          </div>
          <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]">
            <AnimatedStat
              value={uitSluisCount}
              label="Uit de sluis"
              sublabel="vergoed of afgewezen"
            />
          </div>
        </div>

        {/* Grafiek 1 — Instroom per jaar per domein */}
        <InstroomJaarDomeinChart
          data={instroomDomeinData}
          domeinen={instroomDomeinen}
        />

        {/* Grafiek 2 + 3 naast elkaar */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <SluisStatusDomeinChart data={domeinSluisFiltered} />
          <InstroomKomend2JaarChart data={instroomKomend}    />
        </div>

        {/* Disclaimer */}
        <p className="mt-4 text-xs leading-relaxed text-zinc-400 dark:text-zinc-500">
          * Patiëntvolume betreft de som van beschikbare maximale schattingen en is indicatief.
          Budgetimpact wordt niet getoond vanwege onbetrouwbare parseerbaarheid van kostendata.
        </p>
      </div>

      {/* ── Bronvermelding ───────────────────────────────────────────────── */}
      <p className="mt-8 text-center text-xs leading-relaxed text-zinc-400 dark:text-zinc-500">
        Bron: Horizonscan Geneesmiddelen, Zorginstituut Nederland. Publicatiedatum: juni 2026.
        <br />
        De Horizonscan is een momentopname en betreft inschattingen.
      </p>

    </div>
  );
}
