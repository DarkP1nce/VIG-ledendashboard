"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Pause, Play } from "lucide-react";

import type { Company } from "@/data/companies";
import type { CompanyAnnualData } from "./indexed-revenue-chart";
import type { Region, YearlySegments } from "@/data/segments";
import { convertAmount, toUsdEquivalent } from "@/lib/fx";
import { useDisplayCurrency } from "@/lib/currency-context";
import { formatCurrencyCompact } from "@/lib/format";
import { cn } from "@/lib/utils";
import { VIG_GEO_HEX } from "@/lib/vig-colors";
import type { RegioTrendRow } from "@/components/compare/regio-trend-chart";
import type { RegioMapDatum } from "@/components/compare/regio-world-map";
import { pickLatestAndPrior } from "./compare-utils";

const RegioTrendChart = dynamic(
  () => import("./regio-trend-chart").then((m) => ({ default: m.RegioTrendChart })),
  { ssr: false },
);

const RegioWorldMap = dynamic(
  () => import("./regio-world-map").then((m) => ({ default: m.RegioWorldMap })),
  { ssr: false },
);

const SEGMENT_YEARS = [2020, 2021, 2022, 2023, 2024, 2025];

// Maps all region-name variants used in segments.ts → the 6 canonical GEO_REGIONS keys below.
// China is folded into Asia-Pacific (excl. Japan) because GEO_REGIONS has no separate China bucket.
const REGION_CANONICAL: Partial<Record<Region, string>> = {
  "North America":              "North America",
  "Americas":                   "North America",
  "Europe":                     "Europe",
  "Europa (incl. Canada)":      "Europe",
  "EMEA":                       "Europe",
  "Japan":                      "Japan",
  "Asia-Pacific (excl. Japan)": "Asia-Pacific (excl. Japan)",
  "Asia-Pacific (incl. Japan)": "Asia-Pacific (excl. Japan)",
  "Asia-Pacific & Africa":      "Asia-Pacific (excl. Japan)",
  "East Asia & Global South":   "Asia-Pacific (excl. Japan)",
  "China":                      "Asia-Pacific (excl. Japan)",
  "Latin America":              "Latin America",
  "Rest of World":              "Rest of World",
  "Overige regio's":            "Rest of World",
  "Royalties (Sanofi)":         "Rest of World",
};

const GEO_REGIONS: { key: Region; label: string; color: string }[] = [
  { key: "North America",              label: "Noord-Amerika",      color: VIG_GEO_HEX["North America"] },
  { key: "Europe",                     label: "Europa",             color: VIG_GEO_HEX["Europe"] },
  { key: "Japan",                      label: "Japan",              color: VIG_GEO_HEX["Japan"] },
  { key: "Asia-Pacific (excl. Japan)", label: "Azië-Pacific",       color: VIG_GEO_HEX["Asia-Pacific (excl. Japan)"] },
  { key: "Latin America",              label: "Latijns-Amerika",    color: VIG_GEO_HEX["Latin America"] },
  { key: "Rest of World",              label: "Rest van de wereld", color: VIG_GEO_HEX["Rest of World"] },
];

export function RegioComparisonView({
  companies,
  annualByTicker,
  segmentsByTicker,
}: {
  companies: Company[];
  annualByTicker: Record<string, CompanyAnnualData["data"]>;
  segmentsByTicker: Record<string, YearlySegments[]>;
}) {
  const { displayCurrency } = useDisplayCurrency();

  const availableYears = useMemo(
    () => SEGMENT_YEARS.filter((y) =>
      companies.some((c) => segmentsByTicker[c.ticker]?.some((s) => s.fiscalYear === y))
    ),
    [companies, segmentsByTicker],
  );

  const [selectedYear, setSelectedYear] = useState<number>(() => availableYears[availableYears.length - 1] ?? SEGMENT_YEARS[SEGMENT_YEARS.length - 1]);

  // Keep selectedYear in sync if companies change and the year disappears
  useEffect(() => {
    if (availableYears.length > 0 && !availableYears.includes(selectedYear)) {
      setSelectedYear(availableYears[availableYears.length - 1]);
    }
  }, [availableYears, selectedYear]);

  const regionData = useMemo(() => {
    // Use latest revenue for combined-omzet column (fiscal year boundaries vary per company)
    const revenueUsdByTicker: Record<string, number | null> = {};
    for (const c of companies) {
      const { latest } = pickLatestAndPrior(annualByTicker[c.ticker] ?? []);
      revenueUsdByTicker[c.ticker] = latest != null ? toUsdEquivalent(latest, c.currency) : null;
    }

    const perRegion = GEO_REGIONS.map((region) => {
      let combinedUsd = 0;
      let totalShares = 0;
      let coverageCount = 0;

      for (const c of companies) {
        const yearData = segmentsByTicker[c.ticker]?.find((s) => s.fiscalYear === selectedYear);
        if (!yearData) continue;
        const shareSum = yearData.geographicSegments
          .filter((g) => (REGION_CANONICAL[g.region] ?? g.region) === region.key)
          .reduce((s, g) => s + g.revenueShare, 0);
        if (shareSum === 0) continue;
        coverageCount++;
        totalShares += shareSum;
        const rev = revenueUsdByTicker[c.ticker];
        if (rev != null) combinedUsd += rev * shareSum / 100;
      }

      return {
        region,
        combinedUsd,
        avgPct: coverageCount > 0 ? totalShares / coverageCount : 0,
        coverageCount,
      };
    });

    const totalAllRegions = perRegion.reduce((sum, r) => sum + r.combinedUsd, 0);

    return perRegion.map((r) => ({
      ...r,
      stackedPct: totalAllRegions > 0 ? (r.combinedUsd / totalAllRegions) * 100 : 0,
      combinedDisp: r.combinedUsd > 0 ? convertAmount(r.combinedUsd, "USD", displayCurrency) : null,
    }));
  }, [companies, annualByTicker, segmentsByTicker, selectedYear, displayCurrency]);

  const visibleRegions = regionData.filter((r) => r.coverageCount > 0);

  const trendData = useMemo((): RegioTrendRow[] => {
    if (availableYears.length < 2) return [];

    // Same revenue weights as regionData (latest available per company)
    const revenueUsdByTicker: Record<string, number | null> = {};
    for (const c of companies) {
      const { latest } = pickLatestAndPrior(annualByTicker[c.ticker] ?? []);
      revenueUsdByTicker[c.ticker] = latest != null ? toUsdEquivalent(latest, c.currency) : null;
    }

    return availableYears.map((year) => {
      const row: RegioTrendRow = { year };
      const usdByRegion: Record<string, number> = {};
      let totalUsd = 0;

      for (const region of GEO_REGIONS) {
        let usd = 0;
        for (const c of companies) {
          const yearSeg = segmentsByTicker[c.ticker]?.find((s) => s.fiscalYear === year);
          if (!yearSeg) continue;
          const shareSum = yearSeg.geographicSegments
            .filter((g) => (REGION_CANONICAL[g.region] ?? g.region) === region.key)
            .reduce((s, g) => s + g.revenueShare, 0);
          const rev = revenueUsdByTicker[c.ticker];
          if (shareSum > 0 && rev != null) usd += (rev * shareSum) / 100;
        }
        usdByRegion[region.key] = usd;
        totalUsd += usd;
      }

      for (const region of GEO_REGIONS) {
        row[region.key] = totalUsd > 0
          ? Math.round((usdByRegion[region.key] / totalUsd) * 1000) / 10
          : null;
      }
      return row;
    });
  }, [companies, annualByTicker, segmentsByTicker, availableYears]);

  const [viewMode, setViewMode] = useState<"table" | "map">("table");
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!isPlaying || availableYears.length < 2) return;
    const timer = setInterval(() => {
      setSelectedYear((prev) => {
        const idx = availableYears.indexOf(prev);
        if (idx >= availableYears.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return availableYears[idx + 1];
      });
    }, 1400);
    return () => clearInterval(timer);
  }, [isPlaying, availableYears]);

  if (companies.length === 0) {
    return (
      <div className="mt-6 flex h-40 items-center justify-center rounded-2xl border border-dashed border-zinc-200 text-sm text-zinc-500">
        Geen bedrijven geselecteerd.
      </div>
    );
  }

  const currencyLabel = displayCurrency === "EUR" ? "EUR" : "USD";

  // Cast for RegioWorldMap which expects RegioMapDatum[]
  const mapRegionData: RegioMapDatum[] = visibleRegions.map((r) => ({
    region: r.region,
    stackedPct: r.stackedPct,
    avgPct: r.avgPct,
    coverageCount: r.coverageCount,
  }));

  return (
    <div className="mt-6 space-y-4">
      {/* Stacked overview bar */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
        <div className="mb-3 flex items-center justify-between gap-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Omzetaandeel per geografische markt (gewogen, gecombineerd)
          </p>
          {/* Year selector */}
          <div className="flex shrink-0 gap-1">
            {availableYears.map((year) => (
              <button
                key={year}
                type="button"
                onClick={() => setSelectedYear(year)}
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors",
                  selectedYear === year
                    ? "bg-vig-navy text-white"
                    : "bg-zinc-100 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-700",
                )}
              >
                {year}
              </button>
            ))}
          </div>
        </div>
        <div className="flex h-4 w-full overflow-hidden rounded-full bg-zinc-100">
          {visibleRegions.map((r) =>
            r.stackedPct > 0.5 ? (
              <div
                key={r.region.key}
                title={`${r.region.label}: ${r.stackedPct.toFixed(1)}%`}
                style={{ width: `${r.stackedPct}%`, backgroundColor: r.region.color }}
              />
            ) : null,
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
          {visibleRegions.filter((r) => r.stackedPct > 0.5).map((r) => (
            <div key={r.region.key} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: r.region.color }} />
              <span className="text-xs text-zinc-600">{r.region.label}</span>
              <span className="text-xs font-semibold tabular-nums text-zinc-800">{r.stackedPct.toFixed(1)}%</span>
            </div>
          ))}
        </div>
      </div>

      {/* Trend chart */}
      {trendData.length >= 2 && (
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
          <RegioTrendChart data={trendData} regions={GEO_REGIONS} />
        </div>
      )}

      {/* Detail: tabel of kaart */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
        {/* Switcher header */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            {viewMode === "table" ? "Regiotabel" : "Wereldkaart"}
          </p>
          <div className="flex gap-1">
            {(["table", "map"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors duration-[160ms] active:scale-[0.97]",
                  viewMode === mode
                    ? "bg-vig-navy text-white"
                    : "bg-zinc-100 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-700",
                )}
              >
                {mode === "table" ? "Tabel" : "Kaart"}
              </button>
            ))}
          </div>
        </div>

        {/* Tabel */}
        {viewMode === "table" && (
          <>
            <table className="min-w-full border-separate border-spacing-0">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50/60">
                  <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Regio
                  </th>
                  <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Gewogen %
                  </th>
                  <th className="hidden px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-400 sm:table-cell">
                    Gem. per bedrijf
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    <span className="sr-only">Bar</span>
                  </th>
                  <th className="hidden px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-400 md:table-cell">
                    Gecomb. omzet
                  </th>
                  <th className="hidden px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-400 lg:table-cell">
                    Dekking
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleRegions.map((r) => (
                  <tr key={r.region.key} className="border-b border-zinc-50 last:border-0 hover:bg-zinc-50/60 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: r.region.color }} />
                        <span className="text-sm font-medium text-vig-navy">{r.region.label}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right">
                      <span className="text-sm font-semibold tabular-nums text-vig-navy">
                        {r.stackedPct > 0 ? `${r.stackedPct.toFixed(1)}%` : "—"}
                      </span>
                    </td>
                    <td className="hidden px-4 py-3.5 text-right sm:table-cell">
                      <span className="text-sm tabular-nums text-zinc-600">
                        {r.avgPct > 0 ? `${r.avgPct.toFixed(1)}%` : "—"}
                      </span>
                    </td>
                    <td className="w-28 px-4 py-3.5">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${r.stackedPct}%`, backgroundColor: r.region.color }}
                        />
                      </div>
                    </td>
                    <td className="hidden px-4 py-3.5 text-right md:table-cell">
                      <span className="text-sm tabular-nums text-zinc-600">
                        {r.combinedDisp != null
                          ? formatCurrencyCompact(r.combinedDisp.amount, r.combinedDisp.currency)
                          : "—"}
                      </span>
                    </td>
                    <td className="hidden px-4 py-3.5 text-right text-xs text-zinc-400 lg:table-cell">
                      {r.coverageCount} / {companies.length}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="border-t border-zinc-50 px-5 py-2.5">
              <p className="text-xs text-zinc-400">
                Boekjaar {selectedYear} · Gewogen % = gecombineerde omzet per markt t.o.v. totaal · Gem. = rekenkundig gemiddelde aandeel per bedrijf ·{" "}
                Omzet in {currencyLabel} via statische wisselkoersen · Alleen geselecteerde bedrijven
              </p>
            </div>
          </>
        )}

        {/* Kaart */}
        {viewMode === "map" && (
          <div className="p-5">
            {/* Timeline slider */}
            {availableYears.length > 1 && (
              <div className="mb-5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-vig-navy text-white transition duration-[160ms] ease-out hover:bg-vig-blue active:scale-[0.97]"
                  aria-label={isPlaying ? "Pauzeren" : "Afspelen"}
                >
                  {isPlaying
                    ? <Pause className="h-3.5 w-3.5" />
                    : <Play className="h-3.5 w-3.5" />}
                </button>
                <div className="flex flex-1 flex-col gap-1.5">
                  <input
                    type="range"
                    min={0}
                    max={availableYears.length - 1}
                    step={1}
                    value={availableYears.indexOf(selectedYear)}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setSelectedYear(availableYears[Number(e.target.value)]);
                    }}
                    className="w-full accent-vig-navy"
                  />
                  <div className="flex justify-between px-0.5">
                    {availableYears.map((y) => (
                      <span key={y} className="text-[10px] tabular-nums text-zinc-400">{y}</span>
                    ))}
                  </div>
                </div>
                <span className="w-10 text-right text-sm font-semibold tabular-nums text-vig-navy">
                  {selectedYear}
                </span>
              </div>
            )}
            <RegioWorldMap
              regionData={mapRegionData}
              companiesCount={companies.length}
              selectedYear={selectedYear}
            />
          </div>
        )}
      </div>
    </div>
  );
}
