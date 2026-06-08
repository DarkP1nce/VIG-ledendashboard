import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = { title: "Begrippen & uitleg" };

// ── Typen ──────────────────────────────────────────────────────────────────────

interface Term {
  term:       string;
  tag?:       string;
  uitleg:     string;
  voorbeeld?: string;
}

interface Sectie {
  id:     string;
  titel:  string;
  intro?: string;
  termen: Term[];
}

// ── Inhoud ─────────────────────────────────────────────────────────────────────

const SECTIES: Sectie[] = [
  {
    id:    "horizonscan",
    titel: "Horizonscan pipeline",
    intro:
      "De Horizonscan Geneesmiddelen (Zorginstituut Nederland) brengt in kaart welke nieuwe geneesmiddelen verwacht worden in Nederland. De cijfers op de domeinpagina's zijn hierop gebaseerd.",
    termen: [
      {
        term:  "Toekomstig middel",
        tag:   "Telmethode",
        uitleg:
          "Een middel telt als 'toekomstig' als (1) het nog géén geregistreerde indicatie heeft in de Horizonscan én (2) de vroegste verwachte EMA-registratie in het huidige jaar of later valt, of onbekend is. Middelen die al op de markt zijn maar een nieuwe indicatie krijgen, vallen hier dus niet onder — die worden geteld als indicatie-uitbreiding.",
        voorbeeld:
          "Pembrolizumab heeft al geregistreerde indicaties (longkanker, melanoom) en telt daardoor niet als 'toekomstig nieuw middel', ook al verwachten we in 2026 een nieuwe blaaskanker-indicatie.",
      },
      {
        term:  "Middel vs indicatie",
        tag:   "Telunits",
        uitleg:
          "Een middel (stofnaam) is de werkzame stof, bijvoorbeeld pembrolizumab. Een indicatie is de specifieke ziekte of aandoening waarvoor het middel wordt ingezet. Eén middel kan meerdere indicaties hebben. Het hoofdgetal op dashboardpagina's toont altijd unieke middelen; het getal tussen haakjes is het totaal aan indicaties.",
        voorbeeld:
          "Pembrolizumab = 1 middel · longkanker + melanoom + blaaskanker = 3 indicaties.",
      },
      {
        term:  "Categorie: Nieuw middel",
        tag:   "Classificatie",
        uitleg:
          "Een stofnaam waarbij alle indicaties in de Horizonscan als 'Nieuw middel (specialité)' zijn aangemerkt. Het gaat om een werkzame stof die nog niet eerder geregistreerd is in Nederland.",
      },
      {
        term:  "Categorie: Indicatie-uitbreiding",
        tag:   "Classificatie",
        uitleg:
          "Een stofnaam waarbij alle indicaties als 'Indicatieuitbreiding' zijn aangemerkt. Het middel is al op de markt, maar krijgt goedkeuring voor een extra ziektegebied.",
      },
      {
        term:  "Categorie: Gemengd",
        tag:   "Classificatie",
        uitleg:
          "Een stofnaam waarbij de pipeline zowel een volledig nieuwe indicatie als een indicatie-uitbreiding bevat. Het middel is dus deels nieuw en deels een uitbreiding.",
      },
      {
        term:  "Categorie: Biosimilar",
        tag:   "Classificatie",
        uitleg:
          "Een biologisch geneesmiddel dat vergelijkbaar is met een al goedgekeurd referentiemiddel (het originele biologische geneesmiddel). Biosimilars worden apart geteld omdat ze een ander registratietraject volgen dan nieuwe moleculen.",
      },
      {
        term:  "Categorie: Generiek",
        tag:   "Classificatie",
        uitleg:
          "Een chemisch equivalent van een al goedgekeurd geneesmiddel waarvan het patent verlopen is. Generieke middelen worden apart gerapporteerd omdat ze doorgaans geen nieuw therapeutisch voordeel toevoegen.",
      },
      {
        term:  "Registratiefase",
        tag:   "Status",
        uitleg:
          "De fase van het EMA-registratieproces. Van vroeg naar laat: Klinische studies → Registratieaanvraag in behandeling → Positieve CHMP-opinie → Geregistreerd. In de pipeline-tabel wordt de meest gevorderde fase per middel getoond.",
      },
      {
        term:  "Verwacht registratiejaar",
        tag:   "Planning",
        uitleg:
          "Het jaar waarin Zorginstituut Nederland verwacht dat EMA een handelsvergunning verleent. Dit is een schatting op basis van de publicatiedatum van de Horizonscan; de werkelijke datum kan afwijken.",
      },
      {
        term:  "Weesgeneesmiddel",
        tag:   "Label",
        uitleg:
          "Een geneesmiddel voor een zeldzame ziekte (minder dan 5 op 10.000 personen in de EU). Weesgeneesmiddelen (orphan drugs) krijgen speciale stimuleringsmaatregelen van EMA, zoals 10 jaar marktexclusiviteit.",
      },
      {
        term:  "ATMP",
        tag:   "Label",
        uitleg:
          "Advanced Therapy Medicinal Product. Een categorie voor gen-, cel- en weefseltherapieën die via een speciaal EMA-comité (CAT) worden beoordeeld. ATMP's zijn technologisch complexer en hebben vaak hoge prijzen.",
      },
      {
        term:  "Sluisgeneesmiddel",
        tag:   "Vergoeding",
        uitleg:
          "Een geneesmiddel dat via de geneesmiddelensluis beoordeeld wordt vóórdat het in aanmerking komt voor vergoeding. De sluis is bedoeld voor dure innovatieve middelen die de budgetgrens van het basispakket kunnen overschrijden.",
      },
    ],
  },
  {
    id:    "vergoeding",
    titel: "Vergoedingstrajecten",
    intro:
      "Na EMA-registratie doorloopt een geneesmiddel in Nederland een vergoedingstraject voordat het in het basispakket opgenomen kan worden. De gegevens zijn afkomstig van het Doorlooptijden-dashboard (VIG).",
    termen: [
      {
        term:  "Traject vs indicatie",
        tag:   "Telunits",
        uitleg:
          "Één middel kan meerdere vergoedingstrajecten hebben — één per indicatie waarvoor vergoeding wordt aangevraagd. In de vergoedingssectie wordt het aantal unieke middelen (stofnamen) als hoofdgetal getoond; het aantal trajecten staat tussen haakjes.",
      },
      {
        term:  "VIG-leden filter",
        tag:   "Filter",
        uitleg:
          "Filtert op marktvergunninghouders (MVH) die lid zijn van de Vereniging Innovatieve Geneesmiddelen. VIG vertegenwoordigt 27 beursgenoteerde farmaceutische bedrijven actief in Nederland. Als de filter aan staat, worden alleen trajecten van VIG-leden getoond.",
      },
      {
        term:  "Vergoed",
        tag:   "Status",
        uitleg:
          "Het vergoedingstraject is afgesloten met een positief besluit: het middel is opgenomen in het basispakket en wordt vergoed via de zorgverzekering.",
      },
      {
        term:  "In behandeling",
        tag:   "Status",
        uitleg:
          "Het vergoedingstraject loopt nog. Het middel is of bij ZIN (voor pakketadvies) of bij VWS (voor prijsonderhandeling) in behandeling. De kolom 'Fase' geeft aan bij welke instantie het traject zich bevindt.",
      },
      {
        term:  "Afgewezen",
        tag:   "Status",
        uitleg:
          "Het vergoedingstraject is negatief afgesloten: het middel is niet opgenomen in het basispakket. Redenen kunnen zijn: onvoldoende bewijs van meerwaarde, te hoge kosten-effectiviteitsratio, of negatief prijsoverleg.",
      },
      {
        term:  "Boven benchmark",
        tag:   "Doorlooptijd",
        uitleg:
          "Een lopend traject waarbij de totale wachttijd de EFPIA-referentietermijn overschrijdt. De benchmark is gebaseerd op de mediaan doorlooptijd van vergelijkbare EU-landen uit het EFPIA Patient W.A.I.T.-rapport.",
      },
    ],
  },
  {
    id:    "doorlooptijden",
    titel: "Doorlooptijden",
    intro:
      "Doorlooptijd is de tijd tussen de Europese handelsvergunning (EMA) en de eerste publicatie in de Staatscourant (vergoeding). VIG meet dit voor sluis- en GVS-trajecten.",
    termen: [
      {
        term:  "Wachttijd (VIG-definitie)",
        tag:   "Meting",
        uitleg:
          "De tijd in kalenderdagen tussen de datum van de EU-handelsvergunning en de publicatiedatum in de Staatscourant (definitief vergoedingsbesluit). VIG hanteert deze definitie omdat die het volledige traject van goedkeuring tot beschikbaarheid voor patiënten meet.",
      },
      {
        term:  "Toegankelijkheidsratio",
        tag:   "KPI",
        uitleg:
          "Het percentage besluiten in een jaar waarbij het geneesmiddel uiteindelijk vergoed is (positief besluit). Een hoge ratio betekent dat meer nieuwe middelen in het basispakket terechtkomen.",
      },
      {
        term:  "EFPIA Patient W.A.I.T.",
        tag:   "Benchmark",
        uitleg:
          "De Patient Wait Indicators Tracking (W.A.I.T.) studie van de European Federation of Pharmaceutical Industries and Associations. Jaarlijks rapport met doorlooptijden per EU-land. Nederland scoort doorgaans relatief hoog (lange wachttijden) vergeleken met andere westerse EU-landen.",
      },
      {
        term:  "GVS-traject",
        tag:   "Trajecytype",
        uitleg:
          "Geneesmiddelenvergoedingssysteem-traject. Het reguliere pakkettraject voor geneesmiddelen die niet via de geneesmiddelensluis gaan. ZIN beoordeelt de therapeutische waarde; VWS stelt de maximumprijs vast.",
      },
      {
        term:  "Sluistraject",
        tag:   "Trajecttype",
        uitleg:
          "Traject voor dure intramurale geneesmiddelen via de geneesmiddelensluis. ZIN voert een pakketbeoordeling (therapeutische waarde + kosteneffectiviteit) uit. Daarna volgen financiële arrangementen met VWS voordat vergoeding start.",
      },
    ],
  },
  {
    id:    "databronnen",
    titel: "Databronnen",
    intro:
      "Het dashboard combineert data uit meerdere openbare bronnen. Hieronder staat per bron wat er gemeten wordt en wanneer de data is bijgewerkt.",
    termen: [
      {
        term:  "Horizonscan Geneesmiddelen",
        tag:   "Bron",
        uitleg:
          "Gepubliceerd door Zorginstituut Nederland (ZIN). Overzicht van nieuwe geneesmiddelen en indicaties die naar verwachting binnen 5 jaar in Nederland beschikbaar komen. Wordt elk kwartaal bijgewerkt. Peildatum van de gebruikte versie: juni 2026.",
        voorbeeld: "horizonscan.zorginstituutnederland.nl",
      },
      {
        term:  "Doorlooptijden dashboard (VIG)",
        tag:   "Bron",
        uitleg:
          "Dashboard van de Vereniging Innovatieve Geneesmiddelen met doorlooptijden van sluis- en GVS-trajecten. Bevat historische besluitdata (2014–heden) en lopende trajecten. Data wordt wekelijks bijgewerkt.",
      },
      {
        term:  "EFPIA Patient W.A.I.T. Indicator",
        tag:   "Bron",
        uitleg:
          "Jaarlijkse benchmark van EFPIA met gemiddelde wachttijden per EU-land, uitgesplitst naar therapeutisch gebied. De 2024-editie is de meest recente beschikbare versie.",
      },
      {
        term:  "ClinicalTrials.gov",
        tag:   "Bron",
        uitleg:
          "Openbaar register van klinische studies van de Amerikaanse NIH. Het dashboard filtert op studies met een Nederlandse vestiging. Data wordt dagelijks gesynchroniseerd.",
      },
    ],
  },
];

// ── Hulpfuncties ───────────────────────────────────────────────────────────────

const TAG_KLEUR: Record<string, string> = {
  Telmethode:   "bg-blue-50 text-blue-700",
  Telunits:     "bg-blue-50 text-blue-700",
  Classificatie:"bg-violet-50 text-violet-700",
  Status:       "bg-emerald-50 text-emerald-700",
  Filter:       "bg-vig-orange/10 text-vig-orange",
  KPI:          "bg-amber-50 text-amber-700",
  Benchmark:    "bg-amber-50 text-amber-700",
  Meting:       "bg-amber-50 text-amber-700",
  Planning:     "bg-sky-50 text-sky-700",
  Label:        "bg-purple-50 text-purple-700",
  Vergoeding:   "bg-emerald-50 text-emerald-700",
  Trajecttype:  "bg-zinc-100 text-zinc-600",
  Doorlooptijd: "bg-rose-50 text-rose-700",
  Bron:         "bg-zinc-100 text-zinc-600",
};

// ── Pagina ─────────────────────────────────────────────────────────────────────

export default function UitlegPage() {
  return (
    <div className="pb-24">
      {/* Header */}
      <section className="pb-8 pt-10 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
          VIG Ledendashboard
        </p>
        <h1 className="font-display mx-auto mt-3 max-w-2xl text-3xl font-bold tracking-tight text-vig-navy sm:text-4xl dark:text-zinc-100">
          Begrippen &amp; uitleg
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
          Definitie van alle meetmethoden, categorieën en filters die in het dashboard worden gebruikt.
        </p>

        {/* Anchor links */}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {SECTIES.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-semibold text-zinc-500 transition-all hover:-translate-y-0.5 hover:border-zinc-300 hover:text-vig-navy hover:shadow-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              {s.titel}
            </a>
          ))}
        </div>
      </section>

      {/* Secties */}
      <div className="space-y-16">
        {SECTIES.map((sectie) => (
          <section key={sectie.id} id={sectie.id}>
            {/* Sectieheader */}
            <div className="mb-6 border-l-4 border-vig-orange pl-4">
              <h2 className="text-lg font-bold text-vig-navy dark:text-zinc-100">{sectie.titel}</h2>
              {sectie.intro && (
                <p className="mt-1 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">{sectie.intro}</p>
              )}
            </div>

            {/* Termkaarten */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {sectie.termen.map((t) => {
                const tagCls = TAG_KLEUR[t.tag ?? ""] ?? "bg-zinc-100 text-zinc-600";
                return (
                  <div
                    key={t.term}
                    className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-sm font-semibold text-vig-navy dark:text-zinc-100">{t.term}</h3>
                      {t.tag && (
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${tagCls}`}>
                          {t.tag}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">{t.uitleg}</p>
                    {t.voorbeeld && (
                      <p className="mt-3 rounded-lg bg-zinc-50 px-3 py-2 text-xs italic leading-relaxed text-zinc-400 dark:bg-zinc-800/60 dark:text-zinc-500">
                        <strong className="not-italic font-semibold text-zinc-500 dark:text-zinc-400">Voorbeeld: </strong>
                        {t.voorbeeld}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Terug-link */}
      <div className="mt-12 text-center">
        <Link
          href="/domein/oncologie"
          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-500 transition-all hover:-translate-y-0.5 hover:border-zinc-300 hover:text-vig-navy hover:shadow-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Terug naar dashboard
        </Link>
      </div>
    </div>
  );
}
