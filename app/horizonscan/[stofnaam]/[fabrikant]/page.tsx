import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getHorizonscanGroep } from "@/lib/horizonscan";
import {
  getKoppeling, zoekStudiesVoorStof, zoekStudiesVanFabrikant, getVergoedingsData,
  getDoorlooptijdenStats,
} from "@/lib/stofnaam-koppeling";
import { StofnaamDetailContent } from "../detail-content";

export const revalidate = 3600;

type Props = { params: { stofnaam: string; fabrikant: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const naam      = decodeURIComponent(params.stofnaam);
  const fabrikant = decodeURIComponent(params.fabrikant);
  return {
    title: `${naam} (${fabrikant}) — Horizonscan`,
    description: `Registratiestatus, klinische studies en vergoedingsstatus voor ${naam} van ${fabrikant}.`,
  };
}

export default async function StofnaamFabrikantDetailPage({ params }: Props) {
  const stofnaam  = decodeURIComponent(params.stofnaam);
  const fabrikant = decodeURIComponent(params.fabrikant);

  const [groep, koppeling] = await Promise.all([
    getHorizonscanGroep(stofnaam, fabrikant),
    getKoppeling(stofnaam),
  ]);

  if (!groep) notFound();

  const [studies, vergoeding] = await Promise.all([
    zoekStudiesVoorStof(stofnaam, koppeling),
    getVergoedingsData(stofnaam),
  ]);

  const fabrikantStudies = fabrikant
    ? await zoekStudiesVanFabrikant(fabrikant, studies.map((s) => s.nct_id))
    : [];

  const domein = groep.domein ?? koppeling?.domein;
  const doorlooptijdenStats = domein ? await getDoorlooptijdenStats(domein) : null;

  return (
    <div className="pb-24">
      <div className="mx-auto max-w-4xl space-y-6 pt-6">

        {/* ── Broodkruimel ── */}
        <div className="flex items-center gap-2 text-sm text-zinc-400">
          <Link
            href="/horizonscan"
            className="transition-colors hover:text-vig-navy dark:hover:text-zinc-200"
          >
            Horizonscan
          </Link>
          <span>/</span>
          <Link
            href={`/horizonscan/${encodeURIComponent(stofnaam)}`}
            className="transition-colors hover:text-vig-navy dark:hover:text-zinc-200"
          >
            {stofnaam}
          </Link>
          <span>/</span>
          <span className="text-zinc-600 dark:text-zinc-300">{fabrikant}</span>
        </div>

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
