"use client";

import { useState, useMemo, Fragment } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MiddelenRow, IndicatieRow, LopendRow } from "@/lib/doorlooptijden-types";

interface Props {
  middelen: MiddelenRow[];
  indicaties: IndicatieRow[];
  lopend: LopendRow[];
}

type Indicatie = {
  key: string;
  indicatiegebied: string | null;
  indicatieVerkort: string | null;
  besluitJaar: number | null;
  status: string | null;
  wachttijd: number | null;
  huidigStatus: string | null;
  isLopend: boolean;
};

type Groep = {
  stofnaam: string;
  indicaties: Indicatie[];
  statussen: Set<string>;
  gemWachttijd: number | null;
  hasLopend: boolean;
};

function fmt(n: number | null | undefined): string {
  if (n == null) return "—";
  return n.toLocaleString("nl-NL");
}

function StatusBadge({ status }: { status: string | null }) {
  if (!status) return <span className="text-zinc-400">—</span>;
  const cls: Record<string, string> = {
    Vergoed: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
    Afgewezen: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
    "In behandeling": "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",
  };
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${cls[status] ?? "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"}`}>
      {status}
    </span>
  );
}

function StatusSummary({ statussen }: { statussen: Set<string> }) {
  return (
    <div className="flex flex-wrap gap-1">
      {Array.from(statussen).map((s) => (
        <StatusBadge key={s} status={s} />
      ))}
    </div>
  );
}

function MiniKpi({ value, label, sublabel, variant = "default" }: {
  value: string | number;
  label: string;
  sublabel?: string;
  variant?: "default" | "green" | "red" | "amber";
}) {
  const valueColor = {
    default: "text-vig-navy dark:text-zinc-50",
    green: "text-emerald-600 dark:text-emerald-400",
    red: "text-rose-600 dark:text-rose-400",
    amber: "text-amber-600 dark:text-amber-400",
  }[variant];
  return (
    <div className="rounded-xl border border-zinc-100 bg-zinc-50/60 px-4 py-3 dark:border-zinc-800/60 dark:bg-zinc-800/40">
      <p className={`font-display text-xl font-bold tabular-nums ${valueColor}`}>{value}</p>
      <p className="mt-0.5 text-xs font-medium text-zinc-600 dark:text-zinc-300">{label}</p>
      {sublabel && <p className="mt-0.5 text-[11px] text-zinc-400">{sublabel}</p>}
    </div>
  );
}

export function VergoedingsstatusBlock({ middelen, indicaties, lopend }: Props) {
  const router = useRouter();

  const mvhValues = useMemo(() => {
    const set = new Set<string>();
    middelen.forEach((r) => r.marktvergunninghouder && set.add(r.marktvergunninghouder));
    indicaties.forEach((r) => r.marktvergunninghouder && set.add(r.marktvergunninghouder));
    lopend.forEach((r) => r.marktvergunninghouder && set.add(r.marktvergunninghouder));
    return Array.from(set).sort();
  }, [middelen, indicaties, lopend]);

  const [filterMvh, setFilterMvh] = useState("Alle");
  const [filterStatus, setFilterStatus] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const filtInd = useMemo(
    () => filterMvh === "Alle" ? indicaties : indicaties.filter((r) => r.marktvergunninghouder === filterMvh),
    [indicaties, filterMvh],
  );
  const filtLop = useMemo(
    () => filterMvh === "Alle" ? lopend : lopend.filter((r) => r.marktvergunninghouder === filterMvh),
    [lopend, filterMvh],
  );
  const filtMiddelen = useMemo(
    () => filterMvh === "Alle" ? middelen : middelen.filter((r) => r.marktvergunninghouder === filterMvh),
    [middelen, filterMvh],
  );

  // KPIs
  const vergoedCount      = filtMiddelen.filter((r) => r.vergoed_count > 0).length;
  const afgewezenCount    = filtMiddelen.filter((r) => r.afgewezen_count > 0).length;
  const inBehandelingCount = filtMiddelen.filter((r) => r.in_behandeling_count > 0).length;
  const wachttijden       = filtMiddelen.map((r) => r.gem_wachttijd_vig_dagen).filter((v): v is number => v != null);
  const gemWachttijdKpi   = wachttijden.length > 0 ? Math.round(wachttijden.reduce((a, b) => a + b, 0) / wachttijden.length) : null;

  // Groepeer per stofnaam
  const groepen = useMemo<Groep[]>(() => {
    const map = new Map<string, Groep>();

    // Bouw een set van lopende stofnaam+indicatie combinaties om duplicaten te detecteren
    const lopendKeys = new Set(
      filtLop.map((r) => `${r.stofnaam}||${r.indicatie_verkort ?? ""}`)
    );

    filtInd.forEach((r) => {
      // Sla "In behandeling" indicaties over die ook in lopend voorkomen — zelfde traject
      if (
        r.vergoeding_status === "In behandeling" &&
        lopendKeys.has(`${r.stofnaam}||${r.indicatie_verkort ?? ""}`)
      ) return;

      if (!map.has(r.stofnaam)) {
        map.set(r.stofnaam, { stofnaam: r.stofnaam, indicaties: [], statussen: new Set(), gemWachttijd: null, hasLopend: false });
      }
      const g = map.get(r.stofnaam)!;
      g.indicaties.push({
        key: `ind-${r.id}`,
        indicatiegebied: r.indicatiegebied,
        indicatieVerkort: r.indicatie_verkort,
        besluitJaar: r.besluit_jaar,
        status: r.vergoeding_status,
        wachttijd: r.wachttijd_vig_dagen,
        huidigStatus: null,
        isLopend: false,
      });
      if (r.vergoeding_status) g.statussen.add(r.vergoeding_status);
    });

    filtLop.forEach((r) => {
      if (!map.has(r.stofnaam)) {
        map.set(r.stofnaam, { stofnaam: r.stofnaam, indicaties: [], statussen: new Set(), gemWachttijd: null, hasLopend: false });
      }
      const g = map.get(r.stofnaam)!;
      g.hasLopend = true;
      g.indicaties.push({
        key: `lop-${r.id}`,
        indicatiegebied: r.indicatiegebied,
        indicatieVerkort: r.indicatie_verkort,
        besluitJaar: null,
        status: "In behandeling",
        wachttijd: null,
        huidigStatus: r.huidige_status,
        isLopend: true,
      });
      g.statussen.add("In behandeling");
    });

    // Bereken gem. wachttijd per groep
    map.forEach((g) => {
      const tijden = g.indicaties.map((i) => i.wachttijd).filter((v): v is number => v != null);
      g.gemWachttijd = tijden.length > 0 ? Math.round(tijden.reduce((a, b) => a + b, 0) / tijden.length) : null;
    });

    let result = Array.from(map.values()).sort((a, b) => a.stofnaam.localeCompare(b.stofnaam, "nl"));
    if (filterStatus) result = result.filter((g) => g.statussen.has(filterStatus));
    return result;
  }, [filtInd, filtLop, filterStatus]);

  function toggleExpand(stofnaam: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(stofnaam)) { next.delete(stofnaam); } else { next.add(stofnaam); }
      return next;
    });
  }

  if (groepen.length === 0 && filtMiddelen.length === 0) return null;

  return (
    <section className="mt-6 rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-zinc-800/60 dark:bg-zinc-900/60">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Nederlandse vergoedingsstatus
          </h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Intramurale geneesmiddelen in het vergoedingstraject
          </p>
        </div>
        {mvhValues.length > 1 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-zinc-400">Entiteit:</span>
            <select
              value={filterMvh}
              onChange={(e) => setFilterMvh(e.target.value)}
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-vig-orange/40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
            >
              <option value="Alle">Alle entiteiten</option>
              {mvhValues.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
        )}
      </div>

      {/* KPI mini-cards — eerste 3 zijn filterknoppen */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([
          { key: "Vergoed",        value: vergoedCount,       label: "Middelen vergoed",   variant: "green" },
          { key: "Afgewezen",      value: afgewezenCount,     label: "Middelen afgewezen", variant: "red"   },
          { key: "In behandeling", value: inBehandelingCount, label: "In behandeling",     variant: "amber" },
        ] as const).map(({ key, value, label, variant }) => {
          const isActive = filterStatus === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFilterStatus(isActive ? null : key)}
              className={cn(
                "rounded-xl border px-4 py-3 text-left transition-all duration-150 hover:-translate-y-0.5",
                isActive
                  ? "border-vig-navy bg-vig-navy/5 ring-1 ring-vig-navy/20 dark:border-zinc-400 dark:bg-zinc-700/40"
                  : "border-zinc-100 bg-zinc-50/60 hover:border-zinc-200 dark:border-zinc-800/60 dark:bg-zinc-800/40",
              )}
            >
              <p className={cn("font-display text-xl font-bold tabular-nums", {
                green: isActive ? "text-emerald-600" : "text-emerald-600 dark:text-emerald-400",
                red:   isActive ? "text-rose-600"    : "text-rose-600 dark:text-rose-400",
                amber: isActive ? "text-amber-600"   : "text-amber-600 dark:text-amber-400",
              }[variant])}>
                {value}
              </p>
              <p className="mt-0.5 text-xs font-medium text-zinc-600 dark:text-zinc-300">{label}</p>
              {isActive && <p className="mt-0.5 text-[10px] font-semibold text-vig-navy/60 dark:text-zinc-400">filter actief · klik om te wissen</p>}
            </button>
          );
        })}
        <MiniKpi
          value={gemWachttijdKpi != null ? `${fmt(gemWachttijdKpi)} dgn` : "—"}
          label="Gem. wachttijd"
          sublabel="EU-vergunning → Staatscourant"
        />
      </div>

      {/* Tabel */}
      {groepen.length > 0 && (
        <div className="mt-6 overflow-hidden rounded-xl border border-zinc-100 dark:border-zinc-800">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-800/40">
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-zinc-400">Middel</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-zinc-400">Indicatiegebieden</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-zinc-400">Status</th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wider text-zinc-400">Gem. wachttijd</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50 dark:divide-zinc-800/60">
                {groepen.map((groep) => {
                  const isExp      = expanded.has(groep.stofnaam);
                  const hasMultiple = groep.indicaties.length > 1;
                  const gebieden   = Array.from(new Set(groep.indicaties.map((i) => i.indicatiegebied).filter(Boolean))) as string[];
                  const gebiedLabel = gebieden.length === 0 ? "—"
                    : gebieden.length <= 2 ? gebieden.join(", ")
                    : `${gebieden[0]} +${gebieden.length - 1}`;

                  return (
                    <Fragment key={groep.stofnaam}>
                      {/* Hoofdrij */}
                      <tr
                        onClick={() => hasMultiple ? toggleExpand(groep.stofnaam) : router.push(`/doorlooptijden/${encodeURIComponent(groep.stofnaam)}`)}
                        className="cursor-pointer transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            {hasMultiple && (
                              <ChevronRight className={cn("h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform duration-150", isExp && "rotate-90")} />
                            )}
                            <div>
                              <p className="font-medium text-vig-navy dark:text-zinc-100">
                                {groep.stofnaam}
                                {hasMultiple && (
                                  <span className="ml-1.5 rounded-full bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                                    {groep.indicaties.length}
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-zinc-500 dark:text-zinc-400">{gebiedLabel}</td>
                        <td className="px-4 py-3"><StatusSummary statussen={groep.statussen} /></td>
                        <td className="px-4 py-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
                          {groep.gemWachttijd != null
                            ? <>{fmt(groep.gemWachttijd)}<span className="ml-1 text-xs text-zinc-400">dgn</span></>
                            : <span className="text-zinc-400">—</span>}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <ChevronRight
                            onClick={(e) => { e.stopPropagation(); router.push(`/doorlooptijden/${encodeURIComponent(groep.stofnaam)}`); }}
                            className="h-3.5 w-3.5 text-zinc-300 transition-colors hover:text-vig-navy dark:text-zinc-600 dark:hover:text-zinc-300"
                          />
                        </td>
                      </tr>

                      {/* Subrijen per indicatie */}
                      {isExp && groep.indicaties.map((ind) => (
                        <tr
                          key={ind.key}
                          onClick={() => router.push(`/doorlooptijden/${encodeURIComponent(groep.stofnaam)}`)}
                          className="cursor-pointer bg-zinc-50/60 transition-colors hover:bg-zinc-100/70 dark:bg-zinc-800/20 dark:hover:bg-zinc-800/50"
                        >
                          <td className="py-2.5 pl-10 pr-4 text-xs text-zinc-500 dark:text-zinc-400">
                            <span className="font-medium text-zinc-700 dark:text-zinc-300">
                              {ind.indicatieVerkort ?? ind.indicatiegebied ?? "—"}
                            </span>
                            {ind.besluitJaar && (
                              <span className="ml-1.5 text-zinc-400">{ind.besluitJaar}</span>
                            )}
                            {ind.isLopend && (
                              <span className="ml-1.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:bg-amber-950/30 dark:text-amber-400">
                                lopend
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-xs text-zinc-400 dark:text-zinc-500">
                            {ind.isLopend ? (ind.huidigStatus ?? "—") : (ind.indicatiegebied ?? "—")}
                          </td>
                          <td className="px-4 py-2.5"><StatusBadge status={ind.status} /></td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-xs text-zinc-600 dark:text-zinc-400">
                            {ind.wachttijd != null
                              ? <>{fmt(ind.wachttijd)}<span className="ml-1 text-zinc-400">dgn</span></>
                              : <span className="text-zinc-400">—</span>}
                          </td>
                          <td className="px-4 py-2.5" />
                        </tr>
                      ))}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-zinc-100 px-4 py-2 dark:border-zinc-800">
            <p className="text-xs text-zinc-400">
              {groepen.length} middelen · klik op een rij voor het volledige profiel
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
