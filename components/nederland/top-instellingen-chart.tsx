"use client";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from "recharts";
import type { InstellingCount } from "@/lib/trials";
import { VIG_GEO_HEX } from "@/lib/vig-colors";

const GEO_COLORS = Object.values(VIG_GEO_HEX); // 6 colors, cycled across 10 bars

interface TooltipProps {
  active?:  boolean;
  payload?: { value: number }[];
  label?:   string;
}

function CustomTooltip({ active, payload, label }: TooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 shadow-lg dark:border-white/10 dark:bg-zinc-900">
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Instelling</p>
      <p className="text-xs text-zinc-700 dark:text-zinc-200">{label}</p>
      <p className="mt-1 text-sm font-semibold tabular-nums text-vig-navy dark:text-white">
        {payload[0].value} studies
      </p>
    </div>
  );
}

export function TopInstellingenChart({ data }: { data: InstellingCount[] }) {
  const formatted = [...data].reverse();

  return (
    <div className="rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">
      <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
        Meest actieve instellingen
      </p>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Top 10 Nederlandse instellingen op basis van aantal klinische studies (alle jaren)
      </p>

      <div className="mt-4">
        <ResponsiveContainer width="100%" height={320}>
          <BarChart
            layout="vertical"
            data={formatted}
            barSize={18}
            margin={{ top: 0, right: 32, left: 8, bottom: 0 }}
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
              dataKey="naam"
              width={190}
              tick={{ fontSize: 11, fill: "currentColor", opacity: 0.7 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: "currentColor", opacity: 0.04 }} />
            <Bar dataKey="count" radius={[0, 6, 6, 0]}>
              {formatted.map((entry, i) => (
                <Cell
                  key={entry.naam}
                  fill={GEO_COLORS[i % GEO_COLORS.length]}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
