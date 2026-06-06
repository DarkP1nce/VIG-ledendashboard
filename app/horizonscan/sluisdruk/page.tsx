import type { Metadata } from "next";
import Link from "next/link";
import { getHorizonscanPageData } from "@/lib/horizonscan";
import { SLUIS_KLEUREN } from "@/lib/horizonscan";
import { AnimatedStat } from "@/components/animated-stat";
import {
  InstroomJaarDomeinChart,
  SluisStatusDomeinChart,
  InstroomKomend2JaarChart,
  type InstroomJaarDomeinRij,
  type InstroomKomendRij,
} from "@/components/horizonscan/sluisdruk-charts";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Sluisdruk monitor · Horizonscan",
  description:
    "Overzicht van het aantal geneesmiddelen in en richting de geneesmiddelensluis — per jaar en per ziektegebied.",
};

export const revalidate = 3600;

const SLUISRELEVANT_FASEN   = new Set(["Positieve CHMP opinie", "Registratieaanvraag in behandeling", "Geregistreerd"]);
const VERWACHT_INSTROOM_FASEN = new Set(["Positieve CHMP opinie", "Geregistreerd"]);
const JAREN = [2025, 2026, 2027, 2028];
const TOP_N = 8;

const SLUIS_CHIP: Record<string, string> = {
  "Sluiskandidaat":        "bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-400",
  "Opgenomen in de sluis": "bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400",
  "Uit de sluis":          "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
  "Afgewezen":             "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
};

const SLUIS_PRIORITEIT: Record<string, number> = {
  "Sluiskandidaat": 1, "Opgenomen in de sluis": 2, "Uit de sluis": 3, "Afgewezen": 4,
};

export default async function SluisdrukPage() {
  const { alleGroepen, domeinSluisData } = await getHorizonscanPageData();

  // ── KPI's ──
  const inOfRichtingSluis = alleGroepen.filter(
    (g) => g.geneesmiddelensluis === "Sluiskandidaat" || g.geneesmiddelensluis === "Opgenomen in de sluis",
  ).length;

  const verwachtBinnen2Jaar = alleGroepen.filter(
    (g) =>
      VERWACHT_INSTROOM_FASEN.has(g.registratiefase ?? "") &&
      (g.geneesmiddelensluis === "Sluiskandidaat" || g.geneesmiddelensluis == null),
  ).length;

  const uitSluisCount = alleGroepen.filter(
    (g) => g.geneesmiddelensluis === "Uit de sluis" || g.geneesmiddelensluis === "Afgewezen",
  ).length;

  const patientvolumeTotaal = alleGroepen
    .flatMap((g) => g.indicaties)
    .reduce((s, ind) => s + (ind.patientvolume_max ?? 0), 0);

  // ── Grafiek 1 ──
  const sluisrelevant = alleGroepen.filter(
    (g) => g.geneesmiddelensluis != null || SLUISRELEVANT_FASEN.has(g.registratiefase ?? ""),
  );
  const jaarDomeinTally: Record<number, Record<string, number>> = {};
  for (const g of sluisrelevant) {
    const jaar = g.verwachte_registratie_jaar;
    if (!jaar || !JAREN.includes(jaar)) continue;
    const domein = g.domein ?? "Onbekend";
    if (!jaarDomeinTally[jaar]) jaarDomeinTally[jaar] = {};
    jaarDomeinTally[jaar][domein] = (jaarDomeinTally[jaar][domein] ?? 0) + 1;
  }
  const domeinTotals: Record<string, number> = {};
  for (const counts of Object.values(jaarDomeinTally)) {
    for (const [d, n] of Object.entries(counts)) domeinTotals[d] = (domeinTotals[d] ?? 0) + n;
  }
  const topDomeinen = Object.entries(domeinTotals).sort((a, b) => b[1] - a[1]).slice(0, TOP_N).map(([d]) => d);
  const instroomDomeinData: InstroomJaarDomeinRij[] = JAREN.map((jaar) => {
    const rij: InstroomJaarDomeinRij = { jaar: String(jaar) };
    const counts = jaarDomeinTally[jaar] ?? {};
    let overig = 0;
    for (const [d, n] of Object.entries(counts)) {
      if (topDomeinen.includes(d)) rij[d] = n; else overig += n;
    }
    for (const d of topDomeinen) if (!(d in rij)) rij[d] = 0;
    if (overig > 0) rij["Overig"] = overig;
    return rij;
  });
  const heeftOverig = instroomDomeinData.some((r) => (r["Overig"] as number) > 0);
  const instroomDomeinen = [...topDomeinen, ...(heeftOverig ? ["Overig"] : [])];

  // ── Grafiek 3 ──
  const instroom2jTally: Record<string, number> = {};
  for (const g of alleGroepen) {
    if (!VERWACHT_INSTROOM_FASEN.has(g.registratiefase ?? "")) continue;
    if (g.verwachte_registratie_jaar !== 2026 && g.verwachte_registratie_jaar !== 2027) continue;
    const domein = g.domein ?? "Onbekend";
    instroom2jTally[domein] = (instroom2jTally[domein] ?? 0) + 1;
  }
  const instroomKomend: InstroomKomendRij[] = Object.entries(instroom2jTally)
    .map(([domein, count]) => ({ domein, count }))
    .sort((a, b) => b.count - a.count);

  const domeinSluisFiltered = domeinSluisData.filter(
    (r) => (r["Sluiskandidaat"] as number) > 0 || (r["Opgenomen in de sluis"] as number) > 0 ||
           (r["Uit de sluis"] as number) > 0 || (r["Afgewezen"] as number) > 0,
  );

  // ── Tabel ──
  const sluisMiddelen = alleGroepen
    .filter((g) => !!g.geneesmiddelensluis)
    .sort((a, b) => {
      const p = (SLUIS_PRIORITEIT[a.geneesmiddelensluis!] ?? 5) - (SLUIS_PRIORITEIT[b.geneesmiddelensluis!] ?? 5);
      if (p !== 0) return p;
      return (a.verwachte_registratie_jaar ?? 9999) - (b.verwachte_registratie_jaar ?? 9999);
    });

  return (
    <div className="pb-24">
      <section className="pb-8 pt-12 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-vig-navy dark:text-zinc-400">
          Horizonscan · Geneesmiddelensluis
        </p>
        <h1 className="font-display mx-auto mt-4 max-w-2xl text-4xl font-bold tracking-tight text-vig-orange sm:text-5xl">
          Sluisdruk monitor
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-zinc-500 dark:text-zinc-400">
          Hoeveel middelen stromen de komende jaren richting de sluis — en in welke ziektegebieden is de druk het grootst?
        </p>
      </section>

      {/* KPI's */}
      <div className="mx-auto grid max-w-5xl grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6">
        <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]">
          <AnimatedStat value={inOfRichtingSluis}   label="In of richting sluis"    sublabel="kandidaat + opgenomen"           />
        </div>
        <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]">
          <AnimatedStat value={verwachtBinnen2Jaar}  label="Verwacht binnen 2 jaar"  sublabel="CHMP-opinie of geregistreerd"    />
        </div>
        <div className="rounded-2xl border border-zinc-100 bg-white/20 px-5 py-6 backdrop-blur-sm dark:border-white/5 dark:bg-white/[0.03]">
          <AnimatedStat value={uitSluisCount}        label="Uit de sluis"             sublabel="vergoed of afgewezen"           />
        </div>
      </div>

      {/* Grafieken */}
      <InstroomJaarDomeinChart data={instroomDomeinData} domeinen={instroomDomeinen} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SluisStatusDomeinChart   data={domeinSluisFiltered} />
        <InstroomKomend2JaarChart data={instroomKomend}      />
      </div>

      {/* Tabel */}
      <div className="mt-8 rounded-2xl border bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60">
        <div className="border-b border-zinc-100 px-5 pb-3 pt-5 dark:border-white/5">
          <p className="text-sm font-semibold text-vig-navy dark:text-zinc-100">Alle sluismiddelen</p>
          <p className="mt-0.5 text-xs text-zinc-400">{sluisMiddelen.length} middelen gesorteerd op sluisstatus en registratiejaar</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-xs">
            <thead className="sticky top-0 z-10">
              <tr className="border-b border-zinc-100 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900">
                {["Status","Stofnaam","Domein","Registratiefase","Reg. jaar","Kenmerken"].map((h) => (
                  <th key={h} className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-50 dark:divide-white/[0.03]">
              {sluisMiddelen.map((g) => {
                const isNearTerm = g.verwachte_registratie_jaar === 2026 || g.verwachte_registratie_jaar === 2027;
                return (
                  <tr key={g.stofnaam} className="transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30">
                    <td className="px-4 py-3">
                      <span className={cn("inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold", SLUIS_CHIP[g.geneesmiddelensluis!] ?? "bg-zinc-100 text-zinc-600")}
                            style={{ borderLeft: `3px solid ${SLUIS_KLEUREN[g.geneesmiddelensluis!] ?? "#BEBEBE"}` }}>
                        {g.geneesmiddelensluis}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium">
                      <Link href={`/horizonscan/${encodeURIComponent(g.stofnaam)}`} className="text-vig-navy underline-offset-2 hover:underline dark:text-zinc-100">
                        {g.stofnaam}
                      </Link>
                      {g.merknaam && <span className="ml-1.5 text-zinc-400">({g.merknaam})</span>}
                    </td>
                    <td className="max-w-[140px] truncate px-4 py-3 text-zinc-500 dark:text-zinc-400">{g.domein ?? "—"}</td>
                    <td className="max-w-[160px] truncate px-4 py-3 text-zinc-500 dark:text-zinc-400">{g.registratiefase ?? "—"}</td>
                    <td className={cn("px-4 py-3 tabular-nums", isNearTerm ? "font-semibold text-vig-orange" : "text-zinc-500 dark:text-zinc-400")}>
                      {g.verwachte_registratie_jaar ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {g.weesgeneesmiddel === true && <span className="inline-block rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700 dark:bg-purple-950/40 dark:text-purple-400">Wees</span>}
                        {g.atmp === true && <span className="inline-block rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400">ATMP</span>}
                        {g.weesgeneesmiddel !== true && g.atmp !== true && <span className="text-zinc-300 dark:text-zinc-700">—</span>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <p className="mt-6 text-xs leading-relaxed text-zinc-400 dark:text-zinc-500">
        * Patiëntvolume betreft de som van beschikbare maximale schattingen en is indicatief.
        Budgetimpact wordt niet getoond vanwege onbetrouwbare parseerbaarheid van kostendata.
      </p>
      <p className="mt-2 text-center text-xs text-zinc-400 dark:text-zinc-500">
        Bron: Horizonscan Geneesmiddelen, Zorginstituut Nederland · Publicatiedatum: juni 2026.
      </p>
    </div>
  );
}
