"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer,
} from "recharts";
import { getVigCompany } from "@/lib/vig-leden";
import type { StudieAnalytics } from "@/lib/domein";

// ── Helpers ───────────────────────────────────────────────────────────────────

function parseItems(s: string | null): string[] {
  if (!s) return [];
  return s.split(";").map((x) => x.trim()).filter((x) => x && x.toLowerCase() !== "onbekend");
}

function normFase(f: string | null): string | null {
  if (!f) return null;
  const l = f.toLowerCase();
  if (l.includes("vroege fase 1") || l === "fase 1") return "Fase I";
  if (l === "fase 1 / fase 2")  return "Fase I/II";
  if (l === "fase 2")           return "Fase II";
  if (l === "fase 2 / fase 3")  return "Fase II/III";
  if (l === "fase 3")           return "Fase III";
  if (l === "fase 4")           return "Fase IV";
  return null;
}

function topN(map: Map<string, number>, n: number): { naam: string; count: number }[] {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([naam, count]) => ({ naam, count }));
}

function fmtGetal(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1).replace(".", ",")}k` : String(n);
}

// ── Kleurconstanten ───────────────────────────────────────────────────────────

const C_ALLE       = "#a1a1aa";
const C_VIG        = "#000d2e";
const C_INDUSTRIE  = "#3b82f6";
const C_ACADEMISCH = "#10b981";

// ── Sub-componenten ───────────────────────────────────────────────────────────

function Blok({ children, kleur, className = "" }: { children: React.ReactNode; kleur?: string; className?: string }) {
  return (
    <div
      className={`rounded-2xl border bg-white shadow-card dark:border-white/5 dark:bg-zinc-900/60 ${className}`}
      style={kleur ? { borderTop: `3px solid ${kleur}` } : undefined}
    >
      {children}
    </div>
  );
}

function BlokHeader({ title }: { title: string }) {
  return (
    <p className="px-5 pt-4 pb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">{title}</p>
  );
}

function KpiTegel({ label, value, sub, kleur }: { label: string; value: string; sub?: string; kleur: string }) {
  return (
    <div
      className="rounded-2xl border p-5 text-center shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0"
      style={{ backgroundColor: `${kleur}12`, borderColor: `${kleur}30` }}
    >
      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">{label}</p>
      <p className="mt-2 font-display text-3xl font-bold tabular-nums tracking-tight text-vig-navy dark:text-zinc-100">
        {value}
      </p>
      {sub && <p className="mt-1 text-xs text-zinc-400">{sub}</p>}
    </div>
  );
}

function HBar({ label, count, max, kleur }: { label: string; count: number; max: number; kleur: string }) {
  const pct = max > 0 ? (count / max) * 100 : 0;
  return (
    <div className="flex items-center gap-3 py-1.5">
      <span className="w-16 shrink-0 text-right text-xs text-zinc-500 dark:text-zinc-400">{label}</span>
      <div className="flex-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div className="h-2 rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: kleur }} />
      </div>
      <span className="w-8 shrink-0 text-right text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-300">{count}</span>
    </div>
  );
}

function RangRij({ rank, naam, count, max }: { rank: number; naam: string; count: number; max: number }) {
  const pct = max > 0 ? (count / max) * 100 : 0;
  return (
    <div className="flex items-center gap-2.5 py-2">
      <span className="w-4 shrink-0 text-right text-[10px] font-semibold text-zinc-300 dark:text-zinc-600">{rank}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-zinc-700 dark:text-zinc-200">{naam}</p>
        <div className="mt-0.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
          <div className="h-1 rounded-full bg-vig-navy transition-all duration-500 dark:bg-zinc-400" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <span className="shrink-0 text-xs font-bold tabular-nums text-zinc-500 dark:text-zinc-400">{count}</span>
    </div>
  );
}

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-zinc-200/70 bg-white/95 p-3 shadow-xl backdrop-blur-md dark:border-zinc-700 dark:bg-zinc-900/95">
      <p className="mb-1.5 text-xs font-semibold text-zinc-500">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2 text-xs">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
          <span className="text-zinc-600 dark:text-zinc-300">{p.name}</span>
          <span className="ml-auto pl-3 font-bold tabular-nums text-zinc-800 dark:text-zinc-100">{p.value}</span>
        </div>
      ))}
    </div>
  );
}

// ── Hoofd component ───────────────────────────────────────────────────────────

export function StudiesDashboard({
  analytics = [],
  domein,
  domeinKleur,
}: {
  analytics?:  StudieAnalytics[];
  domein:      string;
  domeinKleur: string;
}) {
  if (!analytics || analytics.length === 0) return null;

  // ── Classificatie ──────────────────────────────────────────────────────────
  const isVig        = (s: StudieAnalytics) => getVigCompany(s.sponsor) !== null;
  const isIndustrie  = (s: StudieAnalytics) => (s.sponsor_type ?? "").toLowerCase().includes("industrie");
  const isAcademisch = (s: StudieAnalytics) => !isIndustrie(s);

  // ── KPI's ─────────────────────────────────────────────────────────────────
  const nTotaal    = analytics.length;
  const nIndustrie = analytics.filter(isIndustrie).length;
  const nVIG       = analytics.filter(isVig).length;
  const nPatienten = analytics.reduce((s, r) => s + (r.aantal_deelnemers ?? 0), 0);

  // ── Trend per jaar ────────────────────────────────────────────────────────
  const jaarMap = new Map<number, { alle: number; vig: number; industrie: number; academisch: number }>();
  for (const s of analytics) {
    if (!s.start_datum) continue;
    const jaar = new Date(s.start_datum).getFullYear();
    if (jaar < 2010 || jaar > new Date().getFullYear()) continue;
    if (!jaarMap.has(jaar)) jaarMap.set(jaar, { alle: 0, vig: 0, industrie: 0, academisch: 0 });
    const r = jaarMap.get(jaar)!;
    r.alle++;
    if (isVig(s)) r.vig++;
    else if (isIndustrie(s)) r.industrie++;
    else r.academisch++;
  }
  const trendData = [...jaarMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([jaar, v]) => ({ jaar: String(jaar), ...v }));

  // ── Fase verdeling ────────────────────────────────────────────────────────
  const faseMap = new Map<string, number>();
  for (const s of analytics) {
    const f = normFase(s.fase);
    if (f) faseMap.set(f, (faseMap.get(f) ?? 0) + 1);
  }
  const FASE_VOLGORDE = ["Fase I", "Fase I/II", "Fase II", "Fase II/III", "Fase III", "Fase IV"];
  const faseData = FASE_VOLGORDE.filter((f) => faseMap.has(f)).map((f) => ({ fase: f, count: faseMap.get(f)! }));
  const faseMax  = Math.max(...faseData.map((f) => f.count), 1);

  // ── Top ziekenhuizen ──────────────────────────────────────────────────────
  const zkhTotaal = new Map<string, number>();
  const zkhVIG    = new Map<string, number>();
  for (const s of analytics) {
    for (const inst of parseItems(s.nl_instellingen)) {
      zkhTotaal.set(inst, (zkhTotaal.get(inst) ?? 0) + 1);
      if (isVig(s)) zkhVIG.set(inst, (zkhVIG.get(inst) ?? 0) + 1);
    }
  }
  const topZkhTotaal = topN(zkhTotaal, 5);
  const topZkhVIG    = topN(zkhVIG, 5);

  // ── Top steden ────────────────────────────────────────────────────────────
  const stedenMap = new Map<string, number>();
  for (const s of analytics) {
    for (const stad of parseItems(s.nl_steden)) {
      stedenMap.set(stad, (stedenMap.get(stad) ?? 0) + 1);
    }
  }
  const topSteden = topN(stedenMap, 5);
  const stedenMax = topSteden[0]?.count ?? 1;

  return (
    <div className="mt-4 space-y-3">
      {/* Sectieheader */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-400">Klinisch onderzoek</p>
          <h2 className="mt-0.5 text-lg font-bold text-vig-navy dark:text-zinc-100">Studies in Nederland</h2>
        </div>
        <Link
          href={`/nederland?q=${encodeURIComponent(domein)}`}
          className="flex items-center gap-1 text-xs font-semibold text-vig-navy hover:underline dark:text-zinc-300"
        >
          Bekijk alle studies <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      {/* KPI's */}
      <div className="grid grid-cols-4 gap-3">
        <KpiTegel label="Totaal" value={fmtGetal(nTotaal)} kleur={domeinKleur} />
        <KpiTegel label="Industrie" value={fmtGetal(nIndustrie)} sub={`${Math.round(nIndustrie / nTotaal * 100)}% van totaal`} kleur={C_INDUSTRIE} />
        <KpiTegel label="VIG-leden" value={fmtGetal(nVIG)} sub={`${Math.round(nVIG / nTotaal * 100)}% van totaal`} kleur={C_VIG} />
        <KpiTegel label="Patiënten" value={fmtGetal(nPatienten)} sub="deelnemers totaal" kleur={domeinKleur} />
      </div>

      {/* Trend over tijd */}
      <Blok kleur={domeinKleur}>
        <BlokHeader title="Trend over tijd — studies gestart per jaar" />
        <div className="px-5 pb-5">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={trendData} margin={{ top: 4, right: 8, bottom: 0, left: -16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
              <XAxis dataKey="jaar" tick={{ fontSize: 11, fill: "#a1a1aa" }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#a1a1aa" }} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
              <Line dataKey="alle"       name="Alle sponsoren"       stroke={C_ALLE}       strokeWidth={1.5} dot={false} />
              <Line dataKey="vig"        name="VIG-leden"            stroke={C_VIG}        strokeWidth={2}   dot={false} />
              <Line dataKey="industrie"  name="Industrie (niet-VIG)" stroke={C_INDUSTRIE}  strokeWidth={1.5} dot={false} />
              <Line dataKey="academisch" name="Academisch"           stroke={C_ACADEMISCH} strokeWidth={1.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Blok>

      {/* Fase + Steden */}
      <div className="grid grid-cols-2 gap-3">
        <Blok>
          <BlokHeader title="Fase verdeling" />
          <div className="space-y-1 px-5 pb-5">
            {faseData.map((f) => (
              <HBar key={f.fase} label={f.fase} count={f.count} max={faseMax} kleur={domeinKleur} />
            ))}
          </div>
        </Blok>

        <Blok>
          <BlokHeader title="Top steden" />
          <div className="divide-y divide-zinc-50 px-5 pb-3 dark:divide-zinc-800">
            {topSteden.map((s, i) => (
              <RangRij key={s.naam} rank={i + 1} naam={s.naam} count={s.count} max={stedenMax} />
            ))}
          </div>
        </Blok>
      </div>

      {/* Top ziekenhuizen */}
      <div className="grid grid-cols-2 gap-3">
        <Blok>
          <BlokHeader title="Top ziekenhuizen" />
          <div className="divide-y divide-zinc-50 px-5 pb-3 dark:divide-zinc-800">
            {topZkhTotaal.map((z, i) => (
              <RangRij key={z.naam} rank={i + 1} naam={z.naam} count={z.count} max={topZkhTotaal[0].count} />
            ))}
          </div>
        </Blok>

        <Blok>
          <BlokHeader title="Top ziekenhuizen — VIG-leden" />
          <div className="divide-y divide-zinc-50 px-5 pb-3 dark:divide-zinc-800">
            {topZkhVIG.map((z, i) => (
              <RangRij key={z.naam} rank={i + 1} naam={z.naam} count={z.count} max={topZkhVIG[0]?.count ?? 1} />
            ))}
          </div>
        </Blok>
      </div>
    </div>
  );
}
