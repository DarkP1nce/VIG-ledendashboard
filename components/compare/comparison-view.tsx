"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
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

import { type CompanyAnnualData } from "@/components/compare/indexed-revenue-chart";
import { IndexedPriceChart } from "@/components/compare/indexed-price-chart";
import * as Popover from "@radix-ui/react-popover";
import { ChevronDown, Pause, Play } from "lucide-react";
import { CompanyMonogram } from "@/components/company-monogram";
import { CsvExportButton } from "@/components/csv-export-button";
import type { Company } from "@/data/companies";
import { getHqGroup, type HqGroup } from "@/data/companies";
import { PIPELINES } from "@/data/pipeline";
import type { Region, YearlySegments } from "@/data/segments";
import { convertAmount, toUsdEquivalent } from "@/lib/fx";
import { useDisplayCurrency } from "@/lib/currency-context";
import type { CompanyQuote, PricePoint } from "@/lib/yahoo";
import {
  formatCurrencyCompact,
  formatPercentChange,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { RegioTrendChart, type RegioTrendRow } from "@/components/compare/regio-trend-chart";
import { RegioWorldMap } from "@/components/compare/regio-world-map";

type CompareTab = "overzicht" | "kerncijfers" | "pijplijn" | "herkomst" | "afzetmarkten";

const TABS: { id: CompareTab; label: string }[] = [
  { id: "overzicht",     label: "Omzetprestaties" },
  { id: "kerncijfers",   label: "Kerncijfers" },
  { id: "pijplijn",      label: "Pijplijn" },
  { id: "herkomst",      label: "Herkomst" },
  { id: "afzetmarkten",  label: "Afzetmarkten" },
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
}

export function ComparisonView({
  companies,
  annualByTicker,
  quoteByTicker,
  pricesByTicker,
  segmentsByTicker,
  rdByTicker,
}: ComparisonViewProps) {
  const [activeTab, setActiveTab] = useState<CompareTab>("overzicht");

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
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border bg-white p-6 shadow-card">
            <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              Omzet meest recente boekjaar
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              Wie is het grootst? Gesorteerd op omzet, omgerekend naar de geselecteerde valuta.
            </p>
            <div className="mt-6">
              <RevenueBarChart companies={selectedCompanies} annualByTicker={annualByTicker} />
            </div>
          </section>

          <section className="rounded-2xl border bg-white p-6 shadow-card">
            <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              Omzetgroei t.o.v. vorig jaar
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              Wie groeide het hardst? Procentuele omzetverandering laatste boekjaar.
            </p>
            <div className="mt-6">
              <GrowthBarChart companies={selectedCompanies} annualByTicker={annualByTicker} />
            </div>
          </section>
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
          <section className="mt-6 rounded-2xl border bg-white p-6 shadow-card">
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
        </>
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
    </div>
  );
}

type KernSort = "marktwaarde" | "omzet" | "yoy" | "brutomarge" | "opmarge" | "marge" | "rd";

function KerncijfersTable({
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
  const [sortKey, setSortKey] = useState<KernSort>("marktwaarde");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [activeHint, setActiveHint] = useState<{ key: KernSort; label: string; hint: string; x: number; y: number } | null>(null);

  function handleSort(key: KernSort) {
    if (sortKey === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  const rows = useMemo(() => {
    const data = companies.map((c) => {
      const { latest, prior, netIncome, grossProfit, operatingIncome } = pickLatestAndPrior(annualByTicker[c.ticker] ?? []);
      const revenueYoY = latest && prior && prior !== 0 ? (latest / prior - 1) * 100 : null;
      const brutomarge = latest && grossProfit !== null && latest !== 0 ? (grossProfit / latest) * 100 : null;
      const opmarge = latest && operatingIncome !== null && latest !== 0 ? (operatingIncome / latest) * 100 : null;
      const netMargin = latest && netIncome !== null && latest !== 0 ? (netIncome / latest) * 100 : null;
      const quote = quoteByTicker[c.ticker];

      // Sort key: always USD so ranking is stable across display-currency changes
      const revenueUsd = latest != null ? toUsdEquivalent(latest, c.currency) : null;
      const marketCapUsd = quote?.marketCap != null ? toUsdEquivalent(quote.marketCap, c.currency) : null;

      // Display: convert to selected currency
      const revenueDisp = latest != null ? convertAmount(latest, c.currency, displayCurrency) : null;
      const marketCapDisp = quote?.marketCap != null ? convertAmount(quote.marketCap, c.currency, displayCurrency) : null;

      const rdPct = rdByTicker[c.ticker]?.pct ?? null;
      return { company: c, revenueUsd, revenueYoY, brutomarge, opmarge, netMargin, marketCapUsd, revenueDisp, marketCapDisp, rdPct };
    });
    return [...data].sort((a, b) => {
      let va: number | null;
      let vb: number | null;
      if (sortKey === "marktwaarde") { va = a.marketCapUsd; vb = b.marketCapUsd; }
      else if (sortKey === "omzet") { va = a.revenueUsd; vb = b.revenueUsd; }
      else if (sortKey === "yoy") { va = a.revenueYoY; vb = b.revenueYoY; }
      else if (sortKey === "brutomarge") { va = a.brutomarge; vb = b.brutomarge; }
      else if (sortKey === "opmarge") { va = a.opmarge; vb = b.opmarge; }
      else if (sortKey === "marge") { va = a.netMargin; vb = b.netMargin; }
      else { va = a.rdPct; vb = b.rdPct; }
      if (va === null && vb === null) return 0;
      if (va === null) return 1;
      if (vb === null) return -1;
      return sortDir === "desc" ? vb - va : va - vb;
    });
  }, [companies, annualByTicker, quoteByTicker, rdByTicker, sortKey, sortDir, displayCurrency]);

  function SortIcon({ active, dir }: { active: boolean; dir: "asc" | "desc" }) {
    if (!active) return <span className="ml-1 text-zinc-300">↕</span>;
    return <span className="ml-1">{dir === "desc" ? "↓" : "↑"}</span>;
  }

  function ColBtn({ sortK, label, hint }: { sortK: KernSort; label: string; hint?: string }) {
    return (
      <button
        type="button"
        onClick={() => handleSort(sortK)}
        onMouseEnter={(e) => hint && setActiveHint({ key: sortK, label, hint, x: e.clientX, y: e.clientY })}
        onMouseMove={(e) => activeHint?.key === sortK && setActiveHint((prev) => prev ? { ...prev, x: e.clientX, y: e.clientY } : null)}
        onMouseLeave={() => setActiveHint(null)}
        className="inline-flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 transition-colors hover:bg-zinc-100"
      >
        {label}
        {hint && <span className="ml-0.5 text-zinc-300">?</span>}
        <SortIcon active={sortKey === sortK} dir={sortDir} />
      </button>
    );
  }

  const currencyLabel = displayCurrency === "original" ? "lokale valuta" : displayCurrency;

  if (companies.length === 0) {
    return (
      <div className="mt-6 flex h-40 items-center justify-center rounded-2xl border border-dashed border-zinc-200 text-sm text-zinc-500">
        Geen bedrijven geselecteerd.
      </div>
    );
  }

  return (
    <>
    <div className="mt-6 rounded-2xl border border-zinc-200 bg-white shadow-card">
      <div className="overflow-x-auto">
      <table className="min-w-full border-separate border-spacing-0">
        <thead>
          <tr className="border-b border-zinc-100 bg-zinc-50/60">
            <th className="w-40 px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Bedrijf
            </th>
            <th className="px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              {ColBtn({ sortK: "omzet", label: "Omzet", hint: "Totale inkomsten uit verkoop in het meest recente boekjaar." })}
            </th>
            <th className="px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              {ColBtn({ sortK: "yoy", label: "Omzetgroei", hint: "Procentuele verandering van de omzet ten opzichte van het vorige boekjaar." })}
            </th>
            <th className="px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              {ColBtn({ sortK: "brutomarge", label: "Productmarge %", hint: "Brutowinst gedeeld door omzet. Toont hoeveel marge er zit op de producten zelf, vóór R&D en overige bedrijfskosten." })}
            </th>
            <th className="px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              {ColBtn({ sortK: "opmarge", label: "Bedrijfsmarge %", hint: "Operationele winst gedeeld door omzet. Hoeveel er overblijft na R&D, marketing en alle overige bedrijfskosten — vóór rente en belasting." })}
            </th>
            <th className="px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              {ColBtn({ sortK: "marge", label: "Winst % van omzet", hint: "Nettowinst gedeeld door omzet. Het percentage van elke euro omzet dat uiteindelijk als winst overblijft, ná rente en belasting." })}
            </th>
            <th className="px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              {ColBtn({ sortK: "marktwaarde", label: "Marktwaarde", hint: "Totale beurswaarde van het bedrijf: aandelenkoers vermenigvuldigd met het aantal uitstaande aandelen." })}
            </th>
            <th className="px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              {ColBtn({ sortK: "rd", label: "R&D%", hint: "Uitgaven aan onderzoek en ontwikkeling als percentage van de omzet. Hoge R&D% duidt op sterke investering in nieuwe geneesmiddelen." })}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ company, revenueYoY, brutomarge, opmarge, netMargin, revenueDisp, marketCapDisp, rdPct }) => (
            <tr
              key={company.ticker}
              className="border-b border-zinc-50 last:border-0 transition-colors hover:bg-zinc-50/60"
            >
              {/* Company */}
              <td className="px-4 py-3.5">
                <Link href={`/company/${company.slug}`} className="group flex items-center gap-2.5">
                  <CompanyMonogram company={company} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-vig-navy group-hover:underline">
                      {company.shortName}
                    </p>
                    <p className="text-[11px] text-zinc-400">{company.ticker}</p>
                  </div>
                </Link>
              </td>

              {/* Omzet */}
              <td className="px-3 py-3.5 text-right text-sm tabular-nums text-vig-navy">
                {revenueDisp != null
                  ? formatCurrencyCompact(revenueDisp.amount, revenueDisp.currency)
                  : <span className="text-zinc-300">—</span>}
              </td>

              {/* YoY */}
              <td className="px-3 py-3.5 text-right">
                {revenueYoY !== null ? (
                  <span className={cn(
                    "inline-block rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
                    revenueYoY >= 0
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-rose-50 text-rose-700",
                  )}>
                    {formatPercentChange(revenueYoY)}
                  </span>
                ) : (
                  <span className="text-sm text-zinc-300">—</span>
                )}
              </td>

              {/* Brutomarge */}
              <td className="px-3 py-3.5 text-right text-sm tabular-nums">
                {brutomarge !== null ? (
                  <span className={cn("font-medium", brutomarge >= 0 ? "text-vig-navy" : "text-rose-600")}>
                    {brutomarge.toFixed(1)}%
                  </span>
                ) : (
                  <span className="text-zinc-300">—</span>
                )}
              </td>

              {/* Operationele marge */}
              <td className="px-3 py-3.5 text-right text-sm tabular-nums">
                {opmarge !== null ? (
                  <span className={cn("font-medium", opmarge >= 0 ? "text-vig-navy" : "text-rose-600")}>
                    {opmarge.toFixed(1)}%
                  </span>
                ) : (
                  <span className="text-zinc-300">—</span>
                )}
              </td>

              {/* Nettomarge */}
              <td className="px-3 py-3.5 text-right text-sm tabular-nums">
                {netMargin !== null ? (
                  <span className={cn("font-medium", netMargin >= 0 ? "text-vig-navy" : "text-rose-600")}>
                    {netMargin.toFixed(1)}%
                  </span>
                ) : (
                  <span className="text-zinc-300">—</span>
                )}
              </td>

              {/* Marktwaarde */}
              <td className="px-3 py-3.5 text-right text-sm tabular-nums text-vig-navy">
                {marketCapDisp != null
                  ? formatCurrencyCompact(marketCapDisp.amount, marketCapDisp.currency)
                  : <span className="text-zinc-300">—</span>}
              </td>

              {/* R&D% */}
              <td className="px-3 py-3.5 text-right text-sm tabular-nums">
                {rdPct !== null
                  ? <span className="font-medium text-vig-navy">{rdPct.toFixed(1)}%</span>
                  : <span className="text-zinc-300">—</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <div className="border-t border-zinc-50 px-5 py-2.5">
        <p className="text-xs text-zinc-400">
          Klik een kolomkop om te sorteren · Bedragen in {currencyLabel} · Stel valuta in via de knop rechtsboven
        </p>
      </div>
    </div>

    {/* Fixed tooltip — never clipped by overflow containers */}
    {activeHint && (
      <div
        className="pointer-events-none fixed z-50 w-56 -translate-x-1/2 -translate-y-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-left shadow-xl"
        style={{ left: activeHint.x, top: activeHint.y - 10 }}
      >
        <p className="text-xs font-semibold text-vig-navy">{activeHint.label}</p>
        <p className="mt-1 text-xs leading-relaxed text-zinc-600">{activeHint.hint}</p>
      </div>
    )}
    </>
  );
}

const PIPELINE_PHASES = [
  { phase: 1, label: "Fase I",    bg: "bg-sky-100",     text: "text-sky-700",     bar: "bg-sky-400" },
  { phase: 2, label: "Fase II",   bg: "bg-violet-100",  text: "text-violet-700",  bar: "bg-violet-400" },
  { phase: 3, label: "Fase III",  bg: "bg-amber-100",   text: "text-amber-700",   bar: "bg-amber-400" },
  { phase: 4, label: "Ingediend", bg: "bg-emerald-100", text: "text-emerald-700", bar: "bg-emerald-500" },
] as const;

const PIPELINE_TA_COLORS: Record<string, { bg: string; text: string }> = {
  "Oncologie":           { bg: "bg-sky-100",     text: "text-sky-700" },
  "Immunologie":         { bg: "bg-violet-100",  text: "text-violet-700" },
  "Neurologie":          { bg: "bg-amber-100",   text: "text-amber-700" },
  "Zeldzame Ziekten":    { bg: "bg-teal-100",    text: "text-teal-700" },
  "Diabetes & Obesitas": { bg: "bg-orange-100",  text: "text-orange-700" },
  "Cardiovasculair":     { bg: "bg-red-100",     text: "text-red-700" },
  "Infectieziekten":     { bg: "bg-green-100",   text: "text-green-700" },
};

// Hex equivalents — used for inline-style stacked bars (Tailwind can't generate dynamic bg-* at runtime)
const TA_HEX: Record<string, string> = {
  "Oncologie":           "#38bdf8",
  "Immunologie":         "#a78bfa",
  "Neurologie":          "#fbbf24",
  "Zeldzame Ziekten":    "#2dd4bf",
  "Diabetes & Obesitas": "#fb923c",
  "Cardiovasculair":     "#f87171",
  "Infectieziekten":     "#4ade80",
};

const GEO_REGIONS: { key: Region; label: string; color: string }[] = [
  { key: "North America",              label: "Noord-Amerika",      color: "#38bdf8" },
  { key: "Europe",                     label: "Europa",             color: "#818cf8" },
  { key: "Japan",                      label: "Japan",              color: "#fb923c" },
  { key: "Asia-Pacific (excl. Japan)", label: "Azië-Pacific",       color: "#2dd4bf" },
  { key: "Latin America",              label: "Latijns-Amerika",    color: "#a78bfa" },
  { key: "Rest of World",              label: "Rest van de wereld", color: "#94a3b8" },
];

const PIPELINE_TAS_ORDER = [
  "Oncologie",
  "Immunologie",
  "Neurologie",
  "Zeldzame Ziekten",
  "Diabetes & Obesitas",
  "Cardiovasculair",
  "Infectieziekten",
  "Vaccins",
  "Vrouwengezondheid",
];

const PHASE_LABELS: Record<number, string> = {
  1: "Fase I",
  2: "Fase II",
  3: "Fase III",
  4: "Ingediend",
};

type PhaseFilter = "all" | 1 | 2 | 3;

function PipelineComparisonView({ companies }: { companies: Company[] }) {
  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>("all");
  const [sortByTa, setSortByTa] = useState<string | null>(null);
  const [hoveredCell, setHoveredCell] = useState<{
    ticker: string;
    ta: string;
    x: number;
    y: number;
  } | null>(null);

  const pipelineByTicker = useMemo(
    () => Object.fromEntries(PIPELINES.map((p) => [p.ticker, p.candidates])),
    [],
  );

  // One column per selected company, sorted by filtered total desc
  const columns = useMemo(() => {
    return [...companies]
      .map((c) => {
        const all = pipelineByTicker[c.ticker] ?? [];
        const filtered =
          phaseFilter === "all" ? all : all.filter((x) => x.phase === phaseFilter);
        const byTa: Record<string, number> = {};
        for (const cand of filtered) {
          byTa[cand.therapeuticArea] = (byTa[cand.therapeuticArea] ?? 0) + 1;
        }
        // Full candidate list per TA, used for tooltip (always unfiltered)
        const allByTa: Record<string, typeof all> = {};
        for (const cand of all) {
          if (!allByTa[cand.therapeuticArea]) allByTa[cand.therapeuticArea] = [];
          allByTa[cand.therapeuticArea].push(cand);
        }
        return { company: c, total: filtered.length, byTa, allByTa };
      })
      .sort((a, b) =>
        sortByTa
          ? (b.byTa[sortByTa] ?? 0) - (a.byTa[sortByTa] ?? 0)
          : b.total - a.total,
      );
  }, [companies, pipelineByTicker, phaseFilter, sortByTa]);

  // Global max count for colour scaling
  const maxCount = useMemo(() => {
    let max = 1;
    for (const col of columns) {
      for (const n of Object.values(col.byTa)) {
        if (n > max) max = n;
      }
    }
    return max;
  }, [columns]);

  // Only render TA rows that have at least one candidate in the current view
  const visibleTAs = useMemo(
    () => PIPELINE_TAS_ORDER.filter((ta) => columns.some((col) => (col.byTa[ta] ?? 0) > 0)),
    [columns],
  );

  // Tooltip data derived from hoveredCell
  const tooltipData = useMemo(() => {
    if (!hoveredCell) return null;
    const col = columns.find((c) => c.company.ticker === hoveredCell.ticker);
    if (!col) return null;
    const candidates = col.allByTa[hoveredCell.ta] ?? [];
    const byPhase = [1, 2, 3, 4]
      .map((p) => ({ phase: p, candidates: candidates.filter((c) => c.phase === p) }))
      .filter(({ candidates: cs }) => cs.length > 0);
    return { company: col.company, ta: hoveredCell.ta, byPhase, x: hoveredCell.x, y: hoveredCell.y };
  }, [hoveredCell, columns]);

  if (companies.length === 0) {
    return (
      <div className="mt-6 flex h-40 items-center justify-center rounded-2xl border border-dashed border-zinc-200 text-sm text-zinc-500">
        Geen bedrijven geselecteerd.
      </div>
    );
  }

  const PHASE_FILTER_OPTIONS: { value: PhaseFilter; label: string }[] = [
    { value: "all", label: "Alle fasen" },
    { value: 3,     label: "Fase III" },
    { value: 2,     label: "Fase II" },
    { value: 1,     label: "Fase I" },
  ];

  return (
    <div className="mt-6 space-y-4">
      {/* Header + phase filter */}
      <div className="rounded-2xl border border-zinc-200 bg-white px-6 py-5 shadow-card">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Klinische pipeline vergeleken
        </p>
        <p className="mt-1 text-sm text-zinc-500">
          Aantal kandidaten per ziektegebied en bedrijf. Hover over een cel voor de fase-uitsplitsing.{" "}
          {sortByTa ? (
            <span className="font-medium text-vig-orange">
              Gesorteerd op {sortByTa} — klik de rijnaam nogmaals om te resetten.
            </span>
          ) : (
            <span>Klik een rijnaam om op dat ziektegebied te sorteren.</span>
          )}
        </p>
        <div className="mt-4 flex items-center gap-3">
          <span className="text-xs font-medium text-zinc-500">Fase:</span>
          <div className="inline-flex rounded-lg bg-zinc-100 p-0.5">
            {PHASE_FILTER_OPTIONS.map(({ value, label }) => (
              <button
                key={String(value)}
                type="button"
                onClick={() => setPhaseFilter(value)}
                className={cn(
                  "relative rounded-md px-3 py-1 text-xs font-medium transition-colors",
                  phaseFilter === value
                    ? "text-vig-navy"
                    : "text-zinc-500 hover:text-vig-navy",
                )}
              >
                {phaseFilter === value && (
                  <motion.span
                    layoutId="pipeline-phase-pill"
                    className="absolute inset-0 rounded-md bg-white shadow-sm"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                <span className="relative">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Matrix */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="border-separate border-spacing-0">
            <thead>
              <tr>
                <th className="sticky left-0 z-20 min-w-[148px] border-b border-r border-zinc-100 bg-white px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Ziektegebied
                </th>
                {columns.map(({ company, total }) => (
                  <th key={company.ticker} className="border-b border-zinc-100 px-2 py-3 text-center">
                    <div className="flex flex-col items-center gap-1">
                      <Link href={`/company/${company.slug}`} title={company.shortName}>
                        <CompanyMonogram company={company} size="sm" />
                      </Link>
                      <span className="text-[11px] font-semibold tabular-nums text-zinc-500">{total}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleTAs.map((ta) => {
                const isActiveTa = sortByTa === ta;
                return (
                <tr key={ta} className={cn("group", isActiveTa && "bg-orange-50/60")}>
                  <td className={cn(
                    "sticky left-0 z-10 border-b border-r border-zinc-100 px-5 py-2.5 text-sm font-medium transition-colors group-last:border-b-0",
                    isActiveTa
                      ? "bg-orange-50 text-vig-orange"
                      : "bg-white text-zinc-700 hover:text-vig-orange",
                  )}>
                    <button
                      type="button"
                      onClick={() => setSortByTa(isActiveTa ? null : ta)}
                      className="flex w-full items-center gap-1.5 text-left"
                      title={isActiveTa ? "Klik om terug te keren naar totaalsortering" : `Sorteer op ${ta}`}
                    >
                      <span>{ta}</span>
                      <span className={cn(
                        "text-[10px] transition-opacity",
                        isActiveTa ? "opacity-100 text-vig-orange" : "opacity-0 group-hover:opacity-40",
                      )}>
                        {isActiveTa ? "↓" : "↕"}
                      </span>
                    </button>
                  </td>
                  {columns.map(({ company, byTa }) => {
                    const count = byTa[ta] ?? 0;
                    const ratio = count / maxCount;
                    const bgOpacity = count > 0 ? 0.12 + ratio * 0.88 : 0;
                    const useWhiteText = ratio > 0.43;
                    return (
                      <td
                        key={company.ticker}
                        className="border-b border-zinc-50 px-2 py-2 group-last:border-b-0"
                        onMouseEnter={(e) =>
                          count > 0 &&
                          setHoveredCell({
                            ticker: company.ticker,
                            ta,
                            x: e.clientX,
                            y: e.clientY,
                          })
                        }
                        onMouseMove={(e) =>
                          hoveredCell?.ticker === company.ticker &&
                          hoveredCell.ta === ta &&
                          setHoveredCell((prev) =>
                            prev ? { ...prev, x: e.clientX, y: e.clientY } : null,
                          )
                        }
                        onMouseLeave={() => setHoveredCell(null)}
                      >
                        <div
                          className={cn(
                            "flex h-10 w-10 items-center justify-center rounded-xl text-sm font-semibold tabular-nums transition-transform",
                            count > 0 ? "cursor-default hover:scale-110" : "bg-zinc-100",
                          )}
                          style={
                            count > 0
                              ? {
                                  backgroundColor: `rgba(242,140,40,${bgOpacity.toFixed(2)})`,
                                  color: useWhiteText ? "#ffffff" : "#7C3600",
                                }
                              : undefined
                          }
                        >
                          {count > 0 ? count : null}
                        </div>
                      </td>
                    );
                  })}
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-2 border-t border-zinc-100 px-5 py-3">
          <span className="text-xs text-zinc-400">Minder</span>
          {[0.12, 0.34, 0.56, 0.78, 1.0].map((op) => (
            <div
              key={op}
              className="h-5 w-5 rounded-md"
              style={{ backgroundColor: `rgba(242,140,40,${op})` }}
            />
          ))}
          <span className="text-xs text-zinc-400">Meer kandidaten</span>
        </div>
      </div>

      {/* Tooltip — fixed to viewport so it is never clipped by overflow:auto */}
      {tooltipData && (
        <div
          className="pointer-events-none fixed z-50 w-60 -translate-x-1/2 -translate-y-full rounded-xl border border-zinc-200 bg-white/95 p-3 shadow-xl backdrop-blur-sm"
          style={{ left: tooltipData.x, top: tooltipData.y - 10 }}
        >
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            {tooltipData.company.shortName} · {tooltipData.ta}
          </p>
          {tooltipData.byPhase.map(({ phase, candidates }) => (
            <div key={phase} className="mb-2 last:mb-0">
              <p className="text-[10px] font-semibold text-zinc-500">
                {PHASE_LABELS[phase]} ({candidates.length})
              </p>
              <ul className="mt-0.5 space-y-0.5">
                {candidates.map((cand, idx) => (
                  <li key={idx} className="text-xs">
                    <span className="font-semibold text-vig-navy">{cand.name}</span>
                    <span className="ml-1 text-[10px] text-zinc-400">{cand.indication}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function HerkomstView({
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
          <div key={region.id} className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-card">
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
                                style={{ width: `${(taCount / count) * 100}%`, backgroundColor: TA_HEX[ta] ?? "#94a3b8" }}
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

const SEGMENT_YEARS = [2022, 2023, 2024, 2025];

function RegioComparisonView({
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
        const share = yearData?.geographicSegments.find((g) => g.region === region.key)?.revenueShare;
        if (share == null) continue;
        coverageCount++;
        totalShares += share;
        const rev = revenueUsdByTicker[c.ticker];
        if (rev != null) combinedUsd += rev * share / 100;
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
          const share = yearSeg?.geographicSegments.find((g) => g.region === region.key)?.revenueShare;
          const rev = revenueUsdByTicker[c.ticker];
          if (share != null && rev != null) usd += (rev * share) / 100;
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

  return (
    <div className="mt-6 space-y-4">
      {/* Stacked overview bar */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white p-5 shadow-card">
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
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white p-5 shadow-card">
          <RegioTrendChart data={trendData} regions={GEO_REGIONS} />
        </div>
      )}

      {/* Detail: tabel of kaart */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-card">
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
              regionData={visibleRegions}
              companiesCount={companies.length}
              selectedYear={selectedYear}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function RevenueBarChart({
  companies,
  annualByTicker,
}: {
  companies: Company[];
  annualByTicker: Record<string, CompanyAnnualData["data"]>;
}) {
  const { displayCurrency } = useDisplayCurrency();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // "Origineel" is niet vergelijkbaar over valuta's heen — val terug op EUR
  const effectiveCurrency = displayCurrency === "original" ? "EUR" : displayCurrency;
  const showEurFallbackNote = displayCurrency === "original";

  const data = useMemo(() => {
    return companies
      .map((c) => {
        const { latest } = pickLatestAndPrior(annualByTicker[c.ticker] ?? []);
        if (latest == null) return null;
        const disp = convertAmount(latest, c.currency, effectiveCurrency);
        return { ticker: c.ticker, shortName: c.shortName, value: disp.amount, currency: disp.currency };
      })
      .filter((d): d is NonNullable<typeof d> => d !== null)
      .sort((a, b) => b.value - a.value);
  }, [companies, annualByTicker, effectiveCurrency]);

  const currency = data[0]?.currency ?? "EUR";
  const chartHeight = Math.max(260, data.length * 34);

  if (!mounted || data.length === 0) return <div style={{ height: chartHeight }} />;

  return (
    <div>
      <div style={{ height: chartHeight }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 72, left: 0, bottom: 0 }}>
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
              tick={{ fill: "#374151", fontSize: 12 }}
              width={108}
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
            <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={22} fill="#0B2E4A">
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
}: {
  companies: Company[];
  annualByTicker: Record<string, CompanyAnnualData["data"]>;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const data = useMemo(() => {
    return companies
      .map((c) => {
        const { latest, prior } = pickLatestAndPrior(annualByTicker[c.ticker] ?? []);
        if (latest == null || prior == null || prior === 0) return null;
        const growth = ((latest - prior) / prior) * 100;
        return { ticker: c.ticker, shortName: c.shortName, growth };
      })
      .filter((d): d is NonNullable<typeof d> => d !== null)
      .sort((a, b) => b.growth - a.growth);
  }, [companies, annualByTicker]);

  const chartHeight = Math.max(260, data.length * 34);

  if (!mounted || data.length === 0) return <div style={{ height: chartHeight }} />;

  return (
    <div style={{ height: chartHeight }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 64, left: 0, bottom: 0 }}>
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
            tick={{ fill: "#374151", fontSize: 12 }}
            width={108}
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
          <Bar dataKey="growth" radius={[0, 4, 4, 0]} maxBarSize={22}>
            {data.map((entry) => (
              <Cell key={entry.ticker} fill={entry.growth >= 0 ? "#10b981" : "#f43f5e"} />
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

function pickLatestAndPrior(annual: CompanyAnnualData["data"]) {
  type Row = {
    endDate: string;
    revenue: number | null;
    netIncome: number | null;
    grossProfit: number | null;
    operatingIncome: number | null;
  };
  const rows: Row[] = annual.map((p) => ({
    endDate: p.endDate,
    revenue: p.revenue,
    netIncome: p.netIncome ?? null,
    grossProfit: p.grossProfit ?? null,
    operatingIncome: p.operatingIncome ?? null,
  }));
  const sorted = [...rows].sort((a, b) => b.endDate.localeCompare(a.endDate));
  const latestRow = sorted.find((r) => r.revenue !== null) ?? null;
  const latestYear = latestRow ? new Date(latestRow.endDate).getUTCFullYear() : null;
  const priorRow =
    latestYear !== null
      ? sorted.find(
          (r) =>
            r.revenue !== null &&
            new Date(r.endDate).getUTCFullYear() === latestYear - 1,
        ) ?? null
      : null;
  return {
    latest: latestRow?.revenue ?? null,
    prior: priorRow?.revenue ?? null,
    netIncome: latestRow?.netIncome ?? null,
    priorNetIncome: priorRow?.netIncome ?? null,
    grossProfit: latestRow?.grossProfit ?? null,
    operatingIncome: latestRow?.operatingIncome ?? null,
  };
}
