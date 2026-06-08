"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import dynamic from "next/dynamic";

import { type CompanyAnnualData } from "@/components/compare/indexed-revenue-chart";
import * as Popover from "@radix-ui/react-popover";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { CsvExportButton } from "@/components/csv-export-button";
import type { Company } from "@/data/companies";
import { getHqGroup, type HqGroup } from "@/data/companies";
import type { YearlySegments } from "@/data/segments";
import { convertAmount } from "@/lib/fx";
import { useDisplayCurrency } from "@/lib/currency-context";
import type { CompanyQuote, PricePoint } from "@/lib/yahoo";
import { formatCurrencyCompact } from "@/lib/format";
import { cn } from "@/lib/utils";
import { pickLatestAndPrior } from "./compare-utils";
import type { MiddelenRow } from "@/lib/doorlooptijden-types";

const IndexedPriceChart = dynamic(
  () => import("./indexed-price-chart").then((m) => ({ default: m.IndexedPriceChart })),
  { ssr: false },
);

const KerncijfersTable = dynamic(
  () => import("./tab-kerncijfers").then((m) => ({ default: m.KerncijfersTable })),
  { ssr: false },
);

const PipelineComparisonView = dynamic(
  () => import("./tab-pipeline").then((m) => ({ default: m.PipelineComparisonView })),
  { ssr: false },
);

const HerkomstView = dynamic(
  () => import("./tab-herkomst").then((m) => ({ default: m.HerkomstView })),
  { ssr: false },
);

const RegioComparisonView = dynamic(
  () => import("./tab-afzetmarkten").then((m) => ({ default: m.RegioComparisonView })),
  { ssr: false },
);

const MiddelenView = dynamic(
  () => import("./tab-middelen").then((m) => ({ default: m.MiddelenView })),
  { ssr: false },
);

const MarktoegangtTab = dynamic(
  () => import("./tab-marktoegang").then((m) => ({ default: m.MarktoegangtTab })),
  { ssr: false },
);

const RdPctLineChart = dynamic(
  () => import("./tab-rd-pct").then((m) => ({ default: m.RdPctLineChart })),
  { ssr: false },
);

type CompareTab = "overzicht" | "kerncijfers" | "middelen" | "pijplijn" | "herkomst" | "afzetmarkten" | "marktoegang";

const TABS: { id: CompareTab; label: string }[] = [
  { id: "overzicht",     label: "Omzetprestaties" },
  { id: "kerncijfers",   label: "Kerncijfers" },
  { id: "middelen",      label: "Middelen" },
  { id: "pijplijn",      label: "Pijplijn" },
  { id: "herkomst",      label: "Herkomst" },
  { id: "afzetmarkten",  label: "Afzetmarkten" },
  { id: "marktoegang",   label: "Marktoegang" },
];

const HQ_GROUPS: { id: HqGroup; label: string }[] = [
  { id: "us",     label: "Verenigde Staten" },
  { id: "europe", label: "Europa" },
  { id: "japan",  label: "Japan" },
  { id: "other",  label: "Overig" },
];

interface ComparisonViewProps {
  companies: Company[];
  annualByTicker: Record<string, CompanyAnnualData["data"]>;
  quoteByTicker: Record<string, CompanyQuote | null>;
  pricesByTicker: Record<string, PricePoint[]>;
  segmentsByTicker: Record<string, YearlySegments[]>;
  rdByTicker: Record<string, { absolute: number | null; pct: number | null }>;
  middelen: MiddelenRow[];
}

export function ComparisonView({
  companies,
  annualByTicker,
  quoteByTicker,
  pricesByTicker,
  segmentsByTicker,
  rdByTicker,
  middelen,
}: ComparisonViewProps) {
  const [activeTab, setActiveTab] = useState<CompareTab>("overzicht");
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [yearDir, setYearDir] = useState(0);
  const swipeStartX = useRef<number | null>(null);

  const availableYears = useMemo(() => {
    const yearsSet = new Set<number>();
    for (const annual of Object.values(annualByTicker)) {
      for (const point of annual) {
        if (point.revenue != null) {
          const y = new Date(point.endDate).getUTCFullYear();
          if (y >= 2020) yearsSet.add(y);
        }
      }
    }
    return [...yearsSet].sort((a, b) => a - b);
  }, [annualByTicker]);

  const effectiveYear = selectedYear ?? availableYears[availableYears.length - 1] ?? new Date().getFullYear() - 1;

  function goToYear(year: number) {
    setYearDir(year > effectiveYear ? 1 : -1);
    setSelectedYear(year);
  }
  function goPrevYear() {
    const idx = availableYears.indexOf(effectiveYear);
    if (idx > 0) goToYear(availableYears[idx - 1]);
  }
  function goNextYear() {
    const idx = availableYears.indexOf(effectiveYear);
    if (idx < availableYears.length - 1) goToYear(availableYears[idx + 1]);
  }

  const [selected, setSelected] = useState<Set<string>>(
    new Set(companies.map((c) => c.ticker)),
  );

  const selectedCompanies = useMemo(
    () => companies.filter((c) => selected.has(c.ticker)),
    [companies, selected],
  );

  const groupedCompanies = useMemo(() => {
    const map = new Map<HqGroup, Company[]>();
    for (const g of HQ_GROUPS) map.set(g.id, []);
    for (const c of companies) {
      const g = getHqGroup(c.country);
      map.get(g)?.push(c);
    }
    return map;
  }, [companies]);

  function toggle(ticker: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(ticker)) next.delete(ticker);
      else next.add(ticker);
      return next;
    });
  }

  function selectGroup(group: HqGroup) {
    const tickers = groupedCompanies.get(group)?.map((c) => c.ticker) ?? [];
    setSelected((prev) => {
      const next = new Set(prev);
      tickers.forEach((t) => next.add(t));
      return next;
    });
  }

  function deselectGroup(group: HqGroup) {
    const tickers = groupedCompanies.get(group)?.map((c) => c.ticker) ?? [];
    setSelected((prev) => {
      const next = new Set(prev);
      tickers.forEach((t) => next.delete(t));
      return next;
    });
  }

  const csvRows = useMemo(() =>
    selectedCompanies.map((c) => {
      const { latest, prior, netIncome } = pickLatestAndPrior(annualByTicker[c.ticker] ?? []);
      const revenueYoY = latest && prior && prior !== 0 ? ((latest / prior - 1) * 100).toFixed(1) + "%" : "";
      const netMargin = latest && netIncome !== null && latest !== 0 ? ((netIncome / latest) * 100).toFixed(1) + "%" : "";
      const rd = rdByTicker[c.ticker];
      const quote = quoteByTicker[c.ticker];
      return {
        Bedrijf: c.shortName,
        Ticker: c.ticker,
        Valuta: c.currency,
        "Omzet (laatste jaar)": latest ?? "",
        "Omzetgroei YoY": revenueYoY,
        Nettowinst: netIncome ?? "",
        Nettomarge: netMargin,
        Marktwaarde: quote?.marketCap ?? "",
        "R&D absoluut": rd?.absolute ?? "",
        "R&D / omzet": rd?.pct !== null && rd?.pct !== undefined ? rd.pct.toFixed(1) + "%" : "",
      };
    }), [selectedCompanies, annualByTicker, rdByTicker, quoteByTicker]);

  return (
    <div>
      {/* Company selector — grouped by HQ region, popover per regio */}
      <section className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {HQ_GROUPS.map(({ id, label }) => {
          const group = groupedCompanies.get(id) ?? [];
          if (group.length === 0) return null;
          const allSelected = group.every((c) => selected.has(c.ticker));
          const noneSelected = group.every((c) => !selected.has(c.ticker));
          const selectedCount = group.filter((c) => selected.has(c.ticker)).length;
          const isDefault = allSelected;

          return (
            <Popover.Root key={id}>
              <Popover.Trigger asChild>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04, y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 400, damping: 20 }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                    isDefault
                      ? "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-vig-navy"
                      : "border-vig-navy bg-vig-navy text-white",
                  )}
                >
                  <span className={isDefault ? "text-zinc-500" : "text-white/70"}>
                    {label}
                  </span>
                  <span className={cn("font-semibold", isDefault && "text-vig-navy")}>
                    {selectedCount}/{group.length}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                </motion.button>
              </Popover.Trigger>

              <Popover.Portal>
                <Popover.Content
                  side="bottom"
                  align="start"
                  sideOffset={6}
                  className="z-50 w-64 rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-[0_24px_60px_-20px_rgba(242,140,40,0.18)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
                >
                  {/* Header */}
                  <div className="flex items-center justify-between px-2 py-1.5">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                      {label}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => selectGroup(id)}
                        disabled={allSelected}
                        className="text-[11px] text-zinc-400 transition-colors hover:text-vig-navy disabled:opacity-30"
                      >
                        Alles
                      </button>
                      <span className="text-zinc-300">·</span>
                      <button
                        type="button"
                        onClick={() => deselectGroup(id)}
                        disabled={noneSelected}
                        className="text-[11px] text-zinc-400 transition-colors hover:text-vig-navy disabled:opacity-30"
                      >
                        Geen
                      </button>
                    </div>
                  </div>

                  {/* Company list */}
                  <div className="max-h-72 overflow-y-auto">
                    {group.map((c) => {
                      const active = selected.has(c.ticker);
                      return (
                        <button
                          key={c.ticker}
                          type="button"
                          onClick={() => toggle(c.ticker)}
                          className={cn(
                            "flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left text-sm transition-colors",
                            active ? "bg-vig-blue/5 text-vig-navy" : "text-zinc-700 hover:bg-zinc-50",
                          )}
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ background: c.color }}
                            />
                            {c.shortName}
                          </span>
                          {active && (
                            <span
                              className="h-3.5 w-3.5 shrink-0 rounded-full"
                              style={{ background: c.color, opacity: 0.8 }}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          );
        })}
      </section>

      {/* Tab bar + CSV export */}
      <div className="relative mt-8 flex items-center justify-center">
        <div className="inline-flex rounded-xl bg-zinc-100 p-1">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "relative rounded-lg px-5 py-2 text-sm font-medium transition-colors",
                activeTab === tab.id ? "text-vig-navy" : "text-zinc-500 hover:text-vig-navy",
              )}
            >
              {activeTab === tab.id && (
                <motion.span
                  layoutId="compare-tab-pill"
                  className="absolute inset-0 rounded-lg bg-white shadow-sm"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                />
              )}
              <span className="relative">{tab.label}</span>
            </button>
          ))}
        </div>
        <div className="absolute right-0">
          <CsvExportButton rows={csvRows} filename="vig-vergelijking.csv" label="Exporteer CSV" />
        </div>
      </div>

      {/* Tab: Overzicht */}
      {activeTab === "overzicht" && (
        <div
          className="mt-6"
          onPointerDown={(e) => { swipeStartX.current = e.clientX; }}
          onPointerUp={(e) => {
            if (swipeStartX.current === null) return;
            const delta = e.clientX - swipeStartX.current;
            swipeStartX.current = null;
            if (delta > 50) goPrevYear();
            else if (delta < -50) goNextYear();
          }}
          onPointerCancel={() => { swipeStartX.current = null; }}
        >
          {availableYears.length > 1 && (
            <YearNavigator
              years={availableYears}
              current={effectiveYear}
              onPrev={goPrevYear}
              onNext={goNextYear}
            />
          )}
          <AnimatePresence mode="wait" custom={yearDir}>
            <motion.div
              key={effectiveYear}
              custom={yearDir}
              variants={{
                enter: (d: number) => ({ opacity: 0, x: d * 12 }),
                center: { opacity: 1, x: 0 },
                exit: (d: number) => ({ opacity: 0, x: -(d * 12) }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2"
            >
              <section className="rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
                <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                  Omzet boekjaar {effectiveYear}
                </h2>
                <p className="mt-1 text-sm text-zinc-500">
                  Wie is het grootst? Gesorteerd op omzet, omgerekend naar de geselecteerde valuta.
                </p>
                <div className="mt-6">
                  <RevenueBarChart companies={selectedCompanies} annualByTicker={annualByTicker} year={effectiveYear} />
                </div>
              </section>

              <section className="rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
                <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                  Omzetgroei {effectiveYear} vs. {effectiveYear - 1}
                </h2>
                <p className="mt-1 text-sm text-zinc-500">
                  Wie groeide het hardst? Procentuele omzetverandering t.o.v. vorig boekjaar.
                </p>
                <div className="mt-6">
                  <GrowthBarChart companies={selectedCompanies} annualByTicker={annualByTicker} year={effectiveYear} />
                </div>
              </section>
            </motion.div>
          </AnimatePresence>
        </div>
      )}

      {/* Tab: Kerncijfers */}
      {activeTab === "kerncijfers" && (
        <>
          <KerncijfersTable
            companies={selectedCompanies}
            annualByTicker={annualByTicker}
            quoteByTicker={quoteByTicker}
            rdByTicker={rdByTicker}
          />
          <section className="mt-6 rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
            <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              Koersprestatie vergeleken
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              Geïndexeerde beurskoers — basisjaar = 100. Cross-currency vergelijking.
            </p>
            <div className="mt-4">
              <IndexedPriceChart companies={selectedCompanies} pricesByTicker={pricesByTicker} />
            </div>
          </section>

          <section className="mt-6 rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
            <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              R&D als % van omzet
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              Hoeveel investeren bedrijven in onderzoek ten opzichte van hun omzet?
            </p>
            <div className="mt-4">
              <RdPctLineChart companies={selectedCompanies} annualByTicker={annualByTicker} />
            </div>
          </section>
        </>
      )}

      {/* Tab: Middelen */}
      {activeTab === "middelen" && (
        <MiddelenView
          companies={selectedCompanies}
          segmentsByTicker={segmentsByTicker}
        />
      )}

      {/* Tab: Pijplijn */}
      {activeTab === "pijplijn" && (
        <PipelineComparisonView companies={selectedCompanies} />
      )}

      {/* Tab: Herkomst */}
      {activeTab === "herkomst" && (
        <HerkomstView
          companies={selectedCompanies}
          annualByTicker={annualByTicker}
          quoteByTicker={quoteByTicker}
          rdByTicker={rdByTicker}
        />
      )}

      {/* Tab: Afzetmarkten */}
      {activeTab === "afzetmarkten" && (
        <RegioComparisonView
          companies={selectedCompanies}
          annualByTicker={annualByTicker}
          segmentsByTicker={segmentsByTicker}
        />
      )}

      {/* Tab: Marktoegang */}
      {activeTab === "marktoegang" && (
        <MarktoegangtTab
          companies={companies}
          selected={selected}
          middelen={middelen}
        />
      )}
    </div>
  );
}

function YearNavigator({
  years,
  current,
  onPrev,
  onNext,
}: {
  years: number[];
  current: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  const idx = years.indexOf(current);
  return (
    <div className="flex items-center justify-center gap-2">
      <button
        type="button"
        onClick={onPrev}
        disabled={idx <= 0}
        className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-vig-navy disabled:cursor-not-allowed disabled:opacity-30"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="w-12 text-center text-sm font-semibold tabular-nums text-vig-navy">
        {current}
      </span>
      <button
        type="button"
        onClick={onNext}
        disabled={idx >= years.length - 1}
        className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-vig-navy disabled:cursor-not-allowed disabled:opacity-30"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

function makeLogoTick(
  data: Array<{ ticker: string; shortName: string; logoUrl?: string; slug: string }>,
  onNavigate?: (slug: string) => void,
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return function LogoTick({ x, y, payload }: any) {
    const item = data.find((d) => d.shortName === payload.value);
    if (!item) return null;
    const hasLogo = !!item.logoUrl;
    const safeId = item.ticker.replace(/[^a-zA-Z0-9]/g, "-");
    const maxChars = 19;
    const label = item.shortName.length > maxChars
      ? item.shortName.slice(0, maxChars - 1) + "…"
      : item.shortName;
    return (
      <g
        transform={`translate(${x},${y})`}
        onClick={onNavigate ? () => onNavigate(item.slug) : undefined}
        style={{ cursor: onNavigate ? "pointer" : "default" }}
      >
        {hasLogo && (
          <>
            <defs>
              <clipPath id={`logo-${safeId}`}>
                <rect x={-156} y={-10} width={20} height={20} rx={3} />
              </clipPath>
            </defs>
            <image
              href={item.logoUrl}
              x={-156} y={-10}
              width={20} height={20}
              clipPath={`url(#logo-${safeId})`}
              preserveAspectRatio="xMidYMid meet"
            />
          </>
        )}
        <text
          x={hasLogo ? -132 : -156}
          y={4}
          fill="#374151"
          fontSize={12}
          textAnchor="start"
        >
          {label}
        </text>
      </g>
    );
  };
}

function RevenueBarChart({
  companies,
  annualByTicker,
  year,
}: {
  companies: Company[];
  annualByTicker: Record<string, CompanyAnnualData["data"]>;
  year: number;
}) {
  const { displayCurrency } = useDisplayCurrency();
  const [mounted, setMounted] = useState(false);
  const router = useRouter();
  useEffect(() => setMounted(true), []);

  const effectiveCurrency = displayCurrency === "original" ? "EUR" : displayCurrency;
  const showEurFallbackNote = displayCurrency === "original";

  const data = useMemo(() => {
    return companies
      .map((c) => {
        const annual = annualByTicker[c.ticker] ?? [];
        const row = annual.find((p) => p.revenue != null && new Date(p.endDate).getUTCFullYear() === year);
        if (!row || row.revenue == null) return null;
        const disp = convertAmount(row.revenue, c.currency, effectiveCurrency);
        return {
          ticker: c.ticker,
          shortName: c.shortName,
          slug: c.slug,
          logoUrl: c.logoUrl ?? undefined,
          value: disp.amount,
          currency: disp.currency,
        };
      })
      .filter((d): d is NonNullable<typeof d> => d !== null)
      .sort((a, b) => b.value - a.value);
  }, [companies, annualByTicker, effectiveCurrency, year]);

  const currency = data[0]?.currency ?? "EUR";
  const chartHeight = Math.max(260, data.length * 34);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const LogoTick = useMemo(
    () => makeLogoTick(data, (slug) => router.push(`/company/${slug}`)),
    [data, router],
  );

  if (!mounted || data.length === 0) return <div style={{ height: chartHeight }} />;

  return (
    <div>
      <div style={{ height: chartHeight }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 72, left: 20, bottom: 0 }}>
            <CartesianGrid stroke="#f1f5f9" horizontal={false} />
            <XAxis
              type="number"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#a1a1aa", fontSize: 11 }}
              tickFormatter={(v: number) => formatCurrencyCompact(v, currency)}
            />
            <YAxis
              type="category"
              dataKey="shortName"
              axisLine={false}
              tickLine={false}
              tick={<LogoTick />}
              width={160}
            />
            <Tooltip
              cursor={{ fill: "#f4f4f5" }}
              content={({ active, payload }) => {
                if (!active || !payload?.[0]) return null;
                const d = payload[0].payload as typeof data[0];
                return (
                  <div className="rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
                    <p className="font-semibold text-vig-navy">{d.shortName}</p>
                    <p className="mt-0.5 tabular-nums text-zinc-600">{formatCurrencyCompact(d.value, d.currency)}</p>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="value"
              radius={[0, 4, 4, 0]}
              maxBarSize={22}
              style={{ cursor: "pointer" }}
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              onClick={(d: any) => router.push(`/company/${d.slug}`)}
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              onMouseEnter={(_: any, index: number) => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(null)}
            >
              {data.map((entry, i) => (
                <Cell
                  key={entry.ticker}
                  fill="#0B2E4A"
                  opacity={activeIndex !== null && activeIndex !== i ? 0.35 : 1}
                  style={{ transition: "opacity 150ms ease-out" }}
                />
              ))}
              <LabelList
                dataKey="value"
                position="right"
                formatter={(v: unknown) => formatCurrencyCompact(v as number, currency)}
                style={{ fontSize: 11, fill: "#a1a1aa" }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {showEurFallbackNote && (
        <p className="mt-2 text-[11px] text-zinc-400">
          Omzet weergegeven in EUR — &ldquo;Origineel&rdquo; is niet vergelijkbaar over valuta&apos;s heen (JPY vs USD vs CHF).
        </p>
      )}
    </div>
  );
}

function GrowthBarChart({
  companies,
  annualByTicker,
  year,
}: {
  companies: Company[];
  annualByTicker: Record<string, CompanyAnnualData["data"]>;
  year: number;
}) {
  const [mounted, setMounted] = useState(false);
  const router = useRouter();
  useEffect(() => setMounted(true), []);

  const data = useMemo(() => {
    return companies
      .map((c) => {
        const annual = annualByTicker[c.ticker] ?? [];
        const current = annual.find((p) => p.revenue != null && new Date(p.endDate).getUTCFullYear() === year);
        const prior = annual.find((p) => p.revenue != null && new Date(p.endDate).getUTCFullYear() === year - 1);
        if (!current?.revenue || !prior?.revenue || prior.revenue === 0) return null;
        const growth = ((current.revenue - prior.revenue) / prior.revenue) * 100;
        return {
          ticker: c.ticker,
          shortName: c.shortName,
          slug: c.slug,
          logoUrl: c.logoUrl ?? undefined,
          growth,
        };
      })
      .filter((d): d is NonNullable<typeof d> => d !== null)
      .sort((a, b) => b.growth - a.growth);
  }, [companies, annualByTicker, year]);

  const chartHeight = Math.max(260, data.length * 34);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const LogoTick = useMemo(
    () => makeLogoTick(data, (slug) => router.push(`/company/${slug}`)),
    [data, router],
  );

  if (!mounted || data.length === 0) return <div style={{ height: chartHeight }} />;

  return (
    <div style={{ height: chartHeight }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 64, left: 20, bottom: 0 }}>
          <CartesianGrid stroke="#f1f5f9" horizontal={false} />
          <XAxis
            type="number"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#a1a1aa", fontSize: 11 }}
            tickFormatter={(v: number) => `${v > 0 ? "+" : ""}${v.toFixed(0)}%`}
          />
          <YAxis
            type="category"
            dataKey="shortName"
            axisLine={false}
            tickLine={false}
            tick={<LogoTick />}
            width={172}
          />
          <Tooltip
            cursor={{ fill: "#f4f4f5" }}
            content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null;
              const d = payload[0].payload as typeof data[0];
              const pos = d.growth >= 0;
              return (
                <div className="rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
                  <p className="font-semibold text-vig-navy">{d.shortName}</p>
                  <p className={cn("mt-0.5 font-medium tabular-nums", pos ? "text-emerald-600" : "text-rose-600")}>
                    {pos ? "+" : ""}{d.growth.toFixed(1)}%
                  </p>
                </div>
              );
            }}
          />
          <Bar
            dataKey="growth"
            radius={[0, 4, 4, 0]}
            maxBarSize={22}
            style={{ cursor: "pointer" }}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            onClick={(d: any) => router.push(`/company/${d.slug}`)}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            onMouseEnter={(_: any, index: number) => setActiveIndex(index)}
            onMouseLeave={() => setActiveIndex(null)}
          >
            {data.map((entry, i) => (
              <Cell
                key={entry.ticker}
                fill={entry.growth >= 0 ? "#10b981" : "#f43f5e"}
                opacity={activeIndex !== null && activeIndex !== i ? 0.35 : 1}
                style={{ transition: "opacity 150ms ease-out" }}
              />
            ))}
            <LabelList
              dataKey="growth"
              position="right"
              formatter={(v: unknown) => { const n = v as number; return `${n > 0 ? "+" : ""}${n.toFixed(1)}%`; }}
              style={{ fontSize: 11, fill: "#a1a1aa" }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

