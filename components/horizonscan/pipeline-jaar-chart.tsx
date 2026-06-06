"use client";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import type { PipelineJaarRij } from "@/lib/horizonscan";

const SEGMENTEN = [
  { key: "nieuwe_middelen",         label: "Nieuwe middelen",         kleur: "#9BC2D2" },
  { key: "indicatie_uitbreidingen", label: "Indicatie-uitbreidingen", kleur: "#C5BA7A" },
  { key: "biosimilars",             label: "Biosimilars",             kleur: "#003087" },
  { key: "generiek",                label: "Generiek",                kleur: "#BEBEBE" },
] as const;

interface TooltipProps {
  active?:  boolean;
  payload?: { name: string; value: number; color: string }[];
  label?:   string | number;
}

function CustomTooltip({ active, payload, label }: TooltipProps) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s, p) => s + (p.value ?? 0), 0);
  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 shadow-lg dark:border-white/10 dark:bg-zinc-900">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{label}</p>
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

export function PipelineJaarChart({ data }: { data: PipelineJaarRij[] }) {
  const totaal = data.reduce((s, r) => s + r.nieuwe_middelen + r.indicatie_uitbreidingen + r.biosimilars + r.generiek, 0);

  return (
    <div className="rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            Verwachte EMA-registraties per jaar
          </p>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Pipeline 2025–2028 — uitgesplitst naar type middel
            {totaal > 0 && (
              <span className="ml-2 text-xs font-semibold text-vig-navy dark:text-zinc-200">
                — {totaal} totaal
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="mt-4">
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} barSize={52} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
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
            <Tooltip content={<CustomTooltip />} cursor={{ fill: "currentColor", opacity: 0.04 }} />
            {SEGMENTEN.map((seg, i) => (
              <Bar
                key={seg.key}
                dataKey={seg.key}
                name={seg.label}
                stackId="a"
                fill={seg.kleur}
                radius={i === SEGMENTEN.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
          {SEGMENTEN.map((seg) => (
            <div key={seg.key} className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: seg.kleur }} />
              {seg.label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
