"use client";

import { useMemo } from "react";
import Link from "next/link";

import { CompanyMonogram } from "@/components/company-monogram";
import type { Company } from "@/data/companies";
import { getHqGroup, type HqGroup } from "@/data/companies";
import { PIPELINES } from "@/data/pipeline";
import type { CompanyAnnualData } from "./indexed-revenue-chart";
import { convertAmount, toUsdEquivalent } from "@/lib/fx";
import { useDisplayCurrency } from "@/lib/currency-context";
import type { CompanyQuote } from "@/lib/yahoo";
import { formatCurrencyCompact } from "@/lib/format";
import { cn } from "@/lib/utils";
import { VIG_TA_HEX } from "@/lib/vig-colors";
import { pickLatestAndPrior } from "./compare-utils";

const HQ_GROUPS: { id: HqGroup; label: string }[] = [
  { id: "us",     label: "Verenigde Staten" },
  { id: "europe", label: "Europa" },
  { id: "japan",  label: "Japan" },
  { id: "other",  label: "Overig" },
];

const PIPELINE_PHASES = [
  { phase: 1, label: "Fase I",    bg: "bg-sky-50",    text: "text-sky-800",   bar: "bg-sky-400"   },
  { phase: 2, label: "Fase II",   bg: "bg-yellow-50", text: "text-yellow-800",bar: "bg-yellow-500" },
  { phase: 3, label: "Fase III",  bg: "bg-blue-50",   text: "text-blue-900",  bar: "bg-blue-800"  },
  { phase: 4, label: "Ingediend", bg: "bg-green-50",  text: "text-green-800", bar: "bg-green-700" },
] as const;

export function HerkomstView({
  companies,
  annualByTicker,
  quoteByTicker,
  rdByTicker,
}: {
  companies: Company[];
  annualByTicker: Record<string, CompanyAnnualData["data"]>;
  quoteByTicker: Record<string, CompanyQuote | null>;
  rdByTicker: Record<string, { absolute: number | null; pct: number | null }>;
}) {
  const { displayCurrency } = useDisplayCurrency();

  const pipelineByTicker = useMemo(
    () => Object.fromEntries(PIPELINES.map((p) => [p.ticker, p.candidates])),
    [],
  );

  const regionData = useMemo(() => {
    return HQ_GROUPS.map(({ id, label }) => {
      const regionCompanies = companies.filter((c) => getHqGroup(c.country) === id);
      if (regionCompanies.length === 0) return null;

      let revenueUsd = 0, revenueCount = 0;
      let marketCapUsd = 0, marketCapCount = 0;
      let totalMargin = 0, marginCount = 0;
      let totalRd = 0, rdCount = 0;

      for (const c of regionCompanies) {
        const { latest, netIncome } = pickLatestAndPrior(annualByTicker[c.ticker] ?? []);
        if (latest != null) {
          revenueUsd += toUsdEquivalent(latest, c.currency);
          revenueCount++;
          if (netIncome != null && latest !== 0) {
            totalMargin += (netIncome / latest) * 100;
            marginCount++;
          }
        }
        const quote = quoteByTicker[c.ticker];
        if (quote?.marketCap != null) {
          marketCapUsd += toUsdEquivalent(quote.marketCap, c.currency);
          marketCapCount++;
        }
        const rd = rdByTicker[c.ticker];
        if (rd?.pct != null) { totalRd += rd.pct; rdCount++; }
      }

      const revenueDisp = revenueCount > 0 ? convertAmount(revenueUsd, "USD", displayCurrency) : null;
      const marketCapDisp = marketCapCount > 0 ? convertAmount(marketCapUsd, "USD", displayCurrency) : null;

      const candidates = regionCompanies.flatMap((c) => pipelineByTicker[c.ticker] ?? []);
      const phaseCounts = PIPELINE_PHASES.map((p) => candidates.filter((x) => x.phase === p.phase).length);
      const taBreakdowns: { ta: string; count: number }[][] = PIPELINE_PHASES.map((p) => {
        const map: Record<string, number> = {};
        for (const cand of candidates.filter((x) => x.phase === p.phase)) {
          map[cand.therapeuticArea] = (map[cand.therapeuticArea] ?? 0) + 1;
        }
        return Object.entries(map).sort((a, b) => b[1] - a[1]).map(([ta, count]) => ({ ta, count }));
      });

      return {
        id, label,
        companies: regionCompanies,
        revenueDisp, marketCapDisp,
        avgMargin: marginCount > 0 ? totalMargin / marginCount : null,
        avgRd: rdCount > 0 ? totalRd / rdCount : null,
        phaseCounts, taBreakdowns,
      };
    }).filter((r): r is NonNullable<typeof r> => r !== null);
  }, [companies, annualByTicker, quoteByTicker, rdByTicker, displayCurrency, pipelineByTicker]);

  const maxByPhase = useMemo(
    () => PIPELINE_PHASES.map((_, i) => Math.max(...regionData.map((r) => r.phaseCounts[i]), 1)),
    [regionData],
  );

  if (companies.length === 0 || regionData.length === 0) {
    return (
      <div className="mt-6 flex h-40 items-center justify-center rounded-2xl border border-dashed border-zinc-200 text-sm text-zinc-500">
        Geen bedrijven geselecteerd.
      </div>
    );
  }

  const currencyLabel = displayCurrency === "EUR" ? "EUR" : "USD";

  return (
    <div className="mt-6 space-y-4">
      <div className={cn(
        "grid gap-4",
        regionData.length === 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
      )}>
        {regionData.map((region) => (
          <div key={region.id} className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
            <div className="border-b border-zinc-100 px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-vig-navy">{region.label}</h3>
                <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-xs font-medium text-zinc-500">
                  {region.companies.length} {region.companies.length === 1 ? "bedrijf" : "bedrijven"}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {region.companies.map((c) => (
                  <Link key={c.ticker} href={`/company/${c.slug}`}>
                    <CompanyMonogram company={c} size="sm" />
                  </Link>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-px border-b border-zinc-100 bg-zinc-100">
              {[
                { label: "Gecomb. omzet",   value: region.revenueDisp != null ? formatCurrencyCompact(region.revenueDisp.amount, region.revenueDisp.currency) : "—" },
                { label: "Gecomb. marktw.",  value: region.marketCapDisp != null ? formatCurrencyCompact(region.marketCapDisp.amount, region.marketCapDisp.currency) : "—" },
                { label: "Gem. nettomarge",  value: region.avgMargin != null ? `${region.avgMargin.toFixed(1)}%` : "—", negative: (region.avgMargin ?? 0) < 0 },
                { label: "Gem. R&D%",        value: region.avgRd != null ? `${region.avgRd.toFixed(1)}%` : "—" },
              ].map(({ label, value, negative }) => (
                <div key={label} className="bg-white px-4 py-3">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">{label}</p>
                  <p className={cn("mt-1 text-base font-semibold tabular-nums", negative ? "text-rose-600" : "text-vig-navy")}>
                    {value}
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 px-5 py-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Klinische pijplijn</p>
              {PIPELINE_PHASES.map((phase, i) => {
                const count = region.phaseCounts[i];
                const pct = maxByPhase[i] > 0 ? (count / maxByPhase[i]) * 100 : 0;
                const breakdown = region.taBreakdowns[i];
                return (
                  <div key={phase.phase} className="flex items-center gap-2.5">
                    <span className={cn("w-20 shrink-0 rounded-full px-2 py-0.5 text-center text-[10px] font-semibold", phase.bg, phase.text)}>
                      {phase.label}
                    </span>
                    <div className="flex flex-1 items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-100">
                        {count > 0 && (
                          <div className="flex h-full" style={{ width: `${pct}%` }}>
                            {breakdown.map(({ ta, count: taCount }) => (
                              <div
                                key={ta}
                                title={ta}
                                style={{ width: `${(taCount / count) * 100}%`, backgroundColor: VIG_TA_HEX[ta] ?? "#BEBEBE" }}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                      <span className="w-5 text-right text-xs font-semibold tabular-nums text-zinc-700">
                        {count > 0 ? count : <span className="text-zinc-200">—</span>}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-zinc-400">
        Omzet &amp; marktwaarde opgeteld en omgerekend naar {currencyLabel} via statische wisselkoersen · Alleen geselecteerde bedrijven
      </p>
    </div>
  );
}
