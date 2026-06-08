"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import { CompanyMonogram } from "@/components/company-monogram";
import type { Company } from "@/data/companies";
import type { CompanyAnnualData } from "./indexed-revenue-chart";
import { convertAmount, toUsdEquivalent } from "@/lib/fx";
import { useDisplayCurrency } from "@/lib/currency-context";
import type { CompanyQuote } from "@/lib/yahoo";
import { formatCurrencyCompact, formatPercentChange } from "@/lib/format";
import { cn } from "@/lib/utils";
import { pickLatestAndPrior } from "./compare-utils";

type KernSort = "marktwaarde" | "omzet" | "yoy" | "brutomarge" | "opmarge" | "marge" | "rd";

export function KerncijfersTable({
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
    <div className="mt-6 rounded-2xl border border-zinc-200 bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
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
