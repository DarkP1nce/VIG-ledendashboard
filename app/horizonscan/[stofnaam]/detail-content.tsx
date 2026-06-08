"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import {
  FlaskConical, Telescope, Scale, Check,
  ExternalLink, ChevronRight, AlertCircle, Building2, BookOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { HorizonscanGroep, HorizonscanIndicatie } from "@/lib/horizonscan";
import { FASE_KLEUREN, SLUIS_KLEUREN } from "@/lib/horizonscan";
import type {
  TrialMetMatch, VergoedingsData, StofnaamKoppeling, DoorlooptijdenStats, MatchType,
} from "@/lib/stofnaam-koppeling";
import type { Trial } from "@/lib/trials";
import type { IndicatieRow, LopendRow } from "@/lib/doorlooptijden-types";
import { domeinToSlug } from "@/lib/domein";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface StofnaamDetailContentProps {
  groep:               HorizonscanGroep;
  koppeling:           StofnaamKoppeling | null;
  studies:             TrialMetMatch[];
  vergoeding:          VergoedingsData;
  fabrikantStudies:    Trial[];
  doorlooptijdenStats: DoorlooptijdenStats | null;
  stofnaam:            string;
}

type StepStatus = "done" | "current" | "future";

interface PipelineStep {
  label:    string;
  sublabel: string;
  status:   StepStatus;
}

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

function getPipelineSteps(
  groep: HorizonscanGroep,
  studies: TrialMetMatch[],
  vergoeding: VergoedingsData,
): PipelineStep[] {
  const isVergoed = vergoeding.indicaties.some(
    (i) => (i.vergoeding_status ?? "").toLowerCase().includes("vergoed"),
  );
  const hasEU =
    vergoeding.indicaties.some((i) => !!i.datum_eu_handelsvergunning) ||
    vergoeding.lopend.some((i) => !!i.datum_eu_handelsvergunning);
  const isGeregistreerd = groep.registratiefase === "Geregistreerd" || hasEU;

  const rawDone = [
    studies.length > 0,
    true, // groep always exists on detail page
    isGeregistreerd,
    vergoeding.lopend.length > 0 || vergoeding.indicaties.length > 0,
    isVergoed,
  ];

  // Propagate: if step N is done, all preceding steps are treated as done
  const lastDone = rawDone.reduce((acc, d, i) => (d ? i : acc), -1);
  const effective = rawDone.map((_, i) => i <= lastDone);
  const currentIdx = lastDone < rawDone.length - 1 ? lastDone + 1 : -1;

  const sublabels = [
    studies.length > 0
      ? `${studies.length} ${studies.length === 1 ? "gevonden" : "gevonden"}`
      : "Geen NL studies",
    `${groep.indicaties.length} ${groep.indicaties.length === 1 ? "indicatie" : "indicaties"}`,
    isGeregistreerd
      ? "Geregistreerd"
      : groep.verwachte_registratie_jaar
        ? `${groep.verwachte_registratie_jaar} verwacht`
        : "Nog niet",
    vergoeding.lopend.length > 0
      ? `${vergoeding.lopend.length} ${vergoeding.lopend.length === 1 ? "traject" : "trajecten"}`
      : vergoeding.indicaties.length > 0
        ? `${vergoeding.indicaties.length} afgerond`
        : "Nog niet",
    isVergoed ? "Vergoed" : "Niet vergoed",
  ];

  return ["Studies", "Horizonscan", "EMA", "Sluis", "Vergoed"].map((label, i) => ({
    label,
    sublabel: sublabels[i],
    status: (effective[i] ? "done" : i === currentIdx ? "current" : "future") as StepStatus,
  }));
}

// ── Beschikbaarheidschatting ──────────────────────────────────────────────────

function getBeschikbaarheidEstimate(
  groep: HorizonscanGroep,
  vergoeding: VergoedingsData,
  stats: DoorlooptijdenStats,
): BeschikbaarheidEstimate | null {
  const { gem_dagen, stddev_dagen } = stats;

  // Already reimbursed — skip
  if (vergoeding.indicaties.some((i) =>
    (i.vergoeding_status ?? "").toLowerCase().includes("vergoed"),
  )) return null;

  let startDatum    = new Date();
  let startLabel    = "";
  let alreadyWaited = 0;

  const lopend = vergoeding.lopend[0];
  if (lopend) {
    alreadyWaited = lopend.wachttijd_tot_vandaag_dagen ?? 0;
    startLabel    = "Vandaag (actief in sluistraject)";
  } else if (vergoeding.indicaties.some((i) => !!i.datum_eu_handelsvergunning)) {
    startLabel = "EMA geregistreerd";
  } else if (groep.verwachte_registratie_jaar) {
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

// ── Color constants ───────────────────────────────────────────────────────────

const SLUIS_CHIP: Record<string, string> = {
  "Sluiskandidaat":        "bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-400",
  "Opgenomen in de sluis": "bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400",
  "Uit de sluis":          "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
  "Afgewezen":             "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
};

const WAARDE_CHIP: Record<string, string> = {
  "Aangetoond":      "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  "Niet aangetoond": "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
  "Plausibel":       "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400",
};

const STATUS_CHIP: Record<string, string> = {
  "Vergoed":        "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  "Afgewezen":      "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
  "In behandeling": "bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400",
};

const TRIAL_STATUS_CHIP: Record<string, string> = {
  "Wervend":  "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  "Actief":   "bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400",
  "Voltooid": "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  "Gestopt":  "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
};

const MATCH_CHIP: Record<MatchType, { cls: string; label: string }> = {
  exact_inn:     { cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400", label: "INN" },
  merknaam:      { cls: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400",             label: "Merknaam" },
  ontwikkelcode: { cls: "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-400",    label: "Ontwikkelcode" },
  synoniem:      { cls: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",         label: "Synoniem" },
};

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

// ── Chip helper ───────────────────────────────────────────────────────────────

function Chip({ label, map, fallback = "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400" }: {
  label: string | null;
  map: Record<string, string>;
  fallback?: string;
}) {
  if (!label) return null;
  const cls = Object.entries(map).find(([k]) => label.toLowerCase().includes(k.toLowerCase()))?.[1] ?? fallback;
  return (
    <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold", cls)}>
      {label}
    </span>
  );
}

// ── SectionCard ───────────────────────────────────────────────────────────────

function SectionCard({ children, className, id }: { children: React.ReactNode; className?: string; id?: string }) {
  return (
    <div
      id={id}
      className={cn(
        "rounded-2xl border bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60",
        className,
      )}
    >
      {children}
    </div>
  );
}

function SectionHeader({ icon, title, badge, sublabel }: {
  icon: React.ReactNode; title: string; badge?: number; sublabel?: string;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-zinc-100 px-6 pb-4 pt-5 dark:border-white/5">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-vig-orange/10">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-vig-navy dark:text-zinc-100">{title}</p>
          {badge !== undefined && (
            <span className="rounded-full bg-vig-orange/10 px-2 py-0.5 text-[11px] font-semibold text-vig-orange">
              {badge}
            </span>
          )}
        </div>
        {sublabel && <p className="mt-0.5 text-xs text-zinc-400">{sublabel}</p>}
      </div>
    </div>
  );
}

// ── StepDot ───────────────────────────────────────────────────────────────────

function StepDot({ status }: { status: StepStatus }) {
  if (status === "done") return (
    <div className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-400">
      <Check className="h-4 w-4 text-white" strokeWidth={3} />
    </div>
  );
  if (status === "current") return (
    <div className="relative z-10 h-8 w-8 shrink-0">
      <div className="absolute inset-0 animate-ping rounded-full bg-vig-orange/25" />
      <div className="relative flex h-8 w-8 items-center justify-center rounded-full border-2 border-vig-orange bg-white dark:bg-zinc-950">
        <div className="h-2.5 w-2.5 rounded-full bg-vig-orange" />
      </div>
    </div>
  );
  return (
    <div className="relative z-10 h-8 w-8 shrink-0 rounded-full border-2 border-zinc-300 bg-white dark:border-zinc-600 dark:bg-zinc-950" />
  );
}

// ── ProgressTimeline ──────────────────────────────────────────────────────────

function ProgressTimeline({ steps }: { steps: PipelineStep[] }) {
  const lastDoneIdx = steps.reduce((acc, s, i) => (s.status === "done" ? i : acc), -1);
  const progressPct = lastDoneIdx >= 0 ? (lastDoneIdx / (steps.length - 1)) * 100 : 0;

  return (
    <div className="relative">
      {/* Track — offset by 16px (half of h-8 w-8) */}
      <div
        className="absolute top-4 h-0.5 bg-zinc-200 dark:bg-zinc-700"
        style={{ left: "16px", right: "16px" }}
      />
      {/* Progress fill */}
      <motion.div
        className="absolute top-4 h-0.5 bg-emerald-400"
        style={{ left: "16px" }}
        initial={{ width: 0 }}
        animate={{ width: `calc((100% - 32px) * ${progressPct / 100})` }}
        transition={{ duration: 0.7, ease: "easeOut" }}
      />
      {/* Steps */}
      <div className="relative flex justify-between">
        {steps.map((step) => (
          <div key={step.label} className="flex flex-col items-center gap-2">
            <StepDot status={step.status} />
            <div className="flex flex-col items-center gap-0.5">
              <span className={cn(
                "w-[64px] text-center text-xs font-semibold leading-tight",
                step.status === "done"    && "text-emerald-600 dark:text-emerald-400",
                step.status === "current" && "text-vig-orange",
                step.status === "future"  && "text-zinc-400",
              )}>
                {step.label}
              </span>
              <span className={cn(
                "w-[64px] text-center text-[10px] leading-tight",
                step.status === "done"    && "text-emerald-500/70 dark:text-emerald-500/60",
                step.status === "current" && "text-vig-orange/70",
                step.status === "future"  && "text-zinc-400/60",
              )}>
                {step.sublabel}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── InfoCard ──────────────────────────────────────────────────────────────────

function InfoCard({ color, icon, title, children, href, hrefLabel }: {
  color: "blue" | "orange" | "green" | "gray";
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  href?: string;
  hrefLabel?: string;
}) {
  return (
    <div className="relative flex flex-col overflow-hidden rounded-xl bg-white p-4 shadow-sm ring-1 ring-zinc-200/70 dark:bg-zinc-900/60 dark:ring-white/5">
      {/* Left accent strip */}
      <div className={cn("absolute left-0 top-0 bottom-0 w-[3px]", CARD_ACCENT[color])} />
      {/* Icon */}
      <div className={cn("mb-2 ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md", CARD_ICON_BG[color])}>
        {icon}
      </div>
      <p className="mb-2 ml-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
        {title}
      </p>
      <div className="ml-1 flex-1 space-y-1.5 text-xs">
        {children}
      </div>
      {href && (
        <Link
          href={href}
          className="mt-3 ml-1 inline-flex items-center gap-0.5 text-[11px] font-medium text-zinc-400 hover:text-vig-navy dark:hover:text-zinc-200"
        >
          {hrefLabel ?? "Meer"} <ChevronRight className="h-3 w-3" />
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
    { label: "Optimistisch", date: estimate.optimistisch, days: optDays, barColor: "bg-emerald-400", textColor: "text-emerald-600 dark:text-emerald-400" },
    { label: "Gemiddeld",    date: estimate.gemiddeld,    days: gemDays, barColor: "bg-vig-orange",  textColor: "text-vig-orange" },
    { label: "Conservatief", date: estimate.conservatief, days: conDays, barColor: "bg-zinc-400",    textColor: "text-zinc-500" },
  ];

  return (
    <SectionCard>
      <div className="p-6">
        <p className="mb-5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Verwachte beschikbaarheid
        </p>
        <div className="space-y-4">
          {bars.map((bar, idx) => (
            <div key={bar.label}>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-sm font-medium text-zinc-500">{bar.label}</span>
                <span className={cn("text-sm font-semibold tabular-nums", bar.textColor)}>
                  {toKwartaal(bar.date)}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                <motion.div
                  className={cn("h-full rounded-full", bar.barColor)}
                  initial={{ width: 0 }}
                  animate={{ width: `${(bar.days / conDays) * 100}%` }}
                  transition={{ duration: 0.6, ease: "easeOut", delay: idx * 0.08 }}
                />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-zinc-400">
          Op basis van <span className="font-semibold">{stats.n}</span> vergelijkbare middelen
          in {stats.domein} · Startpunt: {estimate.startLabel}
        </p>
      </div>
    </SectionCard>
  );
}

// ── IndicatieKaart ────────────────────────────────────────────────────────────

function IndicatieKaart({ ind, i }: { ind: HorizonscanIndicatie; i: number }) {
  return (
    <div className="rounded-xl border border-zinc-100 bg-zinc-50/50 p-4 dark:border-white/5 dark:bg-white/[0.02]">
      {ind.uitgebreide_indicatie ? (
        <p className="text-sm font-medium leading-relaxed text-zinc-700 dark:text-zinc-300">
          {ind.uitgebreide_indicatie}
        </p>
      ) : (
        <p className="text-sm italic text-zinc-400">Indicatie {i + 1} — geen beschrijving beschikbaar</p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {ind.therapeutische_waarde && (
          <Chip label={ind.therapeutische_waarde} map={WAARDE_CHIP} />
        )}
        {ind.bekostigingskader && (
          <span className="inline-block rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
            {ind.bekostigingskader}
          </span>
        )}
      </div>
      {(ind.totale_kosten_str || ind.patientvolume_str) && (
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
          {ind.totale_kosten_str && (
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              <span className="mr-1 font-medium text-zinc-700 dark:text-zinc-300">Kosten:</span>
              {ind.totale_kosten_str}
            </span>
          )}
          {ind.patientvolume_str && (
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              <span className="mr-1 font-medium text-zinc-700 dark:text-zinc-300">Patiënten:</span>
              {ind.patientvolume_str}
            </span>
          )}
        </div>
      )}
      {ind.reden_van_opname && (
        <p className="mt-2 text-xs leading-relaxed text-zinc-400 dark:text-zinc-500">
          {ind.reden_van_opname}
        </p>
      )}
    </div>
  );
}

// ── TrialRij ──────────────────────────────────────────────────────────────────

function TrialRij({ trial, showMatchType = true }: { trial: TrialMetMatch | Trial; showMatchType?: boolean }) {
  const instellingen = trial.nl_instellingen
    ? trial.nl_instellingen.split("|").map((s) => s.trim()).filter(Boolean)
    : [];
  const matchChip = showMatchType && "match_type" in trial
    ? MATCH_CHIP[(trial as TrialMetMatch).match_type]
    : null;

  return (
    <div className="flex flex-col gap-2 border-b border-zinc-50 px-6 py-4 last:border-0 dark:border-white/[0.03]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="max-w-2xl text-sm font-medium leading-snug text-zinc-800 dark:text-zinc-200">
          {trial.titel}
        </p>
        <a
          href={`https://clinicaltrials.gov/study/${trial.nct_id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1 text-[11px] text-zinc-400 hover:text-vig-navy dark:hover:text-zinc-200"
        >
          {trial.nct_id}
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Chip label={trial.status} map={TRIAL_STATUS_CHIP} />
        {trial.fase && trial.fase !== "Niet van toepassing" && (
          <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
            {trial.fase}
          </span>
        )}
        {matchChip && (
          <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", matchChip.cls)}>
            {matchChip.label}
          </span>
        )}
        {trial.indicatiegebied && (
          <span className="text-[11px] text-zinc-400">{trial.indicatiegebied}</span>
        )}
        {trial.start_datum && (
          <span className="text-[11px] text-zinc-400">
            Start: {new Date(trial.start_datum).toLocaleDateString("nl-NL", { year: "numeric", month: "short" })}
          </span>
        )}
      </div>
      {instellingen.length > 0 && (
        <p className="text-[11px] text-zinc-400">
          {instellingen.slice(0, 3).join(" · ")}
          {instellingen.length > 3 && ` +${instellingen.length - 3} meer`}
        </p>
      )}
    </div>
  );
}

// ── VergoedingRij ─────────────────────────────────────────────────────────────

function VergoedingRij({ row }: { row: IndicatieRow | LopendRow }) {
  const isLopend = "huidige_status" in row;
  const status   = isLopend ? (row as LopendRow).huidige_status : (row as IndicatieRow).vergoeding_status;
  const dagen    = isLopend
    ? (row as LopendRow).wachttijd_tot_vandaag_dagen
    : (row as IndicatieRow).wachttijd_vig_dagen;

  return (
    <div className="flex flex-col gap-2 border-b border-zinc-50 px-6 py-4 last:border-0 dark:border-white/[0.03]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
          {row.indicatie_verkort ?? row.indicatiegebied ?? "Onbekende indicatie"}
        </p>
        <div className="flex items-center gap-2">
          {isLopend && (
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-950/40 dark:text-blue-400">
              Lopend
            </span>
          )}
          <Chip label={status} map={STATUS_CHIP} />
        </div>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
        {row.categorie && <span>Categorie: <strong className="text-zinc-700 dark:text-zinc-300">{row.categorie}</strong></span>}
        {dagen != null && <span>Wachttijd: <strong className="text-zinc-700 dark:text-zinc-300">{dagen} dagen</strong></span>}
        {!isLopend && (row as IndicatieRow).besluit_jaar && (
          <span>Besluitjaar: <strong className="text-zinc-700 dark:text-zinc-300">{(row as IndicatieRow).besluit_jaar}</strong></span>
        )}
      </div>
      {isLopend && (row as LopendRow).boven_benchmark && (
        <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
          ⚠ Boven benchmark voor dit indicatiegebied
        </p>
      )}
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────

export function StofnaamDetailContent({
  groep,
  koppeling,
  studies,
  vergoeding,
  fabrikantStudies,
  doorlooptijdenStats,
  stofnaam,
}: StofnaamDetailContentProps) {
  const steps    = getPipelineSteps(groep, studies, vergoeding);
  const estimate = doorlooptijdenStats
    ? getBeschikbaarheidEstimate(groep, vergoeding, doorlooptijdenStats)
    : null;

  const fabrikant = groep.fabrikant ?? koppeling?.fabrikant ?? null;

  // Studies card stats
  const wervend    = studies.filter((s) => s.status?.toLowerCase().includes("wervend")).length;
  const actief     = studies.filter((s) => s.status?.toLowerCase().includes("actief") && !s.status.toLowerCase().includes("wervend")).length;
  const FASE_ORDER = ["Vroege fase 1", "Fase 1", "Fase 1/Fase 2", "Fase 2", "Fase 2/Fase 3", "Fase 3", "Fase 4"];
  const hogsteFase = studies
    .map((s) => s.fase)
    .filter(Boolean)
    .sort((a, b) => FASE_ORDER.indexOf(b!) - FASE_ORDER.indexOf(a!))[0];

  // Vergoeding card stats
  const isVergoed    = vergoeding.indicaties.some((i) => (i.vergoeding_status ?? "").toLowerCase().includes("vergoed"));
  const nLopend      = vergoeding.lopend.length;
  const nIndicaties  = vergoeding.indicaties.length;
  const vergoedStatus  = isVergoed ? "Vergoed" : nLopend > 0 ? "In sluistraject" : nIndicaties > 0 ? "Afgerond traject" : "Niet gestart";
  const vergoedColor   = (isVergoed ? "green" : nLopend > 0 || nIndicaties > 0 ? "orange" : "gray") as "green" | "orange" | "gray";

  const alleVergoeding = [
    ...vergoeding.lopend.map((r) => ({ ...r, _type: "lopend" as const })),
    ...vergoeding.indicaties.map((r) => ({ ...r, _type: "indicatie" as const })),
  ];

  return (
    <div className="space-y-6">

      {/* ── A. Header card ── */}
      <SectionCard>
        <div className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-vig-navy dark:text-zinc-100 sm:text-3xl">
                {groep.stofnaam}
              </h1>
              {groep.merknaam && (
                <p className="mt-1 text-base text-zinc-500 dark:text-zinc-400">{groep.merknaam}</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {groep.weesgeneesmiddel && (
                <span className="inline-block rounded-full bg-purple-50 px-2.5 py-0.5 text-[11px] font-semibold text-purple-700 dark:bg-purple-950/40 dark:text-purple-400">
                  Weesgeneesmiddel
                </span>
              )}
              {groep.atmp && (
                <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400">
                  ATMP
                </span>
              )}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {groep.fabrikant && (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Fabrikant</p>
                <p className="mt-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">{groep.fabrikant}</p>
              </div>
            )}
            {groep.domein && (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Domein</p>
                <Link href={`/domein/${domeinToSlug(groep.domein)}`} className="mt-1 block text-sm font-medium text-zinc-700 hover:underline hover:text-vig-navy dark:text-zinc-300">
                  {groep.domein}
                </Link>
              </div>
            )}
            {groep.verwachte_registratie_jaar && (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Verwacht EMA</p>
                <p className={cn(
                  "mt-1 text-sm font-semibold",
                  groep.verwachte_registratie_jaar <= 2027 ? "text-vig-orange" : "text-zinc-700 dark:text-zinc-300",
                )}>
                  {groep.verwachte_registratie_jaar}
                </p>
              </div>
            )}
            {groep.registratiefase && (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Registratiefase</p>
                <div className="mt-1 flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: FASE_KLEUREN[groep.registratiefase] ?? "#BEBEBE" }}
                  />
                  <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">{groep.registratiefase}</p>
                </div>
              </div>
            )}
          </div>

          {groep.geneesmiddelensluis && (
            <div className="mt-4">
              <span
                className={cn(
                  "inline-block rounded-full px-3 py-1 text-xs font-semibold",
                  SLUIS_CHIP[groep.geneesmiddelensluis] ?? "bg-zinc-100 text-zinc-600",
                )}
                style={{ borderLeft: `3px solid ${SLUIS_KLEUREN[groep.geneesmiddelensluis] ?? "#BEBEBE"}` }}
              >
                {groep.geneesmiddelensluis}
              </span>
            </div>
          )}
        </div>
      </SectionCard>

      {/* ── B. Progress timeline ── */}
      <SectionCard>
        <div className="p-6">
          <p className="mb-6 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Ontwikkelingstraject
          </p>
          <ProgressTimeline steps={steps} />
        </div>
      </SectionCard>

      {/* ── C. Three summary cards ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        {/* Studies NL */}
        <InfoCard
          color="blue"
          icon={<FlaskConical className="h-4 w-4" />}
          title="Studies NL"
          href={`/nederland?q=${encodeURIComponent(stofnaam)}`}
          hrefLabel="Alle studies"
        >
          <p className="font-semibold text-zinc-700 dark:text-zinc-200">
            {studies.length} {studies.length === 1 ? "studie" : "studies"}
          </p>
          {wervend > 0 && (
            <p className="flex items-center gap-1.5 text-zinc-500">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
              {wervend} wervend
            </p>
          )}
          {actief > 0 && (
            <p className="flex items-center gap-1.5 text-zinc-500">
              <span className="h-2 w-2 shrink-0 rounded-full bg-blue-400" />
              {actief} actief
            </p>
          )}
          {hogsteFase && (
            <p className="leading-tight text-zinc-400">{hogsteFase}</p>
          )}
          {studies.length === 0 && (
            <p className="text-zinc-400">Geen NL studies</p>
          )}
        </InfoCard>

        {/* Horizonscan */}
        <InfoCard
          color="orange"
          icon={<Telescope className="h-4 w-4" />}
          title="Horizonscan"
          href="#indicaties"
          hrefLabel="Indicaties"
        >
          {groep.registratiefase && (
            <p className="font-medium leading-tight text-zinc-700 dark:text-zinc-200">
              {groep.registratiefase}
            </p>
          )}
          {groep.geneesmiddelensluis && (
            <p className="leading-tight text-zinc-500">{groep.geneesmiddelensluis}</p>
          )}
          {groep.domein && (
            <Link href={`/domein/${domeinToSlug(groep.domein)}`} className="text-zinc-400 hover:underline hover:text-vig-navy">
              {groep.domein}
            </Link>
          )}
          {groep.verwachte_registratie_jaar && (
            <p className="text-zinc-500">EMA {groep.verwachte_registratie_jaar}</p>
          )}
          <p className="text-zinc-400">{groep.indicaties.length} {groep.indicaties.length === 1 ? "indicatie" : "indicaties"}</p>
        </InfoCard>

        {/* Vergoeding */}
        <InfoCard
          color={vergoedColor}
          icon={<Scale className="h-4 w-4" />}
          title="Vergoeding"
          href={nIndicaties > 0 || nLopend > 0 ? "/doorlooptijden" : undefined}
          hrefLabel="Doorlooptijden"
        >
          <p className="font-medium leading-tight text-zinc-700 dark:text-zinc-200">
            {vergoedStatus}
          </p>
          {nIndicaties > 0 && (
            <p className="text-zinc-500">{nIndicaties} {nIndicaties === 1 ? "indicatie" : "indicaties"}</p>
          )}
          {nLopend > 0 && (
            <p className="text-zinc-500">{nLopend} lopend</p>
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

      {/* ── D. Beschikbaarheid bars ── */}
      {estimate && doorlooptijdenStats && (
        <BeschikbaarheidSection estimate={estimate} stats={doorlooptijdenStats} />
      )}

      {/* ── Divider — Details ── */}
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Details</span>
        <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
      </div>

      {/* ── E1. Horizonscan indicaties ── */}
      <SectionCard id="indicaties">
        <SectionHeader
          icon={<BookOpen className="h-4 w-4 text-vig-orange" />}
          title="Horizonscan — indicaties"
          badge={groep.indicaties.filter((i) => i.uitgebreide_indicatie).length || groep.indicaties.length}
          sublabel="Geplande indicaties uit de Horizonscan Geneesmiddelen"
        />
        <div className="space-y-3 p-6">
          {groep.indicaties.length === 0 ? (
            <p className="text-sm text-zinc-400">Geen indicatiedata beschikbaar.</p>
          ) : (
            groep.indicaties.map((ind, i) => (
              <IndicatieKaart key={i} ind={ind} i={i} />
            ))
          )}
        </div>
      </SectionCard>

      {/* ── E2. Klinische studies ── */}
      <SectionCard>
        <SectionHeader
          icon={<FlaskConical className="h-4 w-4 text-vig-orange" />}
          title="Klinische studies in Nederland"
          badge={studies.length}
          sublabel="ClinicalTrials.gov · studies met Nederlandse locatie"
        />
        {studies.length === 0 ? (
          <div className="flex items-start gap-3 p-6">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
            <div>
              <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                Geen studies gevonden onder bekende namen.
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Controleer handmatig op{" "}
                <a
                  href={`https://clinicaltrials.gov/search?term=${encodeURIComponent(stofnaam)}&cntry=NL`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 underline underline-offset-2 hover:text-vig-navy"
                >
                  clinicaltrials.gov
                  <ExternalLink className="h-3 w-3" />
                </a>
              </p>
              {koppeling && (koppeling.merknamen.length > 0 || koppeling.ontwikkelcodes.length > 0) && (
                <p className="mt-2 text-[11px] text-zinc-400">
                  Gezocht op: {[stofnaam, ...koppeling.merknamen, ...koppeling.ontwikkelcodes].join(", ")}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div>
            {studies.map((trial) => (
              <TrialRij key={trial.nct_id} trial={trial} />
            ))}
            <div className="flex items-center justify-end px-6 py-3">
              <a
                href={`https://clinicaltrials.gov/search?term=${encodeURIComponent(stofnaam)}&cntry=NL`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-vig-navy dark:hover:text-zinc-200"
              >
                Alle resultaten op ClinicalTrials.gov
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        )}
      </SectionCard>

      {/* ── E3. Vergoedingsstatus ── */}
      <SectionCard>
        <SectionHeader
          icon={<Scale className="h-4 w-4 text-vig-orange" />}
          title="Vergoedingsstatus Nederland"
          badge={alleVergoeding.length > 0 ? alleVergoeding.length : undefined}
          sublabel="Doorlooptijden geneesmiddelen · sluis- en GVS-trajecten"
        />
        {alleVergoeding.length === 0 ? (
          <div className="flex items-start gap-3 p-6">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
            <div>
              <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                Dit middel heeft nog geen vergoedingstraject in Nederland doorlopen.
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Zodra het middel geregistreerd is en in de sluis gaat, verschijnen hier de doorlooptijden.
              </p>
            </div>
          </div>
        ) : (
          <div>
            {alleVergoeding.map((row, i) => (
              <VergoedingRij key={i} row={row} />
            ))}
            <div className="flex items-center justify-end px-6 py-3">
              <Link
                href={`/doorlooptijden/${encodeURIComponent(groep.stofnaam)}`}
                className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-vig-navy dark:hover:text-zinc-200"
              >
                Volledig traject bekijken
                <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        )}
      </SectionCard>

      {/* ── E4. Andere studies van fabrikant ── */}
      {fabrikant && fabrikantStudies.length > 0 && (
        <SectionCard>
          <SectionHeader
            icon={<Building2 className="h-4 w-4 text-vig-orange" />}
            title={`Andere studies van ${fabrikant} in Nederland`}
            sublabel="Overige studies van dezelfde sponsor — mogelijk verwant"
          />
          <div>
            {fabrikantStudies.map((trial) => (
              <TrialRij key={trial.nct_id} trial={trial} showMatchType={false} />
            ))}
            <div className="flex items-center justify-end px-6 py-3">
              <Link
                href={`/nederland?sponsor=${encodeURIComponent(fabrikant)}`}
                className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-vig-navy dark:hover:text-zinc-200"
              >
                Alle studies van {fabrikant} bekijken
                <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </SectionCard>
      )}

      {/* ── Bronvermelding ── */}
      <p className="text-center text-xs leading-relaxed text-zinc-400 dark:text-zinc-500">
        Bronnen: Horizonscan Geneesmiddelen (Zorginstituut Nederland) · ClinicalTrials.gov ·
        Dashboard Doorlooptijden Geneesmiddelen
      </p>

    </div>
  );
}
