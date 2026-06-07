"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, ChevronUp, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { HorizonscanGroep } from "@/lib/horizonscan";
import { SLUIS_KLEUREN, SLUIS_VOLGORDE } from "@/lib/horizonscan";
import { companies } from "@/data/companies";
import type { Company } from "@/data/companies";
import { VIG_SPONSOR_SEARCH } from "@/lib/trials";
import { CompanyMonogram } from "@/components/company-monogram";

const PAGE_SIZE = 15;

const SLUIS_CHIP: Record<string, string> = {
  "Sluiskandidaat":        "bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-400",
  "Opgenomen in de sluis": "bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400",
  "Uit de sluis":          "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
  "Afgewezen":             "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
};

const SLUIS_PRIORITEIT: Record<string, number> = {
  "Sluiskandidaat": 1, "Opgenomen in de sluis": 2, "Uit de sluis": 3, "Afgewezen": 4,
};

// ── VIG-lid matchen op fabrikant ─────────────────────────────────────────────

function getVigCompany(fabrikant: string | null): Company | null {
  if (!fabrikant) return null;
  const lower = fabrikant.toLowerCase();
  for (const c of companies) {
    const terms = (VIG_SPONSOR_SEARCH[c.shortName] ?? [c.shortName]).map((t) => t.toLowerCase());
    if (terms.some((t) => lower.includes(t))) return c;
  }
  return null;
}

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

type SortKey = "stofnaam" | "fabrikant" | "jaar";

// ── Filter dropdown ───────────────────────────────────────────────────────────

function FilterDropdown({
  label, value, onChange, options,
}: {
  label: string; value: string; onChange: (v: string) => void; options: string[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function outside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, []);

  const active = value !== "Alle";

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-700",
          active ? "text-vig-navy dark:text-zinc-100" : "text-zinc-400",
        )}
      >
        {active ? value : label}
        <ChevronDown className={cn("h-3 w-3 transition-transform duration-200", active ? "text-vig-navy/60" : "text-zinc-300", open && "rotate-180")} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: -6 }}
            transition={{ duration: 0.14, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute left-0 top-full z-20 mt-2 min-w-[200px] origin-top-left rounded-2xl border border-zinc-200/70 bg-white/90 py-1.5 shadow-xl shadow-zinc-900/10 backdrop-blur-xl dark:border-zinc-700/60 dark:bg-zinc-900/95"
            style={{ maxHeight: 240, overflowY: "auto", overscrollBehavior: "contain" }}
          >
            {["Alle", ...options].map((opt) => {
              const selected = opt === "Alle" ? !active : value === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => { onChange(opt === "Alle" ? "Alle" : opt); setOpen(false); }}
                  className={cn(
                    "flex w-full items-center gap-2.5 px-3.5 py-[7px] text-sm transition-colors",
                    selected
                      ? "font-semibold text-vig-navy dark:text-zinc-50"
                      : "font-medium text-zinc-500 hover:bg-zinc-50/80 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-200",
                  )}
                >
                  <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                    {selected && <span className="h-1.5 w-1.5 rounded-full bg-vig-orange" />}
                  </span>
                  {opt === "Alle" ? `Alle statussen` : (
                    <span className="flex items-center gap-2">
                      {opt !== "Alle" && (
                        <span className="h-2 w-2 rounded-full" style={{ background: SLUIS_KLEUREN[opt] ?? "#BEBEBE" }} />
                      )}
                      {opt}
                    </span>
                  )}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Sorteerknop ───────────────────────────────────────────────────────────────

function SortBtn({ label, sk, activeSk, dir, onSort }: {
  label: string; sk: SortKey; activeSk: SortKey | null; dir: "asc" | "desc"; onSort: (k: SortKey) => void;
}) {
  const active = activeSk === sk;
  return (
    <button
      type="button"
      onClick={() => onSort(sk)}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-700",
        active ? "text-vig-navy dark:text-zinc-200" : "text-zinc-400",
      )}
    >
      {label}
      {active
        ? dir === "asc"
          ? <ChevronUp className="h-3 w-3" />
          : <ChevronDown className="h-3 w-3" />
        : <ChevronsUpDown className="h-3 w-3 text-zinc-300" />}
    </button>
  );
}

// ── Hoofdcomponent ────────────────────────────────────────────────────────────

export function SluisMiddelenTabel({ middelen }: { middelen: HorizonscanGroep[] }) {
  const [filterStatus,  setFilterStatus]  = useState("Alle");
  const [filterDomein,  setFilterDomein]  = useState("Alle");
  const [alleenActief,  setAlleenActief]  = useState(false);
  const [vigOnly,       setVigOnly]       = useState(false);
  const [search,        setSearch]        = useState("");
  const [sortKey,       setSortKey]       = useState<SortKey | null>(null);
  const [sortDir,       setSortDir]       = useState<"asc" | "desc">("asc");
  const [page,          setPage]          = useState(1);

  const domeinen = useMemo(
    () => [...new Set(middelen.map((g) => g.domein).filter(Boolean) as string[])].sort(),
    [middelen],
  );

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => d === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("asc"); }
    setPage(1);
  }

  const filtered = useMemo(() => {
    let result = middelen.filter((g) => {
      if (alleenActief && g.geneesmiddelensluis !== "Sluiskandidaat" && g.geneesmiddelensluis !== "Opgenomen in de sluis") return false;
      if (filterStatus !== "Alle" && g.geneesmiddelensluis !== filterStatus) return false;
      if (filterDomein !== "Alle" && g.domein !== filterDomein) return false;
      if (vigOnly && !getVigCompany(g.fabrikant)) return false;
      if (search) {
        const q = search.toLowerCase();
        if (!(g.stofnaam ?? "").toLowerCase().includes(q) && !(g.merknaam ?? "").toLowerCase().includes(q)) return false;
      }
      return true;
    });

    if (sortKey) {
      result = [...result].sort((a, b) => {
        let cmp = 0;
        if (sortKey === "stofnaam")  cmp = (a.stofnaam ?? "").localeCompare(b.stofnaam ?? "", "nl");
        if (sortKey === "fabrikant") cmp = (a.fabrikant ?? "").localeCompare(b.fabrikant ?? "", "nl");
        if (sortKey === "jaar")      cmp = (a.verwachte_registratie_jaar ?? 9999) - (b.verwachte_registratie_jaar ?? 9999);
        return sortDir === "asc" ? cmp : -cmp;
      });
    } else {
      result = [...result].sort((a, b) => {
        const p = (SLUIS_PRIORITEIT[a.geneesmiddelensluis!] ?? 5) - (SLUIS_PRIORITEIT[b.geneesmiddelensluis!] ?? 5);
        if (p !== 0) return p;
        return (a.verwachte_registratie_jaar ?? 9999) - (b.verwachte_registratie_jaar ?? 9999);
      });
    }

    return result;
  }, [middelen, filterStatus, filterDomein, alleenActief, vigOnly, search, sortKey, sortDir]);

  useEffect(() => { setPage(1); }, [filterStatus, filterDomein, alleenActief, vigOnly, search]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const hasFilters = filterStatus !== "Alle" || filterDomein !== "Alle" || alleenActief || vigOnly || !!search;

  function clearAll() {
    setFilterStatus("Alle"); setFilterDomein("Alle");
    setAlleenActief(false);  setVigOnly(false); setSearch("");
  }

  return (
    <div className="mt-8 rounded-2xl border bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">

      {/* ── Header ── */}
      <div className="flex flex-wrap items-center gap-3 border-b border-zinc-100 px-5 pb-3 pt-5 dark:border-white/5">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-vig-navy dark:text-zinc-100">Alle sluismiddelen</p>
          <p className="mt-0.5 text-xs text-zinc-400">Middelen met een sluisrelevante status</p>
        </div>

        {/* Zoekbalk */}
        <div className="relative">
          <svg className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" viewBox="0 0 16 16" fill="none">
            <circle cx="6.5" cy="6.5" r="4.5" stroke="currentColor" strokeWidth="1.4" />
            <path d="M11 11l2.5 2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
          <input
            type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Zoek op stofnaam…"
            className="h-8 rounded-full border border-zinc-200 bg-white pl-8 pr-3 text-xs text-zinc-700 placeholder-zinc-400 shadow-sm outline-none focus:border-vig-navy/40 focus:ring-1 focus:ring-vig-navy/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
          />
          {search && (
            <button type="button" onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600">
              <svg className="h-3 w-3" viewBox="0 0 12 12" fill="none"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
            </button>
          )}
        </div>

        {/* Alleen actief toggle */}
        <button
          type="button"
          onClick={() => setAlleenActief((v) => !v)}
          className={cn(
            "flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-150",
            alleenActief
              ? "border-vig-navy bg-vig-navy text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
              : "border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300 hover:text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
          )}
        >
          <span className={cn("h-1.5 w-1.5 rounded-full transition-colors", alleenActief ? "bg-vig-orange" : "bg-zinc-300")} />
          Alleen actief
        </button>

        {/* VIG-leden toggle */}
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
          <span className={cn("h-1.5 w-1.5 rounded-full transition-colors", vigOnly ? "bg-vig-orange" : "bg-zinc-300")} />
          Alleen VIG-leden
        </button>

        {/* Teller + wis */}
        <div className="ml-auto flex items-center gap-3 text-xs text-zinc-400">
          <span className="tabular-nums">{filtered.length} van {middelen.length} middelen</span>
          {hasFilters && (
            <button type="button" onClick={clearAll} className="rounded-lg border border-zinc-200 px-2.5 py-1 text-zinc-500 hover:bg-zinc-50 dark:border-white/10 dark:hover:bg-zinc-800">
              Wis filters
            </button>
          )}
        </div>
      </div>

      {/* ── Tabel ── */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-xs">
          <thead className="sticky top-0 z-10">
            <tr className="border-b border-zinc-100 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900">
              <th className="px-4 py-2.5 text-left">
                <FilterDropdown
                  label="Status"
                  value={filterStatus}
                  onChange={(v) => { setFilterStatus(v); setPage(1); }}
                  options={SLUIS_VOLGORDE as unknown as string[]}
                />
              </th>
              <th className="px-4 py-2.5 text-left">
                <SortBtn label="Stofnaam" sk="stofnaam" activeSk={sortKey} dir={sortDir} onSort={toggleSort} />
              </th>
              <th className="px-4 py-2.5 text-left">
                <SortBtn label="Fabrikant" sk="fabrikant" activeSk={sortKey} dir={sortDir} onSort={toggleSort} />
              </th>
              <th className="px-4 py-2.5 text-left">
                <FilterDropdown
                  label="Domein"
                  value={filterDomein}
                  onChange={(v) => { setFilterDomein(v); setPage(1); }}
                  options={domeinen}
                />
              </th>
              <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Registratiefase
              </th>
              <th className="px-4 py-2.5 text-left">
                <SortBtn label="Reg. jaar" sk="jaar" activeSk={sortKey} dir={sortDir} onSort={toggleSort} />
              </th>
              <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Kenmerken
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-50 dark:divide-white/[0.03]">
            {paged.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-zinc-400">
                  Geen middelen gevonden voor deze filters.
                </td>
              </tr>
            ) : paged.map((g) => {
              const isNearTerm = g.verwachte_registratie_jaar === 2026 || g.verwachte_registratie_jaar === 2027;
              return (
                <tr key={g.stofnaam} className="transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30">
                  <td className="px-4 py-3">
                    <span
                      className={cn("inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold", SLUIS_CHIP[g.geneesmiddelensluis!] ?? "bg-zinc-100 text-zinc-600")}
                      style={{ borderLeft: `3px solid ${SLUIS_KLEUREN[g.geneesmiddelensluis!] ?? "#BEBEBE"}` }}
                    >
                      {g.geneesmiddelensluis}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/horizonscan/${encodeURIComponent(g.stofnaam)}`} className="text-vig-navy underline-offset-2 hover:underline dark:text-zinc-100">
                      {g.stofnaam}
                    </Link>
                    {g.merknaam && <span className="ml-1.5 text-zinc-400">({g.merknaam})</span>}
                  </td>
                  <td className="max-w-[200px] px-4 py-3">
                    <FabrikantCell fabrikant={g.fabrikant} />
                  </td>
                  <td className="max-w-[140px] truncate px-4 py-3 text-zinc-500 dark:text-zinc-400">
                    {g.domein ?? <span className="text-zinc-300 dark:text-zinc-700">—</span>}
                  </td>
                  <td className="max-w-[160px] truncate px-4 py-3 text-zinc-500 dark:text-zinc-400">
                    {g.registratiefase ?? <span className="text-zinc-300 dark:text-zinc-700">—</span>}
                  </td>
                  <td className={cn("px-4 py-3 tabular-nums", isNearTerm ? "font-semibold text-vig-orange" : "text-zinc-500 dark:text-zinc-400")}>
                    {g.verwachte_registratie_jaar ?? <span className="text-zinc-300 dark:text-zinc-700">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {g.weesgeneesmiddel === true && <span className="inline-block rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700 dark:bg-purple-950/40 dark:text-purple-400">Wees</span>}
                      {g.atmp === true && <span className="inline-block rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400">ATMP</span>}
                      {g.weesgeneesmiddel !== true && g.atmp !== true && <span className="text-zinc-300 dark:text-zinc-700">—</span>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ── Paginering ── */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-3 dark:border-white/5">
          <span className="text-xs text-zinc-400">
            {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} van {filtered.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs text-zinc-600 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              ← Vorige
            </button>
            <span className="px-2 text-xs text-zinc-400">{page} / {totalPages}</span>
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
  );
}
