"use client";

import { useState, useMemo, useRef, useEffect, Fragment } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { HorizonscanGroep } from "@/lib/horizonscan";
import { FASE_KLEUREN } from "@/lib/horizonscan";
import { getVigCompany } from "@/lib/vig-leden";
import { CompanyMonogram } from "@/components/company-monogram";
import { PanelTrigger } from "@/components/global-search/panel-trigger";
import { domeinToSlug } from "@/lib/domein";

const PAGE_SIZE = 10;

// ── FabrikantCell ─────────────────────────────────────────────────────────────

function FabrikantCell({ fabrikant }: { fabrikant: string | null }) {
  if (!fabrikant) return <span className="text-zinc-300 dark:text-zinc-700">—</span>;
  const vigCo = getVigCompany(fabrikant);
  return (
    <div className="flex items-center gap-2.5">
      {vigCo
        ? <CompanyMonogram company={vigCo} size="sm" />
        : (
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl bg-zinc-100 text-[11px] font-bold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
            {fabrikant.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
          </span>
        )
      }
      <span className="truncate text-zinc-600 dark:text-zinc-400">{fabrikant}</span>
    </div>
  );
}

// ── Hulpcomponenten ────────────────────────────────────────────────────────────

function FaseChip({ fase }: { fase: string | null }) {
  if (!fase) return <span className="text-zinc-300 dark:text-zinc-700">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: FASE_KLEUREN[fase] ?? "#BEBEBE" }} />
      <span className="truncate">{fase}</span>
    </span>
  );
}

function SluisChip({ status }: { status: string | null }) {
  if (!status) return <span className="text-zinc-300 dark:text-zinc-700">—</span>;
  const colors: Record<string, string> = {
    "Sluiskandidaat":        "bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-400",
    "Opgenomen in de sluis": "bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400",
    "Uit de sluis":          "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
    "Afgewezen":             "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
  };
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${colors[status] ?? "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"}`}>
      {status}
    </span>
  );
}

function KenmerkenCell({ wees, atmp }: { wees: boolean | null; atmp: boolean | null }) {
  const badges = [];
  if (wees === true) badges.push(
    <span key="wees" className="inline-block rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700 dark:bg-purple-950/40 dark:text-purple-400">
      Wees
    </span>
  );
  if (atmp === true) badges.push(
    <span key="atmp" className="inline-block rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400">
      ATMP
    </span>
  );
  if (badges.length === 0) return <span className="text-zinc-300 dark:text-zinc-700">—</span>;
  return <div className="flex flex-wrap gap-1">{badges}</div>;
}

// ── ColFilterDropdown ──────────────────────────────────────────────────────────

function ColFilterDropdown({
  label,
  value,
  onChange,
  options,
  align = "left",
}: {
  label:    string;
  value:    string;
  onChange: (v: string) => void;
  options:  string[];
  align?:   "left" | "right";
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

  const isFiltered = value !== "Alle";

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-700",
          isFiltered ? "text-vig-navy dark:text-zinc-100" : "text-zinc-400",
        )}
      >
        {isFiltered ? value : label}
        <ChevronDown className={cn(
          "h-3 w-3 transition-transform duration-200",
          isFiltered ? "text-vig-navy/60 dark:text-zinc-300" : "text-zinc-300",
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
            className={cn(
              "absolute top-full z-20 mt-2 min-w-[160px] origin-top rounded-2xl border border-zinc-200/70 bg-white/90 py-1.5 shadow-xl shadow-zinc-900/10 backdrop-blur-xl dark:border-zinc-700/60 dark:bg-zinc-900/95",
              align === "right" ? "right-0 origin-top-right" : "left-0 origin-top-left",
            )}
            style={{ maxHeight: "240px", overflowY: "auto", overscrollBehavior: "contain" }}
          >
            {(["Alle", ...options] as string[]).map((opt) => {
              const isSelected = opt === "Alle" ? !isFiltered : value === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => { onChange(opt === "Alle" ? "Alle" : opt); setOpen(false); }}
                  className={cn(
                    "flex w-full items-center gap-2.5 px-3.5 py-[7px] text-sm transition-colors",
                    isSelected
                      ? "font-semibold text-vig-navy dark:text-zinc-50"
                      : "font-medium text-zinc-500 hover:bg-zinc-50/80 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-200",
                  )}
                >
                  <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                    {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-vig-orange" />}
                  </span>
                  <span className="truncate">{opt === "Alle" ? `Alle ${label.toLowerCase()}en` : opt}</span>
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Sorteerbare kolomkop ───────────────────────────────────────────────────────

type SortKey = "stofnaam" | "merknaam" | "fabrikant" | "jaar";

function SortHeader({
  label,
  sortKey,
  activeSortKey,
  sortDir,
  onSort,
}: {
  label:         string;
  sortKey:       SortKey;
  activeSortKey: string | null;
  sortDir:       "asc" | "desc";
  onSort:        (key: SortKey) => void;
}) {
  const isActive = activeSortKey === sortKey;
  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-700",
        isActive ? "text-vig-navy dark:text-zinc-200" : "text-zinc-400",
      )}
    >
      {label}
      {isActive
        ? sortDir === "desc"
          ? <ChevronDown className="h-3 w-3" />
          : <ChevronDown className="h-3 w-3 rotate-180" />
        : <span className="ml-0.5 text-zinc-300">↕</span>}
    </button>
  );
}

// ── SubRij ────────────────────────────────────────────────────────────────────

function SubRijVeld({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wider text-zinc-400">{label}</p>
      <p className="mt-0.5 text-zinc-600 dark:text-zinc-300">{value}</p>
    </div>
  );
}

// ── Hoofdcomponent ────────────────────────────────────────────────────────────

interface Props {
  groepen: HorizonscanGroep[];
}

export function MiddelenBrowser({ groepen }: Props) {
  // filterbar
  const [search,      setSearch]      = useState("");
  const [filterIntra, setFilterIntra] = useState(false);
  const [filterExtra, setFilterExtra] = useState(false);
  const [vigOnly,     setVigOnly]     = useState(false);

  // kolomfilters
  const [filterDomein, setFilterDomein] = useState("Alle");
  const [filterFase,   setFilterFase]   = useState("Alle");
  const [filterSluis,  setFilterSluis]  = useState("Alle");
  const [filterJaar,   setFilterJaar]   = useState("Alle");
  const [filterWees,   setFilterWees]   = useState("Alle");
  const [filterAtmp,   setFilterAtmp]   = useState("Alle");

  // sortering
  const [sortKey, setSortKey] = useState<SortKey | null>("stofnaam");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  // uitgeklapte rijen
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  // paginering
  const [page, setPage] = useState(1);

  function toggleExpand(stofnaam: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(stofnaam)) next.delete(stofnaam); else next.add(stofnaam);
      return next;
    });
  }

  // opties voor dropdowns
  const domeinen = useMemo(
    () => [...new Set(groepen.map((g) => g.domein).filter(Boolean) as string[])].sort(),
    [groepen],
  );
  const fasen = useMemo(
    () => [...new Set(groepen.map((g) => g.registratiefase).filter(Boolean) as string[])].sort(),
    [groepen],
  );
  const sluisStatussen = useMemo(
    () => [...new Set(groepen.map((g) => g.geneesmiddelensluis).filter(Boolean) as string[])].sort(),
    [groepen],
  );
  const jaren = useMemo(
    () => [...new Set(groepen.map((g) => g.verwachte_registratie_jaar).filter(Boolean) as number[])].sort().map(String),
    [groepen],
  );

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
    setPage(1);
  }

  const filtered = useMemo(() => {
    let result = groepen.filter((g) => {
      if (filterDomein !== "Alle" && g.domein !== filterDomein) return false;
      if (filterFase   !== "Alle" && g.registratiefase !== filterFase) return false;
      if (filterSluis  !== "Alle" && g.geneesmiddelensluis !== filterSluis) return false;
      if (filterJaar   !== "Alle" && String(g.verwachte_registratie_jaar) !== filterJaar) return false;
      if (filterWees   !== "Alle" && (filterWees === "Ja" ? !g.weesgeneesmiddel : g.weesgeneesmiddel !== false)) return false;
      if (filterAtmp   !== "Alle" && (filterAtmp === "Ja" ? !g.atmp : g.atmp !== false)) return false;
      if (filterIntra || filterExtra) {
        const heeftKader = g.indicaties.some((ind) => {
          const k = (ind.bekostigingskader ?? "").toLowerCase();
          return (filterIntra && k.includes("intramuraal")) || (filterExtra && k.includes("extramuraal"));
        });
        if (!heeftKader) return false;
      }
      if (vigOnly && !g.fabrikanten.some((f) => getVigCompany(f))) return false;
      if (search) {
        const q = search.toLowerCase();
        if (
          !(g.stofnaam ?? "").toLowerCase().includes(q) &&
          !(g.merknaam ?? "").toLowerCase().includes(q) &&
          !g.fabrikanten.some((f) => f.toLowerCase().includes(q))
        ) return false;
      }
      return true;
    });

    if (sortKey) {
      result = [...result].sort((a, b) => {
        let cmp = 0;
        if (sortKey === "stofnaam")  cmp = (a.stofnaam ?? "").localeCompare(b.stofnaam ?? "", "nl");
        if (sortKey === "merknaam")  cmp = (a.merknaam ?? "").localeCompare(b.merknaam ?? "", "nl");
        if (sortKey === "fabrikant") cmp = (a.fabrikant ?? "").localeCompare(b.fabrikant ?? "", "nl");
        if (sortKey === "jaar")      cmp = (a.verwachte_registratie_jaar ?? 0) - (b.verwachte_registratie_jaar ?? 0);
        return sortDir === "asc" ? cmp : -cmp;
      });
    }

    return result;
  }, [groepen, filterDomein, filterFase, filterSluis, filterJaar, filterWees, filterAtmp, filterIntra, filterExtra, vigOnly, search, sortKey, sortDir]);

  const filterKey = `${filterDomein}|${filterFase}|${filterSluis}|${filterJaar}|${filterWees}|${filterAtmp}|${filterIntra}|${filterExtra}|${search}`;
  useEffect(() => { setPage(1); }, [filterKey]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paged      = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const hasFilters = filterDomein !== "Alle" || filterFase !== "Alle" || filterSluis !== "Alle" ||
    filterJaar !== "Alle" || filterWees !== "Alle" || filterAtmp !== "Alle" ||
    filterIntra || filterExtra || vigOnly || !!search;

  function clearFilters() {
    setSearch("");
    setFilterIntra(false);
    setFilterExtra(false);
    setVigOnly(false);
    setFilterDomein("Alle");
    setFilterFase("Alle");
    setFilterSluis("Alle");
    setFilterJaar("Alle");
    setFilterWees("Alle");
    setFilterAtmp("Alle");
  }

  return (
    <div className="rounded-2xl border bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">

      {/* ── Kaart-header ───────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-3 border-b border-zinc-100 px-5 pb-3 pt-5 dark:border-white/5">

        <div className="min-w-0">
          <p className="text-sm font-semibold text-vig-navy dark:text-zinc-100">Horizonscan</p>
          <p className="mt-0.5 text-xs text-zinc-400">Middelen in klinische ontwikkeling — pipeline horizonscan</p>
        </div>

        {/* Zoekbalk */}
        <div className="relative">
          <svg className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" viewBox="0 0 16 16" fill="none">
            <circle cx="6.5" cy="6.5" r="4.5" stroke="currentColor" strokeWidth="1.4" />
            <path d="M11 11l2.5 2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Zoek op middel…"
            className="h-8 rounded-full border border-zinc-200 bg-white pl-8 pr-3 text-xs text-zinc-700 placeholder-zinc-400 shadow-sm outline-none focus:border-vig-navy/40 focus:ring-1 focus:ring-vig-navy/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
          />
          {search && (
            <button type="button" onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600">
              <svg className="h-3 w-3" viewBox="0 0 12 12" fill="none"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
            </button>
          )}
        </div>

        {/* Bekostiging — twee onafhankelijke chips */}
        {(["Intramuraal", "Extramuraal"] as const).map((label) => {
          const active = label === "Intramuraal" ? filterIntra : filterExtra;
          const toggle = label === "Intramuraal" ? () => setFilterIntra((v) => !v) : () => setFilterExtra((v) => !v);
          return (
            <button
              key={label}
              type="button"
              onClick={toggle}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-150",
                active
                  ? "border-vig-navy bg-vig-navy text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                  : "border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300 hover:text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
              )}
            >
              <span className={cn(
                "inline-block h-1.5 w-1.5 rounded-full transition-colors",
                active ? "bg-vig-orange" : "bg-zinc-300",
              )} />
              {label}
            </button>
          );
        })}

        {/* VIG-leden filter */}
        <button
          type="button"
          onClick={() => setVigOnly((v) => !v)}
          className={cn(
            "flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-150",
            vigOnly
              ? "border-vig-navy bg-vig-navy text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
              : "border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300 hover:text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
          )}
        >
          <span className={cn(
            "inline-block h-1.5 w-1.5 rounded-full transition-colors",
            vigOnly ? "bg-vig-orange" : "bg-zinc-300",
          )} />
          Alleen VIG-leden
        </button>

        <div className="ml-auto flex items-center gap-3 text-xs text-zinc-400">
          <span className="tabular-nums">{filtered.length} van {groepen.length} middelen</span>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg border border-zinc-200 px-2.5 py-1 text-zinc-500 hover:bg-zinc-50 dark:border-white/10 dark:hover:bg-zinc-800"
            >
              Wis filters
            </button>
          )}
        </div>
      </div>

      {/* ── Datatable ──────────────────────────────────────────────────────── */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-xs">
          <thead className="sticky top-0 z-10">
            <tr className="border-b border-zinc-100 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900">
              {/* Expand-kolom */}
              <th className="w-8 px-2 py-2.5" />
              <th className="px-4 py-2.5 text-left">
                <SortHeader label="Fabrikant" sortKey="fabrikant" activeSortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
              </th>
              <th className="px-4 py-2.5 text-left">
                <SortHeader label="Stofnaam" sortKey="stofnaam" activeSortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
              </th>
              <th className="px-4 py-2.5 text-left">
                <SortHeader label="Merknaam" sortKey="merknaam" activeSortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
              </th>
              <th className="px-4 py-2.5 text-left">
                <ColFilterDropdown label="Domein" value={filterDomein} onChange={(v) => { setFilterDomein(v); setPage(1); }} options={domeinen} />
              </th>
              <th className="px-4 py-2.5 text-left">
                <ColFilterDropdown label="Registratiefase" value={filterFase} onChange={(v) => { setFilterFase(v); setPage(1); }} options={fasen} />
              </th>
              <th className="px-4 py-2.5 text-left">
                <ColFilterDropdown label="Reg. jaar" value={filterJaar} onChange={(v) => { setFilterJaar(v); setPage(1); }} options={jaren} />
              </th>
              <th className="px-4 py-2.5 text-left">
                <ColFilterDropdown label="Sluisstatus" value={filterSluis} onChange={(v) => { setFilterSluis(v); setPage(1); }} options={sluisStatussen} />
              </th>
              <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Ther. waarde
              </th>
              {/* Wees + ATMP samengevoegd */}
              <th className="px-4 py-2.5 text-left">
                <div className="flex items-center gap-1">
                  <ColFilterDropdown label="Wees" value={filterWees} onChange={(v) => { setFilterWees(v); setPage(1); }} options={["Ja", "Nee"]} />
                  <span className="text-zinc-200 dark:text-zinc-700">/</span>
                  <ColFilterDropdown label="ATMP" value={filterAtmp} onChange={(v) => { setFilterAtmp(v); setPage(1); }} options={["Ja", "Nee"]} />
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-50 dark:divide-white/[0.03]">
            {paged.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-10 text-center text-sm text-zinc-400">
                  Geen middelen gevonden voor deze filters.
                </td>
              </tr>
            ) : (
              paged.map((groep) => {
                const gk          = groep.merknaam ? `${groep.stofnaam.toLowerCase()}::${groep.merknaam}` : `${groep.stofnaam.toLowerCase()}::fab:${groep.fabrikant ?? ""}`;
                const hasMultiple = groep.indicaties.length > 1;
                const isExp       = expanded.has(gk);
                const isNearTerm  = groep.verwachte_registratie_jaar === 2026 || groep.verwachte_registratie_jaar === 2027;

                return (
                  <Fragment key={gk}>
                    {/* ── Hoofdrij ── */}
                    <tr className="cursor-pointer transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30">
                      {/* Expand-knop */}
                      <td className="w-8 px-2 py-3 text-center">
                        {hasMultiple ? (
                          <button
                            type="button"
                            onClick={() => toggleExpand(gk)}
                            className="inline-flex h-5 w-5 items-center justify-center rounded text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-700 dark:hover:text-zinc-300"
                          >
                            <ChevronRight className={cn(
                              "h-3.5 w-3.5 transition-transform duration-150",
                              isExp && "rotate-90",
                            )} />
                          </button>
                        ) : (
                          <span className="w-5 inline-block" />
                        )}
                      </td>
                      {/* Fabrikant */}
                      <td className="min-w-[180px] px-4 py-3">
                        <FabrikantCell fabrikant={groep.fabrikant} />
                      </td>
                      <td className="max-w-[140px] px-4 py-3">
                        <div className="group flex items-center gap-1.5">
                          <Link
                            href={
                              groep.fabrikant
                                ? `/horizonscan/${encodeURIComponent(groep.stofnaam)}/${encodeURIComponent(groep.fabrikant)}`
                                : `/horizonscan/${encodeURIComponent(groep.stofnaam)}`
                            }
                            className="font-medium text-vig-navy underline-offset-2 hover:underline dark:text-zinc-100"
                          >
                            {groep.stofnaam}
                          </Link>
                          {hasMultiple && (
                            <span className="rounded-full bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                              {groep.indicaties.length}
                            </span>
                          )}
                          <PanelTrigger stofnaam={groep.stofnaam} />
                        </div>
                      </td>
                      <td className="max-w-[110px] truncate px-4 py-3 text-zinc-600 dark:text-zinc-400">
                        {groep.merknaam ?? <span className="text-zinc-300 dark:text-zinc-700">—</span>}
                      </td>
                      <td className="max-w-[130px] truncate px-4 py-3 text-zinc-600 dark:text-zinc-400">
                        {groep.domein
                          ? <Link href={`/domein/${domeinToSlug(groep.domein)}`} className="hover:underline hover:text-vig-navy">{groep.domein}</Link>
                          : <span className="text-zinc-300 dark:text-zinc-700">—</span>}
                      </td>
                      <td className="max-w-[160px] px-4 py-3 text-zinc-600 dark:text-zinc-400">
                        <FaseChip fase={groep.registratiefase} />
                      </td>
                      {/* Reg. jaar — highlight 2026/2027 */}
                      <td className={cn(
                        "px-4 py-3 tabular-nums",
                        isNearTerm
                          ? "font-semibold text-vig-orange"
                          : "text-zinc-600 dark:text-zinc-400",
                      )}>
                        {groep.verwachte_registratie_jaar ?? <span className="text-zinc-300 dark:text-zinc-700">—</span>}
                      </td>
                      <td className="px-4 py-3">
                        <SluisChip status={groep.geneesmiddelensluis} />
                      </td>
                      <td className="max-w-[140px] truncate px-4 py-3 text-zinc-500 dark:text-zinc-400" title={groep.therapeutische_waarde ?? undefined}>
                        {groep.therapeutische_waarde ?? <span className="text-zinc-300 dark:text-zinc-700">—</span>}
                      </td>
                      {/* Wees + ATMP als badges */}
                      <td className="px-4 py-3">
                        <KenmerkenCell wees={groep.weesgeneesmiddel} atmp={groep.atmp} />
                      </td>
                    </tr>

                    {/* ── Sub-rijen (per indicatie) — volledige breedte ── */}
                    {hasMultiple && isExp && groep.indicaties.map((ind, idx) => (
                      <tr
                        key={idx}
                        className="bg-zinc-50/70 transition-colors hover:bg-zinc-100/70 dark:bg-zinc-800/20 dark:hover:bg-zinc-800/40"
                      >
                        {/* indent-lijn */}
                        <td className="w-8 px-2 py-3">
                          <span className="mx-auto block h-full w-px bg-zinc-200 dark:bg-zinc-700" />
                        </td>
                        {/* Volledige breedte content */}
                        <td colSpan={9} className="px-4 py-3">
                          <div className="grid grid-cols-2 gap-x-8 gap-y-2 sm:grid-cols-3 lg:grid-cols-5">
                            {ind.uitgebreide_indicatie && (
                              <div className="col-span-2 sm:col-span-3 lg:col-span-2">
                                <p className="text-[10px] uppercase tracking-wider text-zinc-400">Indicatie</p>
                                <p className="mt-0.5 text-zinc-600 dark:text-zinc-300">{ind.uitgebreide_indicatie}</p>
                              </div>
                            )}
                            <SubRijVeld label="Reden van opname"  value={ind.reden_van_opname} />
                            <SubRijVeld label="Bekostiging"       value={ind.bekostigingskader} />
                            <SubRijVeld label="Totale kosten"     value={ind.totale_kosten_str} />
                            <SubRijVeld label="Patiëntvolume"     value={ind.patientvolume_str} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>

        {/* Paginering */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-3 dark:border-white/5">
            <span className="text-xs text-zinc-400">Pagina {page} van {totalPages}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs text-zinc-600 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                ← Vorige
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs text-zinc-600 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                Volgende →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
