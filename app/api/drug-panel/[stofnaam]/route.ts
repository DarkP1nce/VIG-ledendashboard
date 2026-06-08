import { NextResponse } from "next/server";
import { getHorizonscanGroep } from "@/lib/horizonscan";
import {
  getKoppeling,
  zoekStudiesVoorStof,
  getVergoedingsData,
  getDoorlooptijdenStats,
} from "@/lib/stofnaam-koppeling";

export async function GET(
  _req: Request,
  { params }: { params: { stofnaam: string } },
) {
  const stofnaam = decodeURIComponent(params.stofnaam);

  const [groep, koppeling] = await Promise.all([
    getHorizonscanGroep(stofnaam),
    getKoppeling(stofnaam),
  ]);

  const domein = groep?.domein ?? koppeling?.domein;

  const [studies, vergoeding, doorlooptijdenStats] = await Promise.all([
    zoekStudiesVoorStof(stofnaam, koppeling),
    getVergoedingsData(stofnaam),
    domein ? getDoorlooptijdenStats(domein) : Promise.resolve(null),
  ]);

  return NextResponse.json({
    groep,
    koppeling,
    studies: studies.slice(0, 5),
    vergoeding,
    doorlooptijdenStats,
  });
}
