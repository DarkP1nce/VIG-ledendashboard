import { Suspense } from "react";
import { AnimatedStat } from "@/components/animated-stat";
import { HomeGrid } from "@/components/home-grid";
import { WorldMap } from "@/components/world-map";
import { companies } from "@/data/companies";
import { PIPELINES } from "@/data/pipeline";
import {
  ALL_REGIONS,
  getLatestSegments,
  normalizeTherapeuticArea,
  type Region,
} from "@/data/segments";
import { annualRevenueSeries } from "@/lib/aggregate";
import {
  getHistoricalPrices52w,
  getIncomeStatementAnnual,
  getQuote,
  type CompanyQuote,
  type PricePoint,
} from "@/lib/yahoo";

export const revalidate = 43200;

export default async function HomePage() {
  const regionSharesByTicker: Record<
    string,
    Partial<Record<Region, number>>
  > = {};
  const therapeuticAreasByTicker: Record<string, string[]> = {};
  const taSharesByTicker: Record<string, Record<string, number>> = {};
  for (const c of companies) {
    const latest = getLatestSegments(c.ticker);
    const shares: Partial<Record<Region, number>> = {};
    const areas: string[] = [];
    const taShares: Record<string, number> = {};
    if (latest) {
      for (const region of ALL_REGIONS) {
        const found = latest.geographicSegments.find(
          (g) => g.region === region,
        );
        if (found) shares[region] = found.revenueShare;
      }
      for (const ta of latest.therapeuticAreas) {
        if (ta.revenueShare > 0) {
          const normalized = normalizeTherapeuticArea(ta.name);
          if (!areas.includes(normalized)) areas.push(normalized);
          taShares[normalized] = (taShares[normalized] ?? 0) + ta.revenueShare;
        }
      }
    }
    // Fallback: derive TAs from pipeline data for companies without segment data
    if (areas.length === 0) {
      const pipeline = PIPELINES.find((p) => p.ticker === c.ticker);
      if (pipeline) {
        for (const candidate of pipeline.candidates) {
          if (candidate.therapeuticArea && !areas.includes(candidate.therapeuticArea)) {
            areas.push(candidate.therapeuticArea);
          }
        }
      }
    }
    regionSharesByTicker[c.ticker] = shares;
    therapeuticAreasByTicker[c.ticker] = areas;
    taSharesByTicker[c.ticker] = taShares;
  }

  const results = await Promise.all(
    companies.map(async (c) => {
      const [annual, quote, prices] = await Promise.all([
        getIncomeStatementAnnual(c.ticker),
        getQuote(c.ticker),
        getHistoricalPrices52w(c.ticker),
      ]);
      const latestAnnual = [...annual]
        .filter((p) => p.revenue !== null)
        .sort((a, b) => b.endDate.localeCompare(a.endDate))[0] ?? null;
      return {
        ticker: c.ticker,
        revenueSeries: annualRevenueSeries(annual),
        quote,
        prices,
        rdAbsolute: latestAnnual?.researchAndDevelopment ?? null,
        rdRevenue: latestAnnual?.revenue ?? null,
        latestRevenue: latestAnnual?.revenue ?? null,
        netIncome: latestAnnual?.netIncome ?? null,
      };
    }),
  );

  const revenueSeriesByTicker: Record<string, number[]> = {};
  const quotesByTicker: Record<string, CompanyQuote | null> = {};
  const pricesByTicker: Record<string, PricePoint[]> = {};
  const rdByTicker: Record<string, { absolute: number | null; pct: number | null }> = {};
  const latestRevenueByTicker: Record<string, number | null> = {};
  const netMarginByTicker: Record<string, number | null> = {};
  for (const r of results) {
    revenueSeriesByTicker[r.ticker] = r.revenueSeries;
    quotesByTicker[r.ticker] = r.quote;
    pricesByTicker[r.ticker] = r.prices;
    latestRevenueByTicker[r.ticker] = r.latestRevenue;
    rdByTicker[r.ticker] = {
      absolute: r.rdAbsolute,
      pct:
        r.rdAbsolute !== null && r.rdRevenue !== null && r.rdRevenue > 0
          ? (r.rdAbsolute / r.rdRevenue) * 100
          : null,
    };
    netMarginByTicker[r.ticker] =
      r.netIncome !== null && r.latestRevenue !== null && r.latestRevenue > 0
        ? (r.netIncome / r.latestRevenue) * 100
        : null;
  }

  const rdPcts = Object.values(rdByTicker)
    .map((r) => r.pct)
    .filter((p): p is number => p !== null);
  const avgRdPct = rdPcts.length > 0
    ? rdPcts.reduce((a, b) => a + b, 0) / rdPcts.length
    : 0;
  const numCountries = new Set(companies.map((c) => c.country)).size;

  return (
    <div>
      <section className="pb-6 pt-10 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-vig-navy dark:text-zinc-400">
          Vereniging Innovatieve Geneesmiddelen
        </p>
        <h1 className="font-display mx-auto mt-4 max-w-2xl text-4xl font-bold tracking-tight text-vig-orange sm:text-5xl">
          Beursgenoteerde leden
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-zinc-500 dark:text-zinc-400">
          Koers, omzet, R&amp;D en pijplijn van {companies.length} farmaceutische bedrijven, rechtstreeks uit de markt.
        </p>
      </section>

      <section className="mx-auto grid max-w-3xl grid-cols-3 gap-4">
        <div className="rounded-2xl border border-zinc-200/30 bg-white/10 px-5 py-5 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]">
          <AnimatedStat
            value={companies.length}
            label="Beursgenoteerde leden"
            sublabel="In dit dashboard"
          />
        </div>
        <div className="rounded-2xl border border-zinc-200/30 bg-white/10 px-5 py-5 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]">
          <AnimatedStat
            value={avgRdPct}
            suffix="%"
            decimals={1}
            label="Gemiddelde R&D-intensiteit"
            sublabel="Percentage van de omzet"
          />
        </div>
        <div className="rounded-2xl border border-zinc-200/30 bg-white/10 px-5 py-5 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]">
          <AnimatedStat
            value={numCountries}
            label="Landen vertegenwoordigd"
            sublabel="VS, Europa en Japan"
          />
        </div>
      </section>

      <section className="mt-6">
        <WorldMap companies={companies} />
      </section>

      <section className="mt-16">
        <Suspense>
          <HomeGrid
            companies={companies}
            regionSharesByTicker={regionSharesByTicker}
            quotesByTicker={quotesByTicker}
            pricesByTicker={pricesByTicker}
            therapeuticAreasByTicker={therapeuticAreasByTicker}
            taSharesByTicker={taSharesByTicker}
            rdByTicker={rdByTicker}
            latestRevenueByTicker={latestRevenueByTicker}
            netMarginByTicker={netMarginByTicker}
          />
        </Suspense>
      </section>
    </div>
  );
}

