import type { Metadata } from "next";
import { companies } from "@/data/companies";
import { PIPELINES } from "@/data/pipeline";
import { getLatestSegments, getSegmentsForYear, normalizeTherapeuticArea } from "@/data/segments";
import { getIncomeStatementAnnual } from "@/lib/yahoo";
import { toUsdEquivalent } from "@/lib/fx";
import { REVENUE_SUPPLEMENT } from "@/data/revenue-supplement";
import { VIG_TA_HEX, VIG_PHASE_HEX } from "@/lib/vig-colors";
import { getIndicationMeta } from "@/lib/indication-categories";
import { OverzichtBento, OverzichtKpiStrip, OverzichtPipeline, SectorTaDonut } from "./overzicht-charts";

export const revalidate = 43200;
export const metadata: Metadata = { title: "Overzicht" };

// All region-name variants from segments.ts → 7 canonical buckets
const REGION_CANONICAL: Record<string, string> = {
  "North America":              "North America",
  "Americas":                   "North America",
  "Europe":                     "Europe",
  "Europa (incl. Canada)":      "Europe",
  "EMEA":                       "Europe",
  "Japan":                      "Japan",
  "Asia-Pacific (excl. Japan)": "Asia-Pacific",
  "Asia-Pacific (incl. Japan)": "Asia-Pacific",
  "Asia-Pacific & Africa":      "Asia-Pacific",
  "East Asia & Global South":   "Asia-Pacific",
  "China":                      "Asia-Pacific",
  "Latin America":              "Latin America",
  "Rest of World":              "Rest of World",
  "Overige regio's":            "Rest of World",
  "Royalties (Sanofi)":         "Rest of World",
};

const GEO_LABELS: Record<string, string> = {
  "North America": "Noord-Amerika",
  "Europe":        "Europa",
  "Japan":         "Japan",
  "Asia-Pacific":  "Azië-Pacific",
  "Latin America": "Latijns-Amerika",
  "Rest of World": "Overig",
};

const GEO_COLORS: Record<string, string> = {
  "North America": "#003087",
  "Europe":        "#9BC2D2",
  "Japan":         "#E8683C",
  "Asia-Pacific":  "#C5BA7A",
  "Latin America": "#E8A0B8",
  "Rest of World": "#BEBEBE",
};

// Maps indication-category labels → normalized TA labels used in taDistribution
const INDICATION_TO_TA: Record<string, string> = {
  "Oncologie":                "Oncologie",
  "Hematologie":              "Hematologie",
  "Zeldzame Ziekten":         "Zeldzame Ziekten",
  "Immunologie":              "Immunologie",
  "Infectieziekten":          "Infectieziekten",
  "Hart & Vaten":             "Cardiologie",
  "Neurologie & Psychiatrie": "Neurologie",
  "Respiratoir":              "Respiratoire Ziekten",
  "Metabolisme":              "Endocrinologie / Metabolisme",
  "Vaccins":                  "Vaccins",
  "Oogheelkunde":             "Oogheelkunde",
  "Vruchtbaarheid":           "Vrouwengezondheid",
  "Overig":                   "Overig",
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
      // Fill historical years not covered by Yahoo Finance
      for (const pt of REVENUE_SUPPLEMENT.filter((s) => s.ticker === c.ticker)) {
        const yr = new Date(pt.endDate).getUTCFullYear();
        if (!(yr in byYear)) {
          byYear[yr] = toUsdEquivalent(pt.revenue, c.currency);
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

  // Geographic distribution — all years 2020–2025
  function buildGeoDist(calYear: number) {
    const geoUsdY: Record<string, number> = {};
    let totalY = 0;
    for (const c of companies) {
      const fiscalYear = c.currency === "JPY" ? calYear - 1 : calYear;
      const seg = calYear === 2025
        ? getLatestSegments(c.ticker)
        : getSegmentsForYear(c.ticker, fiscalYear);
      const rev = calYear === 2025
        ? results.find((r) => r.shortName === c.shortName)?.revenueUsd
        : results.find((r) => r.shortName === c.shortName)?.byYear[calYear];
      if (!seg || rev == null) continue;
      for (const gs of seg.geographicSegments) {
        const canonical = REGION_CANONICAL[gs.region] ?? "Rest of World";
        const usd = (rev * gs.revenueShare) / 100;
        geoUsdY[canonical] = (geoUsdY[canonical] ?? 0) + usd;
        totalY += usd;
      }
    }
    return Object.entries(geoUsdY)
      .map(([region, usd]) => ({
        label: GEO_LABELS[region] ?? region,
        pct: totalY > 0 ? (usd / totalY) * 100 : 0,
        color: GEO_COLORS[region] ?? "#BEBEBE",
      }))
      .filter((d) => d.pct > 0.5)
      .sort((a, b) => b.pct - a.pct);
  }

  const geoDistributionByYear = {
    2020: buildGeoDist(2020),
    2021: buildGeoDist(2021),
    2022: buildGeoDist(2022),
    2023: buildGeoDist(2023),
    2024: buildGeoDist(2024),
    2025: buildGeoDist(2025),
  };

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

  // Top products per TA (revenue-weighted across all companies, latest year)
  const rawProductsByTa: Record<string, { name: string; company: string; usdM: number }[]> = {};
  for (const c of companies) {
    const seg = getLatestSegments(c.ticker);
    if (!seg?.topProducts) continue;
    for (const p of seg.topProducts) {
      if (!p.indication) continue;
      const taKey = INDICATION_TO_TA[getIndicationMeta(p.indication).label] ?? "Overig";
      // toUsdEquivalent(revenueM, currency) → treats revenueM as "full units" → result is effectively USD millions
      const usdM = toUsdEquivalent(p.revenueM, c.currency);
      if (!rawProductsByTa[taKey]) rawProductsByTa[taKey] = [];
      rawProductsByTa[taKey].push({ name: p.name, company: c.shortName, usdM });
    }
  }
  const topProductsByTa: Record<string, { name: string; company: string; usdM: number }[]> = {};
  for (const [ta, products] of Object.entries(rawProductsByTa)) {
    topProductsByTa[ta] = products.sort((a, b) => b.usdM - a.usdM).slice(0, 3);
  }

  // Overig accordion: segment-level revenue contributors (segments that map to "Overig")
  const overigSegEntries: { name: string; company: string; usdM: number }[] = [];
  for (const c of companies) {
    const seg = getLatestSegments(c.ticker);
    const rev = results.find((r) => r.shortName === c.shortName)?.revenueUsd;
    if (!seg || rev == null) continue;
    for (const ta of seg.therapeuticAreas) {
      if (normalizeTherapeuticArea(ta.name) === "Overig") {
        overigSegEntries.push({ name: ta.name, company: c.shortName, usdM: (rev * ta.revenueShare) / 100 / 1_000_000 });
      }
    }
  }
  topProductsByTa["Overig"] = overigSegEntries.sort((a, b) => b.usdM - a.usdM).slice(0, 6);

  // Non-pharma segments excluded from TA distribution — informational display only
  const NON_PHARMA_SKIP = new Set(["Life Science", "Electronics", "Crop Science"]);
  const excludedSegmentsRaw: { name: string; company: string; usdM: number }[] = [];
  for (const c of companies) {
    const seg = getLatestSegments(c.ticker);
    const rev = results.find((r) => r.shortName === c.shortName)?.revenueUsd;
    if (!seg || rev == null) continue;
    for (const ta of seg.therapeuticAreas) {
      if (normalizeTherapeuticArea(ta.name) === "Niet-farmaceutisch" && !NON_PHARMA_SKIP.has(ta.name)) {
        excludedSegmentsRaw.push({ name: ta.name, company: c.shortName, usdM: (rev * ta.revenueShare) / 100 / 1_000_000 });
      }
    }
  }
  const excludedSegments = excludedSegmentsRaw.sort((a, b) => b.usdM - a.usdM).slice(0, 5);

  const taDistribution = Object.entries(taUsd)
    .map(([name, usd]) => ({
      label: name,
      pct: totalTaUsd > 0 ? (usd / totalTaUsd) * 100 : 0,
      usd,
      color: VIG_TA_HEX[name] ?? "#BEBEBE",
      products: topProductsByTa[name] ?? [],
    }))
    .filter((d) => d.pct > 0.3)
    .sort((a, b) => b.pct - a.pct);

  // Multi-year TA distribution for carousel (2020–2024; 2025 = taDistribution above)
  // JPY companies use fiscalYear = calendarYear - 1 (FY ends March of the next calendar year)
  const CAROUSEL_YEARS = [2020, 2021, 2022, 2023, 2024, 2025] as const;
  const taDistributionByYear: Record<number, typeof taDistribution> = { 2025: taDistribution };

  for (const calYear of CAROUSEL_YEARS.filter((y) => y < 2025)) {
    const taUsdY: Record<string, number> = {};
    let totalY = 0;
    const rawProductsY: Record<string, { name: string; company: string; usdM: number }[]> = {};
    const overigSegY: { name: string; company: string; usdM: number }[] = [];

    for (const c of companies) {
      const fiscalYear = c.currency === "JPY" ? calYear - 1 : calYear;
      const seg = getSegmentsForYear(c.ticker, fiscalYear);
      const rev = results.find((r) => r.shortName === c.shortName)?.byYear[calYear];
      if (!seg || rev == null) continue;

      for (const ta of seg.therapeuticAreas) {
        const normalized = normalizeTherapeuticArea(ta.name);
        if (normalized === "Niet-farmaceutisch") continue;
        const usd = (rev * ta.revenueShare) / 100;
        taUsdY[normalized] = (taUsdY[normalized] ?? 0) + usd;
        totalY += usd;
        if (normalized === "Overig") {
          overigSegY.push({ name: ta.name, company: c.shortName, usdM: usd / 1_000_000 });
        }
      }

      if (seg.topProducts) {
        for (const p of seg.topProducts) {
          if (!p.indication) continue;
          const taKey = INDICATION_TO_TA[getIndicationMeta(p.indication).label] ?? "Overig";
          const usdM = toUsdEquivalent(p.revenueM, c.currency);
          if (!rawProductsY[taKey]) rawProductsY[taKey] = [];
          rawProductsY[taKey].push({ name: p.name, company: c.shortName, usdM });
        }
      }
    }

    const topProductsY: Record<string, { name: string; company: string; usdM: number }[]> = {};
    for (const [ta, prods] of Object.entries(rawProductsY)) {
      topProductsY[ta] = prods.sort((a, b) => b.usdM - a.usdM).slice(0, 3);
    }
    topProductsY["Overig"] = overigSegY.sort((a, b) => b.usdM - a.usdM).slice(0, 6);

    taDistributionByYear[calYear] = Object.entries(taUsdY)
      .map(([name, usd]) => ({
        label: name,
        pct: totalY > 0 ? (usd / totalY) * 100 : 0,
        usd,
        color: VIG_TA_HEX[name] ?? "#BEBEBE",
        products: topProductsY[name] ?? [],
      }))
      .filter((d) => d.pct > 0.3)
      .sort((a, b) => b.pct - a.pct);
  }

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
        geoDistributionByYear={geoDistributionByYear}
        totalRevenueUsd={totalRevenueUsd}
        companiesCount={companies.length}
        phase3PlusCount={phase3Count + submittedCount}
        avgRDPct={avgRDPct}
      />

      {/* ── TA donut ─────────────────────────────────────────────── */}
      <SectorTaDonut taDistributionByYear={taDistributionByYear} excludedSegments={excludedSegments} />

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
