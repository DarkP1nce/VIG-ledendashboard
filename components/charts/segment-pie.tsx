"use client";

import { useEffect, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Sector, Tooltip } from "recharts";

export interface SegmentDatum {
  name: string;
  revenueShare: number;
}

interface SegmentPieProps {
  data: SegmentDatum[];
  ariaLabel?: string;
}

const COLORS = [
  "#C5BA7A",
  "#003087",
  "#9BC2D2",
  "#E8683C",
  "#E8A0B8",
  "#7A1D4A",
  "#1B5D4C",
  "#A63060",
  "#4A8EA8",
  "#C8A87A",
  "#BEBEBE",
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function ActiveShape(props: any) {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
  return (
    <Sector
      cx={cx}
      cy={cy}
      innerRadius={innerRadius - 2}
      outerRadius={outerRadius + 7}
      startAngle={startAngle}
      endAngle={endAngle}
      fill={fill}
    />
  );
}

export function SegmentPie({ data, ariaLabel }: SegmentPieProps) {
  const [mounted, setMounted] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => setMounted(true), []);

  if (data.length === 0) {
    return (
      <div className="flex h-[260px] items-center justify-center rounded-xl border border-dashed border-zinc-200 text-sm text-zinc-500">
        Geen data.
      </div>
    );
  }

  return (
    <div
      className="grid grid-cols-[180px_minmax(0,1fr)] items-center gap-6"
      aria-label={ariaLabel}
    >
      <div className="h-[180px]">
        {mounted && (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="revenueShare"
                nameKey="name"
                innerRadius={50}
                outerRadius={85}
                paddingAngle={2}
                isAnimationActive={false}
                stroke="white"
                strokeWidth={2}
                activeShape={ActiveShape}
                onMouseEnter={(_: unknown, index: number) => setActiveIndex(index)}
                onMouseLeave={() => setActiveIndex(null)}
              >
                {data.map((_, i) => (
                  <Cell
                    key={i}
                    fill={COLORS[i % COLORS.length]}
                    opacity={activeIndex !== null && activeIndex !== i ? 0.5 : 1}
                    style={{ transition: "opacity 150ms ease-out" }}
                  />
                ))}
              </Pie>
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const p = payload[0];
                  return (
                    <div className="rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
                      <p className="font-medium text-vig-navy">{p.name}</p>
                      <p className="mt-0.5 tabular-nums text-zinc-600">
                        {Number(p.value).toFixed(0)}% van omzet
                      </p>
                    </div>
                  );
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>

      <ul className="space-y-1.5 text-sm">
        {data.map((item, i) => (
          <li
            key={item.name}
            className="flex cursor-default items-center justify-between gap-3 rounded-lg px-1.5 py-0.5"
            style={{
              opacity: activeIndex !== null && activeIndex !== i ? 0.4 : 1,
              transition: "opacity 150ms ease-out",
            }}
            onMouseEnter={() => setActiveIndex(i)}
            onMouseLeave={() => setActiveIndex(null)}
          >
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="inline-block shrink-0 rounded-sm"
                style={{
                  background: COLORS[i % COLORS.length],
                  width: activeIndex === i ? 13 : 10,
                  height: activeIndex === i ? 13 : 10,
                  transition: "width 150ms ease-out, height 150ms ease-out",
                }}
              />
              <span className="truncate text-zinc-700">{item.name}</span>
            </span>
            <span className="shrink-0 font-medium tabular-nums text-vig-navy">
              {item.revenueShare}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
