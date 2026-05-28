import type { Metadata } from "next";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { companies } from "@/data/companies";
import { PIPELINES } from "@/data/pipeline";
import { getLatestSegments } from "@/data/segments";
import { getIncomeStatementAnnual } from "@/lib/yahoo";
import { toUsdEquivalent } from "@/lib/fx";
import { OverzichtCharts, OverzichtHeroStats, OverzichtKpiStrip } from "./overzicht-charts";

export const revalidate = 43200;
export const metadata: Metadata = { title: "Overzicht" };

const GEO_COLORS: Record<string, string> = {
  "North America":              "#38bdf8",
  "Europe":                     "#818cf8",
  "Japan":                      "#fb923c",
  "Asia-Pacific (excl. Japan)": "#2dd4bf",
  "Latin America":              "#a78bfa",
  "Rest of World":              "#94a3b8",
};
const GEO_LABELS: Record<string, string> = {
  "North America":              "Noord-Amerika",
  "Europe":                     "Europa",
  "Japan":                      "Japan",
  "Asia-Pacific (excl. Japan)": "Azië-Pacific",
  "Latin America":              "Latijns-Amerika",
  "Rest of World":              "Overig",
};

export default async function OverzichtPage() {
  const results = await Promise.all(
    companies.map(async (c) => {
      const annual = await getIncomeStatementAnnual(c.ticker);
      const sorted = [...annual]
        .filter((p) => p.revenue !== null)
        .sort((a, b) => b.endDate.localeCompare(a.endDate));
      const latest = sorted[0] ?? null;

      const byYear: Record<number, number> = {};
      for (const row of sorted) {
        const yr = new Date(row.endDate).getUTCFullYear();
        if (!(yr in byYear) && row.revenue != null) {
          byYear[yr] = toUsdEquivalent(row.revenue, c.currency);
        }
      }

      return {
        shortName: c.shortName,
        color: c.color,
        currency: c.currency,
        revenueUsd: latest?.revenue != null ? toUsdEquivalent(latest.revenue, c.currency) : null,
        rdUsd: latest?.researchAndDevelopment != null ? toUsdEquivalent(latest.researchAndDevelopment, c.currency) : null,
        rdPct:
          latest?.researchAndDevelopment != null && latest?.revenue != null && latest.revenue > 0
            ? (latest.researchAndDevelopment / latest.revenue) * 100
            : null,
        byYear,
      };
    }),
  );

  // KPI aggregates
  const totalRevenueUsd = results.reduce((s, r) => s + (r.revenueUsd ?? 0), 0);
  const totalRDUsd = results.reduce((s, r) => s + (r.rdUsd ?? 0), 0);
  const rdPcts = results.filter((r) => r.rdPct !== null).map((r) => r.rdPct!);
  const avgRDPct = rdPcts.length > 0 ? rdPcts.reduce((a, b) => a + b, 0) / rdPcts.length : 0;

  // Pipeline
  const allCandidates = PIPELINES.flatMap((p) => p.candidates);
  const phase3Count = allCandidates.filter((c) => c.phase === 3).length;
  const submittedCount = allCandidates.filter((c) => c.phase === 4).length;

  // Therapeutic areas
  const uniqueTherapeuticAreas = new Set(allCandidates.map((c) => c.therapeuticArea)).size;
  const areaCounts = allCandidates.reduce<Record<string, number>>((acc, c) => {
    acc[c.therapeuticArea] = (acc[c.therapeuticArea] ?? 0) + 1;
    return acc;
  }, {});
  const topArea = Object.entries(areaCounts).sort((a, b) => b[1] - a[1])[0] as [string, number] | undefined;

  // Sector revenue trend 2022–2025
  const trendData = [2022, 2023, 2024, 2025].map((year) => ({
    year: String(year),
    totalUsd: results.reduce((s, r) => s + (r.byYear[year] ?? 0), 0),
  })).filter((d) => d.totalUsd > 0);

  // Average YoY growth per year
  const growthData = trendData.slice(1).map((d, i) => {
    const prev = trendData[i].totalUsd;
    return {
      year: d.year,
      growthPct: prev > 0 ? ((d.totalUsd - prev) / prev) * 100 : 0,
    };
  });

  // Geographic distribution (revenue-weighted)
  const geoUsd: Record<string, number> = {};
  let totalGeoUsd = 0;
  for (const c of companies) {
    const seg = getLatestSegments(c.ticker);
    const rev = results.find((r) => r.shortName === c.shortName)?.revenueUsd;
    if (!seg || rev == null) continue;
    for (const gs of seg.geographicSegments) {
      const usd = (rev * gs.revenueShare) / 100;
      geoUsd[gs.region] = (geoUsd[gs.region] ?? 0) + usd;
      totalGeoUsd += usd;
    }
  }
  const geoDistribution = Object.entries(geoUsd)
    .map(([region, usd]) => ({
      label: GEO_LABELS[region] ?? region,
      pct: totalGeoUsd > 0 ? (usd / totalGeoUsd) * 100 : 0,
      color: GEO_COLORS[region] ?? "#94a3b8",
    }))
    .filter((d) => d.pct > 0.5)
    .sort((a, b) => b.pct - a.pct);

  // Pipeline by phase (sector total)
  const pipelineByPhase = [
    { label: "Fase I",    count: allCandidates.filter((c) => c.phase === 1).length, color: "#38bdf8" },
    { label: "Fase II",   count: allCandidates.filter((c) => c.phase === 2).length, color: "#a78bfa" },
    { label: "Fase III",  count: phase3Count,    color: "#fbbf24" },
    { label: "Ingediend", count: submittedCount, color: "#4ade80" },
  ];

  return (
    <div className="pb-20">
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="relative grid grid-cols-1 gap-12 pt-16 lg:grid-cols-[1.1fr_1fr]">
        {/* Decorative ring */}
        <div
          aria-hidden
          className="pointer-events-none absolute -right-8 -top-8 h-72 w-72 rounded-full border-[48px] border-vig-orange/10"
        />

        {/* Left: title + subtitle + buttons */}
        <div className="relative z-10 flex flex-col justify-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-vig-navy">
            Overzicht
          </p>
          <h1 className="font-display mt-4 text-5xl font-semibold tracking-tight text-vig-orange sm:text-6xl sm:leading-[1.05]">
            Medicijnen voor morgen, in cijfers
          </h1>
          <p className="mt-6 border-l-2 border-vig-orange pl-4 text-base leading-relaxed text-zinc-600">
            {companies.length} beursgenoteerde farmaceutische bedrijven, gebundeld in één overzicht — omzet, R&amp;D en klinische pijplijn.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-full bg-vig-navy px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-vig-blue active:scale-[0.97]"
            >
              Bekijk bedrijven <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/compare"
              className="inline-flex items-center gap-2 rounded-full border border-zinc-300 bg-white px-5 py-2.5 text-sm font-medium text-vig-navy transition-colors hover:border-zinc-400 hover:bg-zinc-50 active:scale-[0.97]"
            >
              Vergelijken <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Right: 2×2 stat grid (client — currency-aware) */}
        <OverzichtHeroStats
          totalRevenueUsd={totalRevenueUsd}
          companiesCount={companies.length}
          phase3PlusCount={phase3Count + submittedCount}
          avgRDPct={avgRDPct}
        />
      </section>

      {/* ── KPI strip ────────────────────────────────────────── */}
      <OverzichtKpiStrip
        totalRDUsd={totalRDUsd}
        uniqueTherapeuticAreas={uniqueTherapeuticAreas}
        topArea={topArea}
      />

      {/* ── Charts ───────────────────────────────────────────── */}
      <OverzichtCharts
        trendData={trendData}
        growthData={growthData}
        geoDistribution={geoDistribution}
        pipelineByPhase={pipelineByPhase}
        totalRDUsd={totalRDUsd}
        totalCandidates={allCandidates.length}
      />
    </div>
  );
}
