"use client";

import { Fragment } from "react";
import type { IndicatieRow, LopendRow } from "@/lib/doorlooptijden-types";

// ── Hulpfuncties ───────────────────────────────────────────────────────────────
function fmtDatum(d: string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("nl-NL", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function fmt(n: number | null | undefined): string {
  if (n == null) return "—";
  return n.toLocaleString("nl-NL");
}

// ── StatusBadge ────────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string | null }) {
  if (!status) return <span className="text-zinc-400">—</span>;
  const styles: Record<string, string> = {
    Vergoed: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
    Afgewezen: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
    "In behandeling": "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",
  };
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status] ?? "bg-zinc-100 text-zinc-600"}`}>
      {status}
    </span>
  );
}

// ── Tijdlijn component ─────────────────────────────────────────────────────────
const FASE_KLEUREN = { fase1: "#C5BA7A", fase2: "#E8683C", fase3: "#9BC2D2" };

type TijdlijnProps = {
  dateEU: string | null;
  dateSluis: string | null;
  dateZin: string | null;
  dateSC: string | null;
  isLopend: boolean;
  fase1: number | null;
  fase2: number | null;
  fase3: number | null;
};

function Tijdlijn({ dateEU, dateSluis, dateZin, dateSC, isLopend, fase1, fase2, fase3 }: TijdlijnProps) {
  const milestones = [
    { label: "EU-handelsvergunning", datum: dateEU, bereikt: !!dateEU },
    { label: "Sluisplaatsing", datum: dateSluis, bereikt: !!dateSluis },
    { label: "Pakketadvies ZIN", datum: dateZin, bereikt: !!dateZin },
    {
      label: isLopend ? "Vandaag" : "Publicatie Staatscourant",
      datum: isLopend ? null : dateSC,
      bereikt: isLopend || !!dateSC,
      isVandaag: isLopend,
    },
  ];

  const fasen = [
    { kleur: FASE_KLEUREN.fase1, label: "Fase 1 — Indiening fabrikant", dagen: fase1 },
    { kleur: FASE_KLEUREN.fase2, label: "Fase 2 — Beoordeling ZIN",     dagen: fase2 },
    { kleur: FASE_KLEUREN.fase3, label: "Fase 3 — Onderhandeling VWS",  dagen: fase3, dashed: isLopend },
  ];

  return (
    <div className="overflow-x-auto pb-1">
      <div className="min-w-[540px] space-y-0">
        {/* Rij 1 — mijlpaallabels */}
        <div className="flex">
          {milestones.map((m, i) => (
            <Fragment key={i}>
              <div className="w-28 shrink-0 text-center">
                <p className={`text-[11px] font-semibold leading-snug ${m.isVandaag ? "text-zinc-400 dark:text-zinc-500" : "text-vig-navy dark:text-zinc-200"}`}>
                  {m.label}
                </p>
              </div>
              {i < fasen.length && <div className="min-w-0 flex-1" />}
            </Fragment>
          ))}
        </div>

        {/* Rij 2 — datums */}
        <div className="flex">
          {milestones.map((m, i) => (
            <Fragment key={i}>
              <div className="w-28 shrink-0 text-center">
                <p className="text-[11px] text-zinc-400">
                  {m.datum ? fmtDatum(m.datum) : m.isVandaag ? "vandaag" : "—"}
                </p>
              </div>
              {i < fasen.length && <div className="min-w-0 flex-1" />}
            </Fragment>
          ))}
        </div>

        {/* Rij 3 — dots + lijnen */}
        <div className="flex items-center py-3">
          {milestones.map((m, i) => (
            <Fragment key={i}>
              <div className="flex w-28 shrink-0 items-center justify-center">
                <div className={`h-4 w-4 rounded-full border-2 transition-colors ${
                  m.isVandaag
                    ? "border-zinc-300 bg-white dark:border-zinc-600 dark:bg-zinc-800"
                    : m.bereikt
                    ? "border-vig-navy bg-vig-navy dark:border-zinc-200 dark:bg-zinc-200"
                    : "border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800"
                }`}>
                  {m.isVandaag && <div className="m-auto mt-[3px] h-1.5 w-1.5 rounded-full bg-zinc-400" />}
                </div>
              </div>
              {i < fasen.length && (
                fasen[i].dashed ? (
                  <div className="min-w-0 flex-1" style={{ height: 2, borderTop: "2px dashed #d4d4d8" }} />
                ) : (
                  <div className="min-w-0 flex-1" style={{ height: 2, backgroundColor: fasen[i].kleur, opacity: 0.4 }} />
                )
              )}
            </Fragment>
          ))}
        </div>

        {/* Rij 4 — fasenames + dagentelling */}
        <div className="flex">
          {milestones.map((_, i) => (
            <Fragment key={i}>
              <div className="w-28 shrink-0" />
              {i < fasen.length && (
                <div className="min-w-0 flex-1 text-center">
                  <p className="text-[11px] font-semibold tabular-nums" style={{ color: fasen[i].kleur }}>
                    {fasen[i].dagen != null ? `${fasen[i].dagen} dgn` : "—"}
                  </p>
                  <p className="text-[10px] leading-tight text-zinc-400">{fasen[i].label}</p>
                </div>
              )}
            </Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Benchmark bars ─────────────────────────────────────────────────────────────
function BenchmarkBars({
  drugDagen,
  benchmarkDagen,
  indicatiegebied,
}: {
  drugDagen: number | null;
  benchmarkDagen: number | null;
  indicatiegebied: string | null;
}) {
  if (drugDagen == null && benchmarkDagen == null)
    return <p className="text-sm text-zinc-400">Onvoldoende data voor benchmarkvergelijking.</p>;

  const max = Math.max(drugDagen ?? 0, benchmarkDagen ?? 0, 1) * 1.15;
  const drugPct  = ((drugDagen ?? 0) / max) * 100;
  const benchPct = ((benchmarkDagen ?? 0) / max) * 100;
  const isSneller = drugDagen != null && benchmarkDagen != null && drugDagen < benchmarkDagen;
  const verschil  = drugDagen != null && benchmarkDagen != null ? Math.abs(drugDagen - benchmarkDagen) : null;

  return (
    <div className="space-y-5">
      {drugDagen != null && (
        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">Dit middel (gem. afgeronde trajecten)</span>
            <span className="shrink-0 text-sm font-bold tabular-nums text-vig-navy dark:text-zinc-100">{fmt(drugDagen)} dgn</span>
          </div>
          <div className="h-6 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
            <div className="h-full rounded-full bg-vig-navy transition-all duration-700 ease-out dark:bg-zinc-200" style={{ width: `${drugPct}%` }} />
          </div>
        </div>
      )}
      {benchmarkDagen != null && (
        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
              Gemiddeld {indicatiegebied ? `voor ${indicatiegebied}` : "sectorgemiddelde"}
            </span>
            <span className="shrink-0 text-sm font-semibold tabular-nums text-zinc-500 dark:text-zinc-400">{fmt(benchmarkDagen)} dgn</span>
          </div>
          <div className="h-6 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
            <div className="h-full rounded-full bg-zinc-300 transition-all duration-700 ease-out dark:bg-zinc-600" style={{ width: `${benchPct}%` }} />
          </div>
        </div>
      )}
      {verschil != null && (
        <div className={`flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium ${
          isSneller
            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
            : "bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400"
        }`}>
          <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: isSneller ? "#10b981" : "#ef4444" }} />
          {isSneller
            ? `${fmt(verschil)} dagen sneller dan sectorgemiddelde`
            : `${fmt(verschil)} dagen langzamer dan sectorgemiddelde`}
        </div>
      )}
    </div>
  );
}

// ── Hoofd component ────────────────────────────────────────────────────────────
interface Props {
  indicaties: IndicatieRow[];
  lopend: LopendRow[];
  benchmarkWachttijd: number | null;
  drugAvgWachttijd: number | null;
  indicatiegebied: string | null;
}

export function StofnaamDetail({ indicaties, lopend, benchmarkWachttijd, drugAvgWachttijd, indicatiegebied }: Props) {
  const primary = indicaties[0] ?? lopend[0];
  if (!primary) return null;

  type TijdlijnBron = {
    key: string;
    label: string;
    status: string | null;
    dateEU: string | null;
    dateSluis: string | null;
    dateZin: string | null;
    dateSC: string | null;
    isLopend: boolean;
    fase1: number | null;
    fase2: number | null;
    fase3: number | null;
  };

  // Lopend-keys voor deduplicatie
  const lopendKeys = new Set(lopend.map((r) => r.indicatie_verkort ?? ""));

  const tijdlijnen: TijdlijnBron[] = [
    // Sla "In behandeling" indicaties over die ook in lopend zitten — lopend heeft rijkere data
    ...indicaties
      .filter((r) => !(r.vergoeding_status === "In behandeling" && lopendKeys.has(r.indicatie_verkort ?? "")))
      .map((r) => ({
        key: `ind-${r.id}`,
        label: r.indicatie_verkort ?? r.indicatiegebied ?? "Indicatie",
        status: r.vergoeding_status,
        dateEU: r.datum_eu_handelsvergunning,
        dateSluis: r.datum_sluisplaatsing,
        dateZin: r.datum_pakketadvies,
        dateSC: r.datum_publicatie_staatscourant,
        isLopend: r.datum_publicatie_staatscourant == null,
        fase1: r.doorlooptijd_indiening_dagen,
        fase2: r.doorlooptijd_beoordeling_dagen,
        fase3: r.doorlooptijd_onderhandeling_dagen,
      })),
    ...lopend
      .filter((r) => !indicaties.some((i) => i.indicatie_verkort === r.indicatie_verkort && i.vergoeding_status !== "In behandeling"))
      .map((r) => {
        // Gebruik mijlpaal-gebaseerde duurtijden uit de indicaties tabel als die beschikbaar zijn,
        // zodat de tijdlijn en de indicaties tabel dezelfde getallen tonen.
        const ind = indicaties.find(
          (i) => i.indicatie_verkort === r.indicatie_verkort && i.vergoeding_status === "In behandeling",
        );
        return {
          key: `lop-${r.id}`,
          label: r.indicatie_verkort ?? r.indicatiegebied ?? "Lopend",
          status: r.huidige_status,
          dateEU: r.datum_eu_handelsvergunning,
          dateSluis: r.datum_sluisplaatsing,
          dateZin: r.datum_pakketadvies,
          dateSC: null,
          isLopend: true,
          fase1: ind?.doorlooptijd_indiening_dagen ?? r.wachttijd_in_sluis_dagen,
          fase2: ind?.doorlooptijd_beoordeling_dagen ?? r.wachttijd_bij_zin_dagen,
          fase3: ind?.doorlooptijd_onderhandeling_dagen ?? r.wachttijd_bij_vws_dagen,
        };
      }),
  ];

  return (
    <div className="space-y-6">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-vig-orange" />
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-vig-orange">
              {indicatiegebied ?? "Doorlooptijden"}
            </p>
          </div>
          <h1 className="font-display mt-3 text-4xl font-semibold capitalize tracking-tight text-vig-navy dark:text-zinc-50 sm:text-5xl">
            {primary.stofnaam}
          </h1>
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            {[primary.merknaam, primary.marktvergunninghouder].filter(Boolean).join(" · ")}
          </p>
        </div>

        {/* Snelle metrics */}
        <div className="flex flex-wrap gap-6 self-start sm:self-end">
          {drugAvgWachttijd != null && (
            <div className="text-right">
              <p className="text-xs text-zinc-400">Gem. wachttijd</p>
              <p className="text-2xl font-bold tabular-nums text-vig-navy dark:text-zinc-50">
                {fmt(drugAvgWachttijd)}{" "}
                <span className="text-sm font-normal text-zinc-400">dgn</span>
              </p>
            </div>
          )}
          <div className="text-right">
            <p className="text-xs text-zinc-400">Indicaties</p>
            <p className="text-2xl font-bold tabular-nums text-vig-navy dark:text-zinc-50">
              {indicaties.length}
              {lopend.length > 0 && (
                <span className="ml-1.5 text-sm font-normal text-zinc-400">+ {lopend.length} lopend</span>
              )}
            </p>
          </div>
          {indicaties.length > 0 && (
            <div className="text-right">
              <p className="mb-1 text-xs text-zinc-400">Status</p>
              <div className="flex flex-wrap justify-end gap-1">
                {Array.from(new Set(indicaties.map((r) => r.vergoeding_status).filter(Boolean))).map((s) => (
                  <StatusBadge key={s} status={s} />
                ))}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* ── Tijdlijnen ─────────────────────────────────────────────────────── */}
      <section className="rounded-2xl border border-zinc-100 bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-zinc-800/60 dark:bg-zinc-900/60">
        <div className="border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Tijdlijn per indicatie
          </h2>
        </div>
        <div className="divide-y divide-zinc-50 dark:divide-zinc-800/60">
          {tijdlijnen.map((t) => (
            <div key={t.key} className="p-6">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-vig-navy dark:text-zinc-100">{t.label}</p>
                <StatusBadge status={t.status} />
                {t.isLopend && (
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                    Lopend
                  </span>
                )}
              </div>
              <Tijdlijn
                dateEU={t.dateEU}
                dateSluis={t.dateSluis}
                dateZin={t.dateZin}
                dateSC={t.dateSC}
                isLopend={t.isLopend}
                fase1={t.fase1}
                fase2={t.fase2}
                fase3={t.fase3}
              />
            </div>
          ))}
          {tijdlijnen.length === 0 && (
            <p className="px-6 py-8 text-sm text-zinc-400">Geen tijdlijndata beschikbaar.</p>
          )}
        </div>
      </section>

      {/* ── Indicatietabel ─────────────────────────────────────────────────── */}
      {indicaties.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-zinc-100 bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-zinc-800/60 dark:bg-zinc-900/60">
          <div className="border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Indicaties
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-50 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-800/40">
                  {["Indicatie", "Status", "Totaal", "Fase 1", "Fase 2", "Fase 3"].map((h, i) => (
                    <th key={h} className={`px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 ${i === 0 ? "text-left" : "text-right"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50 dark:divide-zinc-800/60">
                {indicaties.map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30">
                    <td className="max-w-xs px-4 py-3">
                      <p className="font-medium text-vig-navy dark:text-zinc-100">{r.indicatie_verkort ?? "—"}</p>
                      {r.besluit_jaar && <p className="text-xs text-zinc-400">{r.besluit_jaar}</p>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <StatusBadge status={r.vergoeding_status} />
                    </td>
                    {[r.wachttijd_vig_dagen, r.doorlooptijd_indiening_dagen, r.doorlooptijd_beoordeling_dagen, r.doorlooptijd_onderhandeling_dagen].map((v, vi) => (
                      <td key={vi} className="px-4 py-3 text-right tabular-nums text-zinc-600 dark:text-zinc-400">
                        {v != null ? <>{fmt(v)} <span className="text-xs text-zinc-400">dgn</span></> : "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {indicaties.length > 1 && (
                <tfoot>
                  <tr className="border-t border-zinc-100 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-900/30">
                    <td className="px-4 py-2.5 text-xs font-semibold text-zinc-500" colSpan={2}>Gemiddeld</td>
                    {(["wachttijd_vig_dagen", "doorlooptijd_indiening_dagen", "doorlooptijd_beoordeling_dagen", "doorlooptijd_onderhandeling_dagen"] as const).map((veld) => {
                      const waarden = indicaties.map((r) => r[veld]).filter((v): v is number => v != null);
                      const gem = waarden.length > 0 ? Math.round(waarden.reduce((s, v) => s + v, 0) / waarden.length) : null;
                      return (
                        <td key={veld} className="px-4 py-2.5 text-right text-xs font-semibold tabular-nums text-zinc-600 dark:text-zinc-400">
                          {gem != null ? <>{fmt(gem)} <span className="font-normal text-zinc-400">dgn</span></> : "—"}
                        </td>
                      );
                    })}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </section>
      )}

      {/* ── Benchmark ──────────────────────────────────────────────────────── */}
      <section className="rounded-2xl border border-zinc-100 bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-zinc-800/60 dark:bg-zinc-900/60">
        <div className="border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Benchmarkvergelijking
          </h2>
        </div>
        <div className="p-6">
          <BenchmarkBars
            drugDagen={drugAvgWachttijd}
            benchmarkDagen={benchmarkWachttijd}
            indicatiegebied={indicatiegebied}
          />
          <p className="mt-5 text-xs text-zinc-400">
            Benchmark = gewogen gemiddelde over alle jaren per indicatiegebied. Alleen afgeronde trajecten tellen mee voor dit middel.
          </p>
        </div>
      </section>

    </div>
  );
}
