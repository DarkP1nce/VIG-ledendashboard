"use client";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell,
} from "recharts";
import { VIG_TA_HEX } from "@/lib/vig-colors";
import { SLUIS_KLEUREN, SLUIS_VOLGORDE } from "@/lib/horizonscan";

// ── Types ─────────────────────────────────────────────────────────────────────

// Grafiek 1 — instroom per jaar per domein
export type InstroomJaarDomeinRij = { jaar: string } & { [domein: string]: number | string };

// Grafiek 2 — sluisstatus per domein (horizontaal gestapeld)
export type DomeinSluisRij = { domein: string } & { [status: string]: string | number };

// Grafiek 3 — verwachte instroom komende 2 jaar per domein
export interface InstroomKomendRij {
  domein: string;
  count:  number;
}

// ── Domein → VIG kleur ────────────────────────────────────────────────────────

const DOMEIN_KLEUR_MAP: [string, string][] = [
  ["Oncologi",      VIG_TA_HEX["Oncologie"]],
  ["Immunologi",    VIG_TA_HEX["Immunologie"]],
  ["Neurologi",     VIG_TA_HEX["Neurologie"]],
  ["Cardiologi",    VIG_TA_HEX["Cardiologie"]],
  ["Hematologi",    VIG_TA_HEX["Hematologie"]],
  ["Infecti",       VIG_TA_HEX["Infectieziekten"]],
  ["Zeldzame",      VIG_TA_HEX["Zeldzame Ziekten"]],
  ["Gastro",        VIG_TA_HEX["Gastro-enterologie"]],
  ["Dermatologi",   VIG_TA_HEX["Dermatologie"]],
  ["Respiratoir",   VIG_TA_HEX["Respiratoire Ziekten"]],
  ["Long",          VIG_TA_HEX["Respiratoire Ziekten"]],
  ["Psychiatr",     VIG_TA_HEX["Psychiatrie"]],
  ["Endocrinologi", VIG_TA_HEX["Endocrinologie / Metabolisme"]],
  ["Stofwisseling", VIG_TA_HEX["Endocrinologie / Metabolisme"]],
  ["Oogheelkunde",  VIG_TA_HEX["Oogheelkunde"]],
  ["Bloedziekten",  VIG_TA_HEX["Hematologie"]],
];

export function domeinKleur(domein: string): string {
  const lower = domein.toLowerCase();
  for (const [key, hex] of DOMEIN_KLEUR_MAP) {
    if (lower.includes(key.toLowerCase())) return hex;
  }
  return VIG_TA_HEX["Overig"];
}

// ── Tooltips ──────────────────────────────────────────────────────────────────

interface TooltipProps {
  active?:  boolean;
  payload?: { name: string; value: number; color: string }[];
  label?:   string;
}

function StackedTooltip({ active, payload, label }: TooltipProps) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s, p) => s + (p.value ?? 0), 0);
  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 shadow-lg dark:border-white/10 dark:bg-zinc-900">
      <p className="mb-2 max-w-[200px] truncate text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{label}</p>
      {[...payload].reverse().map((p) =>
        p.value > 0 ? (
          <div key={p.name} className="flex items-center gap-2 text-xs">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: p.color }} />
            <span className="truncate text-zinc-500 dark:text-zinc-400">{p.name}</span>
            <span className="ml-auto pl-4 font-semibold tabular-nums text-zinc-800 dark:text-zinc-100">{p.value}</span>
          </div>
        ) : null
      )}
      <div className="mt-2 border-t border-zinc-100 pt-1.5 dark:border-white/5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-400">Totaal</span>
          <span className="font-semibold tabular-nums text-vig-navy dark:text-white">{total}</span>
        </div>
      </div>
    </div>
  );
}

function SimpleTooltip({ active, payload, label }: TooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 shadow-lg dark:border-white/10 dark:bg-zinc-900">
      <p className="mb-1.5 max-w-[180px] truncate text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{label}</p>
      <div className="flex items-center gap-2 text-xs">
        <span className="text-zinc-500 dark:text-zinc-400">Middelen</span>
        <span className="ml-auto pl-4 font-semibold tabular-nums text-zinc-800 dark:text-zinc-100">{payload[0]?.value}</span>
      </div>
    </div>
  );
}

// ── Grafiek 1 — Instroom per jaar per domein ──────────────────────────────────

interface Grafiek1Props {
  data:     InstroomJaarDomeinRij[];
  domeinen: string[];
}

export function InstroomJaarDomeinChart({ data, domeinen }: Grafiek1Props) {
  return (
    <div className="mt-6 rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">
      <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
        Verwachte instroom per jaar per domein
      </p>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Sluisrelevante middelen per registratiejaar, gesplitst naar ziektegebied
      </p>

      <div className="mt-4">
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={data} barSize={44} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.06} />
            <XAxis
              dataKey="jaar"
              tick={{ fontSize: 12, fill: "currentColor", opacity: 0.5 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "currentColor", opacity: 0.45 }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip content={<StackedTooltip />} cursor={{ fill: "currentColor", opacity: 0.04 }} />
            {domeinen.map((domein, i) => (
              <Bar
                key={domein}
                dataKey={domein}
                stackId="a"
                fill={domeinKleur(domein)}
                radius={i === domeinen.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
          {domeinen.map((domein) => (
            <div key={domein} className="flex items-center gap-1.5 text-[10px] text-zinc-500 dark:text-zinc-400">
              <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: domeinKleur(domein) }} />
              {domein}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Grafiek 2 — Sluisstatus per domein (horizontaal gestapeld) ────────────────

export function SluisStatusDomeinChart({ data }: { data: DomeinSluisRij[] }) {
  return (
    <div className="mt-6 rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">
      <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
        Sluisstatus per ziektegebied
      </p>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Verdeling van sluisstatussen per domein
      </p>

      <div className="mt-4">
        <ResponsiveContainer width="100%" height={Math.max(200, data.length * 36)}>
          <BarChart
            data={data}
            layout="vertical"
            barSize={20}
            margin={{ top: 0, right: 40, left: 8, bottom: 0 }}
          >
            <CartesianGrid horizontal={false} stroke="currentColor" strokeOpacity={0.06} />
            <XAxis
              type="number"
              tick={{ fontSize: 11, fill: "currentColor", opacity: 0.45 }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <YAxis
              type="category"
              dataKey="domein"
              width={130}
              tick={{ fontSize: 10, fill: "currentColor", opacity: 0.6 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: string) => v.length > 18 ? v.slice(0, 17) + "…" : v}
            />
            <Tooltip content={<StackedTooltip />} cursor={{ fill: "currentColor", opacity: 0.04 }} />
            {SLUIS_VOLGORDE.map((status, i) => (
              <Bar
                key={status}
                dataKey={status}
                name={status}
                stackId="a"
                fill={SLUIS_KLEUREN[status]}
                radius={i === SLUIS_VOLGORDE.length - 1 ? [0, 6, 6, 0] : [0, 0, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
          {SLUIS_VOLGORDE.map((status) => (
            <div key={status} className="flex items-center gap-1.5 text-[10px] text-zinc-500 dark:text-zinc-400">
              <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: SLUIS_KLEUREN[status] }} />
              {status}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Grafiek 3 — Verwachte instroom komende 2 jaar per domein ──────────────────

export function InstroomKomend2JaarChart({ data }: { data: InstroomKomendRij[] }) {
  return (
    <div className="mt-6 rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">
      <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
        Verwachte instroom 2026–2027 per domein
      </p>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Middelen met positieve CHMP-opinie of geregistreerd, verwacht in 2026 of 2027
      </p>

      <div className="mt-4">
        <ResponsiveContainer width="100%" height={Math.max(160, data.length * 32)}>
          <BarChart
            data={data}
            layout="vertical"
            barSize={18}
            margin={{ top: 0, right: 40, left: 8, bottom: 0 }}
          >
            <CartesianGrid horizontal={false} stroke="currentColor" strokeOpacity={0.06} />
            <XAxis
              type="number"
              tick={{ fontSize: 11, fill: "currentColor", opacity: 0.45 }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <YAxis
              type="category"
              dataKey="domein"
              width={130}
              tick={{ fontSize: 10, fill: "currentColor", opacity: 0.6 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: string) => v.length > 18 ? v.slice(0, 17) + "…" : v}
            />
            <Tooltip content={<SimpleTooltip />} cursor={{ fill: "currentColor", opacity: 0.04 }} />
            <Bar dataKey="count" radius={[0, 6, 6, 0]}>
              {data.map((entry) => (
                <Cell key={entry.domein} fill={domeinKleur(entry.domein)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
