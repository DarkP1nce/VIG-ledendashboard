"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { Company } from "@/data/companies";
import type { CompanyAnnualData } from "./indexed-revenue-chart";

interface RdPctChartProps {
  companies: Company[];
  annualByTicker: Record<string, CompanyAnnualData["data"]>;
}

export function RdPctLineChart({ companies, annualByTicker }: RdPctChartProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { rows, validCompanies } = useMemo(() => {
    const yearsSet = new Set<number>();
    for (const c of companies) {
      for (const p of annualByTicker[c.ticker] ?? []) {
        if (p.revenue != null && p.researchAndDevelopment != null) {
          yearsSet.add(new Date(p.endDate).getUTCFullYear());
        }
      }
    }

    const valid = companies.filter((c) =>
      (annualByTicker[c.ticker] ?? []).some(
        (p) => p.revenue != null && p.researchAndDevelopment != null,
      ),
    );

    const years = [...yearsSet].sort((a, b) => a - b);
    const built = years.map((year) => {
      const row: Record<string, unknown> = { year };
      for (const c of valid) {
        const p = (annualByTicker[c.ticker] ?? []).find(
          (pt) =>
            new Date(pt.endDate).getUTCFullYear() === year &&
            pt.revenue != null &&
            pt.researchAndDevelopment != null,
        );
        if (p?.revenue && p.researchAndDevelopment != null) {
          row[c.ticker] = +((p.researchAndDevelopment / p.revenue) * 100).toFixed(1);
        }
      }
      return row;
    });

    return { rows: built, validCompanies: valid };
  }, [companies, annualByTicker]);

  if (!mounted || rows.length === 0 || validCompanies.length === 0) {
    return (
      <div className="flex h-[320px] items-center justify-center rounded-xl border border-dashed border-zinc-200 text-sm text-zinc-500">
        Geen R&D-data beschikbaar voor de geselecteerde bedrijven.
      </div>
    );
  }

  return (
    <div className="h-[320px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 24, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#f1f5f9" strokeDasharray="0" vertical={false} />
          <XAxis
            dataKey="year"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#a1a1aa", fontSize: 11 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#a1a1aa", fontSize: 11 }}
            tickFormatter={(v: number) => `${v}%`}
            width={40}
          />
          <Tooltip
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              return (
                <div className="rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
                  <p className="mb-1.5 font-semibold text-vig-navy">{label}</p>
                  {payload
                    .filter((e) => e.value != null)
                    .sort((a, b) => (b.value as number) - (a.value as number))
                    .map((e) => {
                      const c = validCompanies.find((co) => co.ticker === e.dataKey);
                      return (
                        <div key={e.dataKey as string} className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: e.color }}
                          />
                          <span className="text-zinc-600">{c?.shortName ?? String(e.dataKey)}:</span>
                          <span className="font-medium tabular-nums text-zinc-900">
                            {(e.value as number).toFixed(1)}%
                          </span>
                        </div>
                      );
                    })}
                </div>
              );
            }}
          />
          {validCompanies.map((c) => (
            <Line
              key={c.ticker}
              type="monotone"
              dataKey={c.ticker}
              stroke={c.color}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 0 }}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
