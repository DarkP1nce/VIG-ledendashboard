"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";

import { CompanyMonogram } from "@/components/company-monogram";
import type { Company } from "@/data/companies";
import { PIPELINES } from "@/data/pipeline";
import { VIG_TA_HEX, VIG_PHASE_HEX } from "@/lib/vig-colors";
import { cn } from "@/lib/utils";


const PIPELINE_TAS_ORDER = [
  "Oncologie",
  "Immunologie",
  "Neurologie",
  "Psychiatrie",
  "Zeldzame Ziekten",
  "Endocrinologie / Metabolisme",
  "Cardiologie",
  "Infectieziekten",
  "Respiratoire Ziekten",
  "Vaccins",
  "Hematologie",
  "Vrouwengezondheid",
  "Dermatologie",
  "Gastro-enterologie",
];

const PHASE_LABELS: Record<number, string> = {
  1: "Fase I",
  2: "Fase II",
  3: "Fase III",
  4: "Ingediend",
};

type PhaseFilter = "all" | 1 | 2 | 3;

export function PipelineComparisonView({ companies }: { companies: Company[] }) {
  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>("all");
  const [sortByTa, setSortByTa] = useState<string | null>(null);
  const [showIndicaties, setShowIndicaties] = useState(false);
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

  // Indication breakdown: per visible TA → sorted list of unique indications with per-company phase
  const indicationsByTa = useMemo(() => {
    return visibleTAs.map((ta) => {
      // Collect all indications across all companies for this TA (respecting phaseFilter)
      const indMap: Record<string, { ticker: string; phase: number }[]> = {};
      for (const col of columns) {
        const all = pipelineByTicker[col.company.ticker] ?? [];
        const relevant = phaseFilter === "all"
          ? all.filter((c) => c.therapeuticArea === ta)
          : all.filter((c) => c.therapeuticArea === ta && c.phase === phaseFilter);
        for (const cand of relevant) {
          if (!indMap[cand.indication]) indMap[cand.indication] = [];
          indMap[cand.indication].push({ ticker: col.company.ticker, phase: cand.phase });
        }
      }
      const indications = Object.entries(indMap)
        .map(([ind, entries]) => ({ indication: ind, entries }))
        .sort((a, b) => b.entries.length - a.entries.length || a.indication.localeCompare(b.indication));
      return { ta, indications };
    }).filter((row) => row.indications.length > 0);
  }, [visibleTAs, columns, pipelineByTicker, phaseFilter]);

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
      <div className="rounded-2xl border border-zinc-200 bg-white px-6 py-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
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
        <div className="mt-4 flex flex-wrap items-center gap-3">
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
          <div className="ml-auto inline-flex rounded-lg bg-zinc-100 p-0.5">
            <button
              type="button"
              onClick={() => setShowIndicaties(false)}
              className={cn(
                "relative rounded-md px-3 py-1 text-xs font-medium transition-colors",
                !showIndicaties ? "text-vig-navy" : "text-zinc-500 hover:text-vig-navy",
              )}
            >
              {!showIndicaties && (
                <motion.span layoutId="pipeline-view-pill" className="absolute inset-0 rounded-md bg-white shadow-sm" transition={{ type: "spring", stiffness: 380, damping: 30 }} />
              )}
              <span className="relative">Matrix</span>
            </button>
            <button
              type="button"
              onClick={() => setShowIndicaties(true)}
              className={cn(
                "relative rounded-md px-3 py-1 text-xs font-medium transition-colors",
                showIndicaties ? "text-vig-navy" : "text-zinc-500 hover:text-vig-navy",
              )}
            >
              {showIndicaties && (
                <motion.span layoutId="pipeline-view-pill" className="absolute inset-0 rounded-md bg-white shadow-sm" transition={{ type: "spring", stiffness: 380, damping: 30 }} />
              )}
              <span className="relative">Indicaties</span>
            </button>
          </div>
        </div>
      </div>

      {/* Matrix view */}
      {!showIndicaties && (
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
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
      )}

      {/* Indication view */}
      {showIndicaties && (
        <div className="space-y-3">
          {indicationsByTa.map(({ ta, indications }) => {
            const taColor = VIG_TA_HEX[ta] ?? "#BEBEBE";
            return (
              <div key={ta} className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
                <div className="flex items-center gap-2.5 border-b border-zinc-100 px-5 py-3">
                  <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: taColor }} />
                  <span className="text-sm font-semibold text-vig-navy">{ta}</span>
                  <span className="ml-auto text-xs tabular-nums text-zinc-400">{indications.length} indicatie{indications.length !== 1 ? "s" : ""}</span>
                </div>
                <div className="divide-y divide-zinc-50">
                  {indications.map(({ indication, entries }) => {
                    const phasesSorted = [...entries].sort((a, b) => b.phase - a.phase);
                    return (
                      <div key={indication} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-5 py-2.5">
                        <span className="min-w-[220px] text-sm text-zinc-700">{indication}</span>
                        <div className="flex flex-wrap gap-1.5">
                          {phasesSorted.map(({ ticker, phase }, i) => {
                            const col = columns.find((c) => c.company.ticker === ticker);
                            if (!col) return null;
                            return (
                              <span
                                key={`${ticker}-${i}`}
                                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-white"
                                style={{ backgroundColor: VIG_PHASE_HEX[phase] }}
                                title={`${col.company.shortName} — ${PHASE_LABELS[phase]}`}
                              >
                                {col.company.shortName}
                                <span className="opacity-80">{PHASE_LABELS[phase].replace("Fase ", "F").replace("Ingediend", "Ind.")}</span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tooltip — fixed to viewport so it is never clipped by overflow:auto */}
      {!showIndicaties && tooltipData && (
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
