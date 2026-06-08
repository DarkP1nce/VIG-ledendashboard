"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer, Cell,
  usePlotArea, useYAxisTicks,
} from "recharts";
import { cn } from "@/lib/utils";
import type { Company } from "@/data/companies";
import type { MiddelenRow } from "@/lib/doorlooptijden-types";
import { getMvhAliases } from "@/lib/doorlooptijden-normalisatie";
import { CompanyMonogram } from "@/components/company-monogram";
import { VIG_TA_HEX } from "@/lib/vig-colors";

// VIG palette in display order — same source as Topproducten
const VIG_SEQ = [
  VIG_TA_HEX["Cardiologie"],
  VIG_TA_HEX["Immunologie"],
  VIG_TA_HEX["Neurologie"],
  VIG_TA_HEX["Oncologie"],
  VIG_TA_HEX["Hematologie"],
  VIG_TA_HEX["Zeldzame Ziekten"],
  VIG_TA_HEX["Oogheelkunde"],
  VIG_TA_HEX["Psychiatrie"],
  VIG_TA_HEX["Infectieziekten"],
  VIG_TA_HEX["Respiratoire Ziekten"],
  VIG_TA_HEX["Vaccins"],
  VIG_TA_HEX["Endocrinologie / Metabolisme"],
  VIG_TA_HEX["Dermatologie"],
  VIG_TA_HEX["Gastro-enterologie"],
];

const FASE_KLEUREN = {
  fase2: VIG_TA_HEX["Cardiologie"],       // #E8683C — orange
  fase3: VIG_TA_HEX["Neurologie"],         // #9BC2D2 — powder blue
};

const C_RED = "#ef4444";

const tooltipStyle = {
  backgroundColor: "#fff",
  border: "1px solid #e4e4e7",
  borderRadius: "10px",
  fontSize: "12px",
  padding: "8px 12px",
  boxShadow: "0 2px 12px rgba(0,13,46,0.08)",
};

// ── Logo + naam Y-as tick (zelfde patroon als Topproducten) ───────────────────
function makeLogoTick(
  data: Array<{ ticker: string; shortName: string; logoUrl?: string; slug: string; vigColor: string }>,
  onNavigate?: (slug: string) => void,
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return function LogoTick({ x, y, payload }: any) {
    const item = data.find((d) => d.shortName === payload.value);
    if (!item) return null;
    const hasLogo = !!item.logoUrl;
    const LOGO_W    = 18;
    const LOGO_OX   = -168;
    const TEXT_OX   = hasLogo ? LOGO_OX + LOGO_W + 5 : LOGO_OX;
    const safeId    = item.ticker.replace(/[^a-zA-Z0-9]/g, "-");
    const MAX_LEN   = 20;
    const label     = item.shortName.length > MAX_LEN
      ? item.shortName.slice(0, MAX_LEN - 1) + "…"
      : item.shortName;

    return (
      <g transform={`translate(${x},${y})`}>
        <g
          onClick={onNavigate ? () => onNavigate(item.slug) : undefined}
          style={{ cursor: onNavigate ? "pointer" : "default" }}
        >
          {hasLogo ? (
            <>
              <defs>
                <clipPath id={`ma-logo-${safeId}`}>
                  <rect x={LOGO_OX} y={-9} width={LOGO_W} height={LOGO_W} rx={3} />
                </clipPath>
              </defs>
              <rect x={LOGO_OX - 2} y={-11} width={LOGO_W + 4} height={LOGO_W + 4} rx={4} fill="transparent" />
              <image
                href={item.logoUrl}
                x={LOGO_OX} y={-9}
                width={LOGO_W} height={LOGO_W}
                clipPath={`url(#ma-logo-${safeId})`}
                preserveAspectRatio="xMidYMid meet"
              />
            </>
          ) : (
            <rect
              x={LOGO_OX} y={-7}
              width={LOGO_W - 2} height={LOGO_W - 2}
              rx={3}
              fill={item.vigColor}
              opacity={0.7}
            />
          )}
        </g>
        <text x={TEXT_OX} y={4} fill="#374151" fontSize={12} textAnchor="start">
          {label}
        </text>
      </g>
    );
  };
}

// ── Right-column SVG labels (pattern uit Topproducten · RightColumns) ─────────
function WachttijdRight({ products }: { products: CompanyMa[] }) {
  const plotArea = usePlotArea();
  const ticks    = useYAxisTicks();
  if (!plotArea || !ticks) return null;
  const valueX = plotArea.x + plotArea.width + 8;
  const tickMap = new Map(ticks.map((t) => [t.value, t.coordinate]));
  return (
    <g>
      {products.map((d) => {
        const cy = tickMap.get(d.shortName);
        if (cy === undefined) return null;
        return (
          <text key={d.ticker} x={valueX} y={cy + 4} fontSize={11} fill="#a1a1aa" textAnchor="start">
            {d.gemWachttijd != null ? `${d.gemWachttijd} dgn` : "—"}
          </text>
        );
      })}
    </g>
  );
}

function FasenRight({ products }: { products: CompanyMa[] }) {
  const plotArea = usePlotArea();
  const ticks    = useYAxisTicks();
  if (!plotArea || !ticks) return null;
  const valueX = plotArea.x + plotArea.width + 8;
  const tickMap = new Map(ticks.map((t) => [t.value, t.coordinate]));
  return (
    <g>
      {products.map((d) => {
        const cy = tickMap.get(d.shortName);
        if (cy === undefined) return null;
        const total = (d.gemBeoordeling ?? 0) + (d.gemOnderhandeling ?? 0);
        return (
          <text key={d.ticker} x={valueX} y={cy + 4} fontSize={11} fill="#a1a1aa" textAnchor="start">
            {total > 0 ? `${total} dgn` : "—"}
          </text>
        );
      })}
    </g>
  );
}

// ── Types ──────────────────────────────────────────────────────────────────────
type CompanyMa = {
  slug: string;
  ticker: string;
  company: Company;
  shortName: string;
  logoUrl: string | undefined;
  color: string;
  vigColor: string;
  vergoed: number;
  afgewezen: number;
  lopend: number;
  totaal: number;
  vergoedingsratio: number | null;
  gemWachttijd: number | null;
  gemBeoordeling: number | null;
  gemOnderhandeling: number | null;
};

interface Props {
  companies: Company[];
  selected: Set<string>;
  middelen: MiddelenRow[];
}

// ── Component ──────────────────────────────────────────────────────────────────
export function MarktoegangtTab({ companies, selected, middelen }: Props) {
  const router = useRouter();
  const [categorie, setCategorie] = useState<"Intramuraal" | "GVS">("Intramuraal");
  const [activeWachttijd, setActiveWachttijd] = useState<number | null>(null);
  const [activeFasen,     setActiveFasen]     = useState<number | null>(null);

  // Stable VIG color per company (by position in companies array)
  const vigColorByTicker = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    companies.forEach((c, i) => { map[c.ticker] = VIG_SEQ[i % VIG_SEQ.length]; });
    return map;
  }, [companies]);

  const companyData = useMemo<CompanyMa[]>(() => {
    return companies
      .filter((c) => selected.has(c.ticker))
      .flatMap((c) => {
        const aliases = getMvhAliases(c.slug);
        const rows = middelen.filter((r) => {
          if (!aliases.includes(r.marktvergunninghouder ?? "")) return false;
          return categorie === "GVS" ? r.categorie === "GVS" : r.categorie !== "GVS";
        });
        if (rows.length === 0) return [];

        const vergoed   = rows.reduce((s, r) => s + r.vergoed_count, 0);
        const afgewezen = rows.reduce((s, r) => s + r.afgewezen_count, 0);
        const lopend    = rows.reduce((s, r) => s + r.in_behandeling_count, 0);

        const gewogenGem = (key: "gem_wachttijd_vig_dagen" | "gem_beoordeling_dagen" | "gem_onderhandeling_dagen") => {
          const valid = rows.filter((r) => r[key] != null);
          const w  = valid.reduce((s, r) => s + r.vergoed_count + r.afgewezen_count, 0);
          const sm = valid.reduce((s, r) => s + (r[key]! * (r.vergoed_count + r.afgewezen_count)), 0);
          return w > 0 ? Math.round(sm / w) : null;
        };

        return [{
          slug:      c.slug,
          ticker:    c.ticker,
          company:   c,
          shortName: c.shortName,
          logoUrl:   c.logoUrl ?? undefined,
          color:     c.color,
          vigColor:  vigColorByTicker[c.ticker] ?? VIG_SEQ[0],
          vergoed,
          afgewezen,
          lopend,
          totaal: vergoed + afgewezen + lopend,
          vergoedingsratio: (vergoed + afgewezen) > 0
            ? Math.round((vergoed / (vergoed + afgewezen)) * 100)
            : null,
          gemWachttijd:      gewogenGem("gem_wachttijd_vig_dagen"),
          gemBeoordeling:    gewogenGem("gem_beoordeling_dagen"),
          gemOnderhandeling: gewogenGem("gem_onderhandeling_dagen"),
        }];
      });
  }, [companies, selected, middelen, categorie, vigColorByTicker]);

  const sorted = useMemo(() =>
    [...companyData].sort((a, b) => {
      if (a.gemWachttijd == null && b.gemWachttijd == null) return 0;
      if (a.gemWachttijd == null) return 1;
      if (b.gemWachttijd == null) return -1;
      return a.gemWachttijd - b.gemWachttijd;
    }),
    [companyData],
  );

  const chartH = Math.max(160, sorted.length * 36);

  const LogoTickWachttijd = useMemo(
    () => makeLogoTick(sorted, (slug) => router.push(`/company/${slug}`)),
    [sorted, router],
  );
  const LogoTickFasen = useMemo(
    () => makeLogoTick(sorted, (slug) => router.push(`/company/${slug}`)),
    [sorted, router],
  );

  if (companyData.length === 0) {
    return (
      <div className="mt-6 flex h-40 items-center justify-center rounded-2xl border border-dashed border-zinc-200 text-sm text-zinc-500">
        Geen marktoegangsdata beschikbaar voor de geselecteerde bedrijven.
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Header + toggle */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            Marktoegang Nederland
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            EU-handelsvergunning → publicatie Staatscourant · {sorted.length} bedrijven
          </p>
        </div>
        <div className="flex rounded-xl bg-zinc-100 p-0.5 text-xs dark:bg-zinc-800">
          {(["Intramuraal", "GVS"] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategorie(cat)}
              className={cn(
                "rounded-[10px] px-3 py-1.5 font-semibold transition-all duration-150",
                categorie === cat
                  ? "bg-white text-vig-navy shadow-sm dark:bg-zinc-700 dark:text-zinc-100"
                  : "text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300",
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Grafiek 1 — Gemiddelde wachttijd */}
      <div className="mt-6 rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
        <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
          Gemiddelde wachttijd
        </p>
        <p className="mt-1 text-sm text-zinc-500">
          EU-vergunning → Staatscourant · inclusief afgewezen trajecten · gesorteerd kort → lang
        </p>
        <div className="mt-5 overflow-hidden" style={{ height: chartH }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              layout="vertical"
              data={sorted}
              margin={{ top: 0, right: 200, left: 12, bottom: 0 }}
            >
              <CartesianGrid stroke="#f1f5f9" horizontal={false} />
              <XAxis
                type="number"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#a1a1aa", fontSize: 11 }}
                unit=" dgn"
              />
              <YAxis
                type="category"
                dataKey="shortName"
                width={172}
                tick={<LogoTickWachttijd />}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(v) => [`${v} dagen`, "Gem. wachttijd"]}
                labelFormatter={(l) => String(l)}
                cursor={{ fill: "#f4f4f5" }}
              />
              <ReferenceLine
                x={493}
                stroke={C_RED}
                strokeDasharray="5 4"
                strokeWidth={1.5}
                label={{
                  value: "EFPIA 493 dgn",
                  position: "insideTopRight",
                  fontSize: 10,
                  fill: C_RED,
                  dy: -4,
                }}
              />
              <WachttijdRight products={sorted} />
              <Bar
                dataKey="gemWachttijd"
                radius={[0, 4, 4, 0]}
                maxBarSize={22}
                style={{ cursor: "pointer" }}
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                onClick={(d: any) => router.push(`/company/${d.slug}`)}
                onMouseEnter={(_: unknown, i: number) => setActiveWachttijd(i)}
                onMouseLeave={() => setActiveWachttijd(null)}
              >
                {sorted.map((d, i) => (
                  <Cell
                    key={d.ticker}
                    fill={d.vigColor}
                    opacity={activeWachttijd !== null && activeWachttijd !== i ? 0.25 : 1}
                    style={{ transition: "opacity 150ms ease-out" }}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-3 text-xs text-zinc-400">
          EFPIA benchmark 493 dgn · Bron: ZIN / VWS
        </p>
      </div>

      {/* Grafiek 2 — Fase-opsplitsing */}
      <div className="mt-6 rounded-2xl border bg-white p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
        <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
          Fase-opsplitsing beoordeling
        </p>
        <p className="mt-1 text-sm text-zinc-500">
          Gem. doorlooptijd per fase (zelfde volgorde als wachttijd)
        </p>

        {/* Legend pills */}
        <div className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-1.5">
          {([
            { key: "fase2" as const, label: "Fase 2 — Beoordeling ZIN" },
            { key: "fase3" as const, label: "Fase 3 — Onderhandeling VWS" },
          ]).map(({ key, label }) => (
            <div key={key} className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-500">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: FASE_KLEUREN[key] }} />
              {label}
            </div>
          ))}
        </div>

        <div className="mt-5 overflow-hidden" style={{ height: chartH }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              layout="vertical"
              data={sorted}
              margin={{ top: 0, right: 200, left: 12, bottom: 0 }}
            >
              <CartesianGrid stroke="#f1f5f9" horizontal={false} />
              <XAxis
                type="number"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#a1a1aa", fontSize: 11 }}
                unit=" dgn"
              />
              <YAxis
                type="category"
                dataKey="shortName"
                width={172}
                tick={<LogoTickFasen />}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(v, name) => [
                  `${v} dagen`,
                  name === "gemBeoordeling" ? "Fase 2 — Beoordeling ZIN" : "Fase 3 — Onderhandeling VWS",
                ]}
                labelFormatter={(l) => String(l)}
                cursor={{ fill: "#f4f4f5" }}
              />
              <FasenRight products={sorted} />
              <Bar
                dataKey="gemBeoordeling"
                stackId="a"
                fill={FASE_KLEUREN.fase2}
                radius={[0, 0, 0, 0]}
                maxBarSize={22}
                style={{ cursor: "pointer" }}
                onMouseEnter={(_: unknown, i: number) => setActiveFasen(i)}
                onMouseLeave={() => setActiveFasen(null)}
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                onClick={(d: any) => router.push(`/company/${d.slug}`)}
              >
                {sorted.map((d, i) => (
                  <Cell
                    key={d.ticker}
                    fill={FASE_KLEUREN.fase2}
                    opacity={activeFasen !== null && activeFasen !== i ? 0.25 : 1}
                    style={{ transition: "opacity 150ms ease-out" }}
                  />
                ))}
              </Bar>
              <Bar
                dataKey="gemOnderhandeling"
                stackId="a"
                fill={FASE_KLEUREN.fase3}
                radius={[0, 4, 4, 0]}
                maxBarSize={22}
                style={{ cursor: "pointer" }}
                onMouseEnter={(_: unknown, i: number) => setActiveFasen(i)}
                onMouseLeave={() => setActiveFasen(null)}
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                onClick={(d: any) => router.push(`/company/${d.slug}`)}
              >
                {sorted.map((d, i) => (
                  <Cell
                    key={d.ticker}
                    fill={FASE_KLEUREN.fase3}
                    opacity={activeFasen !== null && activeFasen !== i ? 0.25 : 1}
                    style={{ transition: "opacity 150ms ease-out" }}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-3 text-xs text-zinc-400">
          Bron: ZIN / VWS · {categorie} trajecten
        </p>
      </div>

      {/* Tabel — vergoedingsstatus per bedrijf */}
      <div className="overflow-hidden rounded-2xl border bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-zinc-800/60 dark:bg-zinc-900/60">
        <div className="px-6 pt-6 pb-3">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            Vergoedingsstatus per bedrijf
          </p>
          <p className="mt-1 text-sm text-zinc-500">Klik op een rij voor het volledige bedrijfsprofiel</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-800/40">
                <th className="px-6 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Bedrijf</th>
                <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-emerald-500">Vergoed</th>
                <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-rose-500">Afgewezen</th>
                <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-amber-500">Lopend</th>
                <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Vergoedings&shy;ratio
                </th>
                <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Gem. wachttijd
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-50 dark:divide-zinc-800/60">
              {sorted.map((d) => (
                <tr
                  key={d.ticker}
                  onClick={() => router.push(`/company/${d.slug}`)}
                  className="cursor-pointer transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30"
                >
                  <td className="px-6 py-3">
                    <div className="flex items-center gap-2.5">
                      <CompanyMonogram company={d.company} size="sm" />
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: d.vigColor }}
                        />
                        <span className="font-medium text-vig-navy dark:text-zinc-100">
                          {d.company.shortName}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                    {d.vergoed}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-rose-600 dark:text-rose-400">
                    {d.afgewezen}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-amber-600 dark:text-amber-400">
                    {d.lopend}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {d.vergoedingsratio != null ? (
                      <span className={cn(
                        "inline-block rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
                        d.vergoedingsratio >= 75
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                          : d.vergoedingsratio >= 50
                          ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"
                          : "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
                      )}>
                        {d.vergoedingsratio}%
                      </span>
                    ) : <span className="text-zinc-400">—</span>}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
                    {d.gemWachttijd != null
                      ? <>{d.gemWachttijd}<span className="ml-1 text-xs text-zinc-400">dgn</span></>
                      : <span className="text-zinc-400">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-zinc-50 px-6 py-3 dark:border-zinc-800">
          <p className="text-xs text-zinc-400">
            {sorted.length} bedrijven · {categorie} trajecten · EFPIA benchmark 493 dgn
          </p>
        </div>
      </div>

    </div>
  );
}
