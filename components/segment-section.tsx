"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { SegmentPie } from "@/components/charts/segment-pie";
import type { YearlySegments } from "@/data/segments";
import { cn } from "@/lib/utils";

function YearDropdown({
  years,
  value,
  onChange,
}: {
  years: number[];
  value: number;
  onChange: (year: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded-xl bg-zinc-100 px-3 py-1.5 text-sm font-semibold text-zinc-800 transition duration-[160ms] ease-out hover:bg-zinc-200 active:scale-[0.97] active:bg-zinc-300"
      >
        {value}
        <ChevronDown
          className={cn(
            "h-4 w-4 text-zinc-400 transition-transform duration-200",
            open && "rotate-180"
          )}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: -6 }}
            transition={{ duration: 0.14, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute left-0 top-full z-20 mt-2 min-w-[88px] origin-top-left overflow-hidden rounded-2xl border border-zinc-200/70 bg-white/90 py-1.5 shadow-xl shadow-zinc-900/10 backdrop-blur-xl"
          >
            {years.map((year) => (
              <button
                key={year}
                type="button"
                onClick={() => {
                  onChange(year);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center gap-2.5 px-3.5 py-[7px] text-sm transition-colors",
                  year === value
                    ? "font-semibold text-vig-navy"
                    : "font-medium text-zinc-500 hover:bg-zinc-50/80 hover:text-zinc-800"
                )}
              >
                <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                  {year === value && (
                    <Check className="h-3.5 w-3.5 text-vig-blue" strokeWidth={2.5} />
                  )}
                </span>
                {year}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface SegmentSectionProps {
  allYears: YearlySegments[];
  source?: string;
}

export function SegmentSection({ allYears, source }: SegmentSectionProps) {
  const sorted = [...allYears].sort((a, b) => b.fiscalYear - a.fiscalYear);
  const [selectedYear, setSelectedYear] = useState(sorted[0]?.fiscalYear);
  const data = sorted.find((y) => y.fiscalYear === selectedYear) ?? sorted[0];

  if (!data) return null;

  return (
    <div className="rounded-2xl border bg-white p-6 shadow-card">
      <div className="flex items-center gap-3">
        {sorted.length > 1 && (
          <YearDropdown
            years={sorted.map((y) => y.fiscalYear)}
            value={selectedYear!}
            onChange={setSelectedYear}
          />
        )}
        <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
          Segmentoverzicht
        </span>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            Ziektegebieden
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            Aandeel van omzet, boekjaar {data.fiscalYear}.
          </p>
          <div className="mt-6">
            <SegmentPie
              ariaLabel="Verdeling per ziektegebied"
              data={data.therapeuticAreas.map((t) => ({
                name: t.name,
                revenueShare: t.revenueShare,
              }))}
            />
          </div>
        </div>

        <div className="lg:border-l lg:pl-6">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            Geografische omzet
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            Aandeel van omzet, boekjaar {data.fiscalYear}.
          </p>
          <div className="mt-6">
            <SegmentPie
              ariaLabel="Verdeling per regio"
              data={data.geographicSegments.map((g) => ({
                name: g.region,
                revenueShare: g.revenueShare,
              }))}
            />
          </div>
        </div>
      </div>

      {source && (
        <p className="mt-6 text-xs text-zinc-400">Bron: {source}</p>
      )}
    </div>
  );
}
