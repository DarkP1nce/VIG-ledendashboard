"use client";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { FASE_VOLGORDE, FASE_KLEUREN, type DomeinFaseRij } from "@/lib/horizonscan";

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

export function DomeinFaseChart({ data }: { data: DomeinFaseRij[] }) {
  return (
    <div className="rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">
      <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
        Pipeline per domein
      </p>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Alle middelen per therapeutisch domein — uitgesplitst naar registratiefase
      </p>

      <div className="mt-4">
        <ResponsiveContainer width="100%" height={Math.max(320, data.length * 28)}>
          <BarChart
            layout="vertical"
            data={data}
            barSize={16}
            margin={{ top: 0, right: 48, left: 8, bottom: 0 }}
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
              width={210}
              tick={{ fontSize: 11, fill: "currentColor", opacity: 0.7 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: "currentColor", opacity: 0.04 }} />
            {FASE_VOLGORDE.map((fase, i) => (
              <Bar
                key={fase}
                dataKey={fase}
                name={fase}
                stackId="a"
                fill={FASE_KLEUREN[fase]}
                radius={i === FASE_VOLGORDE.length - 1 ? [0, 6, 6, 0] : [0, 0, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
          {FASE_VOLGORDE.map((fase) => (
            <div key={fase} className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: FASE_KLEUREN[fase] }} />
              {fase}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
