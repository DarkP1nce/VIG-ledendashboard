import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getHorizonscanGroep } from "@/lib/horizonscan";
import {
  getKoppeling, zoekStudiesVoorStof, zoekStudiesVanFabrikant, getVergoedingsData,
  getDoorlooptijdenStats,
} from "@/lib/stofnaam-koppeling";
import { StofnaamDetailContent } from "./detail-content";

export const revalidate = 3600;

type Props = { params: { stofnaam: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const naam = decodeURIComponent(params.stofnaam);
  return {
    title: `${naam} — Horizonscan`,
    description: `Registratiestatus, klinische studies en vergoedingsstatus voor ${naam}.`,
  };
}

// ── Pagina ────────────────────────────────────────────────────────────────────

export default async function StofnaamDetailPage({ params }: Props) {
  const stofnaam = decodeURIComponent(params.stofnaam);

  // Parallel: haal groep + koppeling op
  const [groep, koppeling] = await Promise.all([
    getHorizonscanGroep(stofnaam),
    getKoppeling(stofnaam),
  ]);

  if (!groep) notFound();

  // Parallel: haal studies + vergoedingsdata op
  const [studies, vergoeding] = await Promise.all([
    zoekStudiesVoorStof(stofnaam, koppeling),
    getVergoedingsData(stofnaam),
  ]);

  // Fabrikant-studies: alleen als fabrikant bekend is, los van de hoofdzoekopdracht
  const fabrikant = groep.fabrikant ?? koppeling?.fabrikant ?? null;
  const fabrikantStudies = fabrikant
    ? await zoekStudiesVanFabrikant(fabrikant, studies.map((s) => s.nct_id))
    : [];

  // Doorlooptijden stats voor beschikbaarheidschatting
  const domein = groep.domein ?? koppeling?.domein;
  const doorlooptijdenStats = domein ? await getDoorlooptijdenStats(domein) : null;

  return (
    <div className="pb-24">
      <div className="mx-auto max-w-4xl space-y-6 pt-6">

        {/* ── Terug ── */}
        <Link
          href="/horizonscan"
          className="inline-flex items-center gap-1.5 text-sm text-zinc-400 transition-colors hover:text-vig-navy dark:hover:text-zinc-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Terug naar Horizonscan
        </Link>

        {/* ── Detail content (client component) ── */}
        <StofnaamDetailContent
          groep={groep}
          koppeling={koppeling}
          studies={studies}
          vergoeding={vergoeding}
          fabrikantStudies={fabrikantStudies}
          doorlooptijdenStats={doorlooptijdenStats}
          stofnaam={stofnaam}
        />

      </div>
    </div>
  );
}
