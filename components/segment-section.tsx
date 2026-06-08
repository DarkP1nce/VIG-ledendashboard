"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Check, TrendingUp } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from "recharts";
import { SegmentPie } from "@/components/charts/segment-pie";
import type { YearlySegments } from "@/data/segments";
import { useDisplayCurrency } from "@/lib/currency-context";
import { convertAmount } from "@/lib/fx";
import { cn } from "@/lib/utils";

const VIG_ORANGE = "#ff6f32";

// ── Jaar-dropdown ──────────────────────────────────────────────────────────────
function YearDropdown({
  years,
  value,
  onChange,
}: {
  years:    number[];
  value:    number;
  onChange: (year: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded-xl bg-zinc-100 px-3 py-1.5 text-sm font-semibold text-zinc-800 transition duration-[160ms] ease-out hover:bg-zinc-200 active:scale-[0.97] active:bg-zinc-300"
      >
        {value}
        <ChevronDown className={cn(
          "h-4 w-4 text-zinc-400 transition-transform duration-200",
          open && "rotate-180",
        )} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: -6 }}
            transition={{ duration: 0.14, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute left-0 top-full z-20 mt-2 min-w-[88px] origin-top-left overflow-hidden rounded-2xl border border-zinc-200/70 bg-white/90 py-1.5 shadow-xl shadow-zinc-900/10 backdrop-blur-xl"
          >
            {years.map((year) => (
              <button
                key={year}
                type="button"
                onClick={() => { onChange(year); setOpen(false); }}
                className={cn(
                  "flex w-full items-center gap-2.5 px-3.5 py-[7px] text-sm transition-colors",
                  year === value
                    ? "font-semibold text-vig-navy"
                    : "font-medium text-zinc-500 hover:bg-zinc-50/80 hover:text-zinc-800",
                )}
              >
                <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                  {year === value && <Check className="h-3.5 w-3.5 text-vig-blue" strokeWidth={2.5} />}
                </span>
                {year}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Hulpfuncties ───────────────────────────────────────────────────────────────
function formatRevenue(revenueM: number, currency: string): string {
  if (revenueM >= 1000) {
    return `${(revenueM / 1000).toLocaleString("nl-NL", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} mrd. ${currency}`;
  }
  return `${Math.round(revenueM).toLocaleString("nl-NL")} mln. ${currency}`;
}

// ── Tooltip voor trendgrafiek ──────────────────────────────────────────────────
interface TrendTooltipProps {
  active?:   boolean;
  payload?:  { value: number }[];
  label?:    string | number;
  currency:  string;
}

function TrendTooltip({ active, payload, label, currency }: TrendTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-3 py-2 shadow-lg dark:border-white/10 dark:bg-zinc-900">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-vig-navy dark:text-white">
        {formatRevenue(payload[0].value, currency)}
      </p>
    </div>
  );
}

// ── Product-trendgrafiek ───────────────────────────────────────────────────────
function ProductTrendChart({
  productName,
  allYears,
  sourceCurrency,
}: {
  productName:    string;
  allYears:       YearlySegments[];
  sourceCurrency: string;
}) {
  const { displayCurrency } = useDisplayCurrency();

  const chartData = allYears
    .filter((y) => y.topProducts?.some((p) => p.name === productName))
    .map((y) => {
      const product = y.topProducts!.find((p) => p.name === productName)!;
      const { amount, currency } = convertAmount(product.revenueM, sourceCurrency, displayCurrency);
      return { jaar: y.fiscalYear, omzet: Math.round(amount), currency };
    })
    .sort((a, b) => a.jaar - b.jaar);

  if (chartData.length < 2) return null;

  const effectiveCurrency = chartData[0]?.currency ?? sourceCurrency;
  const maxOmzet = Math.max(...chartData.map((d) => d.omzet));

  return (
    <div className="mt-3 rounded-xl bg-zinc-50 px-3 pb-3 pt-2.5 dark:bg-zinc-800/50">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
        Omzettrend · mln. {effectiveCurrency}
      </p>
      <ResponsiveContainer width="100%" height={110}>
        <BarChart
          data={chartData}
          barSize={28}
          margin={{ top: 4, right: 4, left: -20, bottom: 0 }}
        >
          <XAxis
            dataKey="jaar"
            tick={{ fontSize: 11, fill: "currentColor", opacity: 0.5 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 10, fill: "currentColor", opacity: 0.4 }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
            width={50}
            tickFormatter={(v: number) =>
              v >= 1000 ? `${(v / 1000).toFixed(1)}B` : `${v}M`
            }
          />
          <Tooltip
            content={<TrendTooltip currency={effectiveCurrency} />}
            cursor={{ fill: "currentColor", opacity: 0.04 }}
          />
          <Bar dataKey="omzet" radius={[5, 5, 0, 0]}>
            {chartData.map((entry) => (
              <Cell
                key={entry.jaar}
                fill={entry.omzet === maxOmzet ? VIG_ORANGE : `${VIG_ORANGE}55`}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Hoofdcomponent ─────────────────────────────────────────────────────────────
interface SegmentSectionProps {
  allYears:  YearlySegments[];
  source?:   string;
  currency?: string;
}

export function SegmentSection({ allYears, source, currency = "" }: SegmentSectionProps) {
  const sorted = [...allYears].sort((a, b) => b.fiscalYear - a.fiscalYear);
  const [selectedYear, setSelectedYear] = useState(sorted[0]?.fiscalYear);
  const [selectedProduct, setSelectedProduct] = useState<string | null>(null);
  const { displayCurrency } = useDisplayCurrency();

  // Reset productselectie bij jaarwissel
  useEffect(() => { setSelectedProduct(null); }, [selectedYear]);

  const data = sorted.find((y) => y.fiscalYear === selectedYear) ?? sorted[0];
  if (!data) return null;

  // Welke producten hebben data in meerdere jaren? (trendgrafiek alleen dan zinvol)
  const multiYearProducts = new Set(
    allYears
      .flatMap((y) => y.topProducts ?? [])
      .map((p) => p.name)
      .filter((name) => allYears.filter((y) => y.topProducts?.some((p) => p.name === name)).length > 1)
  );

  return (
    <div className="rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
      <div className="flex items-center gap-3">
        {sorted.length > 1 && (
          <YearDropdown
            years={sorted.map((y) => y.fiscalYear)}
            value={selectedYear!}
            onChange={setSelectedYear}
          />
        )}
        <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
          Segmentoverzicht
        </span>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            Ziektegebieden
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            Aandeel van omzet, boekjaar {data.fiscalYear}.
          </p>
          <div className="mt-6">
            <SegmentPie
              ariaLabel="Verdeling per ziektegebied"
              data={data.therapeuticAreas.map((t) => ({
                name: t.name,
                revenueShare: t.revenueShare,
              }))}
            />
          </div>
        </div>

        <div className="lg:border-l lg:pl-6">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            Geografische omzet
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            Aandeel van omzet, boekjaar {data.fiscalYear}.
          </p>
          <div className="mt-6">
            <SegmentPie
              ariaLabel="Verdeling per regio"
              data={data.geographicSegments.map((g) => ({
                name: g.region,
                revenueShare: g.revenueShare,
              }))}
            />
          </div>
        </div>
      </div>

      {data.topProducts && data.topProducts.length > 0 && (
        <div className="mt-6 border-t border-zinc-100 pt-6 dark:border-white/5">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            Topproducten
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            Omzet per product, boekjaar {data.fiscalYear}.
            {multiYearProducts.size > 0 && (
              <span className="ml-1 text-zinc-400">Klik op een product voor de trend.</span>
            )}
          </p>

          <ul className="mt-4 space-y-1">
            {(() => {
              const converted = data.topProducts!.map((p) => {
                const { amount, currency: effectiveCurrency } = convertAmount(
                  p.revenueM, currency, displayCurrency,
                );
                return { ...p, convertedM: amount, effectiveCurrency };
              });
              const maxConverted = converted[0]?.convertedM ?? 1;

              return converted.map((product, i) => {
                const pct       = (product.convertedM / maxConverted) * 100;
                const hasTrend  = multiYearProducts.has(product.name);
                const isOpen    = selectedProduct === product.name;

                return (
                  <li key={product.name}>
                    <button
                      type="button"
                      onClick={() => hasTrend
                        ? setSelectedProduct(isOpen ? null : product.name)
                        : undefined
                      }
                      className={cn(
                        "w-full rounded-xl px-2 py-2 text-left transition-colors duration-150",
                        hasTrend
                          ? "cursor-pointer hover:bg-zinc-50 dark:hover:bg-white/[0.03]"
                          : "cursor-default",
                        isOpen && "bg-zinc-50 dark:bg-white/[0.03]",
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-4 shrink-0 text-right text-[11px] font-semibold text-zinc-300 dark:text-zinc-600">
                          {i + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-1.5 truncate">
                              <span className={cn(
                                "text-sm font-semibold transition-colors",
                                isOpen
                                  ? "text-vig-orange"
                                  : "text-zinc-800 dark:text-zinc-100",
                              )}>
                                {product.name}
                              </span>
                              {product.indication && (
                                <span className="text-[11px] text-zinc-400">
                                  {product.indication}
                                </span>
                              )}
                              {hasTrend && (
                                <TrendingUp className={cn(
                                  "h-3 w-3 shrink-0 transition-colors",
                                  isOpen ? "text-vig-orange" : "text-zinc-300",
                                )} />
                              )}
                            </div>
                            <span className="shrink-0 text-xs font-medium tabular-nums text-zinc-500">
                              {formatRevenue(product.convertedM, product.effectiveCurrency)}
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                            <div
                              className={cn(
                                "h-full rounded-full transition-[width] duration-300 ease-out",
                                isOpen ? "bg-vig-orange" : "bg-vig-orange/70",
                              )}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </button>

                    {/* Trendgrafiek — inline expand */}
                    <AnimatePresence initial={false}>
                      {isOpen && hasTrend && (
                        <motion.div
                          key={`trend-${product.name}`}
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
                          style={{ overflow: "hidden" }}
                          className="px-2"
                        >
                          <ProductTrendChart
                            productName={product.name}
                            allYears={allYears}
                            sourceCurrency={currency}
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </li>
                );
              });
            })()}
          </ul>
        </div>
      )}

      {source && (
        <p className="mt-6 text-xs text-zinc-400">Bron: {source}</p>
      )}
    </div>
  );
}
