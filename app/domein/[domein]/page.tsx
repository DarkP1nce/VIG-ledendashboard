import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  DOMEINEN,
  getHorizonscanVoorDomein,
  getStudiesVoorDomein,
  getStudiesCountVoorDomein,
  getStudiesAnalyticsVoorDomein,
  getVergoedingVoorDomein,
} from "@/lib/domein";
import type { StudieAnalytics } from "@/lib/domein";
import { getDoorlooptijdenStats } from "@/lib/stofnaam-koppeling";
import { EFPIA_WAIT } from "@/data/efpia-wait";
import { DomeinContent } from "./domain-content";

export const revalidate = 3600;

export async function generateStaticParams() {
  return Object.keys(DOMEINEN).map((slug) => ({ domein: slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ domein: string }>;
}): Promise<Metadata> {
  const { domein: slug } = await params;
  const domeinNaam = DOMEINEN[slug];
  if (!domeinNaam) return {};
  return {
    title: `${domeinNaam} — Domeinoverzicht`,
    description: `Overzicht van pipeline, klinische studies en vergoedingstrajecten in ${domeinNaam} voor VIG-leden en de Nederlandse markt.`,
  };
}

export default async function DomeinPage({
  params,
}: {
  params: Promise<{ domein: string }>;
}) {
  const { domein: slug } = await params;
  const domeinNaam = DOMEINEN[slug];
  if (!domeinNaam) notFound();

  const [middelen, studies, studiesTotal, studiesAnalytics, vergoeding, doorlooptijdenStats] =
    await Promise.all([
      getHorizonscanVoorDomein(domeinNaam),
      getStudiesVoorDomein(domeinNaam),
      getStudiesCountVoorDomein(domeinNaam),
      getStudiesAnalyticsVoorDomein(domeinNaam),
      getVergoedingVoorDomein(domeinNaam),
      getDoorlooptijdenStats(domeinNaam),
    ]);

  const efpiaEntry =
    EFPIA_WAIT.find((e) => e.domein.toLowerCase() === domeinNaam.toLowerCase()) ?? null;

  return (
    <DomeinContent
      domein={domeinNaam}
      slug={slug}
      middelen={middelen}
      studies={studies}
      studiesTotal={studiesTotal}
      studiesAnalytics={studiesAnalytics}
      indicaties={vergoeding.indicaties}
      lopend={vergoeding.lopend}
      doorlooptijdenStats={doorlooptijdenStats}
      efpiaEntry={efpiaEntry}
    />
  );
}
