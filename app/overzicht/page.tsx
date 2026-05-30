import type { Metadata } from "next";
import { companies } from "@/data/companies";
import { PIPELINES } from "@/data/pipeline";
import { getLatestSegments, normalizeTherapeuticArea } from "@/data/segments";
import { getIncomeStatementAnnual } from "@/lib/yahoo";
import { toUsdEquivalent } from "@/lib/fx";
import { VIG_TA_HEX, VIG_GEO_HEX, VIG_PHASE_HEX } from "@/lib/vig-colors";
import { OverzichtBento, OverzichtKpiStrip, OverzichtPipeline, SectorTaDonut } from "./overzicht-charts";

export const revalidate = 43200;
export const metadata: Metadata = { title: "Overzicht" };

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

  // Sector revenue trend 2020–2025
  const trendData = [2020, 2021, 2022, 2023, 2024, 2025].map((year) => ({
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
      color: VIG_GEO_HEX[region] ?? "#BEBEBE",
    }))
    .filter((d) => d.pct > 0.5)
    .sort((a, b) => b.pct - a.pct);

  // Therapeutic area distribution (revenue-weighted, non-pharma divisions excluded)
  const taUsd: Record<string, number> = {};
  let totalTaUsd = 0;
  for (const c of companies) {
    const seg = getLatestSegments(c.ticker);
    const rev = results.find((r) => r.shortName === c.shortName)?.revenueUsd;
    if (!seg || rev == null) continue;
    for (const ta of seg.therapeuticAreas) {
      const normalized = normalizeTherapeuticArea(ta.name);
      if (normalized === "Niet-farmaceutisch") continue;
      const usd = (rev * ta.revenueShare) / 100;
      taUsd[normalized] = (taUsd[normalized] ?? 0) + usd;
      totalTaUsd += usd;
    }
  }
  const taDistribution = Object.entries(taUsd)
    .map(([name, usd]) => ({
      label: name,
      pct: totalTaUsd > 0 ? (usd / totalTaUsd) * 100 : 0,
      usd,
      color: VIG_TA_HEX[name] ?? "#BEBEBE",
    }))
    .filter((d) => d.pct > 0.3)
    .sort((a, b) => b.pct - a.pct);

  // Pipeline by phase (sector total)
  const pipelineByPhase = [
    { label: "Fase I",    count: allCandidates.filter((c) => c.phase === 1).length, color: VIG_PHASE_HEX[1] },
    { label: "Fase II",   count: allCandidates.filter((c) => c.phase === 2).length, color: VIG_PHASE_HEX[2] },
    { label: "Fase III",  count: phase3Count,    color: VIG_PHASE_HEX[3] },
    { label: "Ingediend", count: submittedCount, color: VIG_PHASE_HEX[4] },
  ];

  return (
    <div className="pb-20">
      {/* ── Centered heading ─────────────────────────────────────── */}
      <section className="pb-8 pt-12 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-vig-navy">
          VIG Ledendashboard
        </p>
        <h1 className="font-display mx-auto mt-4 max-w-2xl text-4xl font-bold tracking-tight text-vig-orange sm:text-5xl">
          Medicijnen voor morgen, in cijfers
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-zinc-500">
          {companies.length} beursgenoteerde farmaceutische bedrijven, gebundeld in één overzicht — omzet, R&amp;D en klinische pijplijn.
        </p>
      </section>

      {/* ── Bento grid ───────────────────────────────────────────── */}
      <OverzichtBento
        trendData={trendData}
        growthData={growthData}
        geoDistribution={geoDistribution}
        totalRevenueUsd={totalRevenueUsd}
        companiesCount={companies.length}
        phase3PlusCount={phase3Count + submittedCount}
        avgRDPct={avgRDPct}
      />

      {/* ── TA donut ─────────────────────────────────────────────── */}
      <SectorTaDonut taDistribution={taDistribution} />

      {/* ── Pipeline ─────────────────────────────────────────────── */}
      <OverzichtPipeline
        pipelineByPhase={pipelineByPhase}
        totalCandidates={allCandidates.length}
      />

      {/* ── KPI strip ────────────────────────────────────────────── */}
      <OverzichtKpiStrip
        totalRDUsd={totalRDUsd}
        uniqueTherapeuticAreas={uniqueTherapeuticAreas}
        topArea={topArea}
      />
    </div>
  );
}
