"use client";

import { useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import type { VigLidChartData } from "@/lib/trials";
import { VIG_TA_HEX } from "@/lib/vig-colors";
import { companies } from "@/data/companies";

const FASEN = ["Fase 1", "Fase 2", "Fase 3", "Fase 4", "N/A"] as const;

const FASE_COLORS: Record<string, string> = {
  "Fase 1": VIG_TA_HEX["Endocrinologie / Metabolisme"], // #E8A0B8 roze
  "Fase 2": VIG_TA_HEX["Cardiologie"],                  // #E8683C oranje
  "Fase 3": VIG_TA_HEX["Vaccins"],                      // #C8A87A warm bruin
  "Fase 4": VIG_TA_HEX["Botgezondheid"],                // #A89268 donker bruin
  "N/A":    VIG_TA_HEX["Overig"],                       // #BEBEBE grijs
};

const SORTED_COMPANIES = [...companies].sort((a, b) =>
  a.shortName.localeCompare(b.shortName, "nl"),
);

const INDICATIE_HEX: Record<string, string> = {
  "oncologie":        VIG_TA_HEX["Oncologie"],
  "infectieziekten":  VIG_TA_HEX["Infectieziekten"],
  "hart en vaat":     VIG_TA_HEX["Cardiologie"],
  "neurologie":       VIG_TA_HEX["Neurologie"],
  "immunologie":      VIG_TA_HEX["Immunologie"],
  "metabolisme":      VIG_TA_HEX["Endocrinologie / Metabolisme"],
  "zeldzame ziekten": VIG_TA_HEX["Zeldzame Ziekten"],
  "psychiatrie":      VIG_TA_HEX["Psychiatrie"],
  "longziekten":      VIG_TA_HEX["Respiratoire Ziekten"],
  "overig":           VIG_TA_HEX["Overig"],
};

// ── Tooltip ───────────────────────────────────────────────────────────────────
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

// ── CompanyOption — optie met logo in de selector ─────────────────────────────
function CompanySelector({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const selected = SORTED_COMPANIES.find((c) => c.shortName === value);

  return (
    <div className="flex items-center gap-2">
      {selected?.logoUrl && (
        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white shadow-[inset_0_0_0_1px_rgba(0,0,0,0.07),0_1px_2px_rgba(0,0,0,0.04)]">
          <img src={selected.logoUrl} alt={selected.shortName} className="h-4 w-4 object-contain" />
        </span>
      )}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-sm text-zinc-700 focus:border-vig-blue focus:outline-none dark:border-white/10 dark:bg-zinc-800 dark:text-zinc-200"
      >
        {SORTED_COMPANIES.map((c) => (
          <option key={c.shortName} value={c.shortName}>
            {c.shortName}
          </option>
        ))}
      </select>
    </div>
  );
}

// ── Hoofdcomponent ─────────────────────────────────────────────────────────────
export function VigLidJaarChart({ allData }: { allData: VigLidChartData }) {
  const [bedrijf, setBedrijf] = useState(SORTED_COMPANIES[0].shortName);
  const lidData   = allData[bedrijf];
  const data      = lidData?.jaarFase ?? [];
  const totaal    = data.reduce(
    (sum, d) => sum + (d["Fase 1"] + d["Fase 2"] + d["Fase 3"] + d["Fase 4"] + d["N/A"]),
    0,
  );

  const indicatieRanking = Object.entries(lidData?.byIndicatie ?? {})
    .sort((a, b) => b[1] - a[1])
    .filter(([, n]) => n > 0);

  return (
    <div className="mt-6 rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            Studies per VIG-lid · per jaar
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
        <CompanySelector value={bedrijf} onChange={setBedrijf} />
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

        {/* Indicatiegebieden */}
        {indicatieRanking.length > 0 && (
          <div className="mt-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Indicatiegebieden
            </p>
            <div className="flex flex-wrap gap-1.5">
              {indicatieRanking.map(([ind, n]) => (
                <span
                  key={ind}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                  style={{
                    backgroundColor: `${INDICATIE_HEX[ind] ?? "#BEBEBE"}18`,
                    color: INDICATIE_HEX[ind] ?? "#888",
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: INDICATIE_HEX[ind] ?? "#BEBEBE" }}
                  />
                  <span className="capitalize">{ind}</span>
                  <span className="opacity-60">{n}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
