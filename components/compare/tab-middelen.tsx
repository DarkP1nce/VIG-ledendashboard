"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  usePlotArea,
  useYAxisTicks,
} from "recharts";

import type { Company } from "@/data/companies";
import type { YearlySegments } from "@/data/segments";
import { convertAmount } from "@/lib/fx";
import { useDisplayCurrency } from "@/lib/currency-context";
import { getIndicationMeta } from "@/lib/indication-categories";
import { cn } from "@/lib/utils";

const MAX_PRODUCTS = 20;

interface ProductRow {
  key: string;
  productName: string;
  label: string;
  indication: string;
  indicationColor: string;
  indicationLabel: string;
  companyTicker: string;
  companyShortName: string;
  companySlug: string;
  companyColor: string;
  companyLogo: string | undefined;
  revenueM: number;
  revenueValue: number; // × 1e6 for chart axis scale
  currency: string;
  prevRevenueM: number | null;
  growthPct: number | null;
}

function formatProductRevenue(revenueM: number, currency: string): string {
  if (revenueM >= 1000) {
    return `${(revenueM / 1000).toLocaleString("nl-NL", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} mrd. ${currency}`;
  }
  return `${Math.round(revenueM).toLocaleString("nl-NL")} mln. ${currency}`;
}

// Custom Y-axis tick: clickable logo (18 px) + product name
function makeProductTick(
  products: ProductRow[],
  onNavigate: (slug: string) => void,
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return function ProductTick({ x, y, payload }: any) {
    const p = products.find((d) => d.key === payload.value);
    if (!p) return null;

    const hasLogo = !!p.companyLogo;
    const LOGO_W = 18;
    const LOGO_OFFSET_X = -168;
    const TEXT_OFFSET_X = hasLogo ? LOGO_OFFSET_X + LOGO_W + 5 : LOGO_OFFSET_X;
    const safeId = p.companyTicker.replace(/[^a-zA-Z0-9]/g, "-") + "-" + p.key;

    return (
      <g transform={`translate(${x},${y})`}>
        {/* Clickable logo area */}
        <g
          onClick={() => onNavigate(p.companySlug)}
          style={{ cursor: "pointer" }}
        >
          {hasLogo ? (
            <>
              <defs>
                <clipPath id={`logo-prod-${safeId}`}>
                  <rect x={LOGO_OFFSET_X} y={-9} width={LOGO_W} height={LOGO_W} rx={3} />
                </clipPath>
              </defs>
              {/* Hover target (invisible, slightly larger) */}
              <rect
                x={LOGO_OFFSET_X - 2}
                y={-11}
                width={LOGO_W + 4}
                height={LOGO_W + 4}
                rx={4}
                fill="transparent"
              />
              <image
                href={p.companyLogo}
                x={LOGO_OFFSET_X}
                y={-9}
                width={LOGO_W}
                height={LOGO_W}
                clipPath={`url(#logo-prod-${safeId})`}
                preserveAspectRatio="xMidYMid meet"
              />
            </>
          ) : (
            <rect
              x={LOGO_OFFSET_X}
              y={-7}
              width={LOGO_W - 2}
              height={LOGO_W - 2}
              rx={3}
              fill={p.companyColor}
              opacity={0.7}
            />
          )}
        </g>

        {/* Product name (not clickable) */}
        <text
          x={TEXT_OFFSET_X}
          y={4}
          fill="#374151"
          fontSize={12}
          textAnchor="start"
        >
          {p.label}
        </text>
      </g>
    );
  };
}

// Renders revenue amount + growth % as two right-aligned columns outside the plot area
function RightColumns({ products }: { products: ProductRow[] }) {
  const plotArea = usePlotArea();
  const ticks = useYAxisTicks();
  if (!plotArea || !ticks) return null;

  const revenueX = plotArea.x + plotArea.width + 8;
  const growthX  = plotArea.x + plotArea.width + 110;
  const tickMap  = new Map(ticks.map((t) => [t.value, t.coordinate]));

  return (
    <g>
      {products.map((p) => {
        const cy = tickMap.get(p.key);
        if (cy === undefined) return null;
        const growthColor =
          p.growthPct === null ? undefined
          : p.growthPct > 0   ? "#10b981"
          : p.growthPct < 0   ? "#ef4444"
          : "#a1a1aa";
        const growthText =
          p.growthPct !== null && p.growthPct !== 0
            ? p.growthPct > 0
              ? `↑ ${p.growthPct}%`
              : `↓ ${Math.abs(p.growthPct)}%`
            : null;
        return (
          <g key={p.key}>
            <text x={revenueX} y={cy + 4} fontSize={11} fill="#a1a1aa" textAnchor="start">
              {formatProductRevenue(p.revenueM, p.currency)}
            </text>
            {growthText && (
              <text x={growthX} y={cy + 4} fontSize={11} fontWeight={600} fill={growthColor} textAnchor="start">
                {growthText}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

interface MiddelenViewProps {
  companies: Company[];
  segmentsByTicker: Record<string, YearlySegments[]>;
}

export function MiddelenView({ companies, segmentsByTicker }: MiddelenViewProps) {
  const { displayCurrency } = useDisplayCurrency();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Years that have topProducts in at least one selected company
  const availableYears = useMemo(() => {
    const set = new Set<number>();
    for (const c of companies) {
      for (const s of segmentsByTicker[c.ticker] ?? []) {
        if (s.topProducts && s.topProducts.length > 0) set.add(s.fiscalYear);
      }
    }
    return [...set].sort((a, b) => a - b);
  }, [companies, segmentsByTicker]);

  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const effectiveYear = selectedYear ?? availableYears[availableYears.length - 1] ?? null;

  useEffect(() => {
    if (effectiveYear !== null && !availableYears.includes(effectiveYear)) {
      setSelectedYear(null);
    }
  }, [availableYears, effectiveYear]);

  const effectiveCurrency = displayCurrency === "original" ? "USD" : displayCurrency;

  const products: ProductRow[] = useMemo(() => {
    if (effectiveYear === null) return [];

    // Build prev-year revenue lookup: "ticker-productName" → converted revenueM
    const prevYear = effectiveYear - 1;
    const prevRevenueMap: Record<string, number> = {};
    for (const c of companies) {
      const prevSeg = (segmentsByTicker[c.ticker] ?? []).find(
        (s) => s.fiscalYear === prevYear,
      );
      if (prevSeg?.topProducts) {
        for (const p of prevSeg.topProducts) {
          const { amount } = convertAmount(p.revenueM, c.currency, effectiveCurrency);
          prevRevenueMap[`${c.ticker}-${p.name}`] = amount;
        }
      }
    }

    const rows: ProductRow[] = [];
    for (const c of companies) {
      const seg = (segmentsByTicker[c.ticker] ?? []).find(
        (s) => s.fiscalYear === effectiveYear,
      );
      if (!seg?.topProducts) continue;
      for (const p of seg.topProducts) {
        const { amount, currency } = convertAmount(p.revenueM, c.currency, effectiveCurrency);
        const MAX_LEN = 20;
        const label = p.name.length > MAX_LEN ? p.name.slice(0, MAX_LEN - 1) + "…" : p.name;
        const prevAmount = prevRevenueMap[`${c.ticker}-${p.name}`] ?? null;
        const growthPct =
          prevAmount !== null && prevAmount > 0
            ? Math.round(((amount - prevAmount) / prevAmount) * 100)
            : null;
        const { color: indicationColor, label: indicationLabel } = getIndicationMeta(p.indication ?? "");
        rows.push({
          key: `${c.ticker}-${p.name}`,
          productName: p.name,
          label,
          indication: p.indication ?? "",
          indicationColor,
          indicationLabel,
          companyTicker: c.ticker,
          companyShortName: c.shortName,
          companySlug: c.slug,
          companyColor: c.color,
          companyLogo: c.logoUrl,
          revenueM: amount,
          revenueValue: amount * 1_000_000,
          currency,
          prevRevenueM: prevAmount,
          growthPct,
        });
      }
    }
    return rows.sort((a, b) => b.revenueM - a.revenueM).slice(0, MAX_PRODUCTS);
  }, [companies, segmentsByTicker, effectiveYear, effectiveCurrency]);

  const currency = products[0]?.currency ?? effectiveCurrency;

  const presentCompanies = useMemo(() => {
    const tickers = new Set(products.map((p) => p.companyTicker));
    return companies.filter((c) => tickers.has(c.ticker));
  }, [companies, products]);

  // Unique indication categories present in current product list, in display order
  const indicationLegend = useMemo(() => {
    const seen = new Map<string, string>(); // label → color
    for (const p of products) {
      if (!seen.has(p.indicationLabel)) seen.set(p.indicationLabel, p.indicationColor);
    }
    return [...seen.entries()].map(([label, color]) => ({ label, color }));
  }, [products]);

  const [selectedIndication, setSelectedIndication] = useState<string | null>(null);

  const displayedProducts = useMemo(
    () =>
      selectedIndication
        ? products.filter((p) => p.indicationLabel === selectedIndication)
        : products,
    [products, selectedIndication],
  );

  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const ProductTick = useMemo(
    () => makeProductTick(products, (slug) => router.push(`/company/${slug}`)),
    [products, router],
  );

  const idx = availableYears.indexOf(effectiveYear ?? 0);

  if (!mounted) return null;

  if (availableYears.length === 0) {
    return (
      <div className="mt-6 flex h-40 items-center justify-center rounded-2xl border border-dashed border-zinc-200 text-sm text-zinc-500">
        Geen productomzetdata beschikbaar voor de geselecteerde bedrijven.
      </div>
    );
  }

  const chartHeight = Math.max(160, displayedProducts.length * 36);

  return (
    <div className="mt-6 rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            Topproducten · boekjaar {effectiveYear}
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            {selectedIndication
              ? `Gefilterd op ${selectedIndication} — klik opnieuw op het label om te wissen.`
              : `Best presterende geneesmiddelen op basis van omzet — top ${MAX_PRODUCTS} over alle geselecteerde bedrijven.`}
          </p>
        </div>

        {availableYears.length > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => idx > 0 && setSelectedYear(availableYears[idx - 1])}
              disabled={idx <= 0}
              className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-vig-navy disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="w-12 text-center text-sm font-semibold tabular-nums text-vig-navy">
              {effectiveYear}
            </span>
            <button
              type="button"
              onClick={() => idx < availableYears.length - 1 && setSelectedYear(availableYears[idx + 1])}
              disabled={idx >= availableYears.length - 1}
              className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-vig-navy disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Indication colour legend — click to filter */}
      {indicationLegend.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-1.5">
          {indicationLegend.map(({ label, color }) => {
            const isActive = selectedIndication === label;
            const isFiltered = selectedIndication !== null;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setSelectedIndication(isActive ? null : label)}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium transition-all duration-150",
                  isActive
                    ? "bg-zinc-100 text-zinc-700 ring-1 ring-zinc-300"
                    : isFiltered
                    ? "text-zinc-300"
                    : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-700",
                )}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ background: color, opacity: isFiltered && !isActive ? 0.3 : 1 }}
                />
                {label}
              </button>
            );
          })}
          {selectedIndication && (
            <button
              type="button"
              onClick={() => setSelectedIndication(null)}
              className="ml-1 rounded-md px-2 py-1 text-[11px] text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
            >
              × Alles
            </button>
          )}
        </div>
      )}

      {/* Company logos */}
      {presentCompanies.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5">
          {presentCompanies.map((c) => (
            <div key={c.ticker} className="flex items-center gap-1.5">
              {c.logoUrl ? (
                <img
                  src={c.logoUrl}
                  alt={c.shortName}
                  className="h-4 w-4 shrink-0 rounded-[3px] object-contain"
                  style={{ background: "#f4f4f5" }}
                />
              ) : (
                <span className="h-2 w-2 shrink-0 rounded-[3px]" style={{ background: c.color }} />
              )}
              <span className="text-[11px] text-zinc-400">{c.shortName}</span>
            </div>
          ))}
        </div>
      )}

      {/* Bar chart */}
      <div className="mt-5 overflow-hidden transition-[height] duration-200" style={{ height: chartHeight }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={displayedProducts}
            layout="vertical"
            margin={{ top: 0, right: 200, left: 12, bottom: 0 }}
          >
            <CartesianGrid stroke="#f1f5f9" horizontal={false} />
            <XAxis
              type="number"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#a1a1aa", fontSize: 11 }}
              tickFormatter={(v: number) => {
                const m = v / 1_000_000;
                if (m >= 1000) {
                  return `${(m / 1000).toLocaleString("nl-NL", { maximumFractionDigits: 0 })} mrd.`;
                }
                return `${Math.round(m).toLocaleString("nl-NL")} mln.`;
              }}
            />
            <YAxis
              type="category"
              dataKey="key"
              axisLine={false}
              tickLine={false}
              tick={<ProductTick />}
              width={172}
            />
            <Tooltip
              cursor={{ fill: "#f4f4f5" }}
              content={({ active, payload }) => {
                if (!active || !payload?.[0]) return null;
                const d = payload[0].payload as ProductRow;
                const growthColor =
                  d.growthPct === null ? undefined
                  : d.growthPct > 0 ? "#10b981"
                  : d.growthPct < 0 ? "#ef4444"
                  : "#a1a1aa";
                return (
                  <div className="rounded-xl border border-zinc-200 bg-white/95 px-3.5 py-2.5 text-xs shadow-lg backdrop-blur">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-[3px]"
                        style={{ background: d.indicationColor }}
                      />
                      <span className="font-semibold text-vig-navy">{d.productName}</span>
                    </div>
                    {d.indication && (
                      <p className="mt-0.5 text-zinc-400">{d.indication}</p>
                    )}
                    <p className="mt-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                      {d.companyShortName}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold tabular-nums text-vig-navy">
                      {formatProductRevenue(d.revenueM, d.currency)}
                    </p>
                    {d.prevRevenueM !== null && (
                      <div className="mt-1.5 flex items-center gap-2 border-t border-zinc-100 pt-1.5">
                        <span className="text-zinc-400">
                          Vorig jaar: {formatProductRevenue(d.prevRevenueM, d.currency)}
                        </span>
                        {d.growthPct !== null && d.growthPct !== 0 && (
                          <span className="font-semibold tabular-nums" style={{ color: growthColor }}>
                            {d.growthPct > 0 ? `↑ ${d.growthPct}%` : `↓ ${Math.abs(d.growthPct)}%`}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              }}
            />
            <RightColumns products={displayedProducts} />
            <Bar
              dataKey="revenueValue"
              radius={[0, 4, 4, 0]}
              maxBarSize={22}
              onMouseEnter={(_: unknown, index: number) => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(null)}
            >
              {products.map((p, i) => (
                <Cell
                  key={p.key}
                  fill={p.indicationColor}
                  opacity={activeIndex !== null && activeIndex !== i ? 0.25 : 1}
                  style={{ transition: "opacity 150ms ease-out" }}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-3 text-xs text-zinc-400">
        Omzet per middel in {currency} · Conversie op basis van vaste koersen · Bron: jaarverslagen
      </p>
    </div>
  );
}
