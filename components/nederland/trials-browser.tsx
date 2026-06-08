"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ExternalLink, Search, X, ChevronLeft, ChevronRight,
  ChevronDown, ChevronUp, ChevronsUpDown,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Trial } from "@/lib/trials";
import { PanelTrigger } from "@/components/global-search/panel-trigger";
import { INDICATIE_ORDER } from "@/lib/trials";
import { VIG_TA_CHIPS } from "@/lib/vig-colors";
import { cn } from "@/lib/utils";
import { companies } from "@/data/companies";
import type { Company } from "@/data/companies";
import { VIG_SPONSOR_SEARCH } from "@/lib/trials";
import { getVigCompany } from "@/lib/vig-leden";

// ── Badge-kleuren ──────────────────────────────────────────────────────────────
const INDICATIE_CHIP: Record<string, { bg: string; text: string }> = {
  "oncologie":        VIG_TA_CHIPS["Oncologie"],
  "infectieziekten":  VIG_TA_CHIPS["Infectieziekten"],
  "hart en vaat":     VIG_TA_CHIPS["Cardiologie"],
  "neurologie":       VIG_TA_CHIPS["Neurologie"],
  "immunologie":      VIG_TA_CHIPS["Immunologie"],
  "metabolisme":      VIG_TA_CHIPS["Endocrinologie / Metabolisme"],
  "zeldzame ziekten": VIG_TA_CHIPS["Zeldzame Ziekten"],
  "psychiatrie":      VIG_TA_CHIPS["Psychiatrie"],
  "longziekten":      VIG_TA_CHIPS["Respiratoire Ziekten"],
  "overig":           VIG_TA_CHIPS["Overig"],
};

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  "Wervend":               { bg: "bg-emerald-100", text: "text-emerald-700" },
  "Actief (geen werving)": { bg: "bg-blue-100",    text: "text-blue-700"    },
  "Nog niet wervend":      { bg: "bg-amber-100",   text: "text-amber-700"   },
  "Afgerond":              { bg: "bg-zinc-100",     text: "text-zinc-500"    },
  "Gestopt":               { bg: "bg-rose-100",     text: "text-rose-600"    },
  "Ingetrokken":           { bg: "bg-rose-100",     text: "text-rose-600"    },
  "Opgeschort":            { bg: "bg-orange-100",   text: "text-orange-700"  },
};

const FASE_COLORS: Record<string, { bg: string; text: string }> = {
  "Vroege fase 1": { bg: "bg-violet-50",  text: "text-violet-600"  },
  "Fase 1":        { bg: "bg-amber-50",   text: "text-amber-700"   },
  "Fase 1/Fase 2": { bg: "bg-orange-50",  text: "text-orange-600"  },
  "Fase 2":        { bg: "bg-blue-50",    text: "text-blue-700"    },
  "Fase 2/Fase 3": { bg: "bg-sky-50",     text: "text-sky-700"     },
  "Fase 3":        { bg: "bg-emerald-50", text: "text-emerald-700" },
  "Fase 4":        { bg: "bg-teal-50",    text: "text-teal-700"    },
};

const PAGE_SIZE = 50;
const YEARS = [2020, 2021, 2022, 2023, 2024, 2025];

const VIG_LID_OPTIONS = [...companies]
  .sort((a, b) => a.shortName.localeCompare(b.shortName, "nl"))
  .map((c) => c.shortName);

type SortKey = "start_datum" | "titel" | "sponsor" | "aantal_deelnemers";

// ── Hulpfuncties NL-instellingen ──────────────────────────────────────────────
function parseInstellingen(raw: string): string[] {
  return raw.split(";").map((s) => s.trim()).filter((s) => s && s.toLowerCase() !== "onbekend");
}

function formatInstellingenCell(raw: string): string {
  const known = parseInstellingen(raw);
  if (!known.length) return "";
  return known.length === 1 ? known[0] : `${known[0]} +${known.length - 1}`;
}

// ── VigLogoSmall ──────────────────────────────────────────────────────────────
function VigLogoSmall({ company }: { company: Company }) {
  const [err, setErr] = useState(false);
  if (company.logoUrl && !err) {
    return (
      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white shadow-[inset_0_0_0_1px_rgba(0,0,0,0.07),0_1px_2px_rgba(0,0,0,0.04)]">
        <img
          src={company.logoUrl}
          alt={company.shortName}
          className="h-3/4 w-3/4 object-contain"
          onError={() => setErr(true)}
        />
      </span>
    );
  }
  return (
    <span
      className="inline-block h-2 w-2 shrink-0 rounded-full"
      style={{ backgroundColor: company.color }}
    />
  );
}

// ── Badge ──────────────────────────────────────────────────────────────────────
function Badge({ label, chip }: { label: string; chip?: { bg: string; text: string } }) {
  return (
    <span className={cn(
      "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize whitespace-nowrap",
      chip?.bg ?? "bg-zinc-100",
      chip?.text ?? "text-zinc-500",
    )}>
      {label}
    </span>
  );
}

// ── SortButton ────────────────────────────────────────────────────────────────
function SortButton({
  active, dir, onClick,
}: { active: boolean; dir: "asc" | "desc"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className={cn(
        "flex h-4 w-4 shrink-0 items-center justify-center rounded transition-colors hover:bg-zinc-200 dark:hover:bg-zinc-600",
        active ? "text-vig-navy dark:text-zinc-200" : "text-zinc-300 dark:text-zinc-600",
      )}
    >
      {active
        ? dir === "asc"
          ? <ChevronUp className="h-3 w-3" />
          : <ChevronDown className="h-3 w-3" />
        : <ChevronsUpDown className="h-3 w-3" />}
    </button>
  );
}

// ── ColFilterDropdown ─────────────────────────────────────────────────────────
function ColFilterDropdown({
  label, value, onChange, options, align = "left", allLabel,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  align?: "left" | "right";
  allLabel?: string;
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
            {(["Alle", ...options]).map((opt) => {
              const isSelected = opt === "Alle" ? !isFiltered : value === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => { onChange(opt); setOpen(false); }}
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
                  <span className="truncate">
                    {opt === "Alle" ? (allLabel ?? `Alle ${label.toLowerCase()}s`) : opt}
                  </span>
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── TrialDrawer ───────────────────────────────────────────────────────────────
function TrialDrawer({ trial, onClose }: { trial: Trial | null; onClose: () => void }) {
  const vigCompany = trial ? getVigCompany(trial.sponsor) : null;

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const locations = trial?.nl_vestigingen ? parseInstellingen(trial.nl_vestigingen) : [];

  return (
    <AnimatePresence>
      {trial && (
        <>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[2px]"
            onClick={onClose}
          />
          <motion.aside
            key="drawer"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col overflow-hidden bg-white shadow-2xl dark:bg-zinc-900"
          >
            {/* Header */}
            <div className="flex items-start gap-3 border-b border-zinc-100 p-5 dark:border-zinc-800">
              {vigCompany && (
                <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08),0_1px_3px_rgba(0,0,0,0.06)]">
                  {vigCompany.logoUrl ? (
                    <img src={vigCompany.logoUrl} alt={vigCompany.shortName} className="h-5/6 w-5/6 object-contain" />
                  ) : (
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: vigCompany.color }} />
                  )}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-mono text-zinc-400">{trial.nct_id}</p>
                <h2 className="mt-0.5 text-sm font-semibold leading-snug text-vig-navy dark:text-zinc-100">
                  {trial.titel}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scroll body */}
            <div className="flex-1 overflow-y-auto p-5">
              {/* Badges */}
              <div className="flex flex-wrap gap-1.5">
                <Badge label={trial.indicatiegebied} chip={INDICATIE_CHIP[trial.indicatiegebied]} />
                <Badge label={trial.status} chip={STATUS_COLORS[trial.status]} />
                {trial.fase && trial.fase !== "N/A" && trial.fase !== "Niet van toepassing" && (
                  <Badge label={trial.fase} chip={FASE_COLORS[trial.fase]} />
                )}
              </div>

              {/* Meta grid */}
              <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4">
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Sponsor</dt>
                  <dd className={cn(
                    "mt-0.5 text-xs font-medium",
                    vigCompany ? "font-semibold text-vig-navy dark:text-zinc-100" : "text-zinc-700 dark:text-zinc-300",
                  )}>
                    {trial.sponsor || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Type sponsor</dt>
                  <dd className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">{trial.sponsor_type || "—"}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Startdatum</dt>
                  <dd className="mt-0.5 text-xs tabular-nums text-zinc-600 dark:text-zinc-400">{trial.start_datum || "—"}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Einddatum primair</dt>
                  <dd className="mt-0.5 text-xs tabular-nums text-zinc-600 dark:text-zinc-400">{trial.einddatum_primair || "—"}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Deelnemers</dt>
                  <dd className="mt-0.5 text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
                    {trial.aantal_deelnemers != null
                      ? trial.aantal_deelnemers.toLocaleString("nl-NL")
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Laatste update</dt>
                  <dd className="mt-0.5 text-xs tabular-nums text-zinc-600 dark:text-zinc-400">{trial.laatste_update || "—"}</dd>
                </div>
              </dl>

              {trial.conditie && (
                <div className="mt-5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Aandoening</p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">{trial.conditie}</p>
                </div>
              )}

              {trial.interventie && (
                <div className="mt-4">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Interventie</p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">{trial.interventie}</p>
                </div>
              )}

              {locations.length > 0 && (
                <div className="mt-4">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    NL-instellingen ({locations.length})
                  </p>
                  <ul className="mt-2 space-y-1">
                    {locations.map((loc, i) => (
                      <li key={i} className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                        <span className="h-1 w-1 shrink-0 rounded-full bg-zinc-300 dark:bg-zinc-600" />
                        {loc}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Footer CTA */}
            <div className="border-t border-zinc-100 p-4 dark:border-zinc-800">
              <a
                href={`https://clinicaltrials.gov/study/${trial.nct_id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-vig-navy px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-vig-navy/90"
              >
                Bekijk op ClinicalTrials.gov
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

// ── Props ──────────────────────────────────────────────────────────────────────
interface Props {
  initialStatussen:    string[];
  initialSponsorTypes: string[];
  initialFasen:        string[];
  initialZiekenhuizen: string[];
}

export function TrialsBrowser({
  initialStatussen, initialSponsorTypes, initialFasen, initialZiekenhuizen,
}: Props) {
  const searchParams                   = useSearchParams();
  const initialQ                       = searchParams.get("q") ?? "";
  const [search, setSearch]           = useState(() => initialQ);
  const [debouncedSearch, setDeb]     = useState(() => initialQ);
  const selfRef                        = useRef<HTMLDivElement>(null);

  // Scroll to table when navigated with a pre-filled query
  useEffect(() => {
    if (!initialQ || !selfRef.current) return;
    const el = selfRef.current;
    const timer = setTimeout(() => {
      const top = el.getBoundingClientRect().top + window.scrollY - 90;
      window.scrollTo({ top, behavior: "smooth" });
    }, 150);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [indicatie, setIndicatie]     = useState("Alle");
  const [status, setStatus]           = useState("Alle");
  const [sponsorType, setSponsor]     = useState("Alle");
  const [vigOnly, setVigOnly]         = useState(false);
  const [vigLid, setVigLid]           = useState("Alle");
  const [wervend, setWervend]         = useState(false);
  const [jaar, setJaar]               = useState("Alle");
  const [fase, setFase]               = useState("Alle");
  const [ziekenhuis, setZiekenhuis]   = useState("Alle");
  const [sortBy, setSortBy]           = useState<SortKey>("start_datum");
  const [sortDir, setSortDir]         = useState<"asc" | "desc">("desc");
  const [selectedTrial, setSelected]  = useState<Trial | null>(null);
  const [page, setPage]               = useState(1);
  const [trials, setTrials]           = useState<Trial[]>([]);
  const [total, setTotal]             = useState(0);
  const [loading, setLoading]         = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setDeb(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, indicatie, status, sponsorType, vigOnly, vigLid, wervend, jaar, fase, ziekenhuis, sortBy, sortDir]);

  const fetchTrials = useCallback(async () => {
    setLoading(true);
    const from = (page - 1) * PAGE_SIZE;
    const to   = from + PAGE_SIZE - 1;

    let q = supabase
      .from("trials_nl")
      .select("*", { count: "exact" })
      .order(sortBy, { ascending: sortDir === "asc", nullsFirst: false })
      .range(from, to);

    if (indicatie !== "Alle") q = q.eq("indicatiegebied", indicatie.toLowerCase());
    if (wervend)              q = q.eq("status", "Wervend");
    else if (status !== "Alle") q = q.eq("status", status);
    if (vigOnly) {
      if (vigLid !== "Alle") {
        const terms = VIG_SPONSOR_SEARCH[vigLid] ?? [vigLid];
        if (terms.length === 1) {
          q = q.ilike("sponsor", `%${terms[0]}%`);
        } else {
          q = q.or(terms.map((t) => `sponsor.ilike.%${t}%`).join(","));
        }
      } else {
        const vigTerms = companies
          .flatMap((c) => (VIG_SPONSOR_SEARCH[c.shortName] ?? [c.shortName])
            .map((t) => `sponsor.ilike.%${t}%`))
          .join(",");
        q = q.or(vigTerms);
      }
    } else if (sponsorType !== "Alle") {
      q = q.eq("sponsor_type", sponsorType);
    }
    if (jaar !== "Alle")      q = q.like("start_datum", `${jaar}%`);
    if (fase !== "Alle")        q = q.eq("fase", fase);
    if (ziekenhuis !== "Alle")  q = q.ilike("nl_vestigingen", `%${ziekenhuis}%`);
    if (debouncedSearch) {
      q = q.or(
        `titel.ilike.%${debouncedSearch}%,conditie.ilike.%${debouncedSearch}%,` +
        `sponsor.ilike.%${debouncedSearch}%,nl_instellingen.ilike.%${debouncedSearch}%,` +
        `interventie.ilike.%${debouncedSearch}%`,
      );
    }

    const { data, error, count } = await q;
    if (!error) {
      setTrials((data ?? []) as Trial[]);
      setTotal(count ?? 0);
    }
    setLoading(false);
  }, [page, indicatie, status, sponsorType, vigOnly, vigLid, wervend, jaar, fase, ziekenhuis, debouncedSearch, sortBy, sortDir]);

  useEffect(() => { fetchTrials(); }, [fetchTrials]);

  const totalPages = Math.ceil(total / PAGE_SIZE);
  function clearFilters() {
    setSearch(""); setIndicatie("Alle"); setStatus("Alle"); setSponsor("Alle");
    setVigOnly(false); setVigLid("Alle"); setWervend(false);
    setJaar("Alle"); setFase("Alle"); setZiekenhuis("Alle");
  }

  // Actieve filter-chips voor de weergave
  const activeChips: { label: string; onRemove: () => void }[] = [];
  if (vigOnly)            activeChips.push({ label: "Alleen VIG-leden",         onRemove: () => { setVigOnly(false); setVigLid("Alle"); } });
  if (vigLid !== "Alle")  activeChips.push({ label: vigLid,                     onRemove: () => setVigLid("Alle") });
  if (wervend)            activeChips.push({ label: "Nu wervend",               onRemove: () => setWervend(false) });
  if (indicatie !== "Alle") activeChips.push({ label: indicatie,               onRemove: () => setIndicatie("Alle") });
  if (status !== "Alle")  activeChips.push({ label: status,                     onRemove: () => setStatus("Alle") });
  if (fase !== "Alle")    activeChips.push({ label: fase,                       onRemove: () => setFase("Alle") });
  if (jaar !== "Alle")    activeChips.push({ label: jaar,                       onRemove: () => setJaar("Alle") });
  if (ziekenhuis !== "Alle") activeChips.push({ label: ziekenhuis,             onRemove: () => setZiekenhuis("Alle") });
  if (search)             activeChips.push({ label: `"${search}"`,             onRemove: () => setSearch("") });

  function toggleSort(key: SortKey) {
    if (sortBy === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(key);
      setSortDir("desc");
    }
  }

  const indicatieOpties = INDICATIE_ORDER.map((i) => i.charAt(0).toUpperCase() + i.slice(1));
  const jaarOpties      = YEARS.map(String);

  return (
    <>
      <div ref={selfRef} className="mt-6 rounded-2xl border border-zinc-200 bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-zinc-800/60 dark:bg-zinc-900/60">

        {/* ── Zoekbalk + knoppen ─────────────────────────────────────────── */}
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              placeholder="Zoek op titel, stofnaam, conditie, sponsor…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 w-full rounded-full border border-zinc-200 bg-white pl-8 pr-3 text-xs text-zinc-700 placeholder:text-zinc-400 shadow-sm focus:border-vig-navy/40 focus:outline-none focus:ring-1 focus:ring-vig-navy/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* VIG-leden knop */}
          <button
            type="button"
            onClick={() => {
              const next = !vigOnly;
              setVigOnly(next);
              if (!next) setVigLid("Alle");
            }}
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

          {/* Wervend snelfilter */}
          <button
            type="button"
            onClick={() => setWervend((w) => !w)}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-150",
              wervend
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300 hover:text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
            )}
          >
            <span className={cn(
              "inline-block h-1.5 w-1.5 rounded-full transition-colors",
              wervend ? "bg-white" : "bg-emerald-400",
            )} />
            Nu wervend
          </button>

          <span className="ml-auto text-xs text-zinc-400">
            {loading ? "Laden…" : `${total.toLocaleString("nl-NL")} studies`}
          </span>
        </div>

        {/* ── Actieve filter-chips ────────────────────────────────────────── */}
        <AnimatePresence>
          {activeChips.length > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="overflow-hidden"
            >
              <div className="flex flex-wrap items-center gap-1.5 border-b border-zinc-100 px-4 py-2 dark:border-zinc-800">
                {activeChips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={chip.onRemove}
                    className="inline-flex items-center gap-1 rounded-full bg-vig-navy/8 px-2.5 py-1 text-[11px] font-semibold text-vig-navy transition-colors hover:bg-vig-navy/15 dark:bg-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-600"
                  >
                    {chip.label}
                    <X className="h-2.5 w-2.5 opacity-60" />
                  </button>
                ))}
                <button
                  onClick={clearFilters}
                  className="ml-1 text-[11px] font-medium text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
                >
                  Alles wissen
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Tabel ──────────────────────────────────────────────────────── */}
        <table className="w-full table-fixed text-sm">
          <colgroup>
            <col className="w-[140px]" /> {/* Sponsor */}
            <col className="w-[95px]" />  {/* Indicatie */}
            <col className="w-[118px]" /> {/* Status */}
            <col className="w-[85px]" />  {/* Fase */}
            <col />                        {/* Studie — flex */}
            <col className="w-[160px]" /> {/* Interventie */}
            <col className="w-[82px]" />  {/* Deelnemers */}
            <col className="w-[76px]" />  {/* Start */}
            <col className="w-[117px]" /> {/* NL-instelling */}
          </colgroup>
          <thead>
            <tr className="border-b border-zinc-100 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-800/40">
              {/* Sponsor */}
              <th className="px-3 py-2.5 text-left">
                <div className="flex items-center gap-1">
                  {vigOnly ? (
                    <ColFilterDropdown
                      label="VIG-lid"
                      value={vigLid}
                      onChange={setVigLid}
                      options={VIG_LID_OPTIONS}
                      allLabel="Alle VIG-leden"
                    />
                  ) : (
                    <ColFilterDropdown
                      label="Sponsor"
                      value={sponsorType}
                      onChange={setSponsor}
                      options={initialSponsorTypes}
                      allLabel="Alle sponsors"
                    />
                  )}
                  <SortButton active={sortBy === "sponsor"} dir={sortDir} onClick={() => toggleSort("sponsor")} />
                </div>
              </th>
              {/* Indicatie */}
              <th className="px-3 py-2.5 text-left">
                <ColFilterDropdown label="Indicatie" value={indicatie} onChange={setIndicatie} options={indicatieOpties} allLabel="Alle indicaties" />
              </th>
              {/* Status */}
              <th className="px-3 py-2.5 text-left">
                <ColFilterDropdown label="Status" value={wervend ? "Wervend" : status} onChange={(v) => { setStatus(v); setWervend(false); }} options={initialStatussen} allLabel="Alle statussen" />
              </th>
              {/* Fase */}
              <th className="px-3 py-2.5 text-left">
                <ColFilterDropdown label="Fase" value={fase} onChange={setFase} options={initialFasen} allLabel="Alle fasen" />
              </th>
              {/* Studie */}
              <th className="px-3 py-2.5 text-left">
                <div className="flex items-center gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Studie</span>
                  <SortButton active={sortBy === "titel"} dir={sortDir} onClick={() => toggleSort("titel")} />
                </div>
              </th>
              {/* Interventie */}
              <th className="px-3 py-2.5 text-left">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Interventie</span>
              </th>
              {/* Deelnemers */}
              <th className="px-3 py-2.5 text-right">
                <div className="flex items-center justify-end gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Deelnemers</span>
                  <SortButton active={sortBy === "aantal_deelnemers"} dir={sortDir} onClick={() => toggleSort("aantal_deelnemers")} />
                </div>
              </th>
              {/* Start */}
              <th className="px-3 py-2.5 text-left">
                <div className="flex items-center gap-1">
                  <ColFilterDropdown label="Start" value={jaar} onChange={setJaar} options={jaarOpties} allLabel="Alle jaren" />
                  <SortButton active={sortBy === "start_datum"} dir={sortDir} onClick={() => toggleSort("start_datum")} />
                </div>
              </th>
              {/* NL-instelling */}
              <th className="px-3 py-2.5 text-left">
                <ColFilterDropdown label="NL-instelling" value={ziekenhuis} onChange={setZiekenhuis} options={initialZiekenhuizen} allLabel="Alle instellingen" />
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-50 dark:divide-zinc-800/60">
            {loading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <tr key={i}>
                  {Array.from({ length: 9 }).map((_, j) => (
                    <td key={j} className="px-3 py-3">
                      <div className="h-4 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" style={{ width: `${60 + (j * 7) % 35}%` }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : trials.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-5 py-16 text-center text-sm text-zinc-400">
                  Geen studies gevonden voor deze filters.
                </td>
              </tr>
            ) : (
              trials.map((t) => {
                const vigCompany = getVigCompany(t.sponsor);
                const faseChip   = FASE_COLORS[t.fase];
                return (
                  <tr
                    key={t.nct_id}
                    className="cursor-pointer transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30"
                    onClick={() => setSelected(t)}
                  >
                    {/* Sponsor + VIG-logo */}
                    <td className="px-3 py-3 align-top">
                      <div className="flex items-start gap-2">
                        {vigCompany && <span className="mt-0.5"><VigLogoSmall company={vigCompany} /></span>}
                        <div className="min-w-0">
                          <span className="block truncate text-xs font-medium text-zinc-700 dark:text-zinc-300">
                            {t.sponsor || "—"}
                          </span>
                          <span className="text-[10px] text-zinc-400">{t.sponsor_type}</span>
                        </div>
                      </div>
                    </td>
                    {/* Indicatie */}
                    <td className="px-3 py-3 align-top">
                      <Badge label={t.indicatiegebied} chip={INDICATIE_CHIP[t.indicatiegebied]} />
                    </td>
                    {/* Status */}
                    <td className="px-3 py-3 align-top">
                      <Badge label={t.status} chip={STATUS_COLORS[t.status]} />
                    </td>
                    {/* Fase */}
                    <td className="px-3 py-3 align-top">
                      {!t.fase || t.fase === "N/A" || t.fase === "Niet van toepassing"
                        ? <span className="text-xs text-zinc-300">—</span>
                        : faseChip
                          ? <Badge label={t.fase} chip={faseChip} />
                          : <span className="text-xs text-zinc-500">{t.fase}</span>
                      }
                    </td>
                    {/* Studie */}
                    <td className="px-3 py-3 align-top">
                      <span className="block truncate text-xs font-semibold leading-snug text-vig-navy dark:text-zinc-100">
                        {t.titel}
                      </span>
                      <span className="text-[10px] font-mono text-zinc-400">{t.nct_id}</span>
                    </td>
                    {/* Interventie */}
                    <td className="px-3 py-3 align-top">
                      <div className="group flex items-center gap-1">
                        <span className="block truncate text-xs text-zinc-600 dark:text-zinc-400">
                          {t.interventie || <span className="text-zinc-300">—</span>}
                        </span>
                        {t.interventie && (
                          <PanelTrigger stofnaam={t.interventie.split(" / ")[0]} />
                        )}
                      </div>
                    </td>
                    {/* Deelnemers */}
                    <td className="px-3 py-3 align-top text-right text-xs tabular-nums text-zinc-500">
                      {t.aantal_deelnemers != null
                        ? t.aantal_deelnemers.toLocaleString("nl-NL")
                        : <span className="text-zinc-300">—</span>}
                    </td>
                    {/* Start */}
                    <td className="px-3 py-3 align-top text-xs tabular-nums text-zinc-500">
                      {t.start_datum || <span className="text-zinc-300">—</span>}
                    </td>
                    {/* NL-instellingen */}
                    <td className="px-3 py-3 align-top">
                      {(() => {
                        const label = t.nl_vestigingen ? formatInstellingenCell(t.nl_vestigingen) : "";
                        return label
                          ? <span className="block truncate text-xs text-zinc-600 dark:text-zinc-400">{label}</span>
                          : <span className="text-xs text-zinc-300">—</span>;
                      })()}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* ── Paginering ─────────────────────────────────────────────────── */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-zinc-50 px-4 py-2.5 dark:border-zinc-800">
            <span className="text-xs text-zinc-400">
              {((page - 1) * PAGE_SIZE + 1).toLocaleString("nl-NL")}–{Math.min(page * PAGE_SIZE, total).toLocaleString("nl-NL")} van {total.toLocaleString("nl-NL")}
            </span>
            <div className="flex items-center gap-2">
              {/* Pagina-invoer */}
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <span>Pagina</span>
                <input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={page}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    if (!isNaN(v) && v >= 1 && v <= totalPages) setPage(v);
                  }}
                  className="h-7 w-12 rounded-lg border border-zinc-200 bg-zinc-50 px-1.5 text-center text-xs tabular-nums text-zinc-700 focus:border-vig-navy/40 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                />
                <span>van {totalPages.toLocaleString("nl-NL")}</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-700 disabled:opacity-30 dark:bg-zinc-800 dark:hover:bg-zinc-700"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-700 disabled:opacity-30 dark:bg-zinc-800 dark:hover:bg-zinc-700"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Detail drawer ──────────────────────────────────────────────────── */}
      <TrialDrawer trial={selectedTrial} onClose={() => setSelected(null)} />
    </>
  );
}
