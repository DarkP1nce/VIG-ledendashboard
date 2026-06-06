"use client";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { SLUIS_VOLGORDE, SLUIS_KLEUREN, type DomeinSluisRij } from "@/lib/horizonscan";

interface TooltipProps {
  active?:  boolean;
  payload?: { name: string; value: number; color: string }[];
  label?:   string;
}

function CustomTooltip({ active, payload, label }: TooltipProps) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s, p) => s + (p.value ?? 0), 0);
  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 shadow-lg dark:border-white/10 dark:bg-zinc-900">
      <p className="mb-2 max-w-[200px] text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{label}</p>
      {[...payload].reverse().map((p) =>
        p.value > 0 ? (
          <div key={p.name} className="flex items-center gap-2 text-xs">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: p.color }} />
            <span className="text-zinc-500 dark:text-zinc-400">{p.name}</span>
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

// Kort het domeinnaam in voor de X-as
function kortDomein(naam: string): string {
  const map: Record<string, string> = {
    "Oncologische aandoeningen":        "Oncologie",
    "Neurologische aandoeningen":       "Neurologie",
    "Chronische immuunziekten":         "Immunologie",
    "Stofwisseling en Endocrinologie":  "Metab. / Endo.",
    "Hart- en vaatziekten":             "Cardiologie",
    "Infectieziekten en vaccins":       "Infectieziekten",
    "Psychiatrische aandoeningen":      "Psychiatrie",
    "Longaandoeningen":                 "Longziekten",
    "Bloedziekten":                     "Hematologie",
    "Maagdarmaandoeningen":             "GI",
  };
  return map[naam] ?? (naam.length > 14 ? naam.slice(0, 13) + "…" : naam);
}

export function SluisDomeinChart({ data }: { data: DomeinSluisRij[] }) {
  const chartData = data.map((r) => ({ ...r, domein: kortDomein(r.domein) }));

  return (
    <div className="rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">
      <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
        Sluisstatus per domein
      </p>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Middelen met een sluisrelevante status — per therapeutisch domein
      </p>

      <div className="mt-4">
        <ResponsiveContainer width="100%" height={290}>
          <BarChart
            data={chartData}
            barSize={28}
            margin={{ top: 4, right: 8, left: -16, bottom: 72 }}
          >
            <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.06} />
            <XAxis
              dataKey="domein"
              tick={{ fontSize: 10, fill: "currentColor", opacity: 0.65 }}
              axisLine={false}
              tickLine={false}
              interval={0}
              angle={-40}
              textAnchor="end"
              height={72}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "currentColor", opacity: 0.45 }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: "currentColor", opacity: 0.04 }} />
            {SLUIS_VOLGORDE.map((status, i) => (
              <Bar
                key={status}
                dataKey={status}
                name={status}
                stackId="a"
                fill={SLUIS_KLEUREN[status]}
                radius={i === SLUIS_VOLGORDE.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>

        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
          {SLUIS_VOLGORDE.map((status) => (
            <div key={status} className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: SLUIS_KLEUREN[status] }} />
              {status}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
