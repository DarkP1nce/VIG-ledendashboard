"use client";

import { useState, useMemo, Fragment, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import { X, ChevronUp, ChevronDown, ChevronRight, ExternalLink, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { AnimatedStat } from "@/components/animated-stat";
import { getMvhCanonicalName, getMvhSlug, normaliseerMerknaam } from "@/lib/doorlooptijden-normalisatie";
import { isVigLid } from "@/lib/vig-leden";
import { CompanyMonogram } from "@/components/company-monogram";
import { getCompanyBySlug } from "@/data/companies";
import type { TrendRow, LopendRow, IndicatieRow } from "@/lib/doorlooptijden-types";
import { PanelTrigger } from "@/components/global-search/panel-trigger";
import { InfoTooltip } from "@/components/ui/info-tooltip";

// ── Kleuren ────────────────────────────────────────────────────────────────────
const C_NAVY   = "#000d2e";
const C_ORANGE = "#ff6f32";
const C_RED    = "#ef4444";

const FASE_KLEUREN = {
  fase1: "#C5BA7A",
  fase2: "#E8683C",
  fase3: "#9BC2D2",
};

// ── Groeperingssleutel (identiek aan vergoedingGroepKey in domain-content.tsx) ──
// stofnaam + genormaliseerde merknaam; fallback op stofnaam + MVH bij null merknaam.
function dtGroepKey(stofnaam: string, merknaam: string | null, mvh: string | null): string {
  const s = stofnaam.toLowerCase();
  const m = normaliseerMerknaam(merknaam);
  return m ? `${s}::${m}` : `${s}::mvh:${mvh ?? ""}`;
}

// ── Hulpfuncties ───────────────────────────────────────────────────────────────
function fmt(n: number | null | undefined): string {
  if (n == null) return "—";
  return n.toLocaleString("nl-NL");
}

// ── Fasen per jaar uit indicaties (voor categorie-split) ──────────────────────
function aggregeerFasenUitIndicaties(rijen: IndicatieRow[]): { jaar: number; fase1: number | null; fase2: number | null; fase3: number | null }[] {
  const byJaar: Record<number, {
    fase1: number; fase1_n: number;
    fase2: number; fase2_n: number;
    fase3: number; fase3_n: number;
  }> = {};
  for (const r of rijen) {
    if (!r.besluit_jaar) continue;
    if (!byJaar[r.besluit_jaar]) byJaar[r.besluit_jaar] = { fase1: 0, fase1_n: 0, fase2: 0, fase2_n: 0, fase3: 0, fase3_n: 0 };
    const e = byJaar[r.besluit_jaar];
    if (r.doorlooptijd_indiening_dagen != null)      { e.fase1 += r.doorlooptijd_indiening_dagen;      e.fase1_n++; }
    if (r.doorlooptijd_beoordeling_dagen != null)    { e.fase2 += r.doorlooptijd_beoordeling_dagen;    e.fase2_n++; }
    if (r.doorlooptijd_onderhandeling_dagen != null) { e.fase3 += r.doorlooptijd_onderhandeling_dagen; e.fase3_n++; }
  }
  return Object.entries(byJaar)
    .map(([jaar, e]) => ({
      jaar: parseInt(jaar),
      fase1: e.fase1_n > 0 ? Math.round(e.fase1 / e.fase1_n) : null,
      fase2: e.fase2_n > 0 ? Math.round(e.fase2 / e.fase2_n) : null,
      fase3: e.fase3_n > 0 ? Math.round(e.fase3 / e.fase3_n) : null,
    }))
    .sort((a, b) => a.jaar - b.jaar);
}

// ── Wachttijd per jaar uit indicaties (voor categorie-split) ──────────────────
function aggregeerWachttijdUitIndicaties(rijen: IndicatieRow[]): { jaar: number; wachttijd: number | null }[] {
  const byJaar: Record<number, { sum: number; n: number }> = {};
  for (const r of rijen) {
    if (!r.besluit_jaar || r.wachttijd_vig_dagen == null) continue;
    if (!byJaar[r.besluit_jaar]) byJaar[r.besluit_jaar] = { sum: 0, n: 0 };
    byJaar[r.besluit_jaar].sum += r.wachttijd_vig_dagen;
    byJaar[r.besluit_jaar].n++;
  }
  return Object.entries(byJaar)
    .map(([jaar, e]) => ({ jaar: parseInt(jaar), wachttijd: Math.round(e.sum / e.n) }))
    .sort((a, b) => a.jaar - b.jaar);
}

// ── Aggregatie trends → chartdata ──────────────────────────────────────────────
type ChartPoint = {
  jaar: number;
  afwijzingsratio: number | null;
  wachttijd: number | null;
  fase1: number | null;
  fase2: number | null;
  fase3: number | null;
  aantal: number;
};

function aggregeer(rows: TrendRow[]): ChartPoint[] {
  const byJaar: Record<number, {
    total: number; afgewezen: number;
    wachttijd: number; wachttijd_n: number;
    fase1: number; fase1_n: number;
    fase2: number; fase2_n: number;
    fase3: number; fase3_n: number;
  }> = {};

  for (const r of rows) {
    if (!byJaar[r.besluit_jaar]) {
      byJaar[r.besluit_jaar] = {
        total: 0, afgewezen: 0,
        wachttijd: 0, wachttijd_n: 0,
        fase1: 0, fase1_n: 0,
        fase2: 0, fase2_n: 0,
        fase3: 0, fase3_n: 0,
      };
    }
    const e = byJaar[r.besluit_jaar];
    e.total += r.aantal_besluiten;
    e.afgewezen += r.afgewezen_count ?? 0;
    if (r.gem_wachttijd_vig_dagen != null) {
      e.wachttijd += r.gem_wachttijd_vig_dagen * r.aantal_besluiten;
      e.wachttijd_n += r.aantal_besluiten;
    }
    if (r.gem_fase1_indiening_dagen != null) {
      e.fase1 += r.gem_fase1_indiening_dagen * r.aantal_besluiten;
      e.fase1_n += r.aantal_besluiten;
    }
    if (r.gem_fase2_beoordeling_dagen != null) {
      e.fase2 += r.gem_fase2_beoordeling_dagen * r.aantal_besluiten;
      e.fase2_n += r.aantal_besluiten;
    }
    if (r.gem_fase3_onderhandeling_dagen != null) {
      e.fase3 += r.gem_fase3_onderhandeling_dagen * r.aantal_besluiten;
      e.fase3_n += r.aantal_besluiten;
    }
  }

  return Object.entries(byJaar)
    .map(([jaar, e]) => ({
      jaar: parseInt(jaar),
      afwijzingsratio: e.total > 0 ? Math.round((e.afgewezen / e.total) * 1000) / 10 : null,
      wachttijd: e.wachttijd_n > 0 ? Math.round(e.wachttijd / e.wachttijd_n) : null,
      fase1: e.fase1_n > 0 ? Math.round(e.fase1 / e.fase1_n) : null,
      fase2: e.fase2_n > 0 ? Math.round(e.fase2 / e.fase2_n) : null,
      fase3: e.fase3_n > 0 ? Math.round(e.fase3 / e.fase3_n) : null,
      aantal: e.total,
    }))
    .sort((a, b) => a.jaar - b.jaar);
}

// ── Status badge ───────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string | null }) {
  if (!status) return <span className="text-zinc-400">—</span>;
  const styles: Record<string, string> = {
    Vergoed:         "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
    Afgewezen:       "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
    "In behandeling":"bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",
  };
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${styles[status] ?? "bg-zinc-100 text-zinc-600"}`}>
      {status}
    </span>
  );
}

// ── Status summary (meerdere indicaties per middel) ───────────────────────────
function StatusSummary({
  vergoed, afgewezen, inBehandeling,
}: {
  vergoed: number; afgewezen: number; inBehandeling: number;
}) {
  const total = vergoed + afgewezen + inBehandeling;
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
      {inBehandeling > 0 && (
        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
          {inBehandeling}× lopend
        </span>
      )}
    </div>
  );
}

// ── Fase filter mapping ────────────────────────────────────────────────────────
const FASE_TO_STATUS: Record<string, string> = {
  "Fase 1": "In sluis — wacht op indiening dossier",
  "Fase 2": "In beoordeling bij ZIN",
  "Fase 3": "Wacht op VWS besluit",
};

// ── Fase indicator (3-staps pipeline) ─────────────────────────────────────────
const FASE_STEP: Record<string, number> = {
  "In sluis — wacht op indiening dossier": 1,
  "In beoordeling bij ZIN":                2,
  "Wacht op VWS besluit":                  3,
};
const FASE_LABELS = ["Fase 1", "Fase 2", "Fase 3"];

function FaseIndicator({ statussen }: { statussen: string[] }) {
  const steps = statussen.map((s) => FASE_STEP[s] ?? 0).filter(Boolean);
  const maxStep = steps.length > 0 ? Math.max(...steps) : 0;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1">
        {[1, 2, 3].map((step, i) => {
          const isCurrent = step === maxStep;
          const isPast    = step < maxStep;
          return (
            <Fragment key={step}>
              <div className={cn(
                "h-2 w-2 rounded-full transition-colors",
                isCurrent ? "bg-vig-orange ring-2 ring-vig-orange/20" :
                isPast    ? "bg-vig-orange/30" :
                            "bg-zinc-200 dark:bg-zinc-700",
              )} />
              {i < 2 && (
                <div className={cn(
                  "h-px w-3",
                  isPast || isCurrent ? "bg-vig-orange/25" : "bg-zinc-200 dark:bg-zinc-700",
                )} />
              )}
            </Fragment>
          );
        })}
      </div>
      {maxStep > 0 && (
        <span className="text-[10px] leading-none text-zinc-400">
          {FASE_LABELS[maxStep - 1]}
        </span>
      )}
    </div>
  );
}

// ── Bedrijfslogo voor MVH ──────────────────────────────────────────────────────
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

// ── KPI Kaart ──────────────────────────────────────────────────────────────────
function KpiKaart({
  value, suffix = "", prefix = "", decimals = 0, label, sublabel, highlight, tooltip,
}: {
  value: number; suffix?: string; prefix?: string; decimals?: number;
  label: string; sublabel?: string; highlight?: "orange" | "red";
  tooltip?: React.ReactNode;
}) {
  return (
    <div className={cn(
      "rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none",
      highlight === "red"
        ? "border-rose-100 bg-rose-50/40 dark:border-rose-900/30 dark:bg-rose-950/20"
        : highlight === "orange"
        ? "border-vig-orange/20 bg-orange-50/40 dark:border-vig-orange/20 dark:bg-vig-orange/5"
        : "border-zinc-100 bg-white/20 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]",
    )}>
      <AnimatedStat
        value={value}
        suffix={suffix}
        prefix={prefix}
        decimals={decimals}
        label={label}
        sublabel={sublabel}
        tooltip={tooltip}
        valueClassName={cn(
          "font-display text-2xl font-bold tabular-nums tracking-tight sm:text-3xl",
          highlight === "red" ? "text-rose-600 dark:text-rose-400"
            : highlight === "orange" ? "text-vig-orange"
            : "text-vig-navy dark:text-zinc-50",
        )}
      />
    </div>
  );
}


// ── Tooltip stijl ──────────────────────────────────────────────────────────────
const tooltipStyle = {
  backgroundColor: "#fff",
  border: "1px solid #e4e4e7",
  borderRadius: "10px",
  fontSize: "12px",
  padding: "8px 12px",
  boxShadow: "0 2px 12px rgba(0,13,46,0.08)",
};

// ── Props ──────────────────────────────────────────────────────────────────────
interface Props {
  trends: TrendRow[];
  lopend: LopendRow[];
  indicaties: IndicatieRow[];
  kpis: {
    avgWachttijd: number;
    afgewezen2024_2025: number;
    aantalLopend: number;
    aantalLopendMiddelen: number;
    bovenBenchmark: number;
  };
  maxJaar: number;
  peildatum: string;
}

export function DoorlooptijdenCharts({
  trends, lopend, indicaties, kpis, maxJaar, peildatum,
}: Props) {
  const router = useRouter();

  // ── Chart filter ─────────────────────────────────────────────────────────
  const indicatiegebieden = useMemo(() => {
    const set = new Set(trends.map((r) => r.indicatiegebied).filter(Boolean));
    return Array.from(set).sort();
  }, [trends]);

  const [chartFilter, setChartFilter] = useState("Alle");
  const [activeFasen, setActiveFasen] = useState<Set<"fase1" | "fase2" | "fase3">>(new Set(["fase1", "fase2", "fase3"]));

  const chartData = useMemo(() => {
    const filtered =
      chartFilter === "Alle"
        ? trends
        : trends.filter((r) => r.indicatiegebied === chartFilter);
    return aggregeer(filtered);
  }, [trends, chartFilter]);

  const [wachttijdViewIdx, setWachttijdViewIdx] = useState(0);

  const wachttijdDataIntramuraal = useMemo(() =>
    aggregeerWachttijdUitIndicaties(
      indicaties.filter((r) => r.vergoeding_status !== "In behandeling" && r.categorie !== "GVS"),
    ),
    [indicaties],
  );
  const wachttijdDataGVS = useMemo(() =>
    aggregeerWachttijdUitIndicaties(
      indicaties.filter((r) => r.vergoeding_status !== "In behandeling" && r.categorie === "GVS"),
    ),
    [indicaties],
  );

  const WACHTTIJD_VIEWS = [
    { label: "Alle trajecten",       sublabel: "gecombineerd",       data: chartData,                showBenchmark: true  },
    { label: "Intramuraal (sluis)",  sublabel: "EU-vergunning → Staatscourant", data: wachttijdDataIntramuraal, showBenchmark: true  },
    { label: "GVS",                  sublabel: "EU-vergunning → Staatscourant", data: wachttijdDataGVS,         showBenchmark: false },
  ] as const;

  const [fasenViewIdx, setFasenViewIdx] = useState(0);

  const fasenDataIntramuraal = useMemo(() =>
    aggregeerFasenUitIndicaties(
      indicaties.filter((r) => r.vergoeding_status !== "In behandeling" && r.categorie !== "GVS"),
    ),
    [indicaties],
  );
  const fasenDataGVS = useMemo(() =>
    aggregeerFasenUitIndicaties(
      indicaties.filter((r) => r.vergoeding_status !== "In behandeling" && r.categorie === "GVS"),
    ),
    [indicaties],
  );

  const FASEN_VIEWS = [
    { label: "Alle trajecten",      sublabel: "gecombineerd",                data: chartData           },
    { label: "Intramuraal (sluis)", sublabel: "EU-vergunning → Staatscourant", data: fasenDataIntramuraal },
    { label: "GVS",                 sublabel: "EU-vergunning → Staatscourant", data: fasenDataGVS         },
  ] as const;

  // ── Lopend tabel ─────────────────────────────────────────────────────────
  type LopendSortKey = "wachttijd" | "status" | "indicatiegebied" | "bedrijf" | "middel";

  const [lopendSortKey, setLopendSortKey] = useState<LopendSortKey>("wachttijd");
  const [lopendSortDir, setLopendSortDir] = useState<"asc" | "desc">("desc");
  const [lopendFilterBedrijf, setLopendFilterBedrijf]     = useState("Alle");
  const [lopendFilterFase, setLopendFilterFase]           = useState("Alle");
  const [lopendFilterGebied, setLopendFilterGebied]       = useState("Alle");
  const [lopendFilterBenchmark, setLopendFilterBenchmark] = useState(false);
  const [lopendFilterVIG, setLopendFilterVIG]             = useState(true);
  const [lopendZichtbaar, setLopendZichtbaar]             = useState(8);
  const [lopendZoekterm, setLopendZoekterm]               = useState("");
  const [lopendExpanded, setLopendExpanded]               = useState<Set<string>>(new Set());
  const [lopendCategorie, setLopendCategorie]             = useState<"Intramuraal" | "GVS">("Intramuraal");

  const FASE_LABELS_OPTIONS = ["Fase 1", "Fase 2", "Fase 3"] as const;

  const lopendBedrijfOpties = useMemo(() => {
    const s = new Set<string>();
    lopend.forEach((r) => {
      if (!r.marktvergunninghouder) return;
      if (lopendCategorie === "GVS" ? r.categorie !== "GVS" : r.categorie === "GVS") return;
      if (lopendFilterVIG && !isVigLid(r.marktvergunninghouder)) return;
      s.add(getMvhCanonicalName(r.marktvergunninghouder));
    });
    return Array.from(s).sort();
  }, [lopend, lopendCategorie, lopendFilterVIG]);

  const lopendGebiedOpties = useMemo(() => {
    const s = new Set(lopend.filter((r) => lopendCategorie === "GVS" ? r.categorie === "GVS" : r.categorie !== "GVS").map((r) => r.indicatiegebied).filter(Boolean));
    return Array.from(s).sort() as string[];
  }, [lopend, lopendCategorie]);

  const lopendIntraCount = useMemo(() =>
    new Set(lopend.filter((r) => r.categorie !== "GVS" && (!lopendFilterVIG || isVigLid(r.marktvergunninghouder))).map((r) => dtGroepKey(r.stofnaam, r.merknaam, r.marktvergunninghouder))).size,
    [lopend, lopendFilterVIG],
  );
  const lopendGVSCount = useMemo(() =>
    new Set(lopend.filter((r) => r.categorie === "GVS" && (!lopendFilterVIG || isVigLid(r.marktvergunninghouder))).map((r) => dtGroepKey(r.stofnaam, r.merknaam, r.marktvergunninghouder))).size,
    [lopend, lopendFilterVIG],
  );

  type LopendGroep = {
    stofnaam: string;
    merknaam: string | null;
    mvhDisplay: string;
    mvhSlug: string | null;
    indicatiegebieden: string[];
    statussen: string[];
    maxWachttijd: number | null;
    bovenBenchmark: boolean;
    benchmark: number | null;
    maxVerschil: number | null;
    rijen: LopendRow[];
  };

  const groepenLopend = useMemo<LopendGroep[]>(() => {
    const filtered = lopend.filter((r) => {
      if (lopendCategorie === "GVS" ? r.categorie !== "GVS" : r.categorie === "GVS") return false;
      if (lopendFilterBedrijf !== "Alle" && getMvhCanonicalName(r.marktvergunninghouder ?? "") !== lopendFilterBedrijf) return false;
      if (lopendFilterFase    !== "Alle" && r.huidige_status !== FASE_TO_STATUS[lopendFilterFase]) return false;
      if (lopendFilterGebied  !== "Alle" && r.indicatiegebied !== lopendFilterGebied) return false;
      return true;
    });

    const map = new Map<string, LopendGroep>();
    for (const r of filtered) {
      const key = dtGroepKey(r.stofnaam, r.merknaam, r.marktvergunninghouder);
      const mvhRaw = r.marktvergunninghouder ?? "";
      if (!map.has(key)) {
        map.set(key, {
          stofnaam: r.stofnaam,
          merknaam: normaliseerMerknaam(r.merknaam),
          mvhDisplay: getMvhCanonicalName(mvhRaw),
          mvhSlug: getMvhSlug(mvhRaw) ?? null,
          indicatiegebieden: [],
          statussen: [],
          maxWachttijd: null,
          bovenBenchmark: false,
          benchmark: r.benchmark_indicatiegebied_dagen,
          maxVerschil: null,
          rijen: [],
        });
      }
      const g = map.get(key)!;
      // Bij co-marketing: gebruik eerste VIG-slug die gevonden wordt (voor VIG-filter + logo)
      if (!g.mvhSlug) { const s = getMvhSlug(mvhRaw) ?? null; if (s) g.mvhSlug = s; };
      if (r.indicatiegebied && !g.indicatiegebieden.includes(r.indicatiegebied))
        g.indicatiegebieden.push(r.indicatiegebied);
      if (r.huidige_status && !g.statussen.includes(r.huidige_status))
        g.statussen.push(r.huidige_status);
      if (r.wachttijd_tot_vandaag_dagen != null &&
          (g.maxWachttijd === null || r.wachttijd_tot_vandaag_dagen > g.maxWachttijd))
        g.maxWachttijd = r.wachttijd_tot_vandaag_dagen;
      if (r.boven_benchmark === true) g.bovenBenchmark = true;
      if (r.verschil_met_benchmark_dagen != null &&
          (g.maxVerschil === null || r.verschil_met_benchmark_dagen > g.maxVerschil))
        g.maxVerschil = r.verschil_met_benchmark_dagen;
      if (r.benchmark_indicatiegebied_dagen != null && g.benchmark === null)
        g.benchmark = r.benchmark_indicatiegebied_dagen;
      g.rijen.push(r);
    }

    let arr = Array.from(map.values());
    if (lopendFilterVIG)       arr = arr.filter((g) => g.mvhSlug !== null);
    if (lopendFilterBenchmark) arr = arr.filter((g) => g.bovenBenchmark);
    if (lopendZoekterm.trim()) {
      const q = lopendZoekterm.trim().toLowerCase();
      arr = arr.filter((g) =>
        g.stofnaam.toLowerCase().includes(q) ||
        (g.merknaam ?? "").toLowerCase().includes(q) ||
        g.mvhDisplay.toLowerCase().includes(q),
      );
    }

    arr.sort((a, b) => {
      let cmp = 0;
      if (lopendSortKey === "wachttijd")
        cmp = (a.maxWachttijd ?? -1) - (b.maxWachttijd ?? -1);
      else if (lopendSortKey === "status")
        cmp = (a.statussen[0] ?? "").localeCompare(b.statussen[0] ?? "", "nl");
      else if (lopendSortKey === "indicatiegebied")
        cmp = (a.indicatiegebieden[0] ?? "").localeCompare(b.indicatiegebieden[0] ?? "", "nl");
      else if (lopendSortKey === "bedrijf")
        cmp = a.mvhDisplay.localeCompare(b.mvhDisplay, "nl");
      else if (lopendSortKey === "middel")
        cmp = a.stofnaam.localeCompare(b.stofnaam, "nl");
      return lopendSortDir === "desc" ? -cmp : cmp;
    });

    return arr;
  }, [lopend, lopendCategorie, lopendFilterBedrijf, lopendFilterFase, lopendFilterGebied, lopendFilterBenchmark, lopendFilterVIG, lopendZoekterm, lopendSortKey, lopendSortDir]);

  const toggleLopendSort = (key: LopendSortKey) => {
    if (lopendSortKey === key) setLopendSortDir((d) => (d === "desc" ? "asc" : "desc"));
    else { setLopendSortKey(key); setLopendSortDir("desc"); }
  };

  const toggleLopendExpand = (stofnaam: string) =>
    setLopendExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(stofnaam)) next.delete(stofnaam); else next.add(stofnaam);
      return next;
    });

  // ── Indicaties tabel ──────────────────────────────────────────────────────
  const [filterVIGAfgerond, setFilterVIGAfgerond] = useState(true);
  const [filterGebied, setFilterGebied]           = useState("Alle");

  // ── Toegankelijkheidsratio — twee metrics op middelniveau ─────────────────
  // filterVIGAfgerond = alleenVig equivalent (beide default true)
  // filterGebied meegenomen zodat de KPI overeenkomt met /domein/[slug]
  const mkSleutelDT = (stofnaam: string, merknaam: string | null) =>
    `${stofnaam.toLowerCase()}::${(normaliseerMerknaam(merknaam) ?? "").toLowerCase()}`;

  const { c1VergDT, c1DefDT, c2TotDT } = useMemo(() => {
    let srcInd    = filterVIGAfgerond ? indicaties.filter((r) => isVigLid(r.marktvergunninghouder)) : indicaties;
    let srcLopend = filterVIGAfgerond ? lopend.filter((r)     => isVigLid(r.marktvergunninghouder)) : lopend;
    if (filterGebied !== "Alle") {
      srcInd    = srcInd.filter((r)    => r.indicatiegebied === filterGebied);
      srcLopend = srcLopend.filter((r) => r.indicatiegebied === filterGebied);
    }

    // Eén map voor beide metrics: vergoed/afgewezen uit indicaties, lopend uit lopend-tabel
    const map = new Map<string, { vergoed: boolean; afgewezen: boolean; lopend: boolean }>();
    for (const r of srcInd) {
      const key = mkSleutelDT(r.stofnaam, r.merknaam);
      if (!map.has(key)) map.set(key, { vergoed: false, afgewezen: false, lopend: false });
      const m = map.get(key)!;
      const s = (r.vergoeding_status ?? "").toLowerCase();
      if (s.includes("vergoed"))   m.vergoed   = true;
      if (s.includes("afgewezen")) m.afgewezen = true;
    }
    for (const r of srcLopend) {
      const key = mkSleutelDT(r.stofnaam, r.merknaam);
      if (!map.has(key)) map.set(key, { vergoed: false, afgewezen: false, lopend: false });
      map.get(key)!.lopend = true;
    }

    const vals = [...map.values()];
    return {
      c1VergDT: vals.filter((m) => m.vergoed).length,
      c1DefDT:  vals.filter((m) => m.vergoed || m.afgewezen).length,
      c2TotDT:  vals.filter((m) => m.vergoed || m.afgewezen || m.lopend).length,
    };
  }, [indicaties, lopend, filterVIGAfgerond, filterGebied]);

  // Teller identiek voor beide cijfers; alleen noemer verschilt
  const cijfer1DT = c1DefDT > 0 ? Math.round((c1VergDT / c1DefDT) * 100) : null;
  const cijfer2DT = c2TotDT > 0 ? Math.round((c1VergDT / c2TotDT) * 100) : null;

  const [afgerondZichtbaar, setAfgerondZichtbaar] = useState(8);
  const [afgerondZoekterm, setAfgerondZoekterm] = useState("");
  const [filterBedrijf, setFilterBedrijf] = useState("Alle");
  const [filterStatus, setFilterStatus]   = useState("Alle");
  const [filterJaar, setFilterJaar]       = useState("Alle");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [afgerondCategorie, setAfgerondCategorie] = useState<"Intramuraal" | "GVS">("Intramuraal");

  const bedrijfOpties = useMemo(() => {
    const names = new Set<string>();
    indicaties.forEach((r) => {
      if (!r.marktvergunninghouder) return;
      if (r.vergoeding_status === "In behandeling") return;
      if (afgerondCategorie === "GVS" ? r.categorie !== "GVS" : r.categorie === "GVS") return;
      if (filterVIGAfgerond && !isVigLid(r.marktvergunninghouder)) return;
      names.add(getMvhCanonicalName(r.marktvergunninghouder));
    });
    return Array.from(names).sort();
  }, [indicaties, afgerondCategorie, filterVIGAfgerond]);

  const indicatieGebiedOpties = useMemo(() => {
    const set = new Set(indicaties.map((r) => r.indicatiegebied).filter(Boolean));
    return Array.from(set).sort() as string[];
  }, [indicaties]);

  const statusOpties = useMemo(() => {
    const set = new Set(indicaties.map((r) => r.vergoeding_status).filter(Boolean));
    return Array.from(set).sort() as string[];
  }, [indicaties]);

  const jaarOpties = useMemo(() => {
    const set = new Set(indicaties.map((r) => r.besluit_jaar).filter(Boolean));
    return Array.from(set).sort((a, b) => (b as number) - (a as number)) as number[];
  }, [indicaties]);

  const afgerondIntraCount = useMemo(() =>
    new Set(indicaties.filter((r) => r.vergoeding_status !== "In behandeling" && r.categorie !== "GVS" && (!filterVIGAfgerond || isVigLid(r.marktvergunninghouder))).map((r) => dtGroepKey(r.stofnaam, r.merknaam, r.marktvergunninghouder))).size,
    [indicaties, filterVIGAfgerond],
  );
  const afgerondGVSCount = useMemo(() =>
    new Set(indicaties.filter((r) => r.vergoeding_status !== "In behandeling" && r.categorie === "GVS" && (!filterVIGAfgerond || isVigLid(r.marktvergunninghouder))).map((r) => dtGroepKey(r.stofnaam, r.merknaam, r.marktvergunninghouder))).size,
    [indicaties, filterVIGAfgerond],
  );

  const filteredIndicaties = useMemo(() => {
    return indicaties.filter((r) => {
      if (r.vergoeding_status === "In behandeling") return false; // zit al in lopend
      if (afgerondCategorie === "GVS" ? r.categorie !== "GVS" : r.categorie === "GVS") return false;
      if (filterBedrijf !== "Alle" && getMvhCanonicalName(r.marktvergunninghouder ?? "") !== filterBedrijf) return false;
      if (filterGebied  !== "Alle" && r.indicatiegebied  !== filterGebied)  return false;
      if (filterStatus  !== "Alle" && r.vergoeding_status !== filterStatus)  return false;
      if (filterJaar    !== "Alle" && String(r.besluit_jaar) !== filterJaar) return false;
      return true;
    });
  }, [indicaties, afgerondCategorie, filterBedrijf, filterGebied, filterStatus, filterJaar]);

  // ── Groepeer per middel ───────────────────────────────────────────────────
  type GroepRow = {
    stofnaam: string;
    merknaam: string | null;
    mvhDisplay: string;
    mvhSlug: string | null;
    indicatiegebieden: string[];
    vergoedCount: number;
    afgewezenCount: number;
    inBehandelingCount: number;
    gemWachttijd: number | null;
    recentJaar: number | null;
    indicaties: IndicatieRow[];
  };

  const groepenPerMiddel = useMemo<GroepRow[]>(() => {
    const map = new Map<string, GroepRow>();
    for (const r of filteredIndicaties) {
      const key = dtGroepKey(r.stofnaam, r.merknaam, r.marktvergunninghouder);
      const mvhRaw = r.marktvergunninghouder ?? "";
      if (!map.has(key)) {
        map.set(key, {
          stofnaam: r.stofnaam,
          merknaam: normaliseerMerknaam(r.merknaam),
          mvhDisplay: getMvhCanonicalName(mvhRaw),
          mvhSlug: getMvhSlug(mvhRaw) ?? null,
          indicatiegebieden: [],
          vergoedCount: 0,
          afgewezenCount: 0,
          inBehandelingCount: 0,
          gemWachttijd: null,
          recentJaar: null,
          indicaties: [],
        });
      }
      const g = map.get(key)!;
      if (!g.mvhSlug) { const s = getMvhSlug(mvhRaw) ?? null; if (s) g.mvhSlug = s; };
      if (r.indicatiegebied && !g.indicatiegebieden.includes(r.indicatiegebied))
        g.indicatiegebieden.push(r.indicatiegebied);
      if (r.vergoeding_status === "Vergoed")          g.vergoedCount++;
      else if (r.vergoeding_status === "Afgewezen")   g.afgewezenCount++;
      else                                             g.inBehandelingCount++;
      if (r.besluit_jaar && (g.recentJaar === null || r.besluit_jaar > g.recentJaar))
        g.recentJaar = r.besluit_jaar;
      g.indicaties.push(r);
    }
    for (const g of map.values()) {
      const tijden = g.indicaties
        .map((r) => r.wachttijd_vig_dagen)
        .filter((v): v is number => v != null);
      g.gemWachttijd = tijden.length > 0
        ? Math.round(tijden.reduce((a, b) => a + b, 0) / tijden.length)
        : null;
    }
    let arr = Array.from(map.values()).sort((a, b) =>
      a.stofnaam.localeCompare(b.stofnaam, "nl"),
    );
    if (filterVIGAfgerond) arr = arr.filter((g) => g.mvhSlug !== null);
    if (afgerondZoekterm.trim()) {
      const q = afgerondZoekterm.trim().toLowerCase();
      arr = arr.filter((g) =>
        g.stofnaam.toLowerCase().includes(q) ||
        (g.merknaam ?? "").toLowerCase().includes(q) ||
        g.mvhDisplay.toLowerCase().includes(q),
      );
    }
    return arr;
  }, [filteredIndicaties, filterVIGAfgerond, afgerondZoekterm]);

  const toggleExpand = (stofnaam: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(stofnaam)) next.delete(stofnaam); else next.add(stofnaam);
      return next;
    });

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-14">

      {/* ── SECTIE 1: KPI kaarten ───────────────────────────────────────── */}
      <section>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <KpiKaart
            value={kpis.avgWachttijd}
            suffix=" dgn"
            label="Gem. wachttijd afgerond"
            sublabel="EU-vergunning → Staatscourant"
          />
          <KpiKaart
            value={cijfer1DT ?? 0}
            suffix="%"
            label="Afgeronde trajecten"
            sublabel={`${c1VergDT} van ${c1DefDT} middelen vergoed`}
            tooltip={
              <InfoTooltip title="Cijfer 1 — Afgeronde trajecten" side="top" align="center">
                Op basis van middelen waarvoor het vergoedingstraject is afgerond — vergoed of afgewezen.
              </InfoTooltip>
            }
          />
          <KpiKaart
            value={cijfer2DT ?? 0}
            suffix="%"
            label="Alle trajecten"
            sublabel={`${c1VergDT} van ${c2TotDT} middelen vergoed`}
            tooltip={
              <InfoTooltip title="Cijfer 2 — Alle trajecten" side="top" align="center">
                Op basis van alle middelen met een vergoedingstraject — inclusief middelen die nog in behandeling zijn bij ZIN of VWS.
              </InfoTooltip>
            }
          />
          <KpiKaart
            value={kpis.afgewezen2024_2025}
            suffix=""
            label="Afgewezen 2024–2025"
            sublabel="trajecten met negatief VWS-besluit"
          />
          <KpiKaart
            value={kpis.aantalLopendMiddelen}
            label="Lopende trajecten"
            sublabel={`${kpis.aantalLopend} indicaties · ${peildatum}`}
          />
          <KpiKaart
            value={kpis.bovenBenchmark}
            label="Boven benchmark"
            sublabel="lopende trajecten > EFPIA norm"
          />
        </div>
      </section>

      {/* ── SECTIE 2: Grafieken ─────────────────────────────────────────── */}
      <section>

        {/* Grafieken 1 + 2 naast elkaar */}
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Grafiek 1 — Afwijzingsratio */}
          <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-zinc-800/60 dark:bg-zinc-900/60">
            <p className="mb-1 text-sm font-semibold text-vig-navy dark:text-zinc-100">
              Afwijzingsratio per jaar
            </p>
            <p className="text-xs text-zinc-400">% van besluiten met afwijzing</p>

            {/* Indicatiegebied pills — in het figuur */}
            <div className="mt-3 mb-4 flex flex-wrap gap-1.5">
              {(["Alle", ...indicatiegebieden] as string[]).map((ig) => (
                <button
                  key={ig}
                  type="button"
                  onClick={() => setChartFilter(ig === "Alle" ? "Alle" : ig)}
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors duration-150",
                    chartFilter === ig || (ig === "Alle" && chartFilter === "Alle")
                      ? "bg-vig-navy text-white dark:bg-zinc-100 dark:text-zinc-900"
                      : "bg-zinc-100 text-zinc-500 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700",
                  )}
                >
                  {ig === "Alle" ? "Alle" : ig}
                </button>
              ))}
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData} margin={{ top: 4, right: 16, bottom: 0, left: -10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
                <XAxis
                  dataKey="jaar"
                  tick={{ fontSize: 11, fill: "#a1a1aa" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: "#a1a1aa" }}
                  axisLine={false}
                  tickLine={false}
                  domain={[0, "auto"]}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => [`${v}%`, "Afwijzingsratio"]}
                  labelFormatter={(l) => `Jaar ${l}`}
                />
                <Line
                  type="monotone"
                  dataKey="afwijzingsratio"
                  stroke={C_NAVY}
                  strokeWidth={2}
                  dot={{ fill: C_NAVY, r: 3, strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: C_ORANGE }}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Grafiek 2 — Wachttijd carousel (Alle / Intramuraal / GVS) */}
          <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-zinc-800/60 dark:bg-zinc-900/60">
            <p className="mb-1 text-sm font-semibold text-vig-navy dark:text-zinc-100">
              Gemiddelde wachttijd per jaar
            </p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={wachttijdViewIdx}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="mb-4 text-xs text-zinc-400"
              >
                {WACHTTIJD_VIEWS[wachttijdViewIdx].sublabel}
              </motion.p>
            </AnimatePresence>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={wachttijdViewIdx}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18, ease: "easeInOut" }}
              >
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart
                    data={WACHTTIJD_VIEWS[wachttijdViewIdx].data}
                    margin={{ top: 4, right: 16, bottom: 0, left: -10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
                    <XAxis
                      dataKey="jaar"
                      tick={{ fontSize: 11, fill: "#a1a1aa" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => `${v} dgn`}
                      tick={{ fontSize: 11, fill: "#a1a1aa" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(v) => [`${v} dagen`, "Gem. wachttijd"]}
                      labelFormatter={(l) => `Jaar ${l}`}
                    />
                    {WACHTTIJD_VIEWS[wachttijdViewIdx].showBenchmark && (
                      <ReferenceLine
                        y={493}
                        stroke={C_RED}
                        strokeDasharray="5 4"
                        strokeWidth={1.5}
                        label={{
                          value: "EFPIA benchmark NL (493 dgn)",
                          position: "insideTopRight",
                          fontSize: 10,
                          fill: C_RED,
                          dy: -4,
                        }}
                      />
                    )}
                    <Line
                      type="monotone"
                      dataKey="wachttijd"
                      stroke={C_NAVY}
                      strokeWidth={2}
                      dot={{ fill: C_NAVY, r: 3, strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: C_ORANGE }}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              </motion.div>
            </AnimatePresence>

            {/* Dot navigation */}
            <div className="mt-4 flex items-center justify-center gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800/60">
              <div className="flex items-center gap-1.5">
                {WACHTTIJD_VIEWS.map((view, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Toon ${view.label}`}
                    onClick={() => setWachttijdViewIdx(i)}
                    className="rounded-full transition-all duration-200"
                    style={{
                      width:  wachttijdViewIdx === i ? 8 : 6,
                      height: wachttijdViewIdx === i ? 8 : 6,
                      backgroundColor: wachttijdViewIdx === i ? C_NAVY : "#d4d4d8",
                    }}
                  />
                ))}
              </div>
              <span className="text-xs font-medium tabular-nums text-zinc-400">
                {WACHTTIJD_VIEWS[wachttijdViewIdx].label}
              </span>
            </div>
          </div>
        </div>

        {/* Grafiek 3 — Gestapelde staafgrafiek fasen (carousel: Alle / Intramuraal / GVS) */}
        <div className="mt-4 rounded-2xl border border-zinc-100 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-zinc-800/60 dark:bg-zinc-900/60">
          <p className="mb-1 text-sm font-semibold text-vig-navy dark:text-zinc-100">
            Doorlooptijd per fase per jaar
          </p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={fasenViewIdx}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="mb-4 text-xs text-zinc-400"
            >
              {FASEN_VIEWS[fasenViewIdx].sublabel}
            </motion.p>
          </AnimatePresence>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={fasenViewIdx}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: "easeInOut" }}
            >
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={FASEN_VIEWS[fasenViewIdx].data} margin={{ top: 4, right: 16, bottom: 0, left: -10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" vertical={false} />
                  <XAxis
                    dataKey="jaar"
                    tick={{ fontSize: 11, fill: "#a1a1aa" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => `${v} dgn`}
                    tick={{ fontSize: 11, fill: "#a1a1aa" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(v, name) => {
                      const labels: Record<string, string> = {
                        fase1: "Fase 1 — Indiening fabrikant",
                        fase2: "Fase 2 — Beoordeling ZIN",
                        fase3: "Fase 3 — Onderhandeling VWS",
                      };
                      return [`${v} dgn`, labels[String(name)] ?? String(name)];
                    }}
                    labelFormatter={(l) => `Jaar ${l}`}
                  />
                  {activeFasen.has("fase1") && (
                    <Bar dataKey="fase1" stackId="a" fill={FASE_KLEUREN.fase1} radius={[0, 0, 0, 0]} />
                  )}
                  {activeFasen.has("fase2") && (
                    <Bar dataKey="fase2" stackId="a" fill={FASE_KLEUREN.fase2} radius={[0, 0, 0, 0]} />
                  )}
                  {activeFasen.has("fase3") && (
                    <Bar dataKey="fase3" stackId="a" fill={FASE_KLEUREN.fase3} radius={[4, 4, 0, 0]} />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </motion.div>
          </AnimatePresence>

          {/* Fase-filterknoppen */}
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            {(["fase1", "fase2", "fase3"] as const).map((fase) => {
              const labels = { fase1: "Fase 1  Indiening fabrikant", fase2: "Fase 2  Beoordeling ZIN", fase3: "Fase 3  Onderhandeling VWS" };
              const isActive = activeFasen.has(fase);
              return (
                <button
                  key={fase}
                  type="button"
                  onClick={() => {
                    setActiveFasen((prev) => {
                      const next = new Set(prev);
                      if (next.has(fase) && next.size === 1) {
                        return new Set(["fase1", "fase2", "fase3"]);
                      }
                      if (next.has(fase)) { next.delete(fase); } else { next.add(fase); }
                      return next;
                    });
                  }}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors duration-150",
                    isActive ? "text-white" : "bg-zinc-100 text-zinc-400 hover:bg-zinc-200",
                  )}
                  style={isActive ? { backgroundColor: FASE_KLEUREN[fase] } : undefined}
                >
                  {labels[fase]}
                </button>
              );
            })}
          </div>
          {/* Dot navigation */}
          <div className="mt-4 flex items-center justify-center gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800/60">
            <div className="flex items-center gap-1.5">
              {FASEN_VIEWS.map((view, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Toon ${view.label}`}
                  onClick={() => setFasenViewIdx(i)}
                  className="rounded-full transition-all duration-200"
                  style={{
                    width:  fasenViewIdx === i ? 8 : 6,
                    height: fasenViewIdx === i ? 8 : 6,
                    backgroundColor: fasenViewIdx === i ? C_NAVY : "#d4d4d8",
                  }}
                />
              ))}
            </div>
            <span className="text-xs font-medium tabular-nums text-zinc-400">
              {FASEN_VIEWS[fasenViewIdx].label}
            </span>
          </div>
        </div>
      </section>

      {/* ── SECTIE 3: Lopende trajecten ──────────────────────────────────── */}
      <section>
        <div className="rounded-2xl border border-zinc-200 bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-zinc-800/60 dark:bg-zinc-900/60">

          {/* Kaart-header */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-vig-navy dark:text-zinc-100">Lopende trajecten</p>
              <p className="mt-0.5 text-xs text-zinc-400">
                {lopendCategorie === "GVS"
                  ? "GVS-geneesmiddelen actief in het vergoedingstraject"
                  : "Intramurale geneesmiddelen actief in het vergoedingstraject"}
              </p>
            </div>
            {/* Categorie tabs */}
            <div className="flex rounded-xl bg-zinc-100 p-0.5 text-xs dark:bg-zinc-800">
              {(["Intramuraal", "GVS"] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    if (cat !== lopendCategorie) {
                      setLopendCategorie(cat);
                      setLopendFilterBedrijf("Alle");
                      setLopendFilterFase("Alle");
                      setLopendFilterGebied("Alle");
                      setLopendZichtbaar(8);
                    }
                  }}
                  className={cn(
                    "flex items-center gap-1.5 rounded-[10px] px-3 py-1 font-semibold transition-all duration-150",
                    lopendCategorie === cat
                      ? "bg-white text-vig-navy shadow-sm dark:bg-zinc-700 dark:text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300",
                  )}
                >
                  {cat}
                  <span className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums transition-colors",
                    lopendCategorie === cat
                      ? "bg-zinc-100 text-zinc-600 dark:bg-zinc-600 dark:text-zinc-200"
                      : "bg-zinc-200/60 text-zinc-400 dark:bg-zinc-700 dark:text-zinc-500",
                  )}>
                    {cat === "Intramuraal" ? lopendIntraCount : lopendGVSCount}
                  </span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {/* Zoekbalk */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={lopendZoekterm}
                  onChange={(e) => { setLopendZoekterm(e.target.value); setLopendZichtbaar(8); }}
                  placeholder="Zoek op middel…"
                  className="h-8 rounded-full border border-zinc-200 bg-white pl-8 pr-3 text-xs text-zinc-700 placeholder-zinc-400 shadow-sm outline-none focus:border-vig-navy/40 focus:ring-1 focus:ring-vig-navy/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                />
                {lopendZoekterm && (
                  <button type="button" onClick={() => setLopendZoekterm("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600">
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => { setLopendFilterVIG((v) => !v); setLopendFilterBedrijf("Alle"); setLopendZichtbaar(8); }}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-150",
                lopendFilterVIG
                  ? "border-vig-navy bg-vig-navy text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                  : "border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300 hover:text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
              )}
            >
              <span className={cn(
                "inline-block h-1.5 w-1.5 rounded-full transition-colors",
                lopendFilterVIG ? "bg-vig-orange" : "bg-zinc-300",
              )} />
              Alleen VIG-leden
            </button>
          </div>

          {/* Tabel */}
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-800/40">
                  {/* Bedrijf — filter dropdown */}
                  <th className="w-52 px-3 py-2.5 text-left">
                    <ColFilterDropdown
                      label="Bedrijf"
                      value={lopendFilterBedrijf}
                      onChange={(v) => { setLopendFilterBedrijf(v); setLopendZichtbaar(8); }}
                      options={lopendBedrijfOpties}
                    />
                  </th>
                  {/* Middel — sorteerbaar */}
                  <th className="px-4 py-2.5 text-left">
                    <button
                      type="button"
                      onClick={() => toggleLopendSort("middel")}
                      className={cn(
                        "inline-flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-700",
                        lopendSortKey === "middel" ? "text-vig-navy dark:text-zinc-200" : "text-zinc-400",
                      )}
                    >
                      Middel
                      {lopendSortKey === "middel"
                        ? lopendSortDir === "desc" ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />
                        : <span className="ml-0.5 text-zinc-300">↕</span>}
                    </button>
                  </th>
                  {/* Indicatiegebied — filter dropdown */}
                  <th className="px-3 py-2.5 text-left">
                    <ColFilterDropdown
                      label="Indicatiegebied"
                      value={lopendFilterGebied}
                      onChange={(v) => { setLopendFilterGebied(v); setLopendZichtbaar(8); }}
                      options={lopendGebiedOpties}
                    />
                  </th>
                  {/* Fase — filter dropdown */}
                  <th className="px-3 py-2.5 text-left">
                    <ColFilterDropdown
                      label="Fase"
                      value={lopendFilterFase}
                      onChange={(v) => { setLopendFilterFase(v); setLopendZichtbaar(8); }}
                      options={[...FASE_LABELS_OPTIONS]}
                    />
                  </th>
                  {/* Wachttijd — sorteerbaar */}
                  <th className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => toggleLopendSort("wachttijd")}
                      className={cn(
                        "inline-flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-700",
                        lopendSortKey === "wachttijd" ? "text-vig-navy dark:text-zinc-200" : "text-zinc-400",
                      )}
                    >
                      Tijd sinds EU-vergunning
                      {lopendSortKey === "wachttijd"
                        ? lopendSortDir === "desc" ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />
                        : <span className="ml-0.5 text-zinc-300">↕</span>}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50 dark:divide-zinc-800/60">
                {groepenLopend.slice(0, lopendZichtbaar).map((groep) => {
                  const isExp       = lopendExpanded.has(groep.stofnaam);
                  const hasMultiple = groep.rijen.length > 1;
                  const benchmark   = groep.benchmark ?? 493;
                  const pct         = groep.maxWachttijd != null
                    ? Math.min((groep.maxWachttijd / benchmark) * 100, 100)
                    : 0;
                  const isOver = groep.bovenBenchmark;

                  return (
                    <Fragment key={groep.stofnaam}>
                      {/* Hoofdrij */}
                      <tr
                        onClick={() =>
                          hasMultiple
                            ? toggleLopendExpand(groep.stofnaam)
                            : router.push(`/doorlooptijden/${encodeURIComponent(groep.stofnaam)}`)
                        }
                        className={cn(
                          "cursor-pointer transition-colors",
                          isOver
                            ? "bg-rose-50/40 hover:bg-rose-50/70 dark:bg-rose-950/10 dark:hover:bg-rose-950/20"
                            : "hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30",
                        )}
                      >
                        {/* Bedrijf */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <MvhLogo display={groep.mvhDisplay} slug={groep.mvhSlug} />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-vig-navy dark:text-zinc-100">
                                {groep.mvhDisplay}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Middel */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            {hasMultiple ? (
                              <ChevronRight className={cn(
                                "h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform duration-150",
                                isExp && "rotate-90",
                              )} />
                            ) : (
                              <span className="w-3.5 shrink-0" />
                            )}
                            <div>
                              <p className="group flex items-center gap-1 font-medium text-vig-navy dark:text-zinc-100">
                                {groep.stofnaam}
                                {hasMultiple && (
                                  <span className="ml-1.5 rounded-full bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                                    {groep.rijen.length}
                                  </span>
                                )}
                                <PanelTrigger stofnaam={groep.stofnaam} />
                              </p>
                              {groep.merknaam && (
                                <p className="text-xs text-zinc-400">{groep.merknaam}</p>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Indicatiegebied */}
                        <td className="px-4 py-3 text-xs text-zinc-500 dark:text-zinc-400">
                          {groep.indicatiegebieden.length === 0 ? "—"
                            : groep.indicatiegebieden.length === 1
                            ? groep.indicatiegebieden[0]
                            : `${groep.indicatiegebieden[0]} +${groep.indicatiegebieden.length - 1}`}
                        </td>

                        {/* Fase */}
                        <td className="px-4 py-3">
                          <FaseIndicator statussen={groep.statussen} />
                        </td>

                        {/* Wachttijd + balk */}
                        <td className="px-4 py-3 text-right">
                          <span className={cn(
                            "tabular-nums",
                            isOver ? "text-rose-600 dark:text-rose-400" : "text-zinc-700 dark:text-zinc-300",
                          )}>
                            {groep.maxWachttijd != null ? `${fmt(groep.maxWachttijd)} dgn` : "—"}
                          </span>
                          {groep.maxWachttijd != null && (
                            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                              <div
                                className={cn(
                                  "h-full rounded-full transition-[width] duration-300 ease-out",
                                  isOver ? "bg-rose-400" : "bg-vig-orange/70",
                                )}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          )}
                        </td>
                      </tr>

                      {/* Expanded subrijen */}
                      {hasMultiple && isExp && groep.rijen.map((r) => {
                        const subBenchmark = r.benchmark_indicatiegebied_dagen;
                        const subPct = r.wachttijd_tot_vandaag_dagen != null && subBenchmark != null
                          ? Math.min((r.wachttijd_tot_vandaag_dagen / subBenchmark) * 100, 100)
                          : 0;
                        const subOver = r.boven_benchmark === true;
                        return (
                          <tr
                            key={r.id}
                            onClick={() => router.push(`/doorlooptijden/${encodeURIComponent(r.stofnaam)}`)}
                            className="cursor-pointer bg-zinc-50/60 transition-colors hover:bg-zinc-100/70 dark:bg-zinc-800/20 dark:hover:bg-zinc-800/50"
                          >
                            <td className="w-44 px-4 py-2.5" />
                            <td className="py-2.5 pl-10 pr-4 text-xs text-zinc-500 dark:text-zinc-400">
                              {r.indicatie_verkort ?? r.indicatiegebied ?? "—"}
                            </td>
                            <td className="px-4 py-2.5 text-xs text-zinc-400 dark:text-zinc-500">
                              {r.indicatiegebied ?? "—"}
                            </td>
                            <td className="px-4 py-2.5">
                              <FaseIndicator statussen={r.huidige_status ? [r.huidige_status] : []} />
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <span className={cn(
                                "tabular-nums text-xs font-medium",
                                subOver ? "text-rose-600 dark:text-rose-400" : "text-zinc-600 dark:text-zinc-400",
                              )}>
                                {r.wachttijd_tot_vandaag_dagen != null ? `${fmt(r.wachttijd_tot_vandaag_dagen)} dgn` : "—"}
                              </span>
                              {r.wachttijd_tot_vandaag_dagen != null && subBenchmark != null && (
                                <div className="mt-1 h-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                                  <div
                                    className={cn(
                                      "h-full rounded-full",
                                      subOver ? "bg-rose-400" : "bg-vig-orange/70",
                                    )}
                                    style={{ width: `${subPct}%` }}
                                  />
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center gap-3 border-t border-zinc-50 px-4 py-2.5 dark:border-zinc-800">
            <p className="text-xs text-zinc-400">
              {Math.min(lopendZichtbaar, groepenLopend.length)} van {groepenLopend.length} middelen
            </p>
            <button
              onClick={() => { setLopendFilterBenchmark((b) => !b); setLopendZichtbaar(8); }}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors duration-150",
                lopendFilterBenchmark
                  ? "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400"
                  : "border border-zinc-200 text-zinc-400 hover:border-zinc-300 hover:text-zinc-600 dark:border-zinc-700",
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", lopendFilterBenchmark ? "bg-rose-500" : "bg-zinc-300")} />
              Boven benchmark
            </button>
            {(lopendFilterBedrijf !== "Alle" || lopendFilterFase !== "Alle" || lopendFilterGebied !== "Alle" || lopendFilterBenchmark || lopendFilterVIG || lopendZoekterm) && (
              <button
                onClick={() => { setLopendFilterBedrijf("Alle"); setLopendFilterFase("Alle"); setLopendFilterGebied("Alle"); setLopendFilterBenchmark(false); setLopendFilterVIG(false); setLopendZoekterm(""); setLopendZichtbaar(8); }}
                className="flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
              >
                <X className="h-3 w-3" /> Filters wissen
              </button>
            )}
            {groepenLopend.length > lopendZichtbaar && (
              <button
                onClick={() => setLopendZichtbaar((n) => n + 8)}
                className="ml-auto text-xs font-semibold text-vig-orange transition-colors hover:text-vig-orange/70"
              >
                Toon {Math.min(8, groepenLopend.length - lopendZichtbaar)} meer ↓
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ── SECTIE 4: Afgeronde trajecten ────────────────────────────────── */}
      <section>
        <div className="overflow-hidden rounded-2xl border border-zinc-100 bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-zinc-800/60 dark:bg-zinc-900/60">

          {/* Kaart-header */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-vig-navy dark:text-zinc-100">Afgeronde trajecten</p>
              <p className="mt-0.5 text-xs text-zinc-400">
                {afgerondCategorie === "GVS"
                  ? "GVS-geneesmiddelen met een afgerond vergoedingsbesluit"
                  : "Geneesmiddelen met een afgerond vergoedingsbesluit"}
              </p>
            </div>
            {/* Categorie tabs */}
            <div className="flex rounded-xl bg-zinc-100 p-0.5 text-xs dark:bg-zinc-800">
              {(["Intramuraal", "GVS"] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    if (cat !== afgerondCategorie) {
                      setAfgerondCategorie(cat);
                      setFilterBedrijf("Alle");
                      setFilterGebied("Alle");
                      setFilterStatus("Alle");
                      setFilterJaar("Alle");
                      setAfgerondZichtbaar(8);
                    }
                  }}
                  className={cn(
                    "flex items-center gap-1.5 rounded-[10px] px-3 py-1 font-semibold transition-all duration-150",
                    afgerondCategorie === cat
                      ? "bg-white text-vig-navy shadow-sm dark:bg-zinc-700 dark:text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300",
                  )}
                >
                  {cat}
                  <span className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums transition-colors",
                    afgerondCategorie === cat
                      ? "bg-zinc-100 text-zinc-600 dark:bg-zinc-600 dark:text-zinc-200"
                      : "bg-zinc-200/60 text-zinc-400 dark:bg-zinc-700 dark:text-zinc-500",
                  )}>
                    {cat === "Intramuraal" ? afgerondIntraCount : afgerondGVSCount}
                  </span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {/* Zoekbalk */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={afgerondZoekterm}
                  onChange={(e) => { setAfgerondZoekterm(e.target.value); setAfgerondZichtbaar(8); }}
                  placeholder="Zoek op middel…"
                  className="h-8 rounded-full border border-zinc-200 bg-white pl-8 pr-3 text-xs text-zinc-700 placeholder-zinc-400 shadow-sm outline-none focus:border-vig-navy/40 focus:ring-1 focus:ring-vig-navy/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                />
                {afgerondZoekterm && (
                  <button
                    type="button"
                    onClick={() => setAfgerondZoekterm("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => { setFilterVIGAfgerond((v) => !v); setFilterBedrijf("Alle"); setAfgerondZichtbaar(8); }}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-150",
                filterVIGAfgerond
                  ? "border-vig-navy bg-vig-navy text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                  : "border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300 hover:text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
              )}
            >
              <span className={cn("inline-block h-1.5 w-1.5 rounded-full transition-colors", filterVIGAfgerond ? "bg-vig-orange" : "bg-zinc-300")} />
              Alleen VIG-leden
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-800/40">
                  <th className="w-52 px-3 py-2.5 text-left">
                    <ColFilterDropdown label="Bedrijf" value={filterBedrijf} onChange={setFilterBedrijf} options={bedrijfOpties} />
                  </th>
                  <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Middel</th>
                  <th className="px-4 py-2.5 text-left">
                    <ColFilterDropdown label="Indicatiegebied" value={filterGebied} onChange={setFilterGebied} options={indicatieGebiedOpties} />
                  </th>
                  <th className="px-4 py-2.5 text-left">
                    <ColFilterDropdown label="Status" value={filterStatus} onChange={setFilterStatus} options={statusOpties} />
                  </th>
                  <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Gem. wachttijd</th>
                  <th className="px-4 py-2.5 text-right">
                    <ColFilterDropdown label="Jaar" value={filterJaar} onChange={(v) => setFilterJaar(v)} options={jaarOpties.map(String)} align="right" />
                  </th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50 dark:divide-zinc-800/60">
                {groepenPerMiddel.slice(0, afgerondZichtbaar).map((groep) => {
                  const isExpanded  = expanded.has(groep.stofnaam);
                  const hasMultiple = groep.indicaties.length > 1;
                  const gebieden    = groep.indicatiegebieden;
                  const gebiedLabel = gebieden.length === 0 ? "—"
                    : gebieden.length <= 2 ? gebieden.join(", ")
                    : `${gebieden[0]} +${gebieden.length - 1}`;

                  return (
                    <Fragment key={groep.stofnaam}>
                      {/* Samenvattingsrij */}
                      <tr
                        onClick={() =>
                          hasMultiple
                            ? toggleExpand(groep.stofnaam)
                            : router.push(`/doorlooptijden/${encodeURIComponent(groep.stofnaam)}`)
                        }
                        className="cursor-pointer transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <MvhLogo display={groep.mvhDisplay} slug={groep.mvhSlug} />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-vig-navy dark:text-zinc-100">
                                {groep.mvhDisplay}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            {hasMultiple ? (
                              <ChevronRight
                                className={cn(
                                  "h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform duration-150",
                                  isExpanded && "rotate-90",
                                )}
                              />
                            ) : (
                              <span className="w-3.5 shrink-0" />
                            )}
                            <div>
                              <p className="group flex items-center gap-1 font-medium text-vig-navy dark:text-zinc-100">
                                {groep.stofnaam}
                                {hasMultiple && (
                                  <span className="ml-1.5 rounded-full bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                                    {groep.indicaties.length}
                                  </span>
                                )}
                                <PanelTrigger stofnaam={groep.stofnaam} />
                              </p>
                              {groep.merknaam && (
                                <p className="text-xs text-zinc-400">{groep.merknaam}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-zinc-500 dark:text-zinc-400">
                          {gebiedLabel}
                        </td>
                        <td className="px-4 py-3">
                          <StatusSummary
                            vergoed={groep.vergoedCount}
                            afgewezen={groep.afgewezenCount}
                            inBehandeling={groep.inBehandelingCount}
                          />
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
                          {groep.gemWachttijd != null ? (
                            <>{fmt(groep.gemWachttijd)}<span className="ml-1 text-xs text-zinc-400">dgn</span></>
                          ) : "—"}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-zinc-500 dark:text-zinc-400">
                          {groep.recentJaar ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              router.push(`/doorlooptijden/${encodeURIComponent(groep.stofnaam)}`);
                            }}
                            className="text-zinc-300 transition-colors hover:text-vig-navy dark:text-zinc-600 dark:hover:text-zinc-300"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>

                      {/* Uitklapbare subrijen per indicatie */}
                      {isExpanded && groep.indicaties.map((ind) => (
                        <tr
                          key={ind.id}
                          onClick={() => router.push(`/doorlooptijden/${encodeURIComponent(ind.stofnaam)}`)}
                          className="cursor-pointer bg-zinc-50/60 transition-colors hover:bg-zinc-100/70 dark:bg-zinc-800/20 dark:hover:bg-zinc-800/50"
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
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          {groepenPerMiddel.length === 0 && (
            <div className="py-12 text-center text-sm text-zinc-400">
              Geen trajecten gevonden voor de geselecteerde filters
            </div>
          )}

          {/* Footer */}
          <div className="flex flex-wrap items-center gap-3 border-t border-zinc-50 px-4 py-2.5 dark:border-zinc-800">
            <p className="text-xs text-zinc-400">
              {Math.min(afgerondZichtbaar, groepenPerMiddel.length)} van {groepenPerMiddel.length} middelen · {filteredIndicaties.length} trajecten
            </p>
            {(filterBedrijf !== "Alle" || filterGebied !== "Alle" || filterStatus !== "Alle" || filterJaar !== "Alle") && (
              <button
                onClick={() => { setFilterBedrijf("Alle"); setFilterGebied("Alle"); setFilterStatus("Alle"); setFilterJaar("Alle"); setAfgerondZoekterm(""); setAfgerondZichtbaar(8); }}
                className="flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
              >
                <X className="h-3 w-3" /> Filters wissen
              </button>
            )}
            {groepenPerMiddel.length > afgerondZichtbaar && (
              <button
                onClick={() => setAfgerondZichtbaar((n) => n + 8)}
                className="ml-auto text-xs font-semibold text-vig-orange transition-colors hover:text-vig-orange/70"
              >
                Toon {Math.min(8, groepenPerMiddel.length - afgerondZichtbaar)} meer ↓
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ── Methodologie ─────────────────────────────────────────────────── */}
      <section className="rounded-2xl border border-zinc-100 bg-zinc-50/60 p-5 dark:border-zinc-800/40 dark:bg-zinc-900/30">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Methodologie
        </p>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Wachttijd gemeten van EU-handelsvergunning tot publicatie Staatscourant, conform{" "}
          <span className="font-medium text-zinc-700 dark:text-zinc-300">
            EFPIA Patients W.A.I.T. Indicator
          </span>{" "}
          methodologie. De EFPIA-benchmark voor Nederland bedraagt 493 dagen. Peildatum
          lopende trajecten: <span className="font-medium text-zinc-700 dark:text-zinc-300">{peildatum}</span>.
          Trajecten zonder publicatiedatum worden als lopend beschouwd.
        </p>
      </section>

    </div>
  );
}

// ── ColFilterDropdown — kolomkop met filterdropdown ───────────────────────────
function ColFilterDropdown({
  label,
  value,
  onChange,
  options,
  align = "left",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  align?: "left" | "right";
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

