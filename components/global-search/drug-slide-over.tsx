"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, ExternalLink, ChevronRight, FlaskConical,
  Scale, BookOpen, AlertCircle, Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useGlobalSearch } from "./global-search-context";
import { FASE_KLEUREN, SLUIS_KLEUREN } from "@/lib/horizonscan";
import type { HorizonscanGroep } from "@/lib/horizonscan";
import type { TrialMetMatch, VergoedingsData, StofnaamKoppeling } from "@/lib/stofnaam-koppeling";

// ── Types ─────────────────────────────────────────────────────────────────────

interface PanelData {
  groep:      HorizonscanGroep | null;
  koppeling:  StofnaamKoppeling | null;
  studies:    TrialMetMatch[];
  vergoeding: VergoedingsData;
}

// ── Chip helpers ──────────────────────────────────────────────────────────────

const SLUIS_CHIP: Record<string, string> = {
  "Sluiskandidaat":        "bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-400",
  "Opgenomen in de sluis": "bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400",
  "Uit de sluis":          "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
  "Afgewezen":             "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
};

const MATCH_CHIP: Record<string, { cls: string; label: string }> = {
  exact_inn:     { cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400", label: "INN" },
  merknaam:      { cls: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400",             label: "Merknaam" },
  ontwikkelcode: { cls: "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-400",    label: "Code" },
  synoniem:      { cls: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",         label: "Synoniem" },
};

const TRIAL_STATUS: Record<string, string> = {
  "Wervend":    "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  "Actief":     "bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400",
  "Voltooid":   "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  "Gestopt":    "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
};

function Chip({ label, map, fallback = "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400" }: {
  label: string | null; map: Record<string, string>; fallback?: string;
}) {
  if (!label) return null;
  const cls = Object.entries(map).find(([k]) => label.toLowerCase().includes(k.toLowerCase()))?.[1] ?? fallback;
  return <span className={cn("inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold", cls)}>{label}</span>;
}

// ── Section wrapper ───────────────────────────────────────────────────────────

function Section({ icon, title, badge, children }: {
  icon: React.ReactNode; title: string; badge?: number; children: React.ReactNode;
}) {
  return (
    <div className="border-b border-zinc-100 pb-5 dark:border-white/5">
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-vig-orange/10">
          {icon}
        </span>
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          {title}
        </span>
        {badge !== undefined && (
          <span className="rounded-full bg-vig-orange/10 px-1.5 py-0.5 text-[10px] font-semibold text-vig-orange">
            {badge}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

// ── Panel content ─────────────────────────────────────────────────────────────

function PanelContent({ stofnaam }: { stofnaam: string }) {
  const [data,    setData]    = useState<PanelData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(false);

  useEffect(() => {
    setData(null); setLoading(true); setError(false);
    fetch(`/api/drug-panel/${encodeURIComponent(stofnaam)}`)
      .then((r) => r.json())
      .then(setData)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [stofnaam]);

  if (loading) return (
    <div className="flex flex-1 items-center justify-center py-20">
      <Loader2 className="h-6 w-6 animate-spin text-zinc-300" />
    </div>
  );

  if (error || !data) return (
    <div className="flex flex-1 items-center justify-center py-20 text-sm text-zinc-400">
      Kon data niet laden.
    </div>
  );

  const { groep, koppeling, studies, vergoeding } = data;
  const allVergoeding = [
    ...vergoeding.lopend.map((r) => ({ ...r, _lopend: true })),
    ...vergoeding.indicaties,
  ];

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5">

      {/* ── Sectie 1 — Header ── */}
      <div className="rounded-xl bg-zinc-50/80 p-4 dark:bg-white/[0.03]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-vig-navy dark:text-zinc-100">
              {groep?.stofnaam ?? stofnaam}
            </h2>
            {groep?.merknaam && (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">{groep.merknaam}</p>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {groep?.weesgeneesmiddel && (
              <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700 dark:bg-purple-950/40 dark:text-purple-400">Wees</span>
            )}
            {groep?.atmp && (
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400">ATMP</span>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px]">
          {groep?.fabrikant && (
            <span className="text-zinc-500 dark:text-zinc-400">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">Fabrikant </span>
              {groep.fabrikant}
            </span>
          )}
          {groep?.domein && (
            <span className="text-zinc-500 dark:text-zinc-400">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">Domein </span>
              {groep.domein}
            </span>
          )}
        </div>

        {groep && (
          <div className="mt-3 flex flex-wrap gap-2">
            {groep.registratiefase && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-800 dark:ring-white/10">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: FASE_KLEUREN[groep.registratiefase] ?? "#BEBEBE" }} />
                {groep.registratiefase}
              </span>
            )}
            {groep.geneesmiddelensluis && (
              <span
                className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", SLUIS_CHIP[groep.geneesmiddelensluis] ?? "bg-zinc-100")}
                style={{ borderLeft: `3px solid ${SLUIS_KLEUREN[groep.geneesmiddelensluis] ?? "#BEBEBE"}` }}
              >
                {groep.geneesmiddelensluis}
              </span>
            )}
            {groep.verwachte_registratie_jaar && (
              <span className={cn(
                "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                groep.verwachte_registratie_jaar <= 2027
                  ? "bg-vig-orange/10 text-vig-orange"
                  : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
              )}>
                EMA {groep.verwachte_registratie_jaar}
              </span>
            )}
          </div>
        )}

        {!groep && (
          <p className="mt-2 text-xs text-zinc-400">
            Niet gevonden in Horizonscan — middel mogelijk al buiten pijplijn.
          </p>
        )}
      </div>

      {/* ── Sectie 2 — Horizonscan indicaties ── */}
      {groep && groep.indicaties.length > 0 && (
        <Section icon={<BookOpen className="h-3.5 w-3.5 text-vig-orange" />} title="Horizonscan indicaties" badge={groep.indicaties.length}>
          <div className="space-y-2">
            {groep.indicaties.slice(0, 3).map((ind, i) => (
              <div key={i} className="rounded-lg bg-zinc-50 p-3 text-xs dark:bg-white/[0.02]">
                {ind.uitgebreide_indicatie && (
                  <p className="font-medium leading-relaxed text-zinc-700 dark:text-zinc-300 line-clamp-2">
                    {ind.uitgebreide_indicatie}
                  </p>
                )}
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {ind.therapeutische_waarde && (
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium ring-1 ring-zinc-200 dark:bg-zinc-800 dark:ring-white/10">
                      {ind.therapeutische_waarde}
                    </span>
                  )}
                  {ind.bekostigingskader && (
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium ring-1 ring-zinc-200 dark:bg-zinc-800 dark:ring-white/10">
                      {ind.bekostigingskader}
                    </span>
                  )}
                </div>
              </div>
            ))}
            {groep.indicaties.length > 3 && (
              <p className="text-[11px] text-zinc-400">+{groep.indicaties.length - 3} indicaties meer op detailpagina</p>
            )}
          </div>
          <Link
            href={`/horizonscan/${encodeURIComponent(groep.stofnaam)}`}
            className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-vig-navy/70 hover:text-vig-navy dark:text-zinc-400 dark:hover:text-zinc-200"
          >
            Volledige detailpagina <ChevronRight className="h-3 w-3" />
          </Link>
        </Section>
      )}

      {/* ── Sectie 3 — Klinische studies ── */}
      <Section
        icon={<FlaskConical className="h-3.5 w-3.5 text-vig-orange" />}
        title="Klinische studies NL"
        badge={studies.length}
      >
        {studies.length === 0 ? (
          <div className="flex items-start gap-2 text-xs text-zinc-400">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Geen studies gevonden.{" "}
              <a
                href={`https://clinicaltrials.gov/search?term=${encodeURIComponent(stofnaam)}&cntry=NL`}
                target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 underline hover:text-vig-navy"
              >
                Zoek op ClinicalTrials.gov <ExternalLink className="h-3 w-3" />
              </a>
            </span>
          </div>
        ) : (
          <div className="space-y-2">
            {studies.map((trial) => {
              const mc = MATCH_CHIP[trial.match_type];
              return (
                <div key={trial.nct_id} className="rounded-lg bg-zinc-50 p-3 dark:bg-white/[0.02]">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-medium leading-snug text-zinc-700 dark:text-zinc-300 line-clamp-2">
                      {trial.titel}
                    </p>
                    <a
                      href={`https://clinicaltrials.gov/study/${trial.nct_id}`}
                      target="_blank" rel="noopener noreferrer"
                      className="shrink-0 text-zinc-400 hover:text-vig-navy"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <Chip label={trial.status} map={TRIAL_STATUS} />
                    {mc && (
                      <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", mc.cls)}>
                        {mc.label}
                      </span>
                    )}
                    {trial.fase && trial.fase !== "Niet van toepassing" && (
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                        {trial.fase}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
            <Link
              href={`/nederland?q=${encodeURIComponent(stofnaam)}`}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-vig-navy/70 hover:text-vig-navy dark:text-zinc-400 dark:hover:text-zinc-200"
            >
              Alle studies bekijken <ChevronRight className="h-3 w-3" />
            </Link>
          </div>
        )}
      </Section>

      {/* ── Sectie 4 — Vergoedingsstatus ── */}
      <Section icon={<Scale className="h-3.5 w-3.5 text-vig-orange" />} title="Vergoedingsstatus">
        {allVergoeding.length === 0 ? (
          <div className="flex items-start gap-2 text-xs text-zinc-400">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>Nog geen vergoedingstraject in Nederland</span>
          </div>
        ) : (
          <div className="space-y-2">
            {allVergoeding.slice(0, 3).map((row, i) => {
              const isLopend = "_lopend" in row;
              const status   = isLopend ? (row as any).huidige_status : (row as any).vergoeding_status;
              const dagen    = isLopend ? (row as any).wachttijd_tot_vandaag_dagen : (row as any).wachttijd_vig_dagen;
              const boven    = isLopend ? (row as any).boven_benchmark : false;
              return (
                <div key={i} className="rounded-lg bg-zinc-50 p-3 text-xs dark:bg-white/[0.02]">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-zinc-700 dark:text-zinc-300 line-clamp-1">
                      {(row as any).indicatie_verkort ?? (row as any).indicatiegebied ?? "—"}
                    </p>
                    <div className="flex gap-1">
                      {isLopend && <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-950/40 dark:text-blue-400">Lopend</span>}
                      {status && <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">{status}</span>}
                    </div>
                  </div>
                  {(dagen || boven) && (
                    <div className="mt-1 flex gap-3 text-zinc-400">
                      {dagen != null && <span>Wachttijd: <strong className="text-zinc-600 dark:text-zinc-300">{dagen}d</strong></span>}
                      {boven && <span className="font-semibold text-amber-600 dark:text-amber-400">⚠ boven benchmark</span>}
                    </div>
                  )}
                </div>
              );
            })}
            {groep && (
              <Link
                href={`/doorlooptijden/${encodeURIComponent(groep.stofnaam)}`}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-vig-navy/70 hover:text-vig-navy dark:text-zinc-400 dark:hover:text-zinc-200"
              >
                Volledig traject <ChevronRight className="h-3 w-3" />
              </Link>
            )}
          </div>
        )}
      </Section>

      {/* ChEMBL link */}
      {koppeling?.chembl_id && (
        <a
          href={`https://www.ebi.ac.uk/chembl/compound_report_card/${koppeling.chembl_id}/`}
          target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 hover:text-vig-navy dark:hover:text-zinc-200"
        >
          <ExternalLink className="h-3 w-3" />
          {koppeling.chembl_id} op ChEMBL
        </a>
      )}
    </div>
  );
}

// ── Slide-over ────────────────────────────────────────────────────────────────

export function DrugSlideOver() {
  const { isOpen, activeDrug, closePanel } = useGlobalSearch();

  // Sluit met Escape
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen) closePanel();
    }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen, closePanel]);

  return (
    <AnimatePresence>
      {isOpen && activeDrug && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closePanel}
            className="fixed inset-0 z-[300] bg-black/20 backdrop-blur-[2px] dark:bg-black/40"
          />

          {/* Panel */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            className="fixed inset-y-0 right-0 z-[301] flex w-full flex-col bg-white shadow-2xl dark:bg-zinc-950 sm:w-[480px]"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-5 py-4 dark:border-white/5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Middel overzicht</p>
                <p className="mt-0.5 text-sm font-semibold text-vig-navy dark:text-zinc-100">{activeDrug}</p>
              </div>
              <button
                type="button"
                onClick={closePanel}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Content */}
            <PanelContent key={activeDrug} stofnaam={activeDrug} />
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
