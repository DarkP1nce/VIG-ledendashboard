import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { IndicatieRow, LopendRow, TrendRow } from "@/lib/doorlooptijden-types";
import { StofnaamDetail } from "./stofnaam-detail";

type Props = { params: { stofnaam: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const naam = decodeURIComponent(params.stofnaam);
  return { title: `${naam} — Doorlooptijden` };
}

export default async function StofnaamPage({ params }: Props) {
  const stofnaam = decodeURIComponent(params.stofnaam);

  const [indicatiesRes, lopendRes, trendsRes] = await Promise.all([
    supabase
      .from("doorlooptijden_indicaties")
      .select("*")
      .ilike("stofnaam", stofnaam)
      .order("besluit_jaar", { ascending: false }),
    supabase
      .from("doorlooptijden_lopend")
      .select("*")
      .ilike("stofnaam", stofnaam),
    supabase
      .from("doorlooptijden_trends")
      .select("gem_wachttijd_vig_dagen, indicatiegebied, aantal_besluiten"),
  ]);

  const indicaties = (indicatiesRes.data ?? []) as IndicatieRow[];
  const lopend = (lopendRes.data ?? []) as LopendRow[];
  const trends = (trendsRes.data ?? []) as Pick<
    TrendRow,
    "gem_wachttijd_vig_dagen" | "indicatiegebied" | "aantal_besluiten"
  >[];

  if (indicaties.length === 0 && lopend.length === 0) notFound();

  const primary = indicaties[0] ?? lopend[0];
  const indicatiegebied = primary?.indicatiegebied ?? null;

  // Benchmark: gewogen gemiddelde wachttijd voor dit indicatiegebied
  const catTrends = indicatiegebied
    ? trends.filter(
        (r) =>
          r.indicatiegebied === indicatiegebied &&
          r.gem_wachttijd_vig_dagen != null &&
          r.aantal_besluiten > 0,
      )
    : [];
  const totGewicht = catTrends.reduce((s, r) => s + r.aantal_besluiten, 0);
  const totWachttijd = catTrends.reduce(
    (s, r) => s + r.gem_wachttijd_vig_dagen! * r.aantal_besluiten,
    0,
  );
  const benchmarkWachttijd =
    totGewicht > 0 ? Math.round(totWachttijd / totGewicht) : null;

  // Gemiddelde wachttijd dit middel (alleen afgeronde trajecten)
  const afgerond = indicaties.filter((r) => r.wachttijd_vig_dagen != null);
  const drugAvgWachttijd =
    afgerond.length > 0
      ? Math.round(
          afgerond.reduce((s, r) => s + r.wachttijd_vig_dagen!, 0) /
            afgerond.length,
        )
      : null;

  return (
    <div className="pb-20">
      <div className="mx-auto max-w-5xl space-y-8 pt-6">
        <Link
          href="/doorlooptijden"
          className="inline-flex items-center gap-1.5 text-sm text-zinc-400 transition-colors hover:text-vig-navy dark:hover:text-zinc-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Terug naar overzicht
        </Link>

        <StofnaamDetail
          indicaties={indicaties}
          lopend={lopend}
          benchmarkWachttijd={benchmarkWachttijd}
          drugAvgWachttijd={drugAvgWachttijd}
          indicatiegebied={indicatiegebied}
        />
      </div>
    </div>
  );
}
