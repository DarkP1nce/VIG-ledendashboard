import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft, FlaskConical, Scale, BookOpen,
  ExternalLink, ChevronRight, AlertCircle, Building2,
} from "lucide-react";
import { getHorizonscanGroep } from "@/lib/horizonscan";
import { FASE_KLEUREN, SLUIS_KLEUREN } from "@/lib/horizonscan";
import {
  getKoppeling, zoekStudiesVoorStof, zoekStudiesVanFabrikant, getVergoedingsData,
} from "@/lib/stofnaam-koppeling";
import type { MatchType, TrialMetMatch } from "@/lib/stofnaam-koppeling";
import type { Trial } from "@/lib/trials";
import type { IndicatieRow, LopendRow } from "@/lib/doorlooptijden-types";
import type { HorizonscanGroep, HorizonscanIndicatie } from "@/lib/horizonscan";
import { cn } from "@/lib/utils";

export const revalidate = 3600;

type Props = { params: { stofnaam: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const naam = decodeURIComponent(params.stofnaam);
  return {
    title: `${naam} — Horizonscan`,
    description: `Registratiestatus, klinische studies en vergoedingsstatus voor ${naam}.`,
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const SLUIS_CHIP: Record<string, string> = {
  "Sluiskandidaat":        "bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-400",
  "Opgenomen in de sluis": "bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400",
  "Uit de sluis":          "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
  "Afgewezen":             "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
};

const WAARDE_CHIP: Record<string, string> = {
  "Aangetoond":       "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  "Niet aangetoond":  "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
  "Plausibel":        "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400",
};

const STATUS_CHIP: Record<string, string> = {
  "Vergoed":         "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  "Afgewezen":       "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
  "In behandeling":  "bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400",
};

const TRIAL_STATUS_CHIP: Record<string, string> = {
  "Wervend":    "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  "Actief":     "bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400",
  "Voltooid":   "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  "Gestopt":    "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
};

const MATCH_CHIP: Record<MatchType, { cls: string; label: string }> = {
  exact_inn:     { cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400", label: "INN" },
  merknaam:      { cls: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400",             label: "Merknaam" },
  ontwikkelcode: { cls: "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-400",    label: "Ontwikkelcode" },
  synoniem:      { cls: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",         label: "Synoniem" },
};

function Chip({ label, map, fallback = "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400" }: {
  label: string | null;
  map: Record<string, string>;
  fallback?: string;
}) {
  if (!label) return null;
  const cls = Object.entries(map).find(([k]) => label.toLowerCase().includes(k.toLowerCase()))?.[1] ?? fallback;
  return (
    <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold", cls)}>
      {label}
    </span>
  );
}

function SectionCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn(
      "rounded-2xl border bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60",
      className,
    )}>
      {children}
    </div>
  );
}

function SectionHeader({ icon, title, badge, sublabel }: {
  icon: React.ReactNode; title: string; badge?: number; sublabel?: string;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-zinc-100 px-6 pb-4 pt-5 dark:border-white/5">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-vig-orange/10">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-vig-navy dark:text-zinc-100">{title}</p>
          {badge !== undefined && (
            <span className="rounded-full bg-vig-orange/10 px-2 py-0.5 text-[11px] font-semibold text-vig-orange">
              {badge}
            </span>
          )}
        </div>
        {sublabel && <p className="mt-0.5 text-xs text-zinc-400">{sublabel}</p>}
      </div>
    </div>
  );
}

// ── Indicatie kaart ───────────────────────────────────────────────────────────

function IndicatieKaart({ ind, i }: { ind: HorizonscanIndicatie; i: number }) {
  return (
    <div className="rounded-xl border border-zinc-100 bg-zinc-50/50 p-4 dark:border-white/5 dark:bg-white/[0.02]">
      {ind.uitgebreide_indicatie ? (
        <p className="text-sm font-medium leading-relaxed text-zinc-700 dark:text-zinc-300">
          {ind.uitgebreide_indicatie}
        </p>
      ) : (
        <p className="text-sm italic text-zinc-400">Indicatie {i + 1} — geen beschrijving beschikbaar</p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {ind.therapeutische_waarde && (
          <Chip label={ind.therapeutische_waarde} map={WAARDE_CHIP} />
        )}
        {ind.bekostigingskader && (
          <span className="inline-block rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
            {ind.bekostigingskader}
          </span>
        )}
      </div>

      {(ind.totale_kosten_str || ind.patientvolume_str) && (
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
          {ind.totale_kosten_str && (
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              <span className="mr-1 font-medium text-zinc-700 dark:text-zinc-300">Kosten:</span>
              {ind.totale_kosten_str}
            </span>
          )}
          {ind.patientvolume_str && (
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              <span className="mr-1 font-medium text-zinc-700 dark:text-zinc-300">Patiënten:</span>
              {ind.patientvolume_str}
            </span>
          )}
        </div>
      )}

      {ind.reden_van_opname && (
        <p className="mt-2 text-xs leading-relaxed text-zinc-400 dark:text-zinc-500">
          {ind.reden_van_opname}
        </p>
      )}
    </div>
  );
}

// ── Trial rij ─────────────────────────────────────────────────────────────────

function TrialRij({ trial, showMatchType = true }: { trial: TrialMetMatch | Trial; showMatchType?: boolean }) {
  const instellingen = trial.nl_instellingen
    ? trial.nl_instellingen.split("|").map((s) => s.trim()).filter(Boolean)
    : [];
  const matchChip = showMatchType && "match_type" in trial
    ? MATCH_CHIP[(trial as TrialMetMatch).match_type]
    : null;

  return (
    <div className="flex flex-col gap-2 border-b border-zinc-50 px-6 py-4 last:border-0 dark:border-white/[0.03]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-sm font-medium leading-snug text-zinc-800 dark:text-zinc-200 max-w-2xl">
          {trial.titel}
        </p>
        <a
          href={`https://clinicaltrials.gov/study/${trial.nct_id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1 text-[11px] text-zinc-400 hover:text-vig-navy dark:hover:text-zinc-200"
        >
          {trial.nct_id}
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Chip label={trial.status} map={TRIAL_STATUS_CHIP} />
        {trial.fase && trial.fase !== "Niet van toepassing" && (
          <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
            {trial.fase}
          </span>
        )}
        {matchChip && (
          <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", matchChip.cls)}>
            {matchChip.label}
          </span>
        )}
        {trial.indicatiegebied && (
          <span className="text-[11px] text-zinc-400">{trial.indicatiegebied}</span>
        )}
        {trial.start_datum && (
          <span className="text-[11px] text-zinc-400">
            Start: {new Date(trial.start_datum).toLocaleDateString("nl-NL", { year: "numeric", month: "short" })}
          </span>
        )}
      </div>

      {instellingen.length > 0 && (
        <p className="text-[11px] text-zinc-400">
          {instellingen.slice(0, 3).join(" · ")}
          {instellingen.length > 3 && ` +${instellingen.length - 3} meer`}
        </p>
      )}
    </div>
  );
}

// ── Vergoedingsrij ────────────────────────────────────────────────────────────

function VergoedingRij({ row }: { row: IndicatieRow | LopendRow }) {
  const isLopend = "huidige_status" in row;
  const status   = isLopend ? (row as LopendRow).huidige_status : (row as IndicatieRow).vergoeding_status;
  const dagen    = isLopend
    ? (row as LopendRow).wachttijd_tot_vandaag_dagen
    : (row as IndicatieRow).wachttijd_vig_dagen;

  return (
    <div className="flex flex-col gap-2 border-b border-zinc-50 px-6 py-4 last:border-0 dark:border-white/[0.03]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
          {row.indicatie_verkort ?? row.indicatiegebied ?? "Onbekende indicatie"}
        </p>
        <div className="flex items-center gap-2">
          {isLopend && (
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-950/40 dark:text-blue-400">
              Lopend
            </span>
          )}
          <Chip label={status} map={STATUS_CHIP} />
        </div>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
        {row.categorie && <span>Categorie: <strong className="text-zinc-700 dark:text-zinc-300">{row.categorie}</strong></span>}
        {dagen != null && <span>Wachttijd: <strong className="text-zinc-700 dark:text-zinc-300">{dagen} dagen</strong></span>}
        {!isLopend && (row as IndicatieRow).besluit_jaar && (
          <span>Besluitjaar: <strong className="text-zinc-700 dark:text-zinc-300">{(row as IndicatieRow).besluit_jaar}</strong></span>
        )}
      </div>
      {isLopend && (row as LopendRow).boven_benchmark && (
        <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
          ⚠ Boven benchmark voor dit indicatiegebied
        </p>
      )}
    </div>
  );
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

  const alleVergoeding = [
    ...vergoeding.lopend.map((r) => ({ ...r, _type: "lopend" as const })),
    ...vergoeding.indicaties.map((r) => ({ ...r, _type: "indicatie" as const })),
  ];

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

        {/* ── Sectie 1 — Header ── */}
        <SectionCard>
          <div className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-vig-navy dark:text-zinc-100 sm:text-3xl">
                  {groep.stofnaam}
                </h1>
                {groep.merknaam && (
                  <p className="mt-1 text-base text-zinc-500 dark:text-zinc-400">{groep.merknaam}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {groep.weesgeneesmiddel && (
                  <span className="inline-block rounded-full bg-purple-50 px-2.5 py-0.5 text-[11px] font-semibold text-purple-700 dark:bg-purple-950/40 dark:text-purple-400">
                    Weesgeneesmiddel
                  </span>
                )}
                {groep.atmp && (
                  <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400">
                    ATMP
                  </span>
                )}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {groep.fabrikant && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Fabrikant</p>
                  <p className="mt-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">{groep.fabrikant}</p>
                </div>
              )}
              {groep.domein && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Domein</p>
                  <p className="mt-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">{groep.domein}</p>
                </div>
              )}
              {groep.verwachte_registratie_jaar && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Verwacht EMA</p>
                  <p className={cn(
                    "mt-1 text-sm font-semibold",
                    groep.verwachte_registratie_jaar <= 2027 ? "text-vig-orange" : "text-zinc-700 dark:text-zinc-300",
                  )}>
                    {groep.verwachte_registratie_jaar}
                  </p>
                </div>
              )}
              {groep.registratiefase && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Registratiefase</p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ background: FASE_KLEUREN[groep.registratiefase] ?? "#BEBEBE" }}
                    />
                    <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">{groep.registratiefase}</p>
                  </div>
                </div>
              )}
            </div>

            {groep.geneesmiddelensluis && (
              <div className="mt-4">
                <span
                  className={cn(
                    "inline-block rounded-full px-3 py-1 text-xs font-semibold",
                    SLUIS_CHIP[groep.geneesmiddelensluis] ?? "bg-zinc-100 text-zinc-600",
                  )}
                  style={{ borderLeft: `3px solid ${SLUIS_KLEUREN[groep.geneesmiddelensluis] ?? "#BEBEBE"}` }}
                >
                  {groep.geneesmiddelensluis}
                </span>
              </div>
            )}
          </div>
        </SectionCard>

        {/* ── Sectie 2 — Horizonscan indicaties ── */}
        <SectionCard>
          <SectionHeader
            icon={<BookOpen className="h-4 w-4 text-vig-orange" />}
            title="Horizonscan — indicaties"
            badge={groep.indicaties.filter((i) => i.uitgebreide_indicatie).length || groep.indicaties.length}
            sublabel="Geplande indicaties uit de Horizonscan Geneesmiddelen"
          />
          <div className="space-y-3 p-6">
            {groep.indicaties.length === 0 ? (
              <p className="text-sm text-zinc-400">Geen indicatiedata beschikbaar.</p>
            ) : (
              groep.indicaties.map((ind, i) => (
                <IndicatieKaart key={i} ind={ind} i={i} />
              ))
            )}
          </div>
        </SectionCard>

        {/* ── Sectie 3 — Klinische studies ── */}
        <SectionCard>
          <SectionHeader
            icon={<FlaskConical className="h-4 w-4 text-vig-orange" />}
            title="Klinische studies in Nederland"
            badge={studies.length}
            sublabel="ClinicalTrials.gov · studies met Nederlandse locatie"
          />

          {studies.length === 0 ? (
            <div className="flex items-start gap-3 p-6">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
              <div>
                <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                  Geen studies gevonden onder bekende namen.
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Controleer handmatig op{" "}
                  <a
                    href={`https://clinicaltrials.gov/search?term=${encodeURIComponent(stofnaam)}&cntry=NL`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 underline underline-offset-2 hover:text-vig-navy"
                  >
                    clinicaltrials.gov
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </p>
                {koppeling && (koppeling.merknamen.length > 0 || koppeling.ontwikkelcodes.length > 0) && (
                  <p className="mt-2 text-[11px] text-zinc-400">
                    Gezocht op:{" "}
                    {[stofnaam, ...koppeling.merknamen, ...koppeling.ontwikkelcodes].join(", ")}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div>
              {studies.map((trial) => (
                <TrialRij key={trial.nct_id} trial={trial} />
              ))}
              <div className="flex items-center justify-end px-6 py-3">
                <a
                  href={`https://clinicaltrials.gov/search?term=${encodeURIComponent(stofnaam)}&cntry=NL`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-vig-navy dark:hover:text-zinc-200"
                >
                  Alle resultaten op ClinicalTrials.gov
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          )}
        </SectionCard>

        {/* ── Sectie 4 — Vergoedingsstatus ── */}
        <SectionCard>
          <SectionHeader
            icon={<Scale className="h-4 w-4 text-vig-orange" />}
            title="Vergoedingsstatus Nederland"
            badge={alleVergoeding.length > 0 ? alleVergoeding.length : undefined}
            sublabel="Doorlooptijden geneesmiddelen · sluis- en GVS-trajecten"
          />

          {alleVergoeding.length === 0 ? (
            <div className="flex items-start gap-3 p-6">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
              <div>
                <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                  Dit middel heeft nog geen vergoedingstraject in Nederland doorlopen.
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Zodra het middel geregistreerd is en in de sluis gaat, verschijnen hier de doorlooptijden.
                </p>
              </div>
            </div>
          ) : (
            <div>
              {alleVergoeding.map((row, i) => (
                <VergoedingRij key={i} row={row} />
              ))}
              <div className="flex items-center justify-end px-6 py-3">
                <Link
                  href={`/doorlooptijden/${encodeURIComponent(groep.stofnaam)}`}
                  className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-vig-navy dark:hover:text-zinc-200"
                >
                  Volledig traject bekijken
                  <ChevronRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          )}
        </SectionCard>

        {/* ── Sectie 5 — Andere studies van dezelfde fabrikant ── */}
        {fabrikant && fabrikantStudies.length > 0 && (
          <SectionCard>
            <SectionHeader
              icon={<Building2 className="h-4 w-4 text-vig-orange" />}
              title={`Andere studies van ${fabrikant} in Nederland`}
              sublabel="Overige studies van dezelfde sponsor — mogelijk verwant"
            />
            <div>
              {fabrikantStudies.map((trial) => (
                <TrialRij key={trial.nct_id} trial={trial} showMatchType={false} />
              ))}
              <div className="flex items-center justify-end px-6 py-3">
                <Link
                  href={`/nederland?sponsor=${encodeURIComponent(fabrikant)}`}
                  className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-vig-navy dark:hover:text-zinc-200"
                >
                  Alle studies van {fabrikant} bekijken
                  <ChevronRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </SectionCard>
        )}

        {/* ── Bronvermelding ── */}
        <p className="text-center text-xs leading-relaxed text-zinc-400 dark:text-zinc-500">
          Bronnen: Horizonscan Geneesmiddelen (Zorginstituut Nederland) · ClinicalTrials.gov ·
          Dashboard Doorlooptijden Geneesmiddelen
        </p>

      </div>
    </div>
  );
}
