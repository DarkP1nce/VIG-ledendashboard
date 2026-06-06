"use client";

import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import type { KwartaalCount } from "@/lib/trials";
import { VIG_TA_HEX } from "@/lib/vig-colors";

const COLOR_TOTAAL    = VIG_TA_HEX["Neurologie"];  // powder blue
const COLOR_INDUSTRIE = VIG_TA_HEX["Cardiologie"]; // orange-coral

interface TooltipProps {
  active?:  boolean;
  payload?: { name: string; value: number; color: string }[];
  label?:   string;
}

function CustomTooltip({ active, payload, label }: TooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 shadow-lg dark:border-white/10 dark:bg-zinc-900">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{label}</p>
      {[...payload].reverse().map((p) => (
        <div key={p.name} className="flex items-center gap-2 text-xs">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: p.color }} />
          <span className="text-zinc-500 dark:text-zinc-400">{p.name}</span>
          <span className="ml-auto pl-4 font-semibold tabular-nums text-zinc-800 dark:text-zinc-100">{p.value}</span>
        </div>
      ))}
    </div>
  );
}

function shortLabel(label: string) {
  // Show only Q1 of each year as year marker, others as Q-number only
  const [jaar, q] = label.split(" ");
  return q === "Q1" ? jaar : q;
}

export function KwartaalTrendChart({ data }: { data: KwartaalCount[] }) {
  return (
    <div className="mt-6 rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">
      <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
        Kwartaal trendlijn
      </p>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Nieuwe studies per kwartaal — totaal versus industrie-gesponsord
      </p>

      <div className="mt-4">
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={data} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.06} />
            <XAxis
              dataKey="label"
              tickFormatter={shortLabel}
              tick={{ fontSize: 11, fill: "currentColor", opacity: 0.5 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "currentColor", opacity: 0.45 }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ stroke: "currentColor", strokeOpacity: 0.1 }} />
            <Line
              type="monotone"
              dataKey="totaal"
              name="Totaal"
              stroke={COLOR_TOTAAL}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
            <Line
              type="monotone"
              dataKey="industrie"
              name="Industrie"
              stroke={COLOR_INDUSTRIE}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
          </LineChart>
        </ResponsiveContainer>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            <span className="h-0.5 w-4 rounded-full" style={{ background: COLOR_TOTAAL }} />
            Totaal
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            <span className="h-0.5 w-4 rounded-full" style={{ background: COLOR_INDUSTRIE }} />
            Industrie
          </div>
        </div>
      </div>
    </div>
  );
}
