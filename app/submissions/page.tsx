"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { AnimatedStat } from "@/components/animated-stat";
import { CompanyMonogram } from "@/components/company-monogram";
import { HeroPattern } from "@/components/hero-pattern";
import { SubmissionsIllustration } from "@/components/submissions/submissions-illustration";
import { companies } from "@/data/companies";
import { PIPELINES } from "@/data/pipeline";
import { cn } from "@/lib/utils";

type RegulatorFilter = "all" | "FDA" | "EMA";

const TA_COLORS: Record<string, { bg: string; text: string }> = {
  "Oncologie":          { bg: "bg-sky-100",     text: "text-sky-700" },
  "Immunologie":        { bg: "bg-violet-100",  text: "text-violet-700" },
  "Neurologie":         { bg: "bg-amber-100",   text: "text-amber-700" },
  "Hematologie":        { bg: "bg-rose-100",    text: "text-rose-700" },
  "Zeldzame Ziekten":   { bg: "bg-teal-100",    text: "text-teal-700" },
  "Infectieziekten":    { bg: "bg-green-100",   text: "text-green-700" },
  "Cardiologie":        { bg: "bg-red-100",     text: "text-red-700" },
  "Diabetes & Obesitas":{ bg: "bg-orange-100",  text: "text-orange-700" },
  "Oogziekten":         { bg: "bg-cyan-100",    text: "text-cyan-700" },
};

function RegulatorBadge({ regulator }: { regulator: "FDA" | "EMA" | "FDA & EMA" | undefined }) {
  if (!regulator) return null;
  const showFDA = regulator === "FDA" || regulator === "FDA & EMA";
  const showEMA = regulator === "EMA" || regulator === "FDA & EMA";
  return (
    <div className="flex flex-wrap gap-1">
      {showFDA && (
        <span className="inline-block rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-semibold text-blue-700">
          FDA
        </span>
      )}
      {showEMA && (
        <span className="inline-block rounded-full bg-yellow-100 px-2.5 py-0.5 text-[10px] font-semibold text-yellow-700">
          EMA
        </span>
      )}
    </div>
  );
}

export default function SubmissionsPage() {
  const [regulatorFilter, setRegulatorFilter] = useState<RegulatorFilter>("all");
  const [taFilter, setTaFilter] = useState<string>("all");

  const companyByTicker = useMemo(
    () => Object.fromEntries(companies.map((c) => [c.ticker, c])),
    [],
  );

  const allSubmissions = useMemo(() => {
    const rows: {
      ticker: string;
      name: string;
      indication: string;
      therapeuticArea: string;
      regulator: "FDA" | "EMA" | "FDA & EMA" | undefined;
      expectedDecision: string | undefined;
    }[] = [];
    for (const p of PIPELINES) {
      for (const c of p.candidates) {
        if (c.phase === 4) {
          rows.push({
            ticker: p.ticker,
            name: c.name,
            indication: c.indication,
            therapeuticArea: c.therapeuticArea,
            regulator: c.regulator,
            expectedDecision: c.expectedDecision,
          });
        }
      }
    }
    return rows;
  }, []);

  const allTAs = useMemo(
    () => Array.from(new Set(allSubmissions.map((s) => s.therapeuticArea))).sort(),
    [allSubmissions],
  );

  const filtered = useMemo(
    () =>
      allSubmissions.filter((s) => {
        if (taFilter !== "all" && s.therapeuticArea !== taFilter) return false;
        if (regulatorFilter === "FDA" && s.regulator !== "FDA" && s.regulator !== "FDA & EMA") return false;
        if (regulatorFilter === "EMA" && s.regulator !== "EMA" && s.regulator !== "FDA & EMA") return false;
        return true;
      }),
    [allSubmissions, regulatorFilter, taFilter],
  );

  const fdaCount = allSubmissions.filter((s) => s.regulator === "FDA" || s.regulator === "FDA & EMA").length;
  const emaCount = allSubmissions.filter((s) => s.regulator === "EMA" || s.regulator === "FDA & EMA").length;
  const bothCount = allSubmissions.filter((s) => s.regulator === "FDA & EMA").length;

  return (
    <div className="relative">
      <HeroPattern />

      <header className="pt-20 max-w-3xl text-center mx-auto">
        <div className="flex items-center justify-center gap-2">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-vig-orange">
            Marktoegang
          </p>
        </div>
        <h1 className="font-display mt-5 text-5xl font-semibold tracking-tight text-vig-navy sm:text-6xl sm:leading-[1.05]">
          Registraties &amp; dossiers
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-zinc-600">
          Ingediende registratiedossiers bij de FDA en EMA door beursgenoteerde
          VIG-leden — kandidaten in fase IV van de klinische ontwikkeling.
        </p>
      </header>

      <section className="mx-auto mt-12 grid max-w-3xl grid-cols-1 gap-4 border-t border-zinc-100 pt-10 sm:grid-cols-3 sm:gap-8">
        <AnimatedStat
          value={allSubmissions.length}
          label="Ingediend bij EMA/FDA"
          sublabel="Fase IV kandidaten"
        />
        <AnimatedStat
          value={fdaCount}
          label="Bij FDA ingediend"
          sublabel={`waarvan ${bothCount} ook bij EMA`}
        />
        <AnimatedStat
          value={emaCount}
          label="Bij EMA ingediend"
          sublabel={`waarvan ${bothCount} ook bij FDA`}
        />
      </section>

      <section className="mt-6">
        <SubmissionsIllustration />
      </section>

      <div className="mt-6 flex flex-wrap items-start gap-4">
        <div>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            Toezichthouder
          </p>
          <div className="inline-flex rounded-lg bg-zinc-100 p-0.5 text-xs font-medium">
            {(["all", "FDA", "EMA"] as RegulatorFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setRegulatorFilter(f)}
                className={cn(
                  "rounded-md px-3 py-1 transition-colors",
                  regulatorFilter === f
                    ? "bg-white text-vig-navy shadow-sm"
                    : "text-zinc-600 hover:text-vig-navy",
                )}
              >
                {f === "all" ? "Alle" : f}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            Ziektegebied
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTaFilter("all")}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                taFilter === "all"
                  ? "bg-vig-navy text-white"
                  : "border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300",
              )}
            >
              Alle
            </button>
            {allTAs.map((ta) => {
              const color = TA_COLORS[ta] ?? { bg: "bg-zinc-100", text: "text-zinc-600" };
              return (
                <button
                  key={ta}
                  type="button"
                  onClick={() => setTaFilter(ta)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                    taFilter === ta
                      ? `${color.bg} ${color.text} ring-2 ring-offset-1 ring-current`
                      : "border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300",
                  )}
                >
                  {ta}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-card">
        {filtered.length === 0 ? (
          <div className="flex h-32 items-center justify-center text-sm text-zinc-500">
            Geen resultaten.
          </div>
        ) : (
          <table className="min-w-full border-separate border-spacing-0">
            <thead>
              <tr className="border-b border-zinc-100">
                <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Bedrijf
                </th>
                <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Kandidaat
                </th>
                <th className="hidden px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400 sm:table-cell">
                  Indicatie
                </th>
                <th className="hidden px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400 md:table-cell">
                  Ziektegebied
                </th>
                <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Toezichthouder
                </th>
                <th className="hidden px-5 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-400 lg:table-cell">
                  Verwachte beslissing
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s, i) => {
                const company = companyByTicker[s.ticker];
                const taColor = TA_COLORS[s.therapeuticArea] ?? { bg: "bg-zinc-100", text: "text-zinc-600" };
                return (
                  <tr
                    key={i}
                    className="border-b border-zinc-50 last:border-0 transition-colors hover:bg-zinc-50/60"
                  >
                    <td className="px-5 py-3.5">
                      {company ? (
                        <Link
                          href={`/company/${company.slug}`}
                          className="group flex items-center gap-3"
                        >
                          <CompanyMonogram company={company} size="sm" />
                          <span className="whitespace-nowrap text-sm font-semibold text-vig-navy group-hover:underline">
                            {company.shortName}
                          </span>
                        </Link>
                      ) : (
                        <span className="text-sm text-zinc-500">{s.ticker}</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-sm font-medium text-vig-navy">{s.name}</p>
                    </td>
                    <td className="hidden px-5 py-3.5 sm:table-cell">
                      <p className="text-sm text-zinc-600">{s.indication}</p>
                    </td>
                    <td className="hidden px-5 py-3.5 md:table-cell">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-medium ${taColor.bg} ${taColor.text}`}
                      >
                        {s.therapeuticArea}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <RegulatorBadge regulator={s.regulator} />
                    </td>
                    <td className="hidden px-5 py-3.5 text-right text-sm text-zinc-500 lg:table-cell">
                      {s.expectedDecision ?? "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <p className="mt-3 text-xs text-zinc-400">
        {filtered.length} van {allSubmissions.length} dossiers · Indicatief · Verifieer via
        investeerderspublicaties
      </p>
    </div>
  );
}
