import type { Metadata } from "next";
import { Suspense } from "react";
import { getTrialStats, getFilterOptions, getIndustrieJaarFaseData, getVigStudyData, getVigLidJaarFaseData, getTopInstellingen, getKwartaalTrend, getStedentDistributie, INDICATIE_ORDER } from "@/lib/trials";
import { TrialsBrowser } from "@/components/nederland/trials-browser";
import { StudiesVerkennerChart } from "@/components/nederland/studies-verkenner-chart";
import { TopInstellingenChart } from "@/components/nederland/top-instellingen-chart";
import { KwartaalTrendChart } from "@/components/nederland/kwartaal-trend-chart";
import { NlStedenKaart } from "@/components/nederland/nl-steden-kaart";
import { AnimatedStat } from "@/components/animated-stat";
import { VIG_TA_HEX } from "@/lib/vig-colors";

export const metadata: Metadata = {
  title: "Nederland",
  description: "Klinische studies in Nederland — overzicht van alle geregistreerde onderzoeken met een Nederlandse studielocatie.",
};

export const dynamic = "force-dynamic";

const INDICATIE_HEX: Record<string, string> = {
  "oncologie":        VIG_TA_HEX["Oncologie"],
  "infectieziekten":  VIG_TA_HEX["Infectieziekten"],
  "hart en vaat":     VIG_TA_HEX["Cardiologie"],
  "neurologie":       VIG_TA_HEX["Neurologie"],
  "immunologie":      VIG_TA_HEX["Immunologie"],
  "metabolisme":      VIG_TA_HEX["Endocrinologie / Metabolisme"],
  "zeldzame ziekten": VIG_TA_HEX["Zeldzame Ziekten"],
  "psychiatrie":      VIG_TA_HEX["Psychiatrie"],
  "longziekten":      VIG_TA_HEX["Respiratoire Ziekten"],
  "overig":           VIG_TA_HEX["Overig"],
};

export default async function NederlandPage() {
  const [stats, filterOptions, industrieData, vigStudyData, vigLidData, topInstellingen, kwartaalTrend, stedenData] = await Promise.all([
    getTrialStats(),
    getFilterOptions(),
    getIndustrieJaarFaseData(),
    getVigStudyData(),
    getVigLidJaarFaseData(),
    getTopInstellingen(),
    getKwartaalTrend(),
    getStedentDistributie(),
  ]);
  const { count: vigCount } = vigStudyData;

  const wervend      = stats.byStatus["Wervend"] ?? 0;
  const wervingPct   = stats.total > 0 ? Math.round(wervend / stats.total * 100) : 0;
  const industrieN   = stats.bySponsorType["Industrie"] ?? 0;

  const maxIndicatie = Math.max(...Object.values(stats.byIndicatie));

  return (
    <div className="pb-24">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <section className="pb-8 pt-12 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-vig-navy dark:text-zinc-400">
          ClinicalTrials.gov · Nederland
        </p>
        <h1 className="font-display mx-auto mt-4 max-w-2xl text-4xl font-bold tracking-tight text-vig-orange sm:text-5xl">
          Klinische studies
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-zinc-500 dark:text-zinc-400">
          Alle geregistreerde klinische studies met een Nederlandse locatie, startdatum vanaf 2020.
          Data afkomstig van ClinicalTrials.gov.
        </p>
      </section>

      {/* ── Stat-boxes ───────────────────────────────────────────────────── */}
      <div className="mx-auto grid max-w-4xl grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-6">
        <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]">
          <AnimatedStat
            value={stats.total}
            label="Klinische studies"
            sublabel="startdatum ≥ 2020"
          />
        </div>
        <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]">
          <AnimatedStat
            value={wervend}
            label="Nu wervend"
            sublabel={`${wervingPct}% van alle studies`}
          />
        </div>
        <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]">
          <AnimatedStat
            value={industrieN}
            label="Industrie gesponsord"
            sublabel={`${Math.round((industrieN / stats.total) * 100)}% van alle studies`}
          />
        </div>
        <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]">
          <AnimatedStat
            value={vigCount}
            label="Door VIG-leden"
            sublabel={industrieN > 0 ? `${Math.round((vigCount / industrieN) * 100)}% van industrie` : ""}
          />
        </div>
      </div>

      {/* ── Kwartaal trendlijn ───────────────────────────────────────────── */}
      <KwartaalTrendChart data={kwartaalTrend} />

      {/* ── Indicatiegebieden ────────────────────────────────────────────── */}
      <div className="mt-6 rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">
        <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
          Verdeling indicatiegebieden
        </p>
        <div className="mt-4 space-y-2.5">
          {INDICATIE_ORDER.map((ind) => {
            const count = stats.byIndicatie[ind] ?? 0;
            const pct   = maxIndicatie > 0 ? (count / maxIndicatie) * 100 : 0;
            return (
              <div key={ind} className="flex items-center gap-3">
                <span className="w-32 shrink-0 text-xs capitalize text-zinc-600 dark:text-zinc-400">
                  {ind}
                </span>
                <div className="flex flex-1 items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: INDICATIE_HEX[ind] ?? "#BEBEBE" }}
                    />
                  </div>
                  <span className="w-12 text-right text-xs tabular-nums text-zinc-400">
                    {count.toLocaleString("nl-NL")}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Industrie per jaar / per VIG-lid ─────────────────────────────── */}
      <StudiesVerkennerChart industrieData={industrieData} vigLidData={vigLidData} />

      {/* ── Top instellingen + kaart ─────────────────────────────────────── */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <TopInstellingenChart data={topInstellingen} />
        <NlStedenKaart data={stedenData} />
      </div>

      {/* ── Studies-tabel ────────────────────────────────────────────────── */}
      <div className="mt-8">
        <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-400">
          Alle studies
        </h2>
        <Suspense>
          <TrialsBrowser
            initialStatussen={filterOptions.statussen}
            initialSponsorTypes={filterOptions.sponsorTypes}
            initialFasen={filterOptions.fasen}
            initialZiekenhuizen={filterOptions.ziekenhuizen}
          />
        </Suspense>
      </div>

      {/* ── Bronvermelding ───────────────────────────────────────────────── */}
      <p className="mt-8 text-center text-xs text-zinc-400 dark:text-zinc-500">
        Bron: ClinicalTrials.gov (U.S. National Library of Medicine) · Verversing via Python-script · Startdatum ≥ 2020
      </p>
    </div>
  );
}
