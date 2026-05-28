"use client";

import { useEffect, useRef, useState } from "react";
import { ComposableMap, Geographies, Geography, Marker } from "react-simple-maps";

const GEO_URL =
  "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json";

type RegionKey =
  | "North America"
  | "Europe"
  | "Japan"
  | "Asia-Pacific (excl. Japan)"
  | "Latin America"
  | "Rest of World";

// Fixed geographic center per pharma region (longitude, latitude)
const REGION_CENTERS: Partial<Record<RegionKey, [number, number]>> = {
  "North America":              [-105, 50],
  "Europe":                     [15, 53],
  "Japan":                      [142, 38],
  "Asia-Pacific (excl. Japan)": [108, 6],
  "Latin America":              [-62, -12],
  "Rest of World":              [28, 7],
};

// Short Dutch labels for map badges
const REGION_SHORT_NL: Partial<Record<RegionKey, string>> = {
  "North America":              "N-Amerika",
  "Europe":                     "Europa",
  "Japan":                      "Japan",
  "Asia-Pacific (excl. Japan)": "Azië-Pac.",
  "Latin America":              "L-Amerika",
  "Rest of World":              "Overig",
};

// ISO 3166-1 numeric → pharma geographic region
const COUNTRY_REGION: Partial<Record<number, RegionKey>> = {
  // North America
  840: "North America", 124: "North America",
  // Latin America
  484: "Latin America", 76: "Latin America", 32: "Latin America",
  170: "Latin America", 152: "Latin America", 604: "Latin America",
  862: "Latin America", 218: "Latin America", 68: "Latin America",
  600: "Latin America", 858: "Latin America", 320: "Latin America",
  340: "Latin America", 222: "Latin America", 558: "Latin America",
  188: "Latin America", 591: "Latin America", 192: "Latin America",
  214: "Latin America", 332: "Latin America", 388: "Latin America",
  44: "Latin America", 84: "Latin America", 52: "Latin America",
  780: "Latin America", 328: "Latin America", 740: "Latin America",
  308: "Latin America", 662: "Latin America", 670: "Latin America",
  28: "Latin America", 212: "Latin America",
  // Europe (incl. Russia, Turkey, Caucasus)
  826: "Europe", 250: "Europe", 276: "Europe", 380: "Europe",
  724: "Europe", 528: "Europe", 752: "Europe", 756: "Europe",
  208: "Europe", 578: "Europe", 246: "Europe", 620: "Europe",
  56: "Europe", 40: "Europe", 616: "Europe", 203: "Europe",
  348: "Europe", 642: "Europe", 100: "Europe", 300: "Europe",
  191: "Europe", 688: "Europe", 703: "Europe", 705: "Europe",
  233: "Europe", 428: "Europe", 440: "Europe", 442: "Europe",
  470: "Europe", 196: "Europe", 372: "Europe", 352: "Europe",
  643: "Europe", 804: "Europe", 112: "Europe", 498: "Europe",
  792: "Europe", 70: "Europe", 807: "Europe", 8: "Europe",
  499: "Europe", 268: "Europe", 51: "Europe", 31: "Europe",
  // Japan
  392: "Japan",
  // Asia-Pacific (excl. Japan)
  156: "Asia-Pacific (excl. Japan)", 344: "Asia-Pacific (excl. Japan)",
  158: "Asia-Pacific (excl. Japan)", 410: "Asia-Pacific (excl. Japan)",
  496: "Asia-Pacific (excl. Japan)", 360: "Asia-Pacific (excl. Japan)",
  418: "Asia-Pacific (excl. Japan)", 458: "Asia-Pacific (excl. Japan)",
  104: "Asia-Pacific (excl. Japan)", 608: "Asia-Pacific (excl. Japan)",
  702: "Asia-Pacific (excl. Japan)", 764: "Asia-Pacific (excl. Japan)",
  626: "Asia-Pacific (excl. Japan)", 704: "Asia-Pacific (excl. Japan)",
  96: "Asia-Pacific (excl. Japan)", 116: "Asia-Pacific (excl. Japan)",
  356: "Asia-Pacific (excl. Japan)", 50: "Asia-Pacific (excl. Japan)",
  64: "Asia-Pacific (excl. Japan)", 524: "Asia-Pacific (excl. Japan)",
  144: "Asia-Pacific (excl. Japan)", 586: "Asia-Pacific (excl. Japan)",
  4: "Asia-Pacific (excl. Japan)", 36: "Asia-Pacific (excl. Japan)",
  554: "Asia-Pacific (excl. Japan)", 598: "Asia-Pacific (excl. Japan)",
  398: "Asia-Pacific (excl. Japan)", 417: "Asia-Pacific (excl. Japan)",
  762: "Asia-Pacific (excl. Japan)", 795: "Asia-Pacific (excl. Japan)",
  860: "Asia-Pacific (excl. Japan)",
  // Everything else is Rest of World (default)
};

export interface RegioMapDatum {
  region: { key: string; label: string; color: string };
  stackedPct: number;
  avgPct: number;
  coverageCount: number;
}

interface RegioWorldMapProps {
  regionData: RegioMapDatum[];
  companiesCount: number;
  selectedYear: number;
}

export function RegioWorldMap({
  regionData,
  companiesCount,
  selectedYear,
}: RegioWorldMapProps) {
  const [mounted, setMounted] = useState(false);
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    regionKey: string;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  const byKey = Object.fromEntries(regionData.map((r) => [r.region.key, r]));
  const maxPct = Math.max(...regionData.map((r) => r.stackedPct), 1);
  const restData = byKey["Rest of World"];

  function getRegionKey(numericId: number): RegionKey {
    return COUNTRY_REGION[numericId] ?? "Rest of World";
  }

  function getColor(numericId: number): string {
    const key = getRegionKey(numericId);
    return byKey[key]?.region.color ?? restData?.region.color ?? "#94a3b8";
  }

  function getOpacity(numericId: number): number {
    const key = getRegionKey(numericId);
    const r = byKey[key];
    if (!r || r.stackedPct === 0) return 0.1;
    return 0.22 + (r.stackedPct / maxPct) * 0.68;
  }

  if (!mounted) return <div className="h-[340px]" />;

  const hoveredData = tooltip ? byKey[tooltip.regionKey] : null;

  return (
    <div ref={containerRef} className="relative">
      <ComposableMap
        projectionConfig={{ scale: 147, center: [10, 10] }}
        style={{ width: "100%", height: "340px" }}
      >
        <Geographies geography={GEO_URL}>
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {({ geographies }: { geographies: Record<string, any>[] }) =>
            geographies.map((geo) => {
              const numericId = Number(geo.id ?? 0);
              const regionKey = getRegionKey(numericId);
              const color = getColor(numericId);
              const opacity = getOpacity(numericId);

              return (
                <Geography
                  key={geo.rsmKey as string}
                  geography={geo}
                  fill={color}
                  fillOpacity={opacity}
                  stroke="white"
                  strokeWidth={0.4}
                  style={{
                    default: { outline: "none", transition: "fill-opacity 500ms ease-out" },
                    hover: {
                      outline: "none",
                      fillOpacity: Math.min(opacity + 0.25, 1),
                      cursor: "default",
                    },
                    pressed: { outline: "none" },
                  }}
                  onMouseEnter={(e: React.MouseEvent) => {
                    const rect = containerRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    setTooltip({
                      x: e.clientX - rect.left,
                      y: e.clientY - rect.top,
                      regionKey,
                    });
                  }}
                  onMouseMove={(e: React.MouseEvent) => {
                    if (!tooltip) return;
                    const rect = containerRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    setTooltip((prev) =>
                      prev
                        ? { ...prev, x: e.clientX - rect.left, y: e.clientY - rect.top }
                        : null,
                    );
                  }}
                  onMouseLeave={() => setTooltip(null)}
                />
              );
            })
          }
        </Geographies>

        {/* Region label badges */}
        {regionData.filter((r) => r.stackedPct > 0.5).map((r) => {
          const center = REGION_CENTERS[r.region.key as RegionKey];
          if (!center) return null;
          const shortLabel = REGION_SHORT_NL[r.region.key as RegionKey] ?? r.region.key;
          return (
            <Marker key={r.region.key} coordinates={center}>
              <g style={{ pointerEvents: "none" }}>
                {/* drop shadow */}
                <rect x="-29" y="-21" width="58" height="42" rx="9"
                  fill="#000" fillOpacity={0.14} transform="translate(1, 2)" />
                {/* card */}
                <rect x="-29" y="-21" width="58" height="42" rx="9"
                  fill={r.region.color} />
                {/* short region name */}
                <text
                  y="-5" textAnchor="middle" dominantBaseline="middle"
                  fill="rgba(255,255,255,0.82)" fontSize={8} fontWeight={500}
                  fontFamily="system-ui, -apple-system, sans-serif"
                >
                  {shortLabel}
                </text>
                {/* percentage */}
                <text
                  y="13" textAnchor="middle" dominantBaseline="middle"
                  fill="white" fontSize={14} fontWeight={700}
                  fontFamily="system-ui, -apple-system, sans-serif"
                >
                  {r.stackedPct.toFixed(1)}%
                </text>
              </g>
            </Marker>
          );
        })}
      </ComposableMap>

      {/* Legenda */}
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 px-1">
        {regionData
          .filter((r) => r.stackedPct > 0.5)
          .map((r) => (
            <div key={r.region.key} className="flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: r.region.color }}
              />
              <span className="text-xs text-zinc-600">{r.region.label}</span>
              <span className="text-xs font-semibold tabular-nums text-zinc-800">
                {r.stackedPct.toFixed(1)}%
              </span>
            </div>
          ))}
      </div>

      <p className="mt-2 text-xs text-zinc-400">
        Boekjaar {selectedYear} · % = gewogen gecombineerd omzetaandeel
      </p>

      {/* Tooltip */}
      {tooltip && hoveredData && (
        <div
          className="pointer-events-none absolute z-10 min-w-[172px] rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur"
          style={{
            left: tooltip.x + 14,
            top: tooltip.y - 60,
            transform: tooltip.x > 600 ? "translateX(-110%)" : undefined,
          }}
        >
          <div className="flex items-center gap-2">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: hoveredData.region.color }}
            />
            <p className="font-semibold text-vig-navy">{hoveredData.region.label}</p>
          </div>
          <p className="mt-1 text-zinc-600">
            <span className="font-medium tabular-nums">{hoveredData.stackedPct.toFixed(1)}%</span>{" "}
            van gecomb. omzet
          </p>
          <p className="text-zinc-400">
            Gem. {hoveredData.avgPct.toFixed(1)}% per bedrijf
          </p>
          <p className="text-zinc-400">
            {hoveredData.coverageCount}/{companiesCount} bedrijven
          </p>
        </div>
      )}
    </div>
  );
}
