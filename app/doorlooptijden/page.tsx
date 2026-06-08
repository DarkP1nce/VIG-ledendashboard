import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import { supabase } from "@/lib/supabase";
import { DoorlooptijdenCharts } from "./doorlooptijden-charts";
import type { TrendRow, LopendRow, IndicatieRow } from "@/lib/doorlooptijden-types";
export type { TrendRow, LopendRow, MiddelenRow, IndicatieRow } from "@/lib/doorlooptijden-types";

export const metadata: Metadata = { title: "Doorlooptijden" };

const getTrends = unstable_cache(
  async () => {
    const res = await supabase.from("doorlooptijden_trends").select("*").order("besluit_jaar");
    return (res.data ?? []) as TrendRow[];
  },
  ["doorlooptijden_trends"],
  { revalidate: 86400 },
);

const getIndicaties = unstable_cache(
  async () => {
    const res = await supabase
      .from("doorlooptijden_indicaties")
      .select("*")
      .order("besluit_jaar", { ascending: false });
    return (res.data ?? []) as IndicatieRow[];
  },
  ["doorlooptijden_indicaties"],
  { revalidate: 86400 },
);

const getLopend = unstable_cache(
  async () => {
    const res = await supabase.from("doorlooptijden_lopend").select("*");
    return (res.data ?? []) as LopendRow[];
  },
  ["doorlooptijden_lopend"],
  { revalidate: 3600 },
);

export default async function DoorlooptijdenPage() {
  const [trends, lopend, indicaties] = await Promise.all([
    getTrends(),
    getLopend(),
    getIndicaties(),
  ]);


  // ── KPI 1: gewogen gemiddelde wachttijd ───────────────────────────────────
  const trendsMetWachttijd = trends.filter(
    (r) => r.gem_wachttijd_vig_dagen != null && r.aantal_besluiten > 0,
  );
  const totalGewicht = trendsMetWachttijd.reduce((s, r) => s + r.aantal_besluiten, 0);
  const totalWachttijd = trendsMetWachttijd.reduce(
    (s, r) => s + (r.gem_wachttijd_vig_dagen! * r.aantal_besluiten),
    0,
  );
  const avgWachttijd = totalGewicht > 0 ? Math.round(totalWachttijd / totalGewicht) : 0;

  // ── KPI 2: toegankelijkheidsratio — berekend in client (reageert op VIG-filter) ──
  // Server geeft maxJaar door voor label; ratio zelf wordt in DoorlooptijdenCharts berekend
  const maxJaar = trends.length > 0 ? Math.max(...trends.map((r) => r.besluit_jaar)) : new Date().getFullYear();

  // ── KPI 3: afgewezen 2024 + 2025 ─────────────────────────────────────────
  const afgewezen2024_2025 = trends
    .filter((r) => r.besluit_jaar >= 2024)
    .reduce((s, r) => s + (r.afgewezen_count ?? 0), 0);

  // ── KPI 4 & 5: lopende trajecten ─────────────────────────────────────────
  const aantalLopend = lopend.length;
  const aantalLopendMiddelen = new Set(lopend.map((r) => r.stofnaam.toLowerCase())).size;
  const bovenBenchmark = lopend.filter((r) => r.boven_benchmark === true).length;

  const peildatum =
    lopend[0]?.peildatum
      ? new Date(lopend[0].peildatum).toLocaleDateString("nl-NL", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : new Date().toLocaleDateString("nl-NL", {
          day: "numeric",
          month: "long",
          year: "numeric",
        });

  return (
    <div className="pb-20">
      {/* ── Paginakop ────────────────────────────────────────────────────── */}
      <section className="pb-10 pt-12 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-vig-navy dark:text-zinc-300">
          Marktoegang Nederland
        </p>
        <h1 className="font-display mx-auto mt-4 max-w-2xl text-4xl font-bold tracking-tight text-vig-orange sm:text-5xl">
          Doorlooptijden vergoedingstrajecten
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-zinc-500 dark:text-zinc-400">
          Sluis- en GVS-trajecten van EU-handelsvergunning tot publicatie Staatscourant.{" "}
          Data afkomstig van het dashboard doorlooptijden geneesmiddelen.
        </p>
      </section>

      <DoorlooptijdenCharts
        trends={trends}
        lopend={lopend}
        indicaties={indicaties}
        kpis={{
          avgWachttijd,
          afgewezen2024_2025,
          aantalLopend,
          aantalLopendMiddelen,
          bovenBenchmark,
        }}
        maxJaar={maxJaar}
        peildatum={peildatum}
      />
    </div>
  );
}
