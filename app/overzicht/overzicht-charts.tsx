"use client";

import { useEffect, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Sector,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrencyCompact } from "@/lib/format";
import { useDisplayCurrency } from "@/lib/currency-context";
import { convertAmount } from "@/lib/fx";

interface TrendPoint  { year: string; totalUsd: number }
interface GrowthPoint { year: string; growthPct: number }
interface GeoDatum    { label: string; pct: number; color: string }
interface PhaseDatum  { label: string; count: number; color: string }

// ── Shared animation hook ─────────────────────────────────────────────────────

function useAnimatedValue(target: number, duration = 1400): number {
  const [display, setDisplay] = useState(0);
  const rafRef = useRef<number | null>(null);
  useEffect(() => {
    const start = performance.now();
    function tick(now: number) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(eased * target);
      if (progress < 1) rafRef.current = requestAnimationFrame(tick);
    }
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current !== null) cancelAnimationFrame(rafRef.current); };
  }, [target, duration]);
  return display;
}

// ── Hero stat grid + KPI strip ────────────────────────────────────────────────

interface HeroStatsProps {
  totalRevenueUsd:       number;
  totalRDUsd:            number;
  companiesCount:        number;
  phase3PlusCount:       number;
  avgRDPct:              number;
  uniqueTherapeuticAreas: number;
  topArea:               [string, number] | undefined;
}

export function OverzichtHeroStats({
  totalRevenueUsd,
  companiesCount,
  phase3PlusCount,
  avgRDPct,
}: Omit<HeroStatsProps, "totalRDUsd" | "uniqueTherapeuticAreas" | "topArea">) {
  const { displayCurrency } = useDisplayCurrency();

  const animCompanies  = useAnimatedValue(companiesCount);
  const animRevenue    = useAnimatedValue(totalRevenueUsd);
  const animPhase3     = useAnimatedValue(phase3PlusCount);
  const animRdPct      = useAnimatedValue(avgRDPct);

  function fmtUsd(usd: number): string {
    const { amount, currency } = convertAmount(usd, "USD", displayCurrency);
    return formatCurrencyCompact(amount, currency) ?? "—";
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-2xl border border-zinc-200/70 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
        <p className="font-display text-4xl font-semibold tabular-nums tracking-tight text-vig-navy">
          {Math.round(animCompanies)}
        </p>
        <p className="mt-2 text-sm text-zinc-500">beursgenoteerde leden</p>
      </div>
      <div className="rounded-2xl bg-vig-navy p-5 transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:hover:brightness-100 motion-reduce:transition-none">
        <p className="font-display text-3xl font-semibold leading-tight tracking-tight text-white tabular-nums">
          {fmtUsd(animRevenue)}
        </p>
        <p className="mt-2 text-sm text-white/60">gecombineerde omzet</p>
      </div>
      <div className="rounded-2xl border border-zinc-200/70 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
        <p className="font-display text-4xl font-semibold tabular-nums tracking-tight text-vig-navy">
          {Math.round(animPhase3)}
        </p>
        <p className="mt-2 text-sm text-zinc-500">fase III+ kandidaten</p>
      </div>
      <div className="rounded-2xl bg-vig-navy p-5 transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:hover:brightness-100 motion-reduce:transition-none">
        <p className="font-display text-4xl font-semibold tabular-nums tracking-tight text-white">
          {animRdPct.toFixed(1)}%
        </p>
        <p className="mt-2 text-sm text-white/60">gemiddelde R&amp;D-intensiteit</p>
      </div>
    </div>
  );
}

interface KpiStripProps {
  totalRDUsd:             number;
  uniqueTherapeuticAreas: number;
  topArea:                [string, number] | undefined;
}

export function OverzichtKpiStrip({ totalRDUsd, uniqueTherapeuticAreas, topArea }: KpiStripProps) {
  const { displayCurrency } = useDisplayCurrency();

  const animAreas      = useAnimatedValue(uniqueTherapeuticAreas);
  const animRD         = useAnimatedValue(totalRDUsd);
  const animCandidates = useAnimatedValue(topArea?.[1] ?? 0);

  function fmtUsd(usd: number): string {
    const { amount, currency } = convertAmount(usd, "USD", displayCurrency);
    return formatCurrencyCompact(amount, currency) ?? "—";
  }

  return (
    <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div className="rounded-2xl border border-zinc-200/70 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
        <p className="font-display text-4xl font-semibold tabular-nums tracking-tight text-vig-navy">
          {Math.round(animAreas)}
        </p>
        <p className="mt-2 text-sm text-zinc-500">ziektegebieden vertegenwoordigd</p>
      </div>
      <div className="rounded-2xl border border-zinc-200/70 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
        <p className="font-display text-3xl font-semibold tabular-nums leading-tight tracking-tight text-vig-navy">
          {fmtUsd(animRD)}
        </p>
        <p className="mt-2 text-sm text-zinc-500">totale R&amp;D-investering</p>
      </div>
      <div className="rounded-2xl border border-zinc-200/70 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
        <p className="font-display text-2xl font-semibold tracking-tight text-vig-navy">
          {topArea?.[0] ?? "—"}
        </p>
        <p className="mt-1 text-xs tabular-nums text-vig-orange">
          {Math.round(animCandidates)} kandidaten
        </p>
        <p className="mt-1 text-sm text-zinc-500">meest actieve ziektegebied in de pijplijn</p>
      </div>
    </div>
  );
}

// ── Charts ────────────────────────────────────────────────────────────────────

interface ChartsProps {
  trendData:       TrendPoint[];
  growthData:      GrowthPoint[];
  geoDistribution: GeoDatum[];
  pipelineByPhase: PhaseDatum[];
  totalRDUsd:      number;
  totalCandidates: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function GeoActiveShape(props: any) {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
  return (
    <Sector
      cx={cx}
      cy={cy}
      innerRadius={innerRadius - 2}
      outerRadius={outerRadius + 7}
      startAngle={startAngle}
      endAngle={endAngle}
      fill={fill}
    />
  );
}

export function OverzichtCharts({
  trendData,
  growthData,
  geoDistribution,
  pipelineByPhase,
  totalRDUsd,
  totalCandidates,
}: ChartsProps) {
  const [mounted, setMounted] = useState(false);
  const [geoActiveIndex, setGeoActiveIndex] = useState<number | null>(null);
  useEffect(() => setMounted(true), []);

  const { displayCurrency } = useDisplayCurrency();

  function fmtUsd(usd: number): string {
    const { amount, currency } = convertAmount(usd, "USD", displayCurrency);
    return formatCurrencyCompact(amount, currency) ?? "—";
  }

  const chartCurrency = convertAmount(1, "USD", displayCurrency).currency;
  const displayTrendData = trendData.map((d) => ({
    year: d.year,
    amount: convertAmount(d.totalUsd, "USD", displayCurrency).amount,
  }));

  return (
    <div className="mt-12 space-y-6">

      {/* Row 1: Sector trend + Geo donut */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[3fr_2fr]">

        {/* Sector revenue trend */}
        <div className="rounded-2xl border border-zinc-200/70 bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Sectoromzet 2022 — 2025
          </p>
          <p className="mt-1 font-display text-xl font-semibold tracking-tight text-vig-navy">
            Gecombineerde omzet alle leden
          </p>

          {/* Growth badges */}
          {growthData.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {growthData.map((g) => (
                <span
                  key={g.year}
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                    g.growthPct >= 0
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-rose-50 text-rose-700"
                  }`}
                >
                  {g.year}: {g.growthPct >= 0 ? "+" : ""}{g.growthPct.toFixed(1)}%
                </span>
              ))}
            </div>
          )}

          <div className="mt-4 h-[200px]">
            {mounted && displayTrendData.length >= 2 && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={displayTrendData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#F28C28" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#F28C28" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#f1f5f9" strokeDasharray="0" vertical={false} />
                  <XAxis
                    dataKey="year"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#71717a", fontSize: 12 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#71717a", fontSize: 12 }}
                    width={56}
                    tickFormatter={(v: number) => formatCurrencyCompact(v, chartCurrency) ?? ""}
                  />
                  <Tooltip
                    cursor={{ stroke: "#e4e4e7", strokeWidth: 1 }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.[0]) return null;
                      return (
                        <div className="rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
                          <p className="font-semibold text-vig-navy">{label}</p>
                          <p className="mt-0.5 tabular-nums text-zinc-600">
                            {formatCurrencyCompact(payload[0].value as number, chartCurrency)}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="amount"
                    stroke="#F28C28"
                    strokeWidth={2.5}
                    fill="url(#areaFill)"
                    dot={{ r: 4, strokeWidth: 0, fill: "#F28C28" }}
                    activeDot={{ r: 6, strokeWidth: 0 }}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
          <p className="mt-3 text-xs text-zinc-400">
            2025 op basis van beschikbare data · R&D alle leden gecombineerd:{" "}
            <span className="font-medium text-zinc-600">{fmtUsd(totalRDUsd)}</span>
          </p>
        </div>

        {/* Geo donut */}
        <div className="rounded-2xl border border-zinc-200/70 bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Geografische verdeling
          </p>
          <p className="mt-1 font-display text-xl font-semibold tracking-tight text-vig-navy">
            Omzet per markt
          </p>
          <div className="mt-4 h-[160px]">
            {mounted && (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={geoDistribution}
                    dataKey="pct"
                    nameKey="label"
                    innerRadius={46}
                    outerRadius={74}
                    paddingAngle={2}
                    strokeWidth={2}
                    stroke="white"
                    isAnimationActive={false}
                    activeShape={GeoActiveShape}
                    onMouseEnter={(_: unknown, index: number) => setGeoActiveIndex(index)}
                    onMouseLeave={() => setGeoActiveIndex(null)}
                  >
                    {geoDistribution.map((d, i) => (
                      <Cell
                        key={i}
                        fill={d.color}
                        opacity={geoActiveIndex !== null && geoActiveIndex !== i ? 0.5 : 1}
                        style={{ transition: "opacity 150ms ease-out" }}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.[0]) return null;
                      const d = payload[0].payload as GeoDatum;
                      return (
                        <div className="rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
                          <p className="font-semibold text-vig-navy">{d.label}</p>
                          <p className="mt-0.5 tabular-nums text-zinc-600">{d.pct.toFixed(1)}%</p>
                        </div>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <ul className="mt-3 space-y-1.5 border-t border-zinc-100 pt-3">
            {geoDistribution.map((d, i) => (
              <li
                key={d.label}
                className="flex cursor-default items-center justify-between text-xs"
                style={{
                  opacity: geoActiveIndex !== null && geoActiveIndex !== i ? 0.4 : 1,
                  transition: "opacity 150ms ease-out",
                }}
                onMouseEnter={() => setGeoActiveIndex(i)}
                onMouseLeave={() => setGeoActiveIndex(null)}
              >
                <span className="flex items-center gap-2">
                  <span
                    className="shrink-0 rounded-full"
                    style={{
                      backgroundColor: d.color,
                      width: geoActiveIndex === i ? 10 : 8,
                      height: geoActiveIndex === i ? 10 : 8,
                      transition: "width 150ms ease-out, height 150ms ease-out",
                    }}
                  />
                  <span className="text-zinc-600">{d.label}</span>
                </span>
                <span className="tabular-nums font-semibold text-vig-navy">{d.pct.toFixed(1)}%</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Row 2: Pipeline by phase */}
      <div className="rounded-2xl border border-zinc-200/70 bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Klinische pijplijn
            </p>
            <p className="mt-1 font-display text-xl font-semibold tracking-tight text-vig-navy">
              Totaal aantal middelen per fase
            </p>
          </div>
          <div className="shrink-0 rounded-full bg-vig-navy px-3 py-1 text-sm font-semibold text-white">
            {totalCandidates} totaal
          </div>
        </div>

        <div className="mt-6 h-[220px]">
          {mounted && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={pipelineByPhase}
                margin={{ top: 28, right: 16, left: 0, bottom: 0 }}
                barCategoryGap="28%"
              >
                <CartesianGrid stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#71717a", fontSize: 13 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#71717a", fontSize: 12 }}
                  width={32}
                />
                <Tooltip
                  cursor={{ fill: "#f8fafc" }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.[0]) return null;
                    return (
                      <div className="rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
                        <p className="font-semibold text-vig-navy">{label}</p>
                        <p className="mt-0.5 tabular-nums text-zinc-600">
                          {payload[0].value} kandidaten
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={80}>
                  {pipelineByPhase.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                  <LabelList
                    dataKey="count"
                    position="top"
                    style={{ fontSize: 15, fontWeight: 700, fill: "#0B2E4A" }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-zinc-100 pt-4">
          {pipelineByPhase.map((p) => (
            <div key={p.label} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
              <span className="text-xs text-zinc-500">{p.label}</span>
              <span className="text-xs font-semibold text-vig-navy">{p.count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
