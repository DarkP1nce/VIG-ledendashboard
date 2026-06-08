"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, ExternalLink, ChevronRight,
  FlaskConical, Telescope, Scale, Check, Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useGlobalSearch } from "./global-search-context";
import type { HorizonscanGroep } from "@/lib/horizonscan";
import type {
  TrialMetMatch, VergoedingsData, StofnaamKoppeling, DoorlooptijdenStats,
} from "@/lib/stofnaam-koppeling";
import { domeinToSlug } from "@/lib/domein";

// ── Types ──────────────────────────────────────────────────────────────────────

interface PanelData {
  groep:               HorizonscanGroep | null;
  koppeling:           StofnaamKoppeling | null;
  studies:             TrialMetMatch[];
  vergoeding:          VergoedingsData;
  doorlooptijdenStats: DoorlooptijdenStats | null;
}

type StepStatus = "done" | "current" | "future";

interface BeschikbaarheidEstimate {
  optimistisch: Date;
  gemiddeld:    Date;
  conservatief: Date;
  startLabel:   string;
}

// ── Date helpers ──────────────────────────────────────────────────────────────

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + Math.round(Math.max(0, days)));
  return d;
}

function toKwartaal(date: Date): string {
  return `Q${Math.ceil((date.getMonth() + 1) / 3)} ${date.getFullYear()}`;
}

// ── Pipeline logic ────────────────────────────────────────────────────────────

function getPipelineSteps(data: PanelData): Array<{ label: string; status: StepStatus }> {
  const { groep, studies, vergoeding } = data;

  const isVergoed = vergoeding.indicaties.some(
    (i) => (i.vergoeding_status ?? "").toLowerCase().includes("vergoed"),
  );
  const hasEU =
    vergoeding.indicaties.some((i) => !!i.datum_eu_handelsvergunning) ||
    vergoeding.lopend.some((i) => !!i.datum_eu_handelsvergunning);

  const rawDone = [
    studies.length > 0,
    !!groep,
    groep?.registratiefase === "Geregistreerd" || hasEU,
    vergoeding.lopend.length > 0 || vergoeding.indicaties.length > 0,
    isVergoed,
  ];

  // Propagate: if step N is done, all preceding steps are treated as done
  const lastDone = rawDone.reduce((acc, d, i) => (d ? i : acc), -1);
  const effective = rawDone.map((_, i) => i <= lastDone);
  const currentIdx = lastDone < rawDone.length - 1 ? lastDone + 1 : -1;

  return ["Studies", "Horizonscan", "EMA", "Sluis", "Vergoed"].map((label, i) => ({
    label,
    status: (effective[i] ? "done" : i === currentIdx ? "current" : "future") as StepStatus,
  }));
}

// ── Beschikbaarheidschatting ──────────────────────────────────────────────────

function getBeschikbaarheidEstimate(
  data: PanelData,
  stats: DoorlooptijdenStats,
): BeschikbaarheidEstimate | null {
  const { groep, vergoeding } = data;
  const { gem_dagen, stddev_dagen } = stats;

  // Already reimbursed — skip
  if (vergoeding.indicaties.some((i) =>
    (i.vergoeding_status ?? "").toLowerCase().includes("vergoed"),
  )) return null;

  let startDatum  = new Date();
  let startLabel  = "";
  let alreadyWaited = 0;

  const lopend = vergoeding.lopend[0];
  if (lopend) {
    alreadyWaited = lopend.wachttijd_tot_vandaag_dagen ?? 0;
    startLabel    = "Vandaag (actief in sluistraject)";
  } else if (vergoeding.indicaties.some((i) => !!i.datum_eu_handelsvergunning)) {
    startLabel = "EMA geregistreerd";
  } else if (groep?.verwachte_registratie_jaar) {
    const yr = groep.verwachte_registratie_jaar;
    const d  = new Date(yr, 0, 1);
    startDatum = d > new Date() ? d : new Date();
    startLabel = `EMA registratie verwacht ${yr}`;
  } else {
    return null;
  }

  const rem = (days: number) => Math.max(30, days - alreadyWaited);

  return {
    optimistisch: addDays(startDatum, rem(gem_dagen - stddev_dagen)),
    gemiddeld:    addDays(startDatum, rem(gem_dagen)),
    conservatief: addDays(startDatum, rem(gem_dagen + stddev_dagen)),
    startLabel,
  };
}

// ── Step dot ──────────────────────────────────────────────────────────────────

function StepDot({ status }: { status: StepStatus }) {
  if (status === "done") return (
    <div className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-400">
      <Check className="h-3 w-3 text-white" strokeWidth={3} />
    </div>
  );
  if (status === "current") return (
    <div className="relative z-10 h-6 w-6 shrink-0">
      <div className="absolute inset-0 animate-ping rounded-full bg-vig-orange/25" />
      <div className="relative flex h-6 w-6 items-center justify-center rounded-full border-2 border-vig-orange bg-white dark:bg-zinc-950">
        <div className="h-2 w-2 rounded-full bg-vig-orange" />
      </div>
    </div>
  );
  return (
    <div className="relative z-10 h-6 w-6 shrink-0 rounded-full border-2 border-zinc-300 bg-white dark:border-zinc-600 dark:bg-zinc-950" />
  );
}

// ── Progress timeline ─────────────────────────────────────────────────────────

function ProgressTimeline({ steps }: { steps: Array<{ label: string; status: StepStatus }> }) {
  const lastDoneIdx = steps.reduce((acc, s, i) => (s.status === "done" ? i : acc), -1);
  const progressPct = lastDoneIdx >= 0 ? (lastDoneIdx / (steps.length - 1)) * 100 : 0;

  return (
    <div className="px-5 pb-5 pt-2">
      <div className="relative">
        {/* Track */}
        <div
          className="absolute top-3 h-0.5 bg-zinc-200 dark:bg-zinc-700"
          style={{ left: "12px", right: "12px" }}
        />
        {/* Progress fill */}
        <motion.div
          className="absolute top-3 h-0.5 bg-emerald-400"
          style={{ left: "12px" }}
          initial={{ width: 0 }}
          animate={{ width: `calc((100% - 24px) * ${progressPct / 100})` }}
          transition={{ duration: 0.7, ease: "easeOut" }}
        />
        {/* Steps */}
        <div className="relative flex justify-between">
          {steps.map((step) => (
            <div key={step.label} className="flex flex-col items-center gap-2">
              <StepDot status={step.status} />
              <span className={cn(
                "w-[52px] text-center text-[9px] font-semibold leading-tight",
                step.status === "done"    && "text-emerald-600 dark:text-emerald-400",
                step.status === "current" && "text-vig-orange",
                step.status === "future"  && "text-zinc-400",
              )}>
                {step.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Info card ─────────────────────────────────────────────────────────────────

const CARD_ACCENT: Record<string, string> = {
  blue:   "bg-blue-400",
  orange: "bg-vig-orange",
  green:  "bg-emerald-400",
  gray:   "bg-zinc-300 dark:bg-zinc-600",
};

const CARD_ICON_BG: Record<string, string> = {
  blue:   "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400",
  orange: "bg-vig-orange/10 text-vig-orange",
  green:  "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400",
  gray:   "bg-zinc-100 text-zinc-500 dark:bg-zinc-800",
};

function InfoCard({ color, icon, title, children, href, hrefLabel }: {
  color: "blue" | "orange" | "green" | "gray";
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  href?: string;
  hrefLabel?: string;
}) {
  return (
    <div className="relative flex flex-col overflow-hidden rounded-xl bg-white p-3 shadow-sm ring-1 ring-zinc-200/70 dark:bg-zinc-900/60 dark:ring-white/5">
      {/* Left accent strip */}
      <div className={cn("absolute left-0 top-0 bottom-0 w-[3px]", CARD_ACCENT[color])} />
      {/* Icon */}
      <div className={cn("mb-2 ml-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md", CARD_ICON_BG[color])}>
        {icon}
      </div>
      <p className="mb-1.5 ml-1 text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
        {title}
      </p>
      <div className="ml-1 flex-1 space-y-1 text-[11px]">
        {children}
      </div>
      {href && (
        <Link
          href={href}
          className="mt-2 ml-1 inline-flex items-center gap-0.5 text-[10px] font-medium text-zinc-400 hover:text-vig-navy dark:hover:text-zinc-200"
        >
          {hrefLabel ?? "Meer"} <ChevronRight className="h-2.5 w-2.5" />
        </Link>
      )}
    </div>
  );
}

// ── Beschikbaarheid bars ──────────────────────────────────────────────────────

function BeschikbaarheidSection({ estimate, stats }: {
  estimate: BeschikbaarheidEstimate;
  stats: DoorlooptijdenStats;
}) {
  const today  = new Date();
  const toDays = (d: Date) => Math.max(1, (d.getTime() - today.getTime()) / 86_400_000);

  const optDays = toDays(estimate.optimistisch);
  const gemDays = toDays(estimate.gemiddeld);
  const conDays = toDays(estimate.conservatief);

  const bars = [
    { label: "Optimistisch",  date: estimate.optimistisch, days: optDays, barColor: "bg-emerald-400", textColor: "text-emerald-600 dark:text-emerald-400" },
    { label: "Gemiddeld",     date: estimate.gemiddeld,    days: gemDays, barColor: "bg-vig-orange",  textColor: "text-vig-orange" },
    { label: "Conservatief",  date: estimate.conservatief, days: conDays, barColor: "bg-zinc-400",    textColor: "text-zinc-500" },
  ];

  return (
    <div className="border-t border-zinc-100 px-5 py-5 dark:border-white/5">
      <p className="mb-4 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
        Verwachte beschikbaarheid
      </p>
      <div className="space-y-3.5">
        {bars.map((bar) => (
          <div key={bar.label}>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-500">{bar.label}</span>
              <span className={cn("text-[11px] font-semibold tabular-nums", bar.textColor)}>
                {toKwartaal(bar.date)}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <motion.div
                className={cn("h-full rounded-full", bar.barColor)}
                initial={{ width: 0 }}
                animate={{ width: `${(bar.days / conDays) * 100}%` }}
                transition={{ duration: 0.6, ease: "easeOut", delay: bars.indexOf(bar) * 0.08 }}
              />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[10px] leading-relaxed text-zinc-400">
        Op basis van <span className="font-semibold">{stats.n}</span> vergelijkbare middelen
        in {stats.domein} · Startpunt: {estimate.startLabel}
      </p>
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

  const { groep, koppeling, studies, vergoeding, doorlooptijdenStats } = data;

  const steps    = getPipelineSteps(data);
  const estimate = doorlooptijdenStats
    ? getBeschikbaarheidEstimate(data, doorlooptijdenStats)
    : null;

  // Studies card
  const wervend   = studies.filter((s) => s.status?.toLowerCase().includes("wervend")).length;
  const actief    = studies.filter((s) => s.status?.toLowerCase().includes("actief") && !s.status.toLowerCase().includes("wervend")).length;
  const FASE_ORDER = ["Vroege fase 1","Fase 1","Fase 1/Fase 2","Fase 2","Fase 2/Fase 3","Fase 3","Fase 4"];
  const hogsteFase = studies
    .map((s) => s.fase)
    .filter(Boolean)
    .sort((a, b) => FASE_ORDER.indexOf(b!) - FASE_ORDER.indexOf(a!))[0];

  // Vergoeding card
  const isVergoed = vergoeding.indicaties.some(
    (i) => (i.vergoeding_status ?? "").toLowerCase().includes("vergoed"),
  );
  const nLopend     = vergoeding.lopend.length;
  const nIndicaties = vergoeding.indicaties.length;
  const vergoedStatus  = isVergoed ? "Vergoed" : nLopend > 0 ? "In sluistraject" : nIndicaties > 0 ? "Afgerond traject" : "Niet gestart";
  const vergoedColor   = (isVergoed ? "green" : nLopend > 0 || nIndicaties > 0 ? "orange" : "gray") as "green" | "orange" | "gray";

  return (
    <div className="flex flex-1 flex-col overflow-y-auto">

      {/* Header */}
      <div className="border-b border-zinc-100 px-5 pb-4 pt-4 dark:border-white/5">
        <h2 className="text-base font-bold tracking-tight text-vig-navy dark:text-zinc-100">
          {groep?.stofnaam ?? stofnaam}
        </h2>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          {groep?.merknaam && (
            <span className="text-xs text-zinc-500">{groep.merknaam}</span>
          )}
          {groep?.fabrikant && (
            <span className="text-xs text-zinc-400">{groep.fabrikant}</span>
          )}
          {groep?.weesgeneesmiddel && (
            <span className="rounded-full bg-purple-50 px-1.5 py-0.5 text-[10px] font-semibold text-purple-700 dark:bg-purple-950/40 dark:text-purple-400">Wees</span>
          )}
          {groep?.atmp && (
            <span className="rounded-full bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400">ATMP</span>
          )}
        </div>
      </div>

      {/* ── Voortgangsbalk ── */}
      <ProgressTimeline steps={steps} />

      {/* ── Drie kaarten ── */}
      <div className="grid grid-cols-3 gap-2.5 px-5 pb-5">

        {/* Kaart 1 — Klinische studies */}
        <InfoCard
          color="blue"
          icon={<FlaskConical className="h-3.5 w-3.5" />}
          title="Studies NL"
          href={`/nederland?q=${encodeURIComponent(stofnaam)}`}
          hrefLabel="Alle studies"
        >
          <p className="font-semibold text-zinc-700 dark:text-zinc-200">
            {studies.length} {studies.length === 1 ? "studie" : "studies"}
          </p>
          {wervend > 0 && (
            <p className="flex items-center gap-1 text-zinc-500">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
              {wervend} wervend
            </p>
          )}
          {actief > 0 && (
            <p className="flex items-center gap-1 text-zinc-500">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-400" />
              {actief} actief
            </p>
          )}
          {hogsteFase && (
            <p className="text-zinc-400 leading-tight">{hogsteFase}</p>
          )}
          {studies.length === 0 && (
            <p className="text-zinc-400">Geen NL studies</p>
          )}
        </InfoCard>

        {/* Kaart 2 — Horizonscan */}
        <InfoCard
          color={groep ? "orange" : "gray"}
          icon={<Telescope className="h-3.5 w-3.5" />}
          title="Horizonscan"
          href={groep ? `/horizonscan/${encodeURIComponent(stofnaam)}` : undefined}
          hrefLabel="Detailpagina"
        >
          {groep ? (
            <>
              {groep.registratiefase && (
                <p className="font-medium leading-tight text-zinc-700 dark:text-zinc-200">
                  {groep.registratiefase}
                </p>
              )}
              {groep.geneesmiddelensluis && (
                <p className="text-zinc-500 leading-tight">{groep.geneesmiddelensluis}</p>
              )}
              {groep.domein && (
                <Link href={`/domein/${domeinToSlug(groep.domein)}`} className="text-zinc-400 hover:underline hover:text-vig-navy">
                  {groep.domein}
                </Link>
              )}
              {groep.verwachte_registratie_jaar && (
                <p className="text-zinc-500">EMA {groep.verwachte_registratie_jaar}</p>
              )}
              <p className="text-zinc-400">{groep.indicaties.length} indicaties</p>
            </>
          ) : (
            <p className="text-zinc-400">Niet in pipeline</p>
          )}
        </InfoCard>

        {/* Kaart 3 — Vergoeding */}
        <InfoCard
          color={vergoedColor}
          icon={<Scale className="h-3.5 w-3.5" />}
          title="Vergoeding"
          href={nIndicaties > 0 || nLopend > 0 ? "/doorlooptijden" : undefined}
          hrefLabel="Doorlooptijden"
        >
          <p className="font-medium leading-tight text-zinc-700 dark:text-zinc-200">
            {vergoedStatus}
          </p>
          {nIndicaties > 0 && (
            <p className="text-zinc-500">{nIndicaties} indicaties</p>
          )}
          {nLopend > 0 && (
            <p className="text-zinc-500">{nLopend} actief</p>
          )}
          {vergoeding.lopend[0]?.wachttijd_tot_vandaag_dagen != null && (
            <p className="text-zinc-400">
              {vergoeding.lopend[0].wachttijd_tot_vandaag_dagen}d in sluis
            </p>
          )}
          {nIndicaties === 0 && nLopend === 0 && (
            <p className="text-zinc-400">Geen trajecten</p>
          )}
        </InfoCard>
      </div>

      {/* ── Verwachte beschikbaarheid ── */}
      {estimate && doorlooptijdenStats && (
        <BeschikbaarheidSection estimate={estimate} stats={doorlooptijdenStats} />
      )}

      {/* ── Footer links ── */}
      <div className="border-t border-zinc-100 px-5 py-4 dark:border-white/5">
        <div className="flex flex-wrap gap-3">
          {groep && (
            <Link
              href={`/horizonscan/${encodeURIComponent(stofnaam)}`}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-vig-navy/70 hover:text-vig-navy dark:text-zinc-400 dark:hover:text-zinc-200"
            >
              Volledige detailpagina <ChevronRight className="h-3 w-3" />
            </Link>
          )}
          {koppeling?.chembl_id && (
            <a
              href={`https://www.ebi.ac.uk/chembl/compound_report_card/${koppeling.chembl_id}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-vig-navy dark:hover:text-zinc-200"
            >
              <ExternalLink className="h-3 w-3" />
              {koppeling.chembl_id}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Slide-over shell ──────────────────────────────────────────────────────────

export function DrugSlideOver() {
  const { isOpen, activeDrug, closePanel } = useGlobalSearch();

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
            {/* Panel header */}
            <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-5 py-3 dark:border-white/5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Middel overzicht
              </p>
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
