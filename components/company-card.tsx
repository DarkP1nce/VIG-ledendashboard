"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { Sparkline } from "@/components/charts/sparkline";
import { CompanyMonogram } from "@/components/company-monogram";
import { Card } from "@/components/ui/card";
import type { Company } from "@/data/companies";
import { REGION_LABELS_NL, type Region } from "@/data/segments";
import { formatCurrencyCompact, formatCurrencyPrice, formatPercentChange } from "@/lib/format";
import type { CompanyQuote, PricePoint } from "@/lib/yahoo";
import { cn } from "@/lib/utils";
import { useDisplayCurrency } from "@/lib/currency-context";
import { convertAmount } from "@/lib/fx";

export type HighlightMode = "rd-pct" | "rd-absolute" | "revenue" | "marketcap" | "price52w" | "netmargin";

interface CompanyCardProps {
  company: Company;
  regionShare?: { region: Region; share: number; absoluteRevenue: number | null };
  therapeuticAreaShare?: { name: string; share: number; absoluteRevenue: number | null };
  highlight?: HighlightMode;
  therapeuticAreas?: string[];
  latestRevenue?: number | null;
  netMargin?: number | null;
  prices?: PricePoint[];
  quote?: CompanyQuote | null;
  rd?: { absolute: number | null; pct: number | null };
}

export function CompanyCard({
  company,
  regionShare,
  therapeuticAreaShare,
  highlight,
  therapeuticAreas = [],
  latestRevenue = null,
  netMargin = null,
  prices = [],
  quote = null,
  rd,
}: CompanyCardProps) {
  const { displayCurrency } = useDisplayCurrency();

  function fmtAmount(value: number | null, fromCurrency: string) {
    if (value === null) return "—";
    const { amount, currency } = convertAmount(value, fromCurrency, displayCurrency);
    return formatCurrencyCompact(amount, currency);
  }

  const closes = prices.map((p) => p.close);
  const firstClose = closes[0];
  const lastClose = closes[closes.length - 1];
  const yearChange =
    firstClose && lastClose && firstClose > 0
      ? (lastClose / firstClose - 1) * 100
      : null;
  const positiveYear = (yearChange ?? 0) >= 0;
  const currentPrice = quote?.regularMarketPrice ?? lastClose ?? null;

  return (
    <Link href={`/company/${company.slug}`} className="group block">
      <Card
        className="flex h-full flex-col border-zinc-200/70 bg-white p-5 transition-[transform,box-shadow,border-color] duration-200 ease-out hover:-translate-y-1 hover:border-zinc-300 hover:shadow-[0_18px_44px_-20px_rgba(0,13,46,0.22)]"
        style={{ borderTopWidth: 3, borderTopColor: company.color }}
      >
        {/* Header: logo inline with name */}
        <div className="flex items-center gap-3">
          <CompanyMonogram company={company} size="md" />
          <div className="min-w-0 flex-1">
            <h2 className="font-display truncate text-base font-semibold tracking-tight text-vig-navy">
              {company.shortName}
            </h2>
            <p className="truncate text-xs text-zinc-400">{company.headquarters}</p>
          </div>
        </div>

        {/* Therapeutic area chips */}
        {therapeuticAreas.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1">
            {therapeuticAreas.slice(0, 3).map((ta) => (
              <span
                key={ta}
                className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-500"
              >
                {ta}
              </span>
            ))}
            {therapeuticAreas.length > 3 && (
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-400">
                +{therapeuticAreas.length - 3}
              </span>
            )}
          </div>
        )}

        {/* Highlight tile (region / TA share / sort) */}
        {(regionShare || therapeuticAreaShare || highlight) && (() => {
          type TileStyle = { bg: string; label: string; text: string };
          const ORANGE: TileStyle = { bg: "bg-gradient-to-br from-vig-orange-soft/10 to-vig-orange/5", label: "text-vig-orange-dark", text: "text-vig-navy" };
          const VIOLET: TileStyle = { bg: "bg-violet-50/70", label: "text-violet-500", text: "text-vig-navy" };
          const GREEN: TileStyle  = { bg: "bg-emerald-50/80", label: "text-emerald-700", text: "text-emerald-800" };
          const RED: TileStyle    = { bg: "bg-rose-50/80",    label: "text-rose-700",    text: "text-rose-800" };

          let sortLabel = "";
          let sortValue = "";
          let sortStyle: TileStyle = ORANGE;

          if (highlight === "rd-pct") {
            sortLabel = "R&D / omzet";
            sortValue = rd?.pct != null ? `${rd.pct.toFixed(1)}%` : "—";
            sortStyle = VIOLET;
          } else if (highlight === "rd-absolute") {
            sortLabel = "R&D absoluut";
            sortValue = fmtAmount(rd?.absolute ?? null, company.currency);
            sortStyle = VIOLET;
          } else if (highlight === "revenue") {
            sortLabel = "Omzet";
            sortValue = fmtAmount(latestRevenue, company.currency);
            sortStyle = ORANGE;
          } else if (highlight === "marketcap") {
            sortLabel = "Marktwaarde";
            sortValue = fmtAmount(quote?.marketCap ?? null, company.currency);
            sortStyle = ORANGE;
          } else if (highlight === "price52w") {
            sortLabel = "Koerswijziging 52w";
            sortValue = yearChange != null ? formatPercentChange(yearChange) : "—";
            sortStyle = (yearChange ?? 0) >= 0 ? GREEN : RED;
          } else if (highlight === "netmargin") {
            sortLabel = "Nettomarge";
            sortValue = netMargin != null ? `${netMargin.toFixed(1)}%` : "—";
            sortStyle = (netMargin ?? 0) >= 0 ? GREEN : RED;
          }

          if (regionShare && therapeuticAreaShare) {
            return (
              <div className="mt-4 space-y-1.5">
                <div className="rounded-lg bg-gradient-to-r from-vig-orange-soft/10 to-vig-orange/5 px-3 py-2.5">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-vig-orange-dark">
                    Omzet {REGION_LABELS_NL[regionShare.region]}
                  </p>
                  <p className="mt-0.5 font-display text-xl font-semibold tabular-nums tracking-tight text-vig-navy">
                    {regionShare.share}%
                  </p>
                  {regionShare.absoluteRevenue !== null && (
                    <p className="mt-0.5 text-xs text-zinc-400">
                      ≈ {fmtAmount(regionShare.absoluteRevenue, company.currency)}
                    </p>
                  )}
                </div>
                <div className="rounded-lg bg-violet-50/70 px-3 py-2.5">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-violet-500">
                    Omzet {therapeuticAreaShare.name}
                  </p>
                  <p className="mt-0.5 font-display text-xl font-semibold tabular-nums tracking-tight text-vig-navy">
                    {therapeuticAreaShare.share}%
                  </p>
                  {therapeuticAreaShare.absoluteRevenue !== null && (
                    <p className="mt-0.5 text-xs text-zinc-400">
                      ≈ {fmtAmount(therapeuticAreaShare.absoluteRevenue, company.currency)}
                    </p>
                  )}
                </div>
                <p className="px-1 pt-0.5 text-[10px] leading-snug text-zinc-400">
                  Hoeveel van de {therapeuticAreaShare.name.toLowerCase()}-omzet uit {REGION_LABELS_NL[regionShare.region]} komt, wordt door bedrijven niet apart gepubliceerd.
                </p>
              </div>
            );
          }

          if (!regionShare && !therapeuticAreaShare) {
            return (
              <div className={`mt-4 rounded-xl ${sortStyle.bg} px-4 py-3`}>
                <p className={`text-[11px] font-medium uppercase tracking-wider ${sortStyle.label}`}>
                  {sortLabel}
                </p>
                <p className={`mt-0.5 font-display text-2xl font-semibold tabular-nums tracking-tight ${sortStyle.text}`}>
                  {sortValue}
                </p>
              </div>
            );
          }

          const isRegion = !!regionShare;
          const filterLabel = isRegion
            ? `Omzet ${REGION_LABELS_NL[regionShare!.region]}`
            : `Omzet ${therapeuticAreaShare!.name}`;
          const filterPct = isRegion
            ? `${regionShare!.share}%`
            : `${therapeuticAreaShare!.share}%`;
          const filterAbsolute = regionShare?.absoluteRevenue ?? therapeuticAreaShare?.absoluteRevenue ?? null;
          const filterLabelColor = isRegion ? "text-vig-orange-dark" : "text-violet-500";

          return (
            <div className="mt-4 space-y-1.5">
              <div className={`rounded-lg px-3 py-2.5 ${isRegion ? "bg-gradient-to-r from-vig-orange-soft/10 to-vig-orange/5" : "bg-violet-50/70"}`}>
                <p className={`text-[10px] font-medium uppercase tracking-wider ${filterLabelColor}`}>
                  {filterLabel}
                </p>
                <p className="mt-0.5 font-display text-xl font-semibold tabular-nums tracking-tight text-vig-navy">
                  {filterPct}
                </p>
                {filterAbsolute !== null && (
                  <p className="mt-0.5 text-xs text-zinc-400">
                    ≈ {fmtAmount(filterAbsolute, company.currency)}
                  </p>
                )}
              </div>
              {highlight && (
                <div className={`rounded-lg ${sortStyle.bg} px-3 py-2.5`}>
                  <p className={`text-[10px] font-medium uppercase tracking-wider ${sortStyle.label}`}>
                    {sortLabel}
                  </p>
                  <p className={`mt-0.5 font-display text-xl font-semibold tabular-nums tracking-tight ${sortStyle.text}`}>
                    {sortValue}
                  </p>
                </div>
              )}
            </div>
          );
        })()}

        <div className="mt-auto pt-5">
          {/* Sparkline + price */}
          {closes.length >= 2 ? (
            <div className="mb-4">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                    Koers (1J)
                  </p>
                  {currentPrice !== null && (
                    <p className="font-display mt-0.5 text-lg font-semibold tabular-nums tracking-tight text-vig-navy">
                      {formatCurrencyPrice(currentPrice, company.currency)}
                    </p>
                  )}
                </div>
                {yearChange !== null && (
                  <span
                    className={cn(
                      "rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums",
                      positiveYear
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700",
                    )}
                  >
                    {formatPercentChange(yearChange)}
                  </span>
                )}
              </div>
              <div className="mt-2">
                <Sparkline values={closes} color={company.color} height={42} />
              </div>
            </div>
          ) : (
            <p className="mb-4 text-xs text-zinc-400">Geen koersdata beschikbaar.</p>
          )}

          {/* Key metrics grid */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-zinc-100 pt-4">
            {quote?.marketCap != null && (
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">Marktwaarde</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-vig-navy">
                  {fmtAmount(quote.marketCap, company.currency)}
                </p>
              </div>
            )}
            {latestRevenue != null && (
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">Omzet</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-vig-navy">
                  {fmtAmount(latestRevenue, company.currency)}
                </p>
              </div>
            )}
            {rd?.absolute != null && (
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">R&amp;D</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-vig-navy">
                  {fmtAmount(rd.absolute, company.currency)}
                </p>
              </div>
            )}
            {rd?.pct != null && (
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">R&amp;D/omzet</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-vig-navy">
                  {rd.pct.toFixed(1)}%
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center gap-1 text-sm font-medium text-vig-blue opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            Bekijk details
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </div>
        </div>
      </Card>
    </Link>
  );
}
