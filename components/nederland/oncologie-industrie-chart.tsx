"use client";

import { useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import type { IndustrieChartData } from "@/lib/trials";
import { INDICATIE_ORDER } from "@/lib/trials";
import { VIG_PHASE_HEX, VIG_TA_HEX } from "@/lib/vig-colors";

const FASEN = ["Fase 1", "Fase 2", "Fase 3", "Fase 4", "N/A"] as const;

const FASE_COLORS: Record<string, string> = {
  "Fase 1": VIG_PHASE_HEX[1],
  "Fase 2": VIG_PHASE_HEX[2],
  "Fase 3": VIG_PHASE_HEX[3],
  "Fase 4": VIG_PHASE_HEX[4],
  "N/A":    VIG_TA_HEX["Overig"],
};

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

function Legend() {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
      {FASEN.map((fase) => (
        <div key={fase} className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
          <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: FASE_COLORS[fase] }} />
          {fase}
        </div>
      ))}
    </div>
  );
}

const ALL_KEY = "__alle__";

function aggregeerAlle(allData: IndustrieChartData) {
  const totals: Record<number, Record<string, number>> = {};
  for (const rows of Object.values(allData)) {
    for (const row of rows) {
      if (!totals[row.jaar]) totals[row.jaar] = { "Fase 1": 0, "Fase 2": 0, "Fase 3": 0, "Fase 4": 0, "N/A": 0 };
      for (const fase of FASEN) totals[row.jaar][fase] += row[fase] ?? 0;
    }
  }
  return Object.entries(totals)
    .map(([jaar, v]) => ({ jaar: Number(jaar), ...v }))
    .sort((a, b) => a.jaar - b.jaar);
}

export function OncologieIndustrieChart({ allData }: { allData: IndustrieChartData }) {
  const [indicatie, setIndicatie] = useState(ALL_KEY);
  const data   = indicatie === ALL_KEY ? aggregeerAlle(allData) : (allData[indicatie] ?? []);
  const totaal = data.reduce((sum, d) => sum + FASEN.reduce((s, f) => s + ((d as Record<string, number>)[f] ?? 0), 0), 0);

  return (
    <div className="mt-6 rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            Industrie-gesponsord · per indicatie
          </p>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Nieuwe studies per startjaar (2020–{new Date().getFullYear()}), uitgesplitst naar fase
            {totaal > 0 && (
              <span className="ml-2 text-xs font-semibold text-vig-navy dark:text-zinc-200">
                — {totaal} totaal
              </span>
            )}
          </p>
        </div>
        <select
          value={indicatie}
          onChange={(e) => setIndicatie(e.target.value)}
          className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-sm text-zinc-700 focus:border-vig-blue focus:outline-none dark:border-white/10 dark:bg-zinc-800 dark:text-zinc-200"
        >
          <option value={ALL_KEY}>Alle ziektegebieden</option>
          {INDICATIE_ORDER.map((ind) => (
            <option key={ind} value={ind}>
              {ind.charAt(0).toUpperCase() + ind.slice(1)}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4">
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} barSize={36} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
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
            {FASEN.map((fase, i) => (
              <Bar
                key={fase}
                dataKey={fase}
                stackId="a"
                fill={FASE_COLORS[fase]}
                radius={i === FASEN.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
        <Legend />
      </div>
    </div>
  );
}
