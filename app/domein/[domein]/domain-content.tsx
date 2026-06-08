"use client";

import { useState, useRef, useEffect, Fragment } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { ChevronRight, ChevronDown, ArrowRight, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { DOMEINEN } from "@/lib/domein";
import { VIG_TA_HEX, VIG_TA_CHIPS } from "@/lib/vig-colors";
import { isVigLid, getVigCompany } from "@/lib/vig-leden";
import { CompanyMonogram } from "@/components/company-monogram";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import type { Company } from "@/data/companies";
import { getCompanyBySlug } from "@/data/companies";
import type { HorizonscanMiddel } from "@/lib/horizonscan";
import type { Trial } from "@/lib/trials";
import type { IndicatieRow, LopendRow } from "@/lib/doorlooptijden-types";
import { normaliseerMerknaam, getMvhCanonicalName, getMvhSlug } from "@/lib/doorlooptijden-normalisatie";
import type { DoorlooptijdenStats } from "@/lib/stofnaam-koppeling";
import type { EfpiaWaitEntry } from "@/data/efpia-wait";
import { StudiesDashboard } from "./studies-dashboard";

// ── Gedeelde tabelcomponenten (identiek aan doorlooptijden-charts.tsx) ──────────

function fmt(n: number | null | undefined): string {
  if (n == null) return "—";
  return n.toLocaleString("nl-NL");
}

function MvhLogo({ display, slug }: { display: string; slug: string | null }) {
  if (slug) {
    const company = getCompanyBySlug(slug);
    if (company) return <CompanyMonogram company={company} size="sm" />;
  }
  const initials = display.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl bg-zinc-100 text-[11px] font-bold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
      {initials}
    </span>
  );
}

function StatusBadge({ status }: { status: string | null }) {
  if (!status) return <span className="text-zinc-400">—</span>;
  const styles: Record<string, string> = {
    Vergoed:          "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
    Afgewezen:        "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
    "In behandeling": "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",
  };
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${styles[status] ?? "bg-zinc-100 text-zinc-600"}`}>
      {status}
    </span>
  );
}

function StatusSummary({ vergoed, afgewezen, lopend }: { vergoed: number; afgewezen: number; lopend: number }) {
  const total = vergoed + afgewezen + lopend;
  if (total === 1) {
    const s = vergoed ? "Vergoed" : afgewezen ? "Afgewezen" : "In behandeling";
    return <StatusBadge status={s} />;
  }
  return (
    <div className="flex flex-wrap gap-1">
      {vergoed > 0 && (
        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
          {vergoed}× vergoed
        </span>
      )}
      {afgewezen > 0 && (
        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-400">
          {afgewezen}× afgewezen
        </span>
      )}
      {lopend > 0 && (
        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
          {lopend}× lopend
        </span>
      )}
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

// Largest-remainder method: rounds an array of values to integers that sum to exactly 100
function lr100(counts: number[]): number[] {
  const tot = counts.reduce((a, b) => a + b, 0);
  if (tot === 0) return counts.map(() => 0);
  const floored = counts.map((v) => Math.floor((v / tot) * 100));
  const rem = 100 - floored.reduce((a, b) => a + b, 0);
  counts
    .map((v, i) => ({ i, frac: (v / tot) * 100 - floored[i] }))
    .sort((a, b) => b.frac - a.frac)
    .slice(0, rem)
    .forEach(({ i }) => floored[i]++);
  return floored;
}

type RedenCategorie = "Nieuw" | "Uitbreiding" | "Biosimilar" | "Generiek";

function getRedenCategorie(reden: string | null): RedenCategorie {
  const r = (reden ?? "").toLowerCase();
  if (r === "biosimilar")     return "Biosimilar";
  if (r.includes("generiek")) return "Generiek";
  if (r.includes("uitbreiding")) return "Uitbreiding";
  return "Nieuw";
}

// Prioriteitsvolgorde: Biosimilar > Generiek > Gemengd > Uitbreiding > Nieuw
type StofnaamCategorie = "Nieuw" | "Uitbreiding" | "Gemengd" | "Biosimilar" | "Generiek";

const FASE_VOLGORDE: Record<string, number> = {
  "Klinische studies":                  1,
  "Registratieaanvraag in behandeling": 2,
  "Positieve CHMP opinie":              3,
  "Geregistreerd":                      4,
};

// ── Stofnaam groepering ───────────────────────────────────────────────────────

interface StofnaamGroep {
  stofnaam:            string;
  merknaam:            string | null;
  fabrikant:           string | null;   // primaire fabrikant (voor URL routing)
  fabrikanten:         string[];        // alle fabrikanten in deze groep
  indicaties:          HorizonscanMiddel[];
  meestGevorderdeFase: string | null;
  vroegsteJaar:        number | null;
  sluisActief:         boolean;
  weesgeneesmiddel:    boolean;
  atmp:                boolean;
  categorie:           StofnaamCategorie;
  heeftGeregistreerd:  boolean;
}

// Sleutel: stofnaam + merknaam (co-marketing = 1 middel); fallback op fabrikant bij null merknaam
function stofnaamGroepKey(stofnaam: string, merknaam: string | null, fabrikant: string | null): string {
  const s = stofnaam.toLowerCase();
  return merknaam ? `${s}::${merknaam}` : `${s}::fab:${fabrikant ?? ""}`;
}

function vergoedingGroepKey(stofnaam: string, merknaam: string | null, mvh: string | null): string {
  const s = stofnaam.toLowerCase();
  const m = normaliseerMerknaam(merknaam);
  return m ? `${s}::${m}` : `${s}::mvh:${mvh ?? ""}`;
}

function groeperOpStofnaam(middelen: HorizonscanMiddel[]): StofnaamGroep[] {
  const map = new Map<string, HorizonscanMiddel[]>();
  for (const m of middelen) {
    const key = stofnaamGroepKey(m.stofnaam, m.merknaam, m.fabrikant);
    const lijst = map.get(key) ?? [];
    lijst.push(m);
    map.set(key, lijst);
  }
  return [...map.values()].map((ind) => {
    const meestGevorderdeFase = ind.reduce<string | null>((best, m) => {
      const v  = FASE_VOLGORDE[m.registratiefase ?? ""] ?? 0;
      const bv = FASE_VOLGORDE[best ?? ""] ?? 0;
      return v > bv ? m.registratiefase : best;
    }, null);
    const metJaar = ind.filter((m) => m.verwachte_registratie_jaar != null).map((m) => m.verwachte_registratie_jaar!);
    const fabrikanten = [...new Set(ind.map((m) => m.fabrikant).filter(Boolean) as string[])];
    return {
      stofnaam:         ind[0].stofnaam,
      merknaam:         ind[0].merknaam,
      fabrikant:        ind[0].fabrikant,
      fabrikanten,
      indicaties:       ind,
      meestGevorderdeFase,
      vroegsteJaar:     metJaar.length > 0 ? Math.min(...metJaar) : null,
      sluisActief:         ind.some((m) => m.geneesmiddelensluis && m.geneesmiddelensluis !== "Nee"),
      weesgeneesmiddel:    ind.some((m) => m.weesgeneesmiddel === true),
      atmp:                ind.some((m) => m.atmp === true),
      categorie:           categorieVoorGroep(ind),
      heeftGeregistreerd:  ind.some((m) => m.registratiefase === "Geregistreerd"),
    };
  });
}

function categorieVoorGroep(indicaties: HorizonscanMiddel[]): StofnaamCategorie {
  const redenen = indicaties.map((m) => getRedenCategorie(m.reden_van_opname));
  if (redenen.some((r) => r === "Biosimilar"))  return "Biosimilar";
  if (redenen.some((r) => r === "Generiek"))    return "Generiek";
  const heeftNieuw       = redenen.some((r) => r === "Nieuw");
  const heeftUitbreiding = redenen.some((r) => r === "Uitbreiding");
  if (heeftNieuw && heeftUitbreiding) return "Gemengd";
  if (heeftUitbreiding) return "Uitbreiding";
  return "Nieuw";
}

// ── Vergoeding groepering ─────────────────────────────────────────────────────

interface IndicatieGroep {
  stofnaam:               string;
  merknaam:               string | null;
  marktvergunninghouders: string[];
  mvhDisplay:             string;
  mvhSlug:                string | null;
  gemWachttijd:           number | null;
  recentJaar:             number | null;
  indicatiegebieden:      string[];
  vergoedCount:           number;
  afgewezenCount:         number;
  indicaties:             IndicatieRow[];
}

interface LopendGroep {
  stofnaam:               string;
  merknaam:               string | null;
  marktvergunninghouders: string[];
  mvhDisplay:             string;
  mvhSlug:                string | null;
  maxWachttijd:           number | null;
  bovenBenchmark:         boolean;
  indicatiegebieden:      string[];
  lopend:                 LopendRow[];
}

function groeperIndicaties(rows: IndicatieRow[]): IndicatieGroep[] {
  const map = new Map<string, IndicatieGroep>();
  for (const r of rows) {
    const merknaam = normaliseerMerknaam(r.merknaam);
    const key = vergoedingGroepKey(r.stofnaam, merknaam, r.marktvergunninghouder);
    const mvhRaw = r.marktvergunninghouder ?? "";
    if (!map.has(key)) {
      map.set(key, {
        stofnaam: r.stofnaam, merknaam, marktvergunninghouders: [],
        mvhDisplay: getMvhCanonicalName(mvhRaw), mvhSlug: getMvhSlug(mvhRaw) ?? null,
        gemWachttijd: null, recentJaar: null, indicatiegebieden: [],
        vergoedCount: 0, afgewezenCount: 0, indicaties: [],
      });
    }
    const g = map.get(key)!;
    g.indicaties.push(r);
    if (!g.mvhSlug) { const s = getMvhSlug(mvhRaw) ?? null; if (s) g.mvhSlug = s; }
    if (r.marktvergunninghouder && !g.marktvergunninghouders.includes(r.marktvergunninghouder))
      g.marktvergunninghouders.push(r.marktvergunninghouder);
    if (r.indicatiegebied && !g.indicatiegebieden.includes(r.indicatiegebied))
      g.indicatiegebieden.push(r.indicatiegebied);
    if (r.besluit_jaar && (g.recentJaar === null || r.besluit_jaar > g.recentJaar))
      g.recentJaar = r.besluit_jaar;
    if ((r.vergoeding_status ?? "").toLowerCase().includes("vergoed")) g.vergoedCount++;
    else g.afgewezenCount++;
  }
  for (const g of map.values()) {
    const tijden = g.indicaties.map((r) => r.wachttijd_vig_dagen).filter((v): v is number => v != null);
    g.gemWachttijd = tijden.length > 0 ? Math.round(tijden.reduce((a, b) => a + b, 0) / tijden.length) : null;
  }
  return [...map.values()];
}

function groeperLopend(rows: LopendRow[]): LopendGroep[] {
  const map = new Map<string, LopendGroep>();
  for (const r of rows) {
    const merknaam = normaliseerMerknaam(r.merknaam);
    const key = vergoedingGroepKey(r.stofnaam, merknaam, r.marktvergunninghouder);
    const mvhRaw = r.marktvergunninghouder ?? "";
    if (!map.has(key)) {
      map.set(key, {
        stofnaam: r.stofnaam, merknaam, marktvergunninghouders: [],
        mvhDisplay: getMvhCanonicalName(mvhRaw), mvhSlug: getMvhSlug(mvhRaw) ?? null,
        maxWachttijd: null, bovenBenchmark: false, indicatiegebieden: [], lopend: [],
      });
    }
    const g = map.get(key)!;
    g.lopend.push(r);
    if (!g.mvhSlug) { const s = getMvhSlug(mvhRaw) ?? null; if (s) g.mvhSlug = s; }
    if (r.marktvergunninghouder && !g.marktvergunninghouders.includes(r.marktvergunninghouder))
      g.marktvergunninghouders.push(r.marktvergunninghouder);
    if (r.indicatiegebied && !g.indicatiegebieden.includes(r.indicatiegebied))
      g.indicatiegebieden.push(r.indicatiegebied);
    if (r.wachttijd_tot_vandaag_dagen != null &&
        (g.maxWachttijd === null || r.wachttijd_tot_vandaag_dagen > g.maxWachttijd))
      g.maxWachttijd = r.wachttijd_tot_vandaag_dagen;
    if (r.boven_benchmark) g.bovenBenchmark = true;
  }
  return [...map.values()];
}

function samenvattingStatus(statussen: (string | null)[]): string | null {
  const filled = statussen.filter(Boolean) as string[];
  if (filled.length === 0) return null;
  const uniek = new Set(filled);
  if (uniek.size === 1) return `${filled.length}× ${filled[0]}`;
  return "Gemengd";
}

// ── Chips ─────────────────────────────────────────────────────────────────────

const FASE_CHIP: Record<string, { bg: string; text: string; dot: string; label: string }> = {
  "Klinische studies":                  { bg: "bg-sky-50 dark:bg-sky-950/40",       text: "text-sky-800 dark:text-sky-300",       dot: "bg-sky-400",     label: "Klinisch" },
  "Registratieaanvraag in behandeling": { bg: "bg-orange-50 dark:bg-orange-950/40", text: "text-orange-700 dark:text-orange-300", dot: "bg-orange-400",  label: "Aanvraag" },
  "Positieve CHMP opinie":              { bg: "bg-emerald-50 dark:bg-emerald-950/40", text: "text-emerald-800 dark:text-emerald-300", dot: "bg-emerald-500", label: "CHMP +" },
  "Geregistreerd":                      { bg: "bg-zinc-100 dark:bg-zinc-800",        text: "text-zinc-600 dark:text-zinc-400",     dot: "bg-zinc-400",    label: "Geregistreerd" },
};

function FaseChip({ fase }: { fase: string | null }) {
  if (!fase) return <span className="text-zinc-300">—</span>;
  const c = FASE_CHIP[fase];
  if (!c) return <span className={cn("inline-block rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-600 whitespace-nowrap")}>{fase}</span>;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold whitespace-nowrap", c.bg, c.text)}>
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", c.dot)} />
      {c.label}
    </span>
  );
}

function StatusChip({ status }: { status: string }) {
  const cls =
    status === "Wervend" ? "bg-green-50 text-green-700" :
    status === "Actief"  ? "bg-blue-50 text-blue-800"   :
    "bg-zinc-100 text-zinc-600";
  return <span className={cn("inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold", cls)}>{status}</span>;
}

function VergoedChip({ status }: { status: string | null }) {
  if (!status) return <span className="text-zinc-300">—</span>;
  const s = status.toLowerCase();
  const cls =
    s.includes("vergoed")     ? "bg-emerald-50 text-emerald-800" :
    s.includes("behandeling") ? "bg-amber-50 text-amber-800"     :
    s.includes("afgewezen")   ? "bg-rose-50 text-rose-700"       :
    "bg-zinc-100 text-zinc-600";
  return <span className={cn("inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap", cls)}>{status}</span>;
}

// ── Stofnaam rij (met uitklapbare indicaties) ─────────────────────────────────

function StofnaamRij({
  groep,
  expanded,
  onToggle,
}: {
  groep: StofnaamGroep;
  expanded: boolean;
  onToggle: () => void;
}) {
  const vigCo    = groep.fabrikanten.map(getVigCompany).find(Boolean) ?? null;
  const fabLabel = groep.fabrikanten.length > 0 ? groep.fabrikanten.join(" / ") : "Onbekend";
  const meerdere = groep.indicaties.length > 1;

  return (
    <>
      {/* Hoofdrij */}
      <div className="flex items-center gap-2.5 border-b border-zinc-100 px-3 py-1.5 last:border-0 dark:border-zinc-800">
        {/* Uitklap knop */}
        <button
          type="button"
          onClick={meerdere ? onToggle : undefined}
          className={cn(
            "flex h-4 w-4 shrink-0 items-center justify-center rounded transition-colors",
            meerdere
              ? "cursor-pointer text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-700"
              : "cursor-default text-transparent",
          )}
          aria-label={expanded ? "Inklappen" : "Uitklappen"}
        >
          {meerdere && (
            expanded
              ? <ChevronDown className="h-3 w-3" />
              : <ChevronRight className="h-3 w-3" />
          )}
        </button>

        {/* Monogram */}
        {vigCo ? (
          <CompanyMonogram company={vigCo} size="sm" />
        ) : (
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-zinc-200 text-[9px] font-bold text-zinc-500 dark:bg-zinc-700">
            {(groep.fabrikanten[0] ?? "?").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
          </span>
        )}

        {/* Naam + badges */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Link
              href={
                groep.fabrikant
                  ? `/horizonscan/${encodeURIComponent(groep.stofnaam)}/${encodeURIComponent(groep.fabrikant)}`
                  : `/horizonscan/${encodeURIComponent(groep.stofnaam)}`
              }
              className="truncate text-xs font-semibold text-vig-navy hover:underline dark:text-zinc-100"
            >
              {groep.stofnaam}
            </Link>
            {groep.merknaam && (
              <span className="text-[10px] font-normal text-zinc-400">({groep.merknaam})</span>
            )}
            {meerdere && (
              <span className="inline-block rounded-full bg-zinc-100 px-1.5 py-px text-[9px] font-semibold text-zinc-500 dark:bg-zinc-800">
                {groep.indicaties.length}×
              </span>
            )}
            {groep.weesgeneesmiddel && (
              <span className="inline-block rounded-full bg-purple-50 px-1.5 py-px text-[9px] font-semibold text-purple-700">Wees</span>
            )}
            {groep.atmp && (
              <span className="inline-block rounded-full bg-indigo-50 px-1.5 py-px text-[9px] font-semibold text-indigo-700">ATMP</span>
            )}
          </div>
          <p className="truncate text-[10px] text-zinc-400">{fabLabel}</p>
        </div>

        {/* Fase */}
        <div className="shrink-0"><FaseChip fase={groep.meestGevorderdeFase} /></div>

        {/* Jaar */}
        <span className="w-9 shrink-0 text-right text-[10px] font-semibold tabular-nums text-zinc-400">
          {groep.vroegsteJaar ?? "—"}
        </span>

        {/* Sluis */}
        {groep.sluisActief ? (
          <span className="inline-block rounded-full bg-amber-50 px-1.5 py-px text-[9px] font-semibold text-amber-700 shrink-0">Sluis</span>
        ) : (
          <span className="w-7 shrink-0" />
        )}
      </div>

      {/* Sub-rijen */}
      {expanded && groep.indicaties.map((ind, i) => (
        <div
          key={i}
          className="flex items-start gap-2.5 border-b border-zinc-50 bg-zinc-50/70 px-3 py-1.5 last:border-0 dark:border-zinc-800/50 dark:bg-zinc-800/20"
        >
          <span className="h-4 w-4 shrink-0" />
          <span className="h-6 w-6 shrink-0" />

          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-zinc-600 dark:text-zinc-300">
              {ind.uitgebreide_indicatie ?? <span className="text-zinc-300">Geen omschrijving</span>}
            </p>
            {ind.reden_van_opname && (
              <p className="text-[10px] text-zinc-400">
                {ind.reden_van_opname}
              </p>
            )}
          </div>

          <div className="shrink-0"><FaseChip fase={ind.registratiefase} /></div>
          <span className="w-9 shrink-0 text-right text-[10px] tabular-nums text-zinc-400">
            {ind.verwachte_registratie_jaar ?? "—"}
          </span>
          {ind.geneesmiddelensluis && ind.geneesmiddelensluis !== "Nee" ? (
            <span className="inline-block rounded-full bg-amber-50 px-1.5 py-px text-[9px] font-semibold text-amber-700 shrink-0">Sluis</span>
          ) : (
            <span className="w-7 shrink-0" />
          )}
        </div>
      ))}
    </>
  );
}

// ── Indicatie groep rij (vergoed / afgewezen tab) ────────────────────────────

function IndicatieGroepRij({
  groep, expanded, onToggle, isGemengd, afgewezenIndicaties,
}: {
  groep: IndicatieGroep; expanded: boolean; onToggle: () => void;
  isGemengd?: boolean; afgewezenIndicaties?: IndicatieRow[];
}) {
  const [afgewezenOpen, setAfgewezenOpen] = useState(false);
  const hasMultiple = groep.indicaties.length > 1;
  const gebiedLabel = groep.indicatiegebieden.length === 0 ? "—"
    : groep.indicatiegebieden.length <= 2 ? groep.indicatiegebieden.join(", ")
    : `${groep.indicatiegebieden[0]} +${groep.indicatiegebieden.length - 1}`;

  return (
    <Fragment>
      <tr
        onClick={hasMultiple ? onToggle : undefined}
        className="cursor-pointer transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30"
      >
        <td className="px-4 py-3">
          <div className="flex items-center gap-2.5">
            <MvhLogo display={groep.mvhDisplay} slug={groep.mvhSlug} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-vig-navy dark:text-zinc-100">{groep.mvhDisplay}</p>
            </div>
          </div>
        </td>
        <td className="px-4 py-3">
          <div className="flex items-center gap-1.5">
            {hasMultiple ? (
              <ChevronRight className={cn("h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform duration-150", expanded && "rotate-90")} />
            ) : (
              <span className="w-3.5 shrink-0" />
            )}
            <div>
              <p className="flex flex-wrap items-center gap-1 font-medium text-vig-navy dark:text-zinc-100">
                {groep.stofnaam}
                {hasMultiple && (
                  <span className="rounded-full bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                    {groep.indicaties.length}
                  </span>
                )}
                {isGemengd && (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setAfgewezenOpen((v) => !v); }}
                    className={cn(
                      "flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold transition-colors",
                      afgewezenOpen
                        ? "border-orange-300 bg-orange-100 text-orange-600 dark:border-orange-800 dark:bg-orange-900/40 dark:text-orange-400"
                        : "border-orange-200 bg-orange-50 text-orange-500 hover:border-orange-300 hover:bg-orange-100 dark:border-orange-900/40 dark:bg-orange-900/20 dark:text-orange-400",
                    )}
                  >
                    deels afgewezen
                    <ChevronDown className={cn("h-2.5 w-2.5 transition-transform duration-150", afgewezenOpen && "rotate-180")} />
                  </button>
                )}
              </p>
              {groep.merknaam && <p className="text-xs text-zinc-400">{groep.merknaam}</p>}
            </div>
          </div>
        </td>
        <td className="px-4 py-3 text-xs text-zinc-500 dark:text-zinc-400">{gebiedLabel}</td>
        <td className="px-4 py-3">
          <StatusSummary vergoed={groep.vergoedCount} afgewezen={groep.afgewezenCount} lopend={0} />
        </td>
        <td className="px-4 py-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
          {groep.gemWachttijd != null
            ? <>{fmt(groep.gemWachttijd)}<span className="ml-1 text-xs text-zinc-400">dgn</span></>
            : "—"}
        </td>
        <td className="px-4 py-3 text-right tabular-nums text-zinc-500 dark:text-zinc-400">
          {groep.recentJaar ?? "—"}
        </td>
        <td className="px-4 py-3 text-right">
          <Link
            href={`/doorlooptijden/${encodeURIComponent(groep.stofnaam)}`}
            onClick={(e) => e.stopPropagation()}
            className="text-zinc-300 transition-colors hover:text-vig-navy dark:text-zinc-600 dark:hover:text-zinc-300"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </td>
      </tr>
      {/* Vergoed indicaties */}
      {expanded && groep.indicaties.map((ind) => (
        <tr
          key={ind.id}
          className="bg-zinc-50/60 transition-colors hover:bg-zinc-100/70 dark:bg-zinc-800/20 dark:hover:bg-zinc-800/50"
        >
          <td className="w-44 px-4 py-2.5" />
          <td className="py-2.5 pl-10 pr-4 text-xs text-zinc-500 dark:text-zinc-400">
            {ind.indicatie_verkort ?? "—"}
          </td>
          <td className="px-4 py-2.5 text-xs text-zinc-400 dark:text-zinc-500">
            {ind.indicatiegebied ?? "—"}
          </td>
          <td className="px-4 py-2.5">
            <StatusBadge status={ind.vergoeding_status} />
          </td>
          <td className="px-4 py-2.5 text-right tabular-nums text-xs text-zinc-600 dark:text-zinc-400">
            {ind.wachttijd_vig_dagen != null
              ? <>{fmt(ind.wachttijd_vig_dagen)}<span className="ml-1 text-zinc-400">dgn</span></>
              : "—"}
          </td>
          <td className="px-4 py-2.5 text-right tabular-nums text-xs text-zinc-400">
            {ind.besluit_jaar ?? "—"}
          </td>
          <td className="px-4 py-2.5" />
        </tr>
      ))}
      {/* Afgewezen indicaties dropdown */}
      {afgewezenOpen && afgewezenIndicaties?.map((ind) => (
        <tr
          key={`afgew-${ind.id}`}
          className="bg-orange-50/60 dark:bg-orange-900/10"
        >
          <td className="w-44 px-4 py-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-orange-400">Afgewezen</span>
          </td>
          <td className="py-2.5 pl-10 pr-4 text-xs text-zinc-500 dark:text-zinc-400">
            {ind.indicatie_verkort ?? "—"}
          </td>
          <td className="px-4 py-2.5 text-xs text-zinc-400 dark:text-zinc-500">
            {ind.indicatiegebied ?? "—"}
          </td>
          <td className="px-4 py-2.5">
            <StatusBadge status={ind.vergoeding_status} />
          </td>
          <td className="px-4 py-2.5 text-right tabular-nums text-xs text-zinc-600 dark:text-zinc-400">
            {ind.wachttijd_vig_dagen != null
              ? <>{fmt(ind.wachttijd_vig_dagen)}<span className="ml-1 text-zinc-400">dgn</span></>
              : "—"}
          </td>
          <td className="px-4 py-2.5 text-right tabular-nums text-xs text-zinc-400">
            {ind.besluit_jaar ?? "—"}
          </td>
          <td className="px-4 py-2.5" />
        </tr>
      ))}
    </Fragment>
  );
}

// ── Lopend groep rij (in behandeling tab) ─────────────────────────────────────

function LopendGroepRij({
  groep, expanded, onToggle,
}: { groep: LopendGroep; expanded: boolean; onToggle: () => void }) {
  const hasMultiple = groep.lopend.length > 1;
  const gebiedLabel = groep.indicatiegebieden.length === 0 ? "—"
    : groep.indicatiegebieden.length <= 2 ? groep.indicatiegebieden.join(", ")
    : `${groep.indicatiegebieden[0]} +${groep.indicatiegebieden.length - 1}`;

  return (
    <Fragment>
      <tr
        onClick={hasMultiple ? onToggle : undefined}
        className={cn(
          "cursor-pointer transition-colors",
          groep.bovenBenchmark
            ? "bg-rose-50/40 hover:bg-rose-50/70 dark:bg-rose-950/10 dark:hover:bg-rose-950/20"
            : "hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30",
        )}
      >
        <td className="px-4 py-3">
          <div className="flex items-center gap-2.5">
            <MvhLogo display={groep.mvhDisplay} slug={groep.mvhSlug} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-vig-navy dark:text-zinc-100">{groep.mvhDisplay}</p>
            </div>
          </div>
        </td>
        <td className="px-4 py-3">
          <div className="flex items-center gap-1.5">
            {hasMultiple ? (
              <ChevronRight className={cn("h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform duration-150", expanded && "rotate-90")} />
            ) : (
              <span className="w-3.5 shrink-0" />
            )}
            <div>
              <p className="flex items-center gap-1 font-medium text-vig-navy dark:text-zinc-100">
                {groep.stofnaam}
                {hasMultiple && (
                  <span className="ml-1.5 rounded-full bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                    {groep.lopend.length}
                  </span>
                )}
              </p>
              {groep.merknaam && <p className="text-xs text-zinc-400">{groep.merknaam}</p>}
            </div>
          </div>
        </td>
        <td className="px-4 py-3 text-xs text-zinc-500 dark:text-zinc-400">{gebiedLabel}</td>
        <td className="px-4 py-3">
          <StatusBadge status="In behandeling" />
        </td>
        <td className="px-4 py-3 text-right tabular-nums">
          <span className={cn(groep.bovenBenchmark ? "text-rose-600 dark:text-rose-400" : "text-zinc-700 dark:text-zinc-300")}>
            {groep.maxWachttijd != null
              ? <>{fmt(groep.maxWachttijd)}<span className="ml-1 text-xs text-zinc-400">dgn</span></>
              : "—"}
          </span>
        </td>
        <td className="px-4 py-3 text-right tabular-nums text-zinc-500 dark:text-zinc-400">—</td>
        <td className="px-4 py-3 text-right">
          <Link
            href={`/doorlooptijden/${encodeURIComponent(groep.stofnaam)}`}
            onClick={(e) => e.stopPropagation()}
            className="text-zinc-300 transition-colors hover:text-vig-navy dark:text-zinc-600 dark:hover:text-zinc-300"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </td>
      </tr>
      {expanded && groep.lopend.map((l) => (
        <tr
          key={l.id}
          className="bg-zinc-50/60 transition-colors hover:bg-zinc-100/70 dark:bg-zinc-800/20 dark:hover:bg-zinc-800/50"
        >
          <td className="w-44 px-4 py-2.5" />
          <td className="py-2.5 pl-10 pr-4 text-xs text-zinc-500 dark:text-zinc-400">
            {l.indicatie_verkort ?? l.indicatiegebied ?? "—"}
          </td>
          <td className="px-4 py-2.5 text-xs text-zinc-400 dark:text-zinc-500">
            {l.indicatiegebied ?? "—"}
          </td>
          <td className="px-4 py-2.5">
            <StatusBadge status="In behandeling" />
          </td>
          <td className="px-4 py-2.5 text-right tabular-nums text-xs">
            <span className={cn(l.boven_benchmark ? "text-rose-600 dark:text-rose-400" : "text-zinc-600 dark:text-zinc-400")}>
              {l.wachttijd_tot_vandaag_dagen != null
                ? <>{fmt(l.wachttijd_tot_vandaag_dagen)}<span className="ml-1 text-zinc-400">dgn</span></>
                : "—"}
            </span>
          </td>
          <td className="px-4 py-2.5 text-right tabular-nums text-xs text-zinc-400">—</td>
          <td className="px-4 py-2.5" />
        </tr>
      ))}
    </Fragment>
  );
}

// ── Domein chips nav ──────────────────────────────────────────────────────────

const DOMEINEN_NAV_LABEL: Record<string, string> = {
  "oncologie":                       "Oncologie",
  "hematologie":                     "Hematologie",
  "chronische-immuunziekten":        "Immuunziekten",
  "neurologische-aandoeningen":      "Neurologie",
  "cardiovasculaire-aandoeningen":   "Cardiologie",
  "stofwisseling-en-endocrinologie": "Stofwisseling",
  "infectieziekten":                 "Infectieziekten",
  "longziekten-algemeen":            "Longziekten",
};

function DomeinChipsNav({ currentSlug }: { currentSlug: string }) {
  return (
    <div className="border-b border-zinc-100 dark:border-zinc-800">
      <div className="flex">
        {Object.entries(DOMEINEN).map(([slug, naam]) => {
          const isActive = slug === currentSlug;
          const kleur    = VIG_TA_HEX[naam] ?? "#BEBEBE";
          const label    = DOMEINEN_NAV_LABEL[slug] ?? naam;
          return (
            <Link
              key={slug}
              href={`/domein/${slug}`}
              className={cn(
                "relative flex-1 whitespace-nowrap px-2 py-2.5 text-center text-[11px] font-semibold transition-colors duration-150",
                isActive
                  ? "text-vig-navy dark:text-zinc-100"
                  : "text-zinc-400 hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300",
              )}
            >
              {label}
              {isActive && (
                <span
                  className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full"
                  style={{ backgroundColor: kleur }}
                />
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

// ── Pipeline jaar clusters ────────────────────────────────────────────────────

type PipelineFilter = "Alle" | "Nieuw" | "Uitbreiding" | "Gemengd" | "Biosimilar" | "Generiek";

const HUIDIG_JAAR = new Date().getFullYear();

function PipelineJaarClusters({
  middelen, domeinKleur, alleenVig, onToggleVig,
}: {
  middelen: HorizonscanMiddel[]; domeinKleur: string;
  alleenVig: boolean; onToggleVig: () => void;
}) {
  const [expandedJaar, setExpandedJaar]       = useState<string | null>(null);
  const [expandedStoffen, setExpandedStoffen] = useState<Set<string>>(new Set());
  const [filter, setFilter]                   = useState<PipelineFilter>("Alle");
  const [alleenToekomst, setAlleenToekomst]   = useState(true);

  const alleGroepen = groeperOpStofnaam(middelen).filter((g) => {
    if (filter === "Nieuw")        return g.categorie === "Nieuw";
    if (filter === "Uitbreiding")  return g.categorie === "Uitbreiding";
    if (filter === "Gemengd")      return g.categorie === "Gemengd";
    if (filter === "Biosimilar")          return g.categorie === "Biosimilar";
    if (filter === "Generiek")            return g.categorie === "Generiek";
    return true;
  });
  const toekomstigeGroepen = alleGroepen.filter((g) => !g.heeftGeregistreerd && (g.vroegsteJaar == null || g.vroegsteJaar >= HUIDIG_JAAR));
  const verledenGroepen    = alleGroepen.filter((g) => g.heeftGeregistreerd || (g.vroegsteJaar != null && g.vroegsteJaar < HUIDIG_JAAR));
  const zichtbareGroepen   = alleenToekomst ? toekomstigeGroepen : alleGroepen;

  const byJaar: Record<string, StofnaamGroep[]> = {};
  for (const g of zichtbareGroepen) {
    const key = g.vroegsteJaar != null ? String(g.vroegsteJaar) : "Onbekend";
    (byJaar[key] ??= []).push(g);
  }

  const sortedKeys = Object.keys(byJaar).sort((a, b) => {
    const aNum = Number(a), bNum = Number(b);
    const aOnb = a === "Onbekend", bOnb = b === "Onbekend";
    const aPast = !aOnb && aNum < HUIDIG_JAAR, bPast = !bOnb && bNum < HUIDIG_JAAR;
    if (aPast !== bPast) return aPast ? 1 : -1;
    if (aOnb !== bOnb) return aOnb ? 1 : -1;
    return aNum - bNum;
  });

  const maxCount = Math.max(...sortedKeys.map((k) => byJaar[k].length), 1);
  const FILTERS: PipelineFilter[] = ["Alle", "Nieuw", "Uitbreiding", "Gemengd", "Biosimilar", "Generiek"];

  function toggleStof(stofnaam: string) {
    setExpandedStoffen((prev) => {
      const next = new Set(prev);
      next.has(stofnaam) ? next.delete(stofnaam) : next.add(stofnaam);
      return next;
    });
  }

  return (
    <div className="mt-4 rounded-2xl border bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
        <div className="flex items-center gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Pipeline</p>
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            {zichtbareGroepen.length} stoffen
          </span>
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
            {zichtbareGroepen.reduce((s, g) => s + g.indicaties.length, 0)} indicaties
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {/* VIG-filter toggle */}
          <button
            type="button"
            onClick={onToggleVig}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors duration-150",
              alleenVig
                ? "border-vig-navy bg-vig-navy text-white"
                : "border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300 hover:text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800",
            )}
          >
            <span className={cn("inline-block h-1.5 w-1.5 rounded-full transition-colors", alleenVig ? "bg-vig-orange" : "bg-zinc-300")} />
            Alleen VIG-leden
          </button>
          {/* Toekomst toggle */}
          <button
            type="button"
            onClick={() => setAlleenToekomst((v) => !v)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors duration-150",
              alleenToekomst
                ? "border-vig-navy bg-vig-navy text-white"
                : "border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300 hover:text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800",
            )}
          >
            <span className={cn("inline-block h-1.5 w-1.5 rounded-full", alleenToekomst ? "bg-vig-orange" : "bg-zinc-300")} />
            Toekomstig
            {!alleenToekomst && verledenGroepen.length > 0 && (
              <span className="opacity-60">+{verledenGroepen.length}</span>
            )}
          </button>
          {/* Type filter */}
          <div className="flex items-center gap-0.5 rounded-lg border border-zinc-200 p-0.5 dark:border-zinc-700">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={cn(
                  "rounded-md px-2 py-0.5 text-[11px] font-medium transition-all",
                  filter === f ? "bg-vig-navy text-white shadow-sm" : "text-zinc-500 hover:text-zinc-700 dark:text-zinc-400",
                )}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Jaar clusters */}
      <div className="divide-y divide-zinc-50 border-t border-zinc-100 dark:divide-zinc-800/50 dark:border-zinc-800">
        {sortedKeys.map((jaar) => {
          const groepen = byJaar[jaar];
          const barPct  = Math.max((groepen.length / maxCount) * 100, 3);
          const isOpen  = expandedJaar === jaar;
          const isPast  = jaar !== "Onbekend" && Number(jaar) < HUIDIG_JAAR;

          return (
            <div key={jaar}>
              <button
                type="button"
                onClick={() => setExpandedJaar(isOpen ? null : jaar)}
                className="flex w-full items-center gap-3 px-5 py-3 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
              >
                <span className={cn(
                  "w-20 shrink-0 text-left text-sm tabular-nums",
                  jaar === "Onbekend" ? "italic text-zinc-400" : isPast ? "font-semibold text-zinc-400" : "font-bold text-zinc-700 dark:text-zinc-200",
                )}>
                  {jaar}
                </span>
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${barPct}%`, background: isPast ? "#d4d4d8" : domeinKleur, opacity: jaar === "Onbekend" ? 0.4 : 1 }}
                  />
                </div>
                <span className={cn(
                  "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums",
                  isPast || jaar === "Onbekend"
                    ? "bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500"
                    : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
                )}>
                  {groepen.length} {groepen.length === 1 ? "stof" : "stoffen"}
                </span>
                <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform duration-200", isOpen && "rotate-180")} />
              </button>

              {isOpen && (
                <div className="mx-3 mb-2 rounded-xl border border-zinc-100 bg-white dark:border-zinc-800 dark:bg-zinc-900/40">
                  {/* Kolomheader */}
                  <div className="flex items-center gap-2.5 border-b border-zinc-100 bg-zinc-50/80 px-3 py-1 dark:border-zinc-800 dark:bg-zinc-800/40">
                    <span className="w-4 shrink-0" />
                    <span className="w-6 shrink-0" />
                    <span className="flex-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Stofnaam</span>
                    <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Fase</span>
                    <span className="w-9 shrink-0 text-right text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Jaar</span>
                    <span className="w-7 shrink-0" />
                  </div>
                  {groepen.map((g) => {
                    const k = stofnaamGroepKey(g.stofnaam, g.merknaam, g.fabrikant);
                    return (
                      <StofnaamRij
                        key={k}
                        groep={g}
                        expanded={expandedStoffen.has(k)}
                        onToggle={() => toggleStof(k)}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
        {sortedKeys.length === 0 && (
          <p className="px-5 py-6 text-center text-sm text-zinc-400">Geen middelen beschikbaar voor dit filter.</p>
        )}
      </div>
    </div>
  );
}

// ── Kolom kaart ───────────────────────────────────────────────────────────────

function KolomKaart({
  title, count, kleur, children, footerHref, footerLabel,
}: {
  title: string; count: number; kleur: string;
  children: React.ReactNode; footerHref: string; footerLabel: string;
}) {
  return (
    <div
      className="mt-4 flex flex-col rounded-2xl border bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60"
      style={{ borderTop: `3px solid ${kleur}` }}
    >
      <div className="flex items-center justify-between px-4 pt-3 pb-2">
        <p className="text-sm font-semibold text-vig-navy dark:text-zinc-100">{title}</p>
        <span className="inline-flex items-center rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
          {count}
        </span>
      </div>
      <div className="flex-1 divide-y divide-zinc-50 px-1 dark:divide-zinc-800">{children}</div>
      <div className="border-t border-zinc-100 px-4 py-2.5 dark:border-zinc-800">
        <Link href={footerHref} className="flex items-center gap-1 text-xs font-semibold text-vig-navy hover:underline dark:text-zinc-300">
          {footerLabel} <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}

// ── Vergoeding sectie ────────────────────────────────────────────────────────

type VergoedingTab    = "Vergoed" | "In behandeling" | "Afgewezen";
type StatusFilter     = "Alle" | VergoedingTab;

function formatDatum(d: string | null): string {
  if (!d) return "—";
  const dt = new Date(d);
  return isNaN(dt.getTime()) ? d : dt.toLocaleDateString("nl-NL", { year: "numeric", month: "short" });
}

function VergoedingSection({
  indicaties,
  lopend,
  kleur,
  alleenVig,
  onToggleVig,
}: {
  indicaties:  IndicatieRow[];
  lopend:      LopendRow[];
  kleur:       string;
  alleenVig:   boolean;
  onToggleVig: () => void;
}) {
  const [statusFilter, setStatusFilter]       = useState<StatusFilter>("Alle");
  const [statusOpen,   setStatusOpen]         = useState(false);
  const [toonAlle,     setToonAlle]           = useState(false);
  const [expandedGroepen, setExpandedGroepen] = useState<Set<string>>(new Set());
  const [view, setView]                       = useState<"tabel" | "grafiek" | "afgerond">("grafiek");
  const statusRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (statusRef.current && !statusRef.current.contains(e.target as Node)) {
        setStatusOpen(false);
      }
    }
    if (statusOpen) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [statusOpen]);

  function toggleGroep(key: string) {
    setExpandedGroepen((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }

  const vergoedAll       = indicaties.filter((i) => (i.vergoeding_status ?? "").toLowerCase().includes("vergoed"));
  const afgewezenAll     = indicaties.filter((i) => (i.vergoeding_status ?? "").toLowerCase().includes("afgewezen"));
  const inBehandelingAll = lopend;

  const vergoedRows       = alleenVig ? vergoedAll.filter((i)       => isVigLid(i.marktvergunninghouder)) : vergoedAll;
  const afgewezenRows     = alleenVig ? afgewezenAll.filter((i)     => isVigLid(i.marktvergunninghouder)) : afgewezenAll;
  const inBehandelingRows = alleenVig ? inBehandelingAll.filter((l) => isVigLid(l.marktvergunninghouder)) : inBehandelingAll;

  const groepenVergoed       = groeperIndicaties(vergoedRows);
  // Alleen middelen zonder enige vergoed indicatie tellen als "afgewezen"
  const vergoedSleutels      = new Set(vergoedRows.map((r) => vergoedingGroepKey(r.stofnaam, normaliseerMerknaam(r.merknaam), r.marktvergunninghouder)));
  const afgewezenRowsExcl    = afgewezenRows.filter((r) => !vergoedSleutels.has(vergoedingGroepKey(r.stofnaam, normaliseerMerknaam(r.merknaam), r.marktvergunninghouder)));
  const groepenAfgewezen     = groeperIndicaties(afgewezenRowsExcl);
  const groepenInBehandeling = groeperLopend(inBehandelingRows);
  // Map van middel-sleutel → afgewezen indicaties (voor "deels afgewezen" dropdown)
  const afgewezenPerMiddel = new Map<string, IndicatieRow[]>();
  for (const r of afgewezenRows) {
    const k = vergoedingGroepKey(r.stofnaam, normaliseerMerknaam(r.merknaam), r.marktvergunninghouder);
    if (!afgewezenPerMiddel.has(k)) afgewezenPerMiddel.set(k, []);
    afgewezenPerMiddel.get(k)!.push(r);
  }
  const afgewezenSleutels = new Set(afgewezenPerMiddel.keys());

  // Header: unieke stofnaam+merknaam combos over alle tabs (geen dubbeltelling)
  const totaalMiddelen   = new Set(
    [...vergoedRows, ...afgewezenRows, ...inBehandelingRows]
      .map((r) => vergoedingGroepKey(r.stofnaam, r.merknaam, r.marktvergunninghouder))
  ).size;
  const totaalIndicaties = vergoedRows.length + afgewezenRows.length + inBehandelingRows.length;

  function handleToggleVig() { onToggleVig(); setToonAlle(false); }

  return (
    <div
      className="mt-4 rounded-2xl border bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60"
      style={{ borderTop: `3px solid ${kleur}` }}
    >
      {/* Header + filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4 pb-3">
        <div>
          {view === "afgerond" ? (
            <>
              <p className="text-sm font-bold text-vig-navy dark:text-zinc-100">Afgeronde vergoedingstrajecten</p>
              <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
                {new Set([...vergoedRows, ...afgewezenRows].map((r) => vergoedingGroepKey(r.stofnaam, r.merknaam, r.marktvergunninghouder))).size} middelen ({vergoedRows.length + afgewezenRows.length} indicaties)
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-bold text-vig-navy dark:text-zinc-100">Alle vergoedingstrajecten</p>
              <p className="mt-0.5 flex items-center gap-1 text-sm text-zinc-500 dark:text-zinc-400">
                {totaalMiddelen} middelen ({totaalIndicaties} indicaties)
                <InfoTooltip title="Tellen van tabs" side="top" align="left">
                  Een middel kan in meerdere tabs verschijnen als het voor sommige indicaties vergoed is en voor andere nog in behandeling. Daarom tellen de tab-badges op tot meer dan het totaal aantal unieke middelen.
                </InfoTooltip>
              </p>
            </>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleToggleVig}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors duration-150",
              alleenVig
                ? "border-vig-navy bg-vig-navy text-white"
                : "border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300 hover:text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800",
            )}
          >
            <span className={cn("inline-block h-1.5 w-1.5 rounded-full", alleenVig ? "bg-vig-orange" : "bg-zinc-300")} />
            Alleen VIG-leden
          </button>
          <InfoTooltip title="VIG-leden filter" side="top" align="right">
            Filtert op marktvergunninghouders die lid zijn van de Vereniging Innovatieve Geneesmiddelen (VIG). VIG vertegenwoordigt 27 beursgenoteerde farmaceutische bedrijven actief in Nederland.
            <br /><br />
            Wanneer dit filter <strong className="font-semibold text-zinc-600 dark:text-zinc-300">aan</strong> staat, worden alleen trajecten van VIG-leden getoond. Schakel het uit voor het volledige markttotaal.
          </InfoTooltip>
        </div>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {view === "tabel" ? (
          <motion.div
            key="tabel"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ height: { duration: 0.5, ease: [0.16, 1, 0.3, 1] }, opacity: { duration: 0.25, ease: "easeOut" } }}
            style={{ overflow: "hidden" }}
          >
            {/* Tabel */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-t border-zinc-100 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-800/40">
                    <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Bedrijf</th>
                    <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Middel</th>
                    <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Indicatiegebied</th>
                    <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      <div ref={statusRef} className="relative inline-block">
                        <button
                          type="button"
                          onClick={() => setStatusOpen((v) => !v)}
                          className={cn(
                            "flex items-center gap-1 transition-colors",
                            statusFilter !== "Alle" ? "text-vig-navy dark:text-zinc-100" : "hover:text-zinc-600 dark:hover:text-zinc-200",
                          )}
                        >
                          {statusFilter === "Alle" ? "Status" : statusFilter}
                          <ChevronDown className={cn("h-3 w-3 transition-transform duration-150", statusOpen && "rotate-180")} />
                        </button>
                        {statusOpen && (
                          <div className="absolute left-0 top-full z-50 mt-1.5 min-w-[160px] rounded-xl border border-zinc-200 bg-white py-1 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
                            {(["Alle", "Vergoed", "In behandeling", "Afgewezen"] as StatusFilter[]).map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => { setStatusFilter(opt); setStatusOpen(false); setToonAlle(false); }}
                                className={cn(
                                  "flex w-full items-center gap-2 px-3 py-1.5 text-left text-[11px] font-semibold transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/60",
                                  statusFilter === opt ? "text-vig-navy dark:text-zinc-100" : "text-zinc-500 dark:text-zinc-400",
                                )}
                              >
                                {opt !== "Alle" && (
                                  <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor:
                                    opt === "Vergoed" ? VIG_TA_HEX["Oncologie"] :
                                    opt === "In behandeling" ? VIG_TA_HEX["Neurologie"] :
                                    VIG_TA_HEX["Cardiologie"]
                                  }} />
                                )}
                                {opt}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </th>
                    <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Gem. wachttijd</th>
                    <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Jaar</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-50 dark:divide-zinc-800/60">
                  {(() => {
                    type GroepItem =
                      | { type: "indicatie"; groep: IndicatieGroep }
                      | { type: "lopend";    groep: LopendGroep    };
                    const items: GroepItem[] = [];
                    if (statusFilter === "Alle" || statusFilter === "Vergoed")
                      groepenVergoed.forEach((g) => items.push({ type: "indicatie", groep: g }));
                    if (statusFilter === "Alle" || statusFilter === "In behandeling")
                      groepenInBehandeling.forEach((g) => items.push({ type: "lopend", groep: g }));
                    if (statusFilter === "Alle" || statusFilter === "Afgewezen")
                      groepenAfgewezen.forEach((g) => items.push({ type: "indicatie", groep: g }));

                    const display = toonAlle ? items : items.slice(0, 5);
                    if (display.length === 0) return (
                      <tr><td colSpan={7} className="px-5 py-6 text-center text-sm text-zinc-400">Geen data beschikbaar voor dit filter.</td></tr>
                    );
                    return (
                      <>
                        {display.map((item) => {
                          const k = vergoedingGroepKey(item.groep.stofnaam, item.groep.merknaam, item.groep.marktvergunninghouders[0] ?? null);
                          return item.type === "indicatie" ? (
                            <IndicatieGroepRij key={k} groep={item.groep} expanded={expandedGroepen.has(k)} onToggle={() => toggleGroep(k)} isGemengd={afgewezenSleutels.has(k)} afgewezenIndicaties={afgewezenPerMiddel.get(k)} />
                          ) : (
                            <LopendGroepRij key={k} groep={item.groep} expanded={expandedGroepen.has(k)} onToggle={() => toggleGroep(k)} />
                          );
                        })}
                        {!toonAlle && items.length > 5 && (
                          <tr>
                            <td colSpan={7} className="px-5 py-2.5">
                              <button
                                type="button"
                                onClick={() => setToonAlle(true)}
                                className="text-xs font-semibold text-vig-navy hover:underline dark:text-zinc-300"
                              >
                                Toon alle resultaten →
                              </button>
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })()}
                </tbody>
              </table>
            </div>
          </motion.div>
        ) : view === "afgerond" ? (
          <motion.div
            key="afgerond"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="px-5 py-6"
          >
            {(() => {
              const nVergoed   = vergoedRows.length;
              const nAfgewezen = afgewezenRows.length;
              const [pctV, pctA]   = lr100([nVergoed, nAfgewezen]);
              const [pctMV, pctMA] = lr100([groepenVergoed.length, groepenAfgewezen.length]);

              const SEGMENTEN = [
                { label: "Vergoed",   count: nVergoed,   middelen: groepenVergoed.length,   pct: pctV, pctM: pctMV, hex: VIG_TA_HEX["Oncologie"]   },
                { label: "Afgewezen", count: nAfgewezen, middelen: groepenAfgewezen.length, pct: pctA, pctM: pctMA, hex: VIG_TA_HEX["Cardiologie"] },
              ];

              return (
                <>
                  <p className="mb-3 text-xs text-zinc-400">{nVergoed + nAfgewezen} indicaties totaal</p>
                  <div className="flex h-5 overflow-hidden rounded-full">
                    {SEGMENTEN.map((s) => (
                      <div key={s.label} className="h-full transition-all duration-500" style={{ width: `${s.pct}%`, backgroundColor: s.hex }} />
                    ))}
                  </div>
                  <div className="mt-5">
                    <div className="mb-2 flex justify-between">
                      <span />
                      <div className="flex gap-5">
                        <span className="w-28 text-center text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Middelen</span>
                        <span className="w-28 text-center text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Indicaties</span>
                      </div>
                    </div>
                    <ul className="space-y-3">
                      {SEGMENTEN.map((s) => (
                        <li key={s.label} className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.hex }} />
                            <span className="text-sm text-zinc-600 dark:text-zinc-300">{s.label}</span>
                          </div>
                          <div className="flex gap-5">
                            <span className="flex w-28 items-center justify-center gap-3 tabular-nums">
                              <span className="text-sm text-zinc-500 dark:text-zinc-400">{s.middelen}</span>
                              <span className="text-sm font-bold" style={{ color: s.hex }}>{Math.round(s.pctM)}%</span>
                            </span>
                            <span className="flex w-28 items-center justify-center gap-3 tabular-nums">
                              <span className="text-sm text-zinc-500 dark:text-zinc-400">{s.count}</span>
                              <span className="text-sm font-bold" style={{ color: s.hex }}>{Math.round(s.pct)}%</span>
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              );
            })()}
          </motion.div>
        ) : (
          <motion.div
            key="grafiek"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="px-5 py-6"
          >
            {/* Gestapelde balk op indicatieniveau */}
            {(() => {
              const nVergoed      = vergoedRows.length;
              const nInBehandeling = inBehandelingRows.length;
              const nAfgewezen    = afgewezenRows.length;
              const total = totaalIndicaties;
              const [pctV, pctIB, pctA] = lr100([nVergoed, nInBehandeling, nAfgewezen]);
              // Exclusieve middelen per categorie (consistent met KPI): vergoed > afgewezen > lopend
              const nMidVergoed       = groepenVergoed.length;
              const nMidAfgewezen     = groepenAfgewezen.length;
              const nMidInBehandeling = totaalMiddelen - nMidVergoed - nMidAfgewezen;
              const [pctMV, pctMIB, pctMA] = lr100([nMidVergoed, nMidInBehandeling, nMidAfgewezen]);
              const SEGMENTEN = [
                { label: "Vergoed",        count: nVergoed,       middelen: nMidVergoed,       pct: pctV,  pctM: pctMV,  hex: VIG_TA_HEX["Oncologie"]   },
                { label: "In behandeling", count: nInBehandeling, middelen: nMidInBehandeling, pct: pctIB, pctM: pctMIB, hex: VIG_TA_HEX["Neurologie"]  },
                { label: "Afgewezen",      count: nAfgewezen,     middelen: nMidAfgewezen,     pct: pctA,  pctM: pctMA,  hex: VIG_TA_HEX["Cardiologie"] },
              ];

              return (
                <>
                  <p className="mb-3 text-xs text-zinc-400">{total} indicaties totaal</p>
                  {/* Stacked bar */}
                  <div className="flex h-5 overflow-hidden rounded-full">
                    {SEGMENTEN.map((s) => (
                      <div
                        key={s.label}
                        className="h-full transition-all duration-500"
                        style={{ width: `${s.pct}%`, backgroundColor: s.hex }}
                      />
                    ))}
                  </div>
                  {/* Legend */}
                  <div className="mt-5">
                    <div className="mb-2 flex justify-between">
                      <span />
                      <div className="flex gap-5">
                        <span className="w-28 text-center text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Middelen</span>
                        <span className="w-28 text-center text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Indicaties</span>
                      </div>
                    </div>
                    <ul className="space-y-3">
                      {SEGMENTEN.map((s) => (
                        <li key={s.label} className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.hex }} />
                            <span className="text-sm text-zinc-600 dark:text-zinc-300">{s.label}</span>
                          </div>
                          <div className="flex gap-5">
                            <span className="flex w-28 items-center justify-center gap-3 tabular-nums">
                              <span className="text-sm text-zinc-500 dark:text-zinc-400">{s.middelen}</span>
                              <span className="text-sm font-bold" style={{ color: s.hex }}>{Math.round(s.pctM)}%</span>
                            </span>
                            <span className="flex w-28 items-center justify-center gap-3 tabular-nums">
                              <span className="text-sm text-zinc-500 dark:text-zinc-400">{s.count}</span>
                              <span className="text-sm font-bold" style={{ color: s.hex }}>{Math.round(s.pct)}%</span>
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              );
            })()}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative flex items-center justify-center border-t border-zinc-100 px-5 py-2.5 dark:border-zinc-800">
        <Link href="/doorlooptijden" className="absolute left-5 flex items-center gap-1 text-xs font-semibold text-vig-navy hover:underline dark:text-zinc-300">
          Bekijk alle vergoedingstrajecten <ArrowRight className="h-3 w-3" />
        </Link>
        {/* View dots — zelfde patroon als Geografische verdeling */}
        <div className="flex items-center gap-1.5">
          {(["tabel", "grafiek", "afgerond"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-label={v === "tabel" ? "Tabelweergave" : v === "grafiek" ? "Alle vergoedingstrajecten" : "Afgeronde vergoedingstrajecten"}
              onClick={() => setView(v)}
              className="rounded-full transition-all duration-200"
              style={{
                width:           view === v ? 8 : 6,
                height:          view === v ? 8 : 6,
                backgroundColor: view === v ? "#000d2e" : "#d4d4d8",
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface DomeinContentProps {
  domein: string;
  slug: string;
  middelen: HorizonscanMiddel[];
  studies: Trial[];
  studiesTotal: number;
  studiesAnalytics: import("@/lib/domein").StudieAnalytics[];
  indicaties: IndicatieRow[];
  lopend: LopendRow[];
  doorlooptijdenStats: DoorlooptijdenStats | null;
  efpiaEntry: EfpiaWaitEntry | null;
}

// ── Main component ────────────────────────────────────────────────────────────

export function DomeinContent({
  domein, slug, middelen, studies, studiesTotal, studiesAnalytics, indicaties, lopend, doorlooptijdenStats, efpiaEntry,
}: DomeinContentProps) {
  const domeinKleur = VIG_TA_HEX[domein] ?? "#BEBEBE";

  // ── VIG-filter (gedeeld tussen ratio + vergoedingssectie) ─────────────────
  const [alleenVig, setAlleenVig] = useState(true);

  // ── Toegankelijkheidsratio — twee metrics op middelniveau ────────────────
  // Middel-sleutel: stofnaam + merknaam (co-marketing = zelfde middel)
  const mkSleutel = (stofnaam: string, merknaam: string | null) =>
    `${stofnaam.toLowerCase()}::${(normaliseerMerknaam(merknaam) ?? "").toLowerCase()}`;

  const filteredInd    = alleenVig ? indicaties.filter((i) => isVigLid(i.marktvergunninghouder)) : indicaties;
  const filteredLopend = alleenVig ? lopend.filter((l)     => isVigLid(l.marktvergunninghouder)) : lopend;

  // Eén map voor beide metrics: vergoed/afgewezen uit indicaties, lopend uit lopend-tabel
  const middelMap = new Map<string, { vergoed: boolean; afgewezen: boolean; lopend: boolean }>();
  for (const row of filteredInd) {
    const key = mkSleutel(row.stofnaam, row.merknaam);
    if (!middelMap.has(key)) middelMap.set(key, { vergoed: false, afgewezen: false, lopend: false });
    const m = middelMap.get(key)!;
    const s = (row.vergoeding_status ?? "").toLowerCase();
    if (s.includes("vergoed"))   m.vergoed   = true;
    if (s.includes("afgewezen")) m.afgewezen = true;
  }
  for (const row of filteredLopend) {
    const key = mkSleutel(row.stofnaam, row.merknaam);
    if (!middelMap.has(key)) middelMap.set(key, { vergoed: false, afgewezen: false, lopend: false });
    middelMap.get(key)!.lopend = true;
  }

  // Cijfer 1: afgeronde trajecten (vergoed / (vergoed + afgewezen))
  const c1Vergoed    = [...middelMap.values()].filter((m) => m.vergoed).length;
  const c1Definitief = [...middelMap.values()].filter((m) => m.vergoed || m.afgewezen).length;
  const cijfer1 = c1Definitief > 0 ? Math.round((c1Vergoed / c1Definitief) * 100) : null;

  // Cijfer 2: alle trajecten — teller identiek, noemer incl. lopende middelen
  const c2Totaal = [...middelMap.values()].filter((m) => m.vergoed || m.afgewezen || m.lopend).length;
  const cijfer2  = c2Totaal > 0 ? Math.round((c1Vergoed / c2Totaal) * 100) : null;

  const filteredMiddelen    = alleenVig ? middelen.filter((m) => !!getVigCompany(m.fabrikant ?? "")) : middelen;
  const groepen             = groeperOpStofnaam(filteredMiddelen);
  const groepenToekomst     = groepen.filter((g) => !g.heeftGeregistreerd && (g.vroegsteJaar == null || g.vroegsteJaar >= HUIDIG_JAAR));

  // Stat box #1: alleen toekomstige pipeline (>= huidig jaar of onbekend)
  const nUniekeStoffen      = groepenToekomst.length;
  const nTotaal             = groepenToekomst.reduce((s, g) => s + g.indicaties.length, 0);
  const nNieuwMiddelen       = groepenToekomst.filter((g) => g.categorie === "Nieuw").length;
  const nUitbreidingMiddelen = groepenToekomst.filter((g) => g.categorie === "Uitbreiding").length;
  const nGemengdMiddelen     = groepenToekomst.filter((g) => g.categorie === "Gemengd").length;
  const nBiosimilarMiddelen  = groepenToekomst.filter((g) => g.categorie === "Biosimilar").length;
  const nGeneriekMiddelen    = groepenToekomst.filter((g) => g.categorie === "Generiek").length;

  const nWees          = groepen.filter((g) => g.weesgeneesmiddel).length;
  const nAtmp          = groepen.filter((g) => g.atmp).length;
  const nStudies       = studiesTotal;
  const nVergoeding    = indicaties.length + lopend.length;

  // VIG companies
  const vigInDomain = new Map<string, { company: Company; count: number }>();
  for (const m of middelen) {
    const vigCo = getVigCompany(m.fabrikant);
    if (vigCo) {
      const existing = vigInDomain.get(vigCo.shortName);
      if (existing) existing.count++;
      else vigInDomain.set(vigCo.shortName, { company: vigCo, count: 1 });
    }
  }
  const vigList          = [...vigInDomain.values()].sort((a, b) => b.count - a.count);
  const totalFabrikanten = new Set(middelen.map((m) => m.fabrikant).filter(Boolean)).size;
  const vigPct           = middelen.length > 0 ? Math.round((vigList.reduce((s, v) => s + v.count, 0) / middelen.length) * 100) : 0;

  return (
    <div className="pb-20">

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <section className="pb-8 pt-12 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-400 dark:text-zinc-500">
          Therapeutisch domein · Horizonscan
        </p>
        <h1
          className="font-display mx-auto mt-3 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl"
          style={{ color: domeinKleur }}
        >
          {domein}
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-zinc-500 dark:text-zinc-400">
          {groepen.length} stoffen · {nStudies} NL studies · {nVergoeding} vergoedingstrajecten
          {(nWees > 0 || nAtmp > 0) && (
            <span className="ml-2 inline-flex gap-1">
              {nWees > 0 && (
                <span className="inline-block rounded-full bg-purple-50 px-2 py-px text-[10px] font-semibold text-purple-700">{nWees} wees</span>
              )}
              {nAtmp > 0 && (
                <span className="inline-block rounded-full bg-indigo-50 px-2 py-px text-[10px] font-semibold text-indigo-700">{nAtmp} ATMP</span>
              )}
            </span>
          )}
        </p>
      </section>

      {/* ── Domein chips nav ─────────────────────────────────────────────── */}
      <DomeinChipsNav currentSlug={slug} />

      {/* ── KPI's + pipeline stat — 3-kolom grid boven pipeline tabel ──── */}
      <div className="mt-5 grid grid-cols-3 gap-3">
        {/* Cijfer 1 — afgeronde trajecten */}
        <div
          className="rounded-2xl border p-5 text-center shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none"
          style={{ backgroundColor: `${domeinKleur}14`, borderColor: `${domeinKleur}38` }}
        >
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Vergoeding</p>
          <p className="mt-2 font-display text-4xl font-semibold tabular-nums tracking-tight text-vig-navy dark:text-zinc-100">
            {cijfer1 != null ? `${cijfer1}%` : "—"}
          </p>
          <p className="mt-2 flex items-center justify-center gap-1 text-sm text-zinc-500 dark:text-zinc-400">
            Afgeronde trajecten
            <InfoTooltip title="Cijfer 1 — Afgeronde trajecten" side="top" align="center">
              Op basis van middelen waarvoor het vergoedingstraject is afgerond — vergoed of afgewezen.
            </InfoTooltip>
          </p>
          <p className="mt-1 text-xs text-zinc-400">{c1Vergoed} van {c1Definitief} middelen vergoed</p>
        </div>

        {/* Cijfer 2 — alle trajecten */}
        <div
          className="rounded-2xl border p-5 text-center shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none"
          style={{ backgroundColor: `${domeinKleur}14`, borderColor: `${domeinKleur}38` }}
        >
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Vergoeding</p>
          <p className="mt-2 font-display text-4xl font-semibold tabular-nums tracking-tight text-vig-navy dark:text-zinc-100">
            {cijfer2 != null ? `${cijfer2}%` : "—"}
          </p>
          <p className="mt-2 flex items-center justify-center gap-1 text-sm text-zinc-500 dark:text-zinc-400">
            Alle trajecten
            <InfoTooltip title="Cijfer 2 — Alle trajecten" side="top" align="center">
              Op basis van alle middelen met een vergoedingstraject — inclusief middelen die nog in behandeling zijn bij ZIN of VWS.
            </InfoTooltip>
          </p>
          <p className="mt-1 text-xs text-zinc-400">{c1Vergoed} van {c2Totaal} middelen vergoed</p>
        </div>

        {/* Pipeline stat */}
        <div
          className="rounded-2xl border p-5 text-center shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none"
          style={{ backgroundColor: `${domeinKleur}14`, borderColor: `${domeinKleur}38` }}
        >
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Pipeline</p>
          <p className="mt-2 font-display text-4xl font-semibold tabular-nums tracking-tight text-vig-navy dark:text-zinc-100">
            <span className="inline-flex items-center gap-1.5">
              {nUniekeStoffen}
              <InfoTooltip title="Hoe wordt dit geteld?" side="top" align="center">
                Een middel wordt geteld als unieke combinatie van werkzame stof en fabrikant. Dezelfde werkzame stof van verschillende fabrikanten (bijvoorbeeld een originator en een biosimilar) telt als twee aparte middelen — conform de Zorginstituut-methode.
                <br /><br />
                Toekomstige middelen zijn middelen die nog niet op de Nederlandse markt zijn én waarvan de vroegste verwachte EMA-registratie in {HUIDIG_JAAR} of later valt.
                <br /><br />
                <em className="text-zinc-400">Bron: Horizonscan Geneesmiddelen, ZIN · juni 2026</em>
              </InfoTooltip>
            </span>
          </p>
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            middelen (
            <span className="inline-flex items-center gap-0.5">
              {nTotaal} indicaties
              <InfoTooltip title="Middelen en indicaties" side="top" align="center">
                Geteld op niveau van werkzame stof + fabrikant. Eén middel kan meerdere indicaties hebben in de pipeline — die staan tussen haakjes als context.
              </InfoTooltip>
            </span>
            ) verwacht vanaf {HUIDIG_JAAR}
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            {nNieuwMiddelen} nieuw · {nUitbreidingMiddelen} uitbr.
            {nGemengdMiddelen > 0 && (
              <> ·{" "}
                <span className="inline-flex items-center gap-0.5">
                  {nGemengdMiddelen} gemengd
                  <InfoTooltip title="Gemengd" side="top" align="center">
                    Middelen die zowel een nieuwe indicatie als een indicatie-uitbreiding hebben in de pipeline — bijvoorbeeld een uitbreiding naar een tweede type kanker terwijl het middel voor een eerste type al wordt geregistreerd.
                  </InfoTooltip>
                </span>
              </>
            )}
            {nBiosimilarMiddelen > 0 && (
              <> ·{" "}
                <span className="inline-flex items-center gap-0.5">
                  {nBiosimilarMiddelen} biosimilar
                  <InfoTooltip title="Biosimilar" side="top" align="center">
                    Biosimilars zijn vrijwel identieke versies van biologische middelen waarvan het patent is verlopen. Ze worden geleverd door andere fabrikanten dan de originator en hebben een eigen vergoedingstraject. De originator van hetzelfde middel wordt apart geteld.
                  </InfoTooltip>
                </span>
              </>
            )}
            {nGeneriekMiddelen > 0 && (
              <> ·{" "}
                <span className="inline-flex items-center gap-0.5">
                  {nGeneriekMiddelen} generiek
                  <InfoTooltip title="Generiek" side="top" align="center">
                    Generieke middelen zijn versies van een werkzame stof waarvan het patent is verlopen, geleverd door andere fabrikanten dan de originator. De originator van hetzelfde middel wordt apart geteld.
                  </InfoTooltip>
                </span>
              </>
            )}
          </p>
        </div>
      </div>

      {/* ── Pipeline jaar clusters ───────────────────────────────────────── */}
      {filteredMiddelen.length > 0 && (
        <PipelineJaarClusters
          middelen={filteredMiddelen}
          domeinKleur={domeinKleur}
          alleenVig={alleenVig}
          onToggleVig={() => setAlleenVig((v) => !v)}
        />
      )}

      {/* ── Studies in Nederland ─────────────────────────────────────────── */}
      <StudiesDashboard
        analytics={studiesAnalytics}
        domein={domein}
        domeinKleur={domeinKleur}
      />

      {/* ── Vergoedingstrajecten met tabs ────────────────────────────────── */}
      <VergoedingSection
        indicaties={indicaties}
        lopend={lopend}
        kleur={domeinKleur}
        alleenVig={alleenVig}
        onToggleVig={() => setAlleenVig((v) => !v)}
      />

      {/* ── EU benchmark ─────────────────────────────────────────────────── */}
      {efpiaEntry && (
        <div className="mt-4 rounded-2xl border bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">
          <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">Doorlooptijd benchmark</p>
          <p className="mt-0.5 text-sm font-semibold text-vig-navy dark:text-zinc-100">EFPIA Patient W.A.I.T. vergelijking</p>
          <div className="mt-3 flex items-end gap-8">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Nederland</p>
              <p className="mt-0.5 font-display text-3xl font-bold tabular-nums" style={{ color: domeinKleur }}>
                {efpiaEntry.nl_dagen}
              </p>
              <p className="text-xs text-zinc-400">dagen gemiddeld</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">EU gemiddeld</p>
              <p className="mt-0.5 font-display text-3xl font-bold tabular-nums text-zinc-400">
                {efpiaEntry.eu_dagen}
              </p>
              <p className="text-xs text-zinc-400">dagen gemiddeld</p>
            </div>
          </div>
          <p className="mt-3 text-sm font-medium text-zinc-600 dark:text-zinc-300">
            NL positie{" "}
            <span className="font-bold text-vig-navy dark:text-zinc-100">{efpiaEntry.nl_positie}</span>
            {" "}van{" "}
            <span className="font-bold">{efpiaEntry.totaal_landen}</span> EU-landen
          </p>
          <p className="mt-1 text-[10px] text-zinc-400">Bron: EFPIA Patient W.A.I.T. Indicator 2024</p>
        </div>
      )}

      {/* ── VIG-leden ────────────────────────────────────────────────────── */}
      {vigList.length > 0 && (
        <div className="mt-4 rounded-2xl border bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">
          <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">VIG-leden actief in dit domein</p>
          <p className="mt-0.5 text-sm font-semibold text-vig-navy dark:text-zinc-100">
            {vigList.length} van {totalFabrikanten} fabrikanten is VIG-lid ·{" "}
            <span className="font-normal text-zinc-500">{vigPct}% van de pipeline</span>
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
            {vigList.slice(0, 5).map(({ company, count }) => (
              <Link
                key={company.shortName}
                href={`/company/${company.slug}`}
                className="flex flex-col items-center gap-1.5 rounded-xl border border-zinc-100 bg-zinc-50 p-3 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-800/40"
              >
                <CompanyMonogram company={company} size="md" />
                <div className="text-center">
                  <p className="text-xs font-semibold text-vig-navy dark:text-zinc-100">{company.shortName}</p>
                  <p className="text-[10px] text-zinc-400">{count} {count === 1 ? "middel" : "middelen"}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* ── Bronvermelding ───────────────────────────────────────────────── */}
      <p className="mt-6 text-center text-xs text-zinc-400 dark:text-zinc-500">
        Bron: Horizonscan Geneesmiddelen (ZIN) · ClinicalTrials.gov · Doorlooptijden VIG · Verversing wekelijks
      </p>
    </div>
  );
}
