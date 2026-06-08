import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, CheckCircle2, AlertCircle, CircleDashed, Info } from "lucide-react";
import { GradientCard } from "@/components/ui/gradient-card";
import { companies } from "@/data/companies";
import { segments } from "@/data/segments";
import { PIPELINES } from "@/data/pipeline";

export const metadata: Metadata = { title: "Databronnen" };

// Entries verified against official primary sources (annual reports / earnings releases)
const VERIFIED = new Set([
  "ABBV-2020", "ABBV-2021", "ABBV-2022", "ABBV-2023", "ABBV-2024", "ABBV-2025",
  "ALM.MC-2020", "ALM.MC-2021", "ALM.MC-2022", "ALM.MC-2023", "ALM.MC-2024", "ALM.MC-2025",
  "AMGN-2020", "AMGN-2021", "AMGN-2022", "AMGN-2023", "AMGN-2024", "AMGN-2025",
  "4503.T-2020", "4503.T-2021", "4503.T-2022", "4503.T-2023", "4503.T-2024", "4503.T-2025",
  "PFE-2020", "PFE-2021", "PFE-2022", "PFE-2023", "PFE-2024", "PFE-2025",
  "MRK-2020", "MRK-2021", "MRK-2022", "MRK-2023", "MRK-2024", "MRK-2025",
  "AZN-2020", "AZN-2021", "AZN-2022", "AZN-2023", "AZN-2024", "AZN-2025",
  "BIIB-2020", "BIIB-2021", "BIIB-2022", "BIIB-2023", "BIIB-2024", "BIIB-2025",
  "GILD-2020", "GILD-2021", "GILD-2022", "GILD-2023", "GILD-2024", "GILD-2025",
  "GSK-2020", "GSK-2021", "GSK-2022", "GSK-2023", "GSK-2024", "GSK-2025",
  "INCY-2020", "INCY-2021", "INCY-2022", "INCY-2023", "INCY-2024", "INCY-2025",
  "IPN.PA-2020", "IPN.PA-2021", "IPN.PA-2022", "IPN.PA-2023", "IPN.PA-2024", "IPN.PA-2025",
  "BMY-2020", "BMY-2021", "BMY-2022", "BMY-2023", "BMY-2024", "BMY-2025",
  "BAYN.DE-2020", "BAYN.DE-2021", "BAYN.DE-2022", "BAYN.DE-2023", "BAYN.DE-2024", "BAYN.DE-2025",
  "MRK.DE-2020", "MRK.DE-2021", "MRK.DE-2022", "MRK.DE-2023", "MRK.DE-2024", "MRK.DE-2025",
  "JNJ-2020", "JNJ-2021", "JNJ-2022", "JNJ-2023", "JNJ-2024", "JNJ-2025",
  "HLUN-B.CO-2020", "HLUN-B.CO-2021", "HLUN-B.CO-2022", "HLUN-B.CO-2023", "HLUN-B.CO-2024", "HLUN-B.CO-2025",
  "LLY-2020", "LLY-2021", "LLY-2022", "LLY-2023", "LLY-2024", "LLY-2025",
  "NOVN.SW-2020", "NOVN.SW-2021", "NOVN.SW-2022", "NOVN.SW-2023", "NOVN.SW-2024", "NOVN.SW-2025",
  "NOVO-B.CO-2020", "NOVO-B.CO-2021", "NOVO-B.CO-2022", "NOVO-B.CO-2023", "NOVO-B.CO-2024", "NOVO-B.CO-2025",
  "OGN-2021", "OGN-2022", "OGN-2023", "OGN-2024", "OGN-2025",
  "RO.SW-2020", "RO.SW-2021", "RO.SW-2022", "RO.SW-2023", "RO.SW-2024", "RO.SW-2025",
  "SAN.PA-2020", "SAN.PA-2021", "SAN.PA-2022", "SAN.PA-2023", "SAN.PA-2024", "SAN.PA-2025",
  "SOBI.ST-2020", "SOBI.ST-2021", "SOBI.ST-2022", "SOBI.ST-2023", "SOBI.ST-2024", "SOBI.ST-2025",
  "4502.T-2020", "4502.T-2021", "4502.T-2022", "4502.T-2023", "4502.T-2024", "4502.T-2025",
  "UCB.BR-2020", "UCB.BR-2021", "UCB.BR-2022", "UCB.BR-2023", "UCB.BR-2024", "UCB.BR-2025",
  "4568.T-2020", "4568.T-2021", "4568.T-2022", "4568.T-2023", "4568.T-2024", "4568.T-2025",
  "4523.T-2020", "4523.T-2021", "4523.T-2022", "4523.T-2023", "4523.T-2024",
]);

const YEARS = [2020, 2021, 2022, 2023, 2024, 2025];

// Years that will structurally never have standalone data (spin-offs, mergers, etc.)
const UNAVAILABLE_NOTES: Record<string, string> = {
  "OGN-2020": "Organon werd in juni 2021 afgesplitst van MSD. Er zijn geen standalone jaarcijfers beschikbaar voor 2020.",
};

type YearStatus = "verified" | "estimated" | "missing";

function getYearStatus(ticker: string, year: number): YearStatus {
  const key = `${ticker}-${year}`;
  const companySegments = segments[ticker] ?? [];
  const entry = companySegments.find((s) => s.fiscalYear === year);
  if (!entry) return "missing";
  if (VERIFIED.has(key)) return "verified";
  return "estimated";
}

function StatusBadge({ status }: { status: YearStatus }) {
  if (status === "verified") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
        <CheckCircle2 className="h-3 w-3 shrink-0" />
        Geverifieerd
      </span>
    );
  }
  if (status === "estimated") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
        <AlertCircle className="h-3 w-3 shrink-0" />
        Schatting
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500">
      <CircleDashed className="h-3 w-3 shrink-0" />
      Ontbreekt
    </span>
  );
}

function UnavailableBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500">
      <Info className="h-3 w-3 shrink-0" />
      N.v.t.
    </span>
  );
}


export default function DatabronnenPage() {
  const sortedCompanies = [...companies].sort((a, b) =>
    a.shortName.localeCompare(b.shortName, "nl"),
  );

  const verifiedCount = VERIFIED.size;
  const totalPossible = companies.length * YEARS.length;
  const estimatedCount = companies.reduce((sum, c) => {
    const segs = segments[c.ticker] ?? [];
    return sum + segs.filter((s) => !VERIFIED.has(`${c.ticker}-${s.fiscalYear}`)).length;
  }, 0);
  const missingCount = totalPossible - verifiedCount - estimatedCount;

  return (
    <div className="pb-24">
      {/* ── Header ─────────────────────────────────────────────── */}
      <section className="pb-8 pt-12 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-vig-navy dark:text-zinc-400">
          VIG Ledendashboard
        </p>
        <h1 className="font-display mx-auto mt-4 max-w-2xl text-4xl font-bold tracking-tight text-vig-orange sm:text-5xl">
          Databronnen &amp; transparantie
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-zinc-500 dark:text-zinc-400">
          Alle cijfers op dit dashboard zijn afkomstig uit openbare bronnen. Hieronder vind je per bedrijf de gebruikte jaarverslagen en de verificatiestatus van elk datajaar.
        </p>
      </section>

      {/* ── Status teller ──────────────────────────────────────── */}
      <div className="mb-10 grid grid-cols-3 gap-4 rounded-2xl border border-zinc-200/60 bg-white p-6 shadow-sm dark:border-white/5 dark:bg-zinc-900/60">
        <div className="text-center">
          <p className="text-2xl font-bold text-emerald-600">{verifiedCount}</p>
          <p className="mt-0.5 text-xs text-zinc-500">Geverifieerde jaren</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold text-amber-600">{estimatedCount}</p>
          <p className="mt-0.5 text-xs text-zinc-500">Schattingen</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold text-zinc-400">{missingCount}</p>
          <p className="mt-0.5 text-xs text-zinc-500">Ontbrekende jaren</p>
        </div>
      </div>

      {/* ── Methodologie ───────────────────────────────────────── */}
      <section className="mb-12">
        <h2 className="mb-4 text-lg font-bold text-vig-navy dark:text-white">Methodologie</h2>
        <div className="grid auto-rows-fr gap-4 sm:grid-cols-3">
          <GradientCard
            gradient="blue"
            badge="Automatisch"
            badgeColor="#3b82f6"
            icon="trending"
            title="Financiële data"
            description="Totale omzet, R&D-uitgaven en nettoresultaat worden automatisch opgehaald via Yahoo Finance en elke 12 uur ververst."
            ctaText="Bekijk Yahoo Finance"
            ctaHref="https://finance.yahoo.com"
            ctaExternal
          />
          <GradientCard
            gradient="orange"
            badge="Handmatig"
            badgeColor="#f97316"
            icon="database"
            title="Segmentdata"
            description="Verdeling naar ziektegebied en geografie is handmatig verwerkt uit officiële jaarverslagen. Niet-geverifieerde jaren zijn schattingen."
            ctaText="Bekijk verificatiestatus"
            ctaHref="#verificatie"
          />
          <GradientCard
            gradient="purple"
            badge="Handmatig"
            badgeColor="#a855f7"
            icon="microscope"
            title="Pijplijn"
            description="Klinische pijplijngegevens zijn verwerkt uit gepubliceerde R&D-updates en jaarverslagen. De vermelde fase is de stand op de peildatum."
            ctaText="Bekijk pijplijn"
            ctaHref="/submissions"
          />
          <GradientCard
            gradient="rose"
            badge="Handmatig"
            badgeColor="#f43f5e"
            icon="sun"
            title="Horizonscan"
            description="Overzicht van aankomende registraties, marktintroducties en therapeutische innovaties. Samengesteld op basis van EMA-beslissingen en publieke aankondigingen."
            ctaText="Bekijk horizonscan"
            ctaHref="/horizonscan"
          />
          <GradientCard
            gradient="blue"
            badge="Handmatig"
            badgeColor="#3b82f6"
            icon="bar"
            title="Doorlooptijden"
            description="Wachttijddata afkomstig uit het Dashboard Doorlooptijden Geneesmiddelen van VWS/Farmatec (peildatum mei 2026). Gemeten van EU-handelsvergunning tot publicatie Staatscourant, conform de EFPIA Patients W.A.I.T. Indicator."
            ctaText="Bekijk doorlooptijden"
            ctaHref="/doorlooptijden"
          />
          <GradientCard
            gradient="green"
            badge="Automatisch"
            badgeColor="#10b981"
            icon="flask"
            title="Klinische studies"
            description="Studiedata worden dagelijks gesynchroniseerd via ClinicalTrials.gov. Alleen studies met een Nederlandse locatie en startdatum ≥ 2020."
            ctaText="Bekijk Nederlandse studies"
            ctaHref="/nederland"
          />
        </div>
      </section>

      {/* ── Legenda ────────────────────────────────────────────── */}
      <div className="mb-6 flex flex-wrap items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400">
        <span className="font-medium">Legenda:</span>
        <StatusBadge status="verified" />
        <span>= data afkomstig uit officieel primair document</span>
        <StatusBadge status="estimated" />
        <span>= data aanwezig maar nog niet geverifieerd</span>
        <StatusBadge status="missing" />
        <span>= geen data beschikbaar voor dit jaar</span>
        <UnavailableBadge />
        <span>= structureel niet beschikbaar (bijv. afsplitsing)</span>
      </div>

      {/* ── Bedrijventabel ─────────────────────────────────────── */}
      <div id="verificatie" className="overflow-x-auto rounded-2xl border border-zinc-200/60 bg-white shadow-sm dark:border-white/5 dark:bg-zinc-900/60">
        <table className="w-full min-w-[800px] text-sm">
          <thead>
            <tr className="border-b border-zinc-100 dark:border-white/5">
              <th className="px-5 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Bedrijf
              </th>
              <th className="px-3 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                IR-pagina
              </th>
              {YEARS.map((y) => (
                <th
                  key={y}
                  className="px-3 py-3.5 text-center text-[11px] font-semibold uppercase tracking-wider text-zinc-400"
                >
                  {y}
                </th>
              ))}
              <th className="px-3 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Pijplijn
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-white/5">
            {sortedCompanies.map((company) => {
              const pipeline = PIPELINES.find((p) => p.ticker === company.ticker);
              const irHref = company.irUrl ?? company.website;

              return (
                <tr
                  key={company.slug}
                  className="group transition-colors hover:bg-zinc-50/60 dark:hover:bg-white/[0.02]"
                >
                  {/* Bedrijf */}
                  <td className="px-5 py-3">
                    <Link
                      href={`/company/${company.slug}`}
                      className="flex items-center gap-2.5"
                    >
                      {company.logoUrl && (
                        <img
                          src={company.logoUrl}
                          alt=""
                          className="h-5 w-5 rounded object-contain"
                        />
                      )}
                      <span className="font-semibold text-vig-navy group-hover:text-vig-orange dark:text-zinc-100 dark:group-hover:text-vig-orange">
                        {company.shortName}
                      </span>
                      <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-mono font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                        {company.ticker}
                      </span>
                    </Link>
                  </td>

                  {/* IR-pagina */}
                  <td className="px-3 py-3">
                    <a
                      href={irHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-zinc-400 transition-colors hover:text-vig-orange"
                      title={irHref}
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      {company.irUrl ? "IR-pagina" : "Website"}
                    </a>
                  </td>

                  {/* Jaar-kolommen */}
                  {YEARS.map((year) => {
                    const noteKey = `${company.ticker}-${year}`;
                    const unavailableNote = UNAVAILABLE_NOTES[noteKey];
                    const status = getYearStatus(company.ticker, year);
                    const entry = (segments[company.ticker] ?? []).find(
                      (s) => s.fiscalYear === year,
                    );
                    return (
                      <td key={year} className="px-3 py-3 text-center">
                        <div className="group/cell relative inline-block">
                          {unavailableNote ? <UnavailableBadge /> : <StatusBadge status={status} />}
                          {unavailableNote && (
                            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden w-72 -translate-x-1/2 rounded-xl border border-zinc-200 bg-white p-3 text-left shadow-lg group-hover/cell:block dark:border-white/10 dark:bg-zinc-900">
                              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                                Niet beschikbaar
                              </p>
                              <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                                {unavailableNote}
                              </p>
                            </div>
                          )}
                          {entry && !unavailableNote && (
                            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden w-72 -translate-x-1/2 rounded-xl border border-zinc-200 bg-white p-3 text-left shadow-lg group-hover/cell:block dark:border-white/10 dark:bg-zinc-900">
                              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                                Bron
                              </p>
                              <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                                {entry.source}
                              </p>
                              <p className="mt-2 text-[10px] text-zinc-400">
                                Bijgewerkt: {entry.lastUpdated}
                              </p>
                            </div>
                          )}
                        </div>
                      </td>
                    );
                  })}

                  {/* Pijplijn */}
                  <td className="px-3 py-3 text-xs text-zinc-400">
                    {pipeline ? (
                      <span title={pipeline.source}>
                        {pipeline.candidates.length} kandidaten
                        <span className="ml-1 text-[10px]">
                          ({pipeline.lastUpdated})
                        </span>
                      </span>
                    ) : (
                      <span className="text-zinc-300 dark:text-zinc-600">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ── Disclaimer ─────────────────────────────────────────── */}
      <p className="mt-8 text-center text-xs leading-relaxed text-zinc-400 dark:text-zinc-500">
        Alle bronnen zijn openbaar gepubliceerde documenten van de respectieve bedrijven.
        VIG claimt geen auteursrecht op de onderliggende data en verwijst voor de meest actuele informatie
        altijd naar de officiële investor-relations-pagina&apos;s.
      </p>
    </div>
  );
}
