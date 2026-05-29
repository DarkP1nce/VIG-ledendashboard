import { AnimatedStat } from "@/components/animated-stat";
import { CompareIllustration } from "@/components/compare/compare-illustration";
import { ComparisonView } from "@/components/compare/comparison-view";
import type { CompanyAnnualPoint } from "@/components/compare/indexed-revenue-chart";
import { companies } from "@/data/companies";
import { PIPELINES } from "@/data/pipeline";
import {
  getSegmentsForTicker,
  type YearlySegments,
} from "@/data/segments";
import { getHistoricalPrices5y, getIncomeStatementAnnual, getQuote } from "@/lib/yahoo";
import type { CompanyQuote, PricePoint } from "@/lib/yahoo";
import { toUsdEquivalent, TO_USD } from "@/lib/fx";


export const revalidate = 43200;

export default async function ComparePage() {
  const results = await Promise.all(
    companies.map(async (c) => {
      const [annual, quote, prices] = await Promise.all([
        getIncomeStatementAnnual(c.ticker),
        getQuote(c.ticker),
        getHistoricalPrices5y(c.ticker),
      ]);
      const annualPoints: CompanyAnnualPoint[] = annual.map((p) => ({
        endDate: p.endDate,
        revenue: p.revenue,
        netIncome: p.netIncome,
        grossProfit: p.grossProfit,
        operatingIncome: p.operatingIncome,
      }));
      const latestAnnual = [...annual]
        .filter((p) => p.revenue !== null)
        .sort((a, b) => b.endDate.localeCompare(a.endDate))[0] ?? null;
      return {
        ticker: c.ticker,
        annual: annualPoints,
        quote,
        prices,
        rdAbsolute: latestAnnual?.researchAndDevelopment ?? null,
        rdRevenue: latestAnnual?.revenue ?? null,
      };
    }),
  );

  const annualByTicker: Record<string, CompanyAnnualPoint[]> = {};
  const quoteByTicker: Record<string, CompanyQuote | null> = {};
  const pricesByTicker: Record<string, PricePoint[]> = {};
  const rdByTicker: Record<string, { absolute: number | null; pct: number | null }> = {};
  for (const r of results) {
    annualByTicker[r.ticker] = r.annual;
    quoteByTicker[r.ticker] = r.quote;
    pricesByTicker[r.ticker] = r.prices;
    rdByTicker[r.ticker] = {
      absolute: r.rdAbsolute,
      pct:
        r.rdAbsolute !== null && r.rdRevenue !== null && r.rdRevenue > 0
          ? (r.rdAbsolute / r.rdRevenue) * 100
          : null,
    };
  }

  const segmentsByTicker: Record<string, YearlySegments[]> = {};
  for (const c of companies) {
    segmentsByTicker[c.ticker] = getSegmentsForTicker(c.ticker);
  }

  const allCandidates = PIPELINES.flatMap((p) => p.candidates);
  const numPhase3 = allCandidates.filter((c) => c.phase === 3).length;

  const eurRate = TO_USD["EUR"] ?? 1.05;
  const capsEur = companies
    .map((c) => {
      const cap = quoteByTicker[c.ticker]?.marketCap;
      return cap != null ? toUsdEquivalent(cap, c.currency) / eurRate : null;
    })
    .filter((v): v is number => v !== null);
  const avgMarketCapBillions = capsEur.length > 0
    ? capsEur.reduce((a, b) => a + b, 0) / capsEur.length / 1e9
    : 0;

  const rdPcts = Object.values(rdByTicker)
    .map((r) => r.pct)
    .filter((p): p is number => p !== null);
  const avgRdPct = rdPcts.length > 0
    ? rdPcts.reduce((a, b) => a + b, 0) / rdPcts.length
    : 0;

  return (
    <div>

      <header className="pt-20 max-w-3xl text-center mx-auto">
        <div className="flex items-center justify-center gap-2">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-vig-orange">
            Vergelijken
          </p>
        </div>
        <h1 className="font-display mt-5 text-5xl font-semibold tracking-tight text-vig-navy sm:text-6xl sm:leading-[1.05]">
          Bedrijven naast elkaar.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-zinc-600">
          Vergelijk omzetgroei (geïndexeerd, cross-currency) en kerncijfers
          tussen de beursgenoteerde VIG-leden. Klik een bedrijf aan of uit om
          de grafiek aan te passen.
        </p>
      </header>

      <section className="mx-auto mt-12 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
        <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm">
          <AnimatedStat
            value={numPhase3}
            label="Fase III-studies"
            sublabel="Totaal bij alle VIG-leden"
          />
        </div>
        <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm">
          <AnimatedStat
            value={avgMarketCapBillions}
            prefix="€"
            suffix=" Mrd."
            decimals={1}
            label="Gem. marktwaarde"
            sublabel="Per bedrijf, in EUR"
            valueClassName="font-display text-2xl font-semibold tabular-nums tracking-tight text-vig-navy whitespace-nowrap sm:text-3xl"
          />
        </div>
        <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm">
          <AnimatedStat
            value={avgRdPct}
            suffix="%"
            decimals={1}
            label="Gem. R&D-intensiteit"
            sublabel="Percentage van de omzet"
          />
        </div>
      </section>

      <section
        className="mt-4 flex items-center justify-center gap-1.5 text-xs text-zinc-400"
        suppressHydrationWarning
      >
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
        Koersen bijgewerkt op{" "}
        {new Date().toLocaleDateString("nl-NL", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })}{" "}
        om{" "}
        {new Date().toLocaleTimeString("nl-NL", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Europe/Amsterdam",
        })}
      </section>

      <section className="mt-6">
        <CompareIllustration />
      </section>

      <div className="mt-12">
        <ComparisonView
          companies={companies}
          annualByTicker={annualByTicker}
          quoteByTicker={quoteByTicker}
          pricesByTicker={pricesByTicker}
          segmentsByTicker={segmentsByTicker}
          rdByTicker={rdByTicker}
        />
      </div>

    </div>
  );
}
