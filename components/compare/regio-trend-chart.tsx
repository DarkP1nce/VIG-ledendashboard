"use client";

import { useEffect, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface RegioTrendRow {
  year: number;
  [key: string]: number | null;
}

export interface RegionMeta {
  key: string;
  label: string;
  color: string;
}

interface RegioTrendChartProps {
  data: RegioTrendRow[];
  regions: RegionMeta[];
}

export function RegioTrendChart({ data, regions }: RegioTrendChartProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (data.length < 2) return null;

  const activeRegions = regions.filter((r) =>
    data.some((row) => row[r.key] != null && (row[r.key] as number) > 0),
  );

  return (
    <div>
      <p className="mb-3 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
        Trend gewogen omzetaandeel per regio (%)
      </p>
      <div className="h-[220px] w-full">
        {mounted && (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#f1f5f9" strokeDasharray="0" vertical={false} />
              <XAxis
                dataKey="year"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#71717a", fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#71717a", fontSize: 12 }}
                width={38}
                tickFormatter={(v: number) => `${v}%`}
                domain={[0, "dataMax + 5"]}
              />
              <Tooltip
                cursor={{ stroke: "#e4e4e7", strokeWidth: 1 }}
                content={({ active, payload, label }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  return (
                    <div className="rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
                      <p className="font-medium text-vig-navy">{label}</p>
                      {payload
                        .filter((p) => p.value != null)
                        .sort((a, b) => (b.value as number) - (a.value as number))
                        .map((p) => {
                          const region = regions.find((r) => r.key === p.dataKey);
                          if (!region) return null;
                          return (
                            <p key={String(p.dataKey)} className="mt-1 flex items-center gap-2">
                              <span
                                className="inline-block h-2 w-2 shrink-0 rounded-full"
                                style={{ background: region.color }}
                              />
                              <span className="text-zinc-600">{region.label}</span>
                              <span className="ml-auto pl-3 font-medium tabular-nums text-vig-navy">
                                {Number(p.value).toFixed(1)}%
                              </span>
                            </p>
                          );
                        })}
                    </div>
                  );
                }}
              />
              {activeRegions.map((r) => (
                <Line
                  key={r.key}
                  type="monotone"
                  dataKey={r.key}
                  stroke={r.color}
                  strokeWidth={2}
                  dot={{ r: 3, strokeWidth: 0, fill: r.color }}
                  activeDot={{ r: 5, strokeWidth: 0 }}
                  isAnimationActive={false}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
