"use client";

import type { StadCount } from "@/lib/trials";
import { VIG_TA_HEX } from "@/lib/vig-colors";

// Approximate WGS84 coordinates for major Dutch cities
const STAD_COORDS: Record<string, [number, number]> = {
  "Amsterdam":       [52.374, 4.890],
  "Rotterdam":       [51.924, 4.482],
  "Den Haag":        [52.071, 4.300],
  "'s-Gravenhage":   [52.071, 4.300],
  "Utrecht":         [52.093, 5.104],
  "Eindhoven":       [51.441, 5.468],
  "Groningen":       [53.219, 6.566],
  "Tilburg":         [51.561, 5.084],
  "Almere":          [52.370, 5.219],
  "Breda":           [51.589, 4.776],
  "Nijmegen":        [51.843, 5.853],
  "Enschede":        [52.222, 6.896],
  "Apeldoorn":       [52.211, 5.969],
  "Haarlem":         [52.381, 4.636],
  "Arnhem":          [51.985, 5.899],
  "Zaanstad":        [52.440, 4.820],
  "Amersfoort":      [52.156, 5.388],
  "Maastricht":      [50.851, 5.691],
  "Dordrecht":       [51.815, 4.669],
  "Leiden":          [52.159, 4.492],
  "Zoetermeer":      [52.055, 4.494],
  "Zwolle":          [52.514, 6.083],
  "Deventer":        [52.255, 6.161],
  "Delft":           [51.999, 4.357],
  "Alkmaar":         [52.630, 4.748],
  "Leeuwarden":      [53.201, 5.800],
  "Venlo":           [51.370, 6.169],
  "Emmen":           [52.779, 6.900],
  "Hilversum":       [52.224, 5.181],
  "Amsterdam-Zuidoost": [52.320, 4.960],
  "Middelburg":      [51.499, 3.614],
  "Roosendaal":      [51.531, 4.463],
  "Harderwijk":      [52.345, 5.621],
  "Ede":             [52.051, 5.660],
  "Sittard":         [51.001, 5.869],
  "Geleen":          [50.980, 5.836],
  "Nieuwegein":      [52.032, 5.090],
  "Gouda":           [52.012, 4.709],
  "Purmerend":       [52.503, 4.958],
  "Heerlen":         [50.888, 5.980],
  "Lelystad":        [52.497, 5.469],
  "Den Bosch":       [51.697, 5.304],
  "'s-Hertogenbosch": [51.697, 5.304],
  "Helmond":         [51.481, 5.657],
  "Alphen aan den Rijn": [52.132, 4.659],
  "Spijkenisse":     [51.849, 4.329],
  "Hoorn":           [52.641, 5.060],
  "Assen":           [52.993, 6.563],
  "Bergen op Zoom":  [51.499, 4.283],
  "Drachten":        [53.113, 6.100],
};

// Convert WGS84 lat/lon to SVG coords
// Bounding box: lat 50.75–53.6, lon 3.3–7.25 → viewBox 0 0 345 430
function toSvg(lat: number, lon: number): [number, number] {
  const x = (lon - 3.3) * 83;
  const y = (53.6 - lat) * 148;
  return [x, y];
}

const BUBBLE_COLOR = VIG_TA_HEX["Oncologie"];

// Wadden Islands + IJsselmeer polders — separate <path> elements alongside the main outline.
// Coordinates via toSvg() using the same WGS84 → SVG transform.
const ISLAND_PATHS = [
  // Texel  (52.78–53.17°N, 4.72–4.94°E)
  "M 120,121 L 133,113 L 135,74 L 124,70 L 118,79 L 118,101 Z",
  // Vlieland  (53.27–53.32°N, 4.87–5.09°E)
  "M 131,43 L 147,42 L 149,49 L 132,49 Z",
  // Terschelling  (53.37–53.43°N, 5.18–5.53°E)
  "M 157,33 L 159,27 L 183,26 L 185,33 Z",
  // Ameland  (53.43–53.47°N, 5.61–5.84°E)
  "M 192,24 L 196,19 L 208,20 L 210,25 Z",
  // Schiermonnikoog  (53.47–53.50°N, 6.09–6.25°E)
  "M 232,18 L 234,15 L 245,16 L 244,20 Z",
  // Noordoostpolder  (52.54–52.73°N, 5.59–5.90°E)
  "M 190,129 L 216,129 L 216,157 L 192,157 Z",
  // Flevoland (Oost + Zuid)  (52.24–52.57°N, 5.14–5.66°E)
  "M 165,159 L 195,153 L 196,185 L 180,196 L 160,200 L 153,185 Z",
];

// Netherlands outline — WGS84 boundary points converted via toSvg().
// Clockwise from Den Helder: west coast → Zeeland delta → Belgian border →
// Limburg tip → German border → Groningen north coast → Afsluitdijk.
// Three Zeeland water-body subpaths follow the closing Z; with fillRule="evenodd"
// they render as transparent holes, revealing the characteristic delta shape.
const NL_PATH = [
  // ── Noord-Holland west coast (south) ──────────────────────────────────
  "M 121,95",   // Den Helder              52.96°N  4.76°E
  "L 116,115",  // Callantsoog             52.83°N  4.70°E
  "L 112,138",  // Bergen aan Zee          52.68°N  4.65°E
  "L 109,147",  // Egmond aan Zee          52.62°N  4.62°E
  "L 101,184",  // Zandvoort               52.37°N  4.53°E
  "L 91,207",   // Katwijk                 52.20°N  4.40°E
  "L 80,219",   // Scheveningen            52.12°N  4.27°E
  "L 77,232",   // Kijkduin / Den Haag     52.04°N  4.23°E
  "L 68,239",   // Hoek van Holland        51.98°N  4.12°E
  // ── Zuid-Holland / Zeeland delta ──────────────────────────────────────
  "L 72,252",   // Brielle / Voorne hook   51.90°N  4.17°E  ← eastward jut
  "L 63,262",   // South Voorne            51.83°N  4.06°E
  "L 48,262",   // Goeree-Overflakkee W    51.83°N  3.88°E
  "L 46,278",   // Schouwen-Duiveland NW   51.72°N  3.85°E
  "L 25,281",   // Haamstede (Schouwen W)  51.70°N  3.60°E
  "L 12,306",   // Westkapelle             51.53°N  3.44°E  ← westernmost NL
  "L 22,320",   // Vlissingen              51.44°N  3.56°E
  "L 7,330",    // Cadzand                 51.37°N  3.39°E
  // ── Zeeuws-Vlaanderen (south coast) ───────────────────────────────────
  "L 20,342",   // ZV west (Belgian bdr)   51.28°N  3.54°E
  "L 44,335",   // Terneuzen               51.34°N  3.83°E
  "L 62,342",   // Hulst                   51.28°N  4.05°E
  // ── Belgian border (Noord-Brabant → Limburg) ──────────────────────────
  "L 80,320",   // Woensdrecht             51.44°N  4.27°E
  "L 119,316",  // Etten-Leur south        51.50°N  4.73°E
  "L 147,312",  // South of Tilburg        51.50°N  5.07°E
  "L 179,329",  // Valkenswaard            51.36°N  5.45°E
  "L 196,342",  // East of Eindhoven       51.27°N  5.65°E
  "L 210,374",  // South of Weert          51.05°N  5.82°E
  "L 211,385",  // Near Sittard            50.98°N  5.83°E
  // ── Limburg tip ───────────────────────────────────────────────────────
  "L 199,400",  // Maastricht NW           50.88°N  5.69°E
  "L 200,419",  // Maastricht south        50.75°N  5.70°E  ← southernmost
  // ── German border (Limburg → Gelderland → Twente → Groningen) ─────────
  "L 216,410",  // Gulpen                  50.81°N  5.90°E
  "L 226,416",  // Vaals (NL-DE-BE point)  50.77°N  6.02°E
  "L 222,385",  // North of Sittard        50.98°N  5.97°E
  "L 227,354",  // Roermond east           51.19°N  6.00°E
  "L 238,327",  // Venlo east              51.37°N  6.17°E
  "L 234,308",  // Venlo north             51.52°N  6.12°E
  "L 222,278",  // Near Gennep             51.72°N  5.97°E
  "L 214,255",  // Nijmegen east           51.87°N  5.88°E
  "L 228,253",  // Millingen a/d Rijn      51.89°N  6.04°E
  "L 253,237",  // Doetinchem area         51.99°N  6.30°E
  "L 265,244",  // Aalten / Varsseveld     51.95°N  6.49°E
  "L 286,239",  // Near Winterswijk        51.99°N  6.74°E
  "L 300,191",  // Near Oldenzaal          52.31°N  6.91°E
  "L 309,182",  // Denekamp (bulge east)   52.37°N  7.00°E
  "L 276,152",  // Hardenberg (NW)         52.57°N  6.62°E
  "L 286,138",  // Coevorden east          52.66°N  6.74°E
  "L 298,121",  // Emmen area              52.78°N  6.88°E
  "L 311,106",  // Ter Apel               52.88°N  7.05°E
  "L 319,62",   // Nieuweschans (NE)       53.18°N  7.14°E
  // ── Groningen / Frisian north coast (east → west) ─────────────────────
  "L 300,40",   // Delfzijl                53.33°N  6.92°E
  "L 258,20",   // Groningen north         53.47°N  6.40°E
  "L 241,30",   // Lauwersoog              53.40°N  6.20°E
  "L 216,34",   // North Frisian coast     53.37°N  5.89°E
  "L 194,48",   // Sint Annaparochie       53.28°N  5.63°E
  // ── Afsluitdijk (Friesland → Noord-Holland) ───────────────────────────
  "L 168,78",   // Kornwerderzand          53.07°N  5.32°E
  "L 144,99",   // Den Oever               52.93°N  5.04°E
  "Z",
  // ── Zeeland water holes (fillRule="evenodd" makes these transparent) ────
  "M 75,254 L 100,254 L 100,268 L 75,268 Z",    // Haringvliet
  "M 52,267 L 78,267 L 75,280 L 52,280 Z",      // Grevelingenmeer
  "M 34,285 L 74,285 L 72,308 L 30,308 Z",      // Oosterschelde
].join(" ");

export function NlStedenKaart({ data }: { data: StadCount[] }) {
  const max = Math.max(...data.map((d) => d.count), 1);
  const mapped = data
    .map((d) => {
      const coords = STAD_COORDS[d.stad];
      if (!coords) return null;
      const [x, y] = toSvg(coords[0], coords[1]);
      return { ...d, x, y };
    })
    .filter(Boolean) as (StadCount & { x: number; y: number })[];

  const totalCities = mapped.length;
  const totalStudies = data.reduce((s, d) => s + d.count, 0);

  return (
    <div className="rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            Geografische spreiding
          </p>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Studies per stad — {totalCities} steden, {totalStudies.toLocaleString("nl-NL")} studievermeldingen
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-zinc-400">
          <div className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: BUBBLE_COLOR, opacity: 0.3 }} />
            Minder
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block h-4 w-4 rounded-full" style={{ background: BUBBLE_COLOR, opacity: 0.8 }} />
            Meer
          </div>
        </div>
      </div>

      <div className="mt-4 flex gap-6">
        {/* Map */}
        <div className="flex-1">
          <svg
            viewBox="0 0 345 430"
            className="w-full max-w-xs mx-auto"
            aria-label="Kaart van Nederland met studiepunten"
          >
            <path
              d={NL_PATH}
              fill="currentColor"
              fillRule="evenodd"
              className="text-zinc-100 dark:text-zinc-800"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeOpacity={0.25}
              strokeLinejoin="round"
            />
            {ISLAND_PATHS.map((d, i) => (
              <path
                key={i}
                d={d}
                fill="currentColor"
                className="text-zinc-100 dark:text-zinc-800"
                stroke="currentColor"
                strokeWidth={1}
                strokeOpacity={0.25}
                strokeLinejoin="round"
              />
            ))}
            {mapped.map((d) => {
              const r = 4 + (d.count / max) * 18;
              return (
                <g key={d.stad}>
                  <circle
                    cx={d.x}
                    cy={d.y}
                    r={r}
                    fill={BUBBLE_COLOR}
                    fillOpacity={0.25 + (d.count / max) * 0.55}
                    stroke={BUBBLE_COLOR}
                    strokeWidth={0.5}
                    strokeOpacity={0.5}
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {/* Top cities list */}
        <div className="w-44 shrink-0 space-y-1 self-center">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Top steden</p>
          {mapped
            .sort((a, b) => b.count - a.count)
            .slice(0, 10)
            .map((d, i) => (
              <div key={d.stad} className="flex items-center gap-2 text-xs">
                <span className="w-4 shrink-0 text-right tabular-nums text-zinc-300 dark:text-zinc-600">
                  {i + 1}
                </span>
                <span className="flex-1 truncate text-zinc-600 dark:text-zinc-400">{d.stad}</span>
                <span className="tabular-nums font-semibold text-zinc-800 dark:text-zinc-200">{d.count}</span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
