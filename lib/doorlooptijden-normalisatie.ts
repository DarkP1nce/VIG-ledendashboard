// ── Merknaam-normalisatie ─────────────────────────────────────────────────────
//
// In de doorlooptijden-tabellen staan middelen soms onder hun officiële merknaam
// en soms onder een INN-plus-fabrikant constructie (placeholder vóór merknaamtoewijzing).
// Deze mapping vertaalt placeholders naar de canonieke merknaam voor consistente groepering.
// Sleutels zijn lowercase; waarden zijn de officiële merknaam zoals geregistreerd.
export const MERKNAAM_NORMALISATIE: Record<string, string> = {
  "tremelimumab astrazeneca": "Imjudo",
  // Voeg nieuwe varianten toe bij elk ontdekt geval
};

/** Geeft de canonieke merknaam; bij geen match de originele waarde. */
export function normaliseerMerknaam(merknaam: string | null): string | null {
  if (!merknaam) return null;
  return MERKNAAM_NORMALISATIE[merknaam.toLowerCase()] ?? merknaam;
}

// ── MVH-aliassen ──────────────────────────────────────────────────────────────

// Maps company slug → all known marktvergunninghouder strings in the doorlooptijden tables.
// Keep sorted per slug so diffs stay readable.
export const COMPANY_MVH_ALIASES: Record<string, string[]> = {
  "abbvie":              ["Abbvie", "AbbVie"],
  "almirall":            ["Almirall"],
  "amgen":               ["Amgen"],
  "astellas":            ["Astellas"],
  "astrazeneca":         ["AstraZeneca"],
  "bayer":               ["Bayer"],
  "biogen":              ["Biogen"],
  "bristol-myers-squibb":["BMS", "Bristol Myers Squibb", "Bristol-Myers Squibb"],
  "daiichi-sankyo":      ["Daiichi Sankyo"],
  "eisai":               ["Eisai"],
  "eli-lilly":           ["Eli Lilly"],
  "gilead":              ["Gilead"],
  "gsk":                 ["GSK"],
  "incyte":              ["Incyte"],
  "ipsen":               ["Ipsen"],
  "johnson-and-johnson": ["J&J", "Janssen"],
  "lundbeck":            ["Lundbeck"],
  "merck":               ["Merck", "MSD"],
  "merck-kgaa":          ["Merck KGaA"],
  "novartis":            ["Novartis"],
  "novo-nordisk":        ["Novo Nordisk"],
  "organon":             ["Organon"],
  "pfizer":              ["Pfizer"],
  "roche":               ["Roche"],
  "sanofi":              ["Sanofi"],
  "sobi":                ["Swedish Orphan Biovitrum"],
  "takeda":              ["Takeda"],
  "ucb":                 ["UCB Pharma", "UCB Pharma BV"],
};

export function getMvhAliases(slug: string): string[] {
  return COMPANY_MVH_ALIASES[slug] ?? [];
}

// Display name per slug (voor de filter-dropdown)
const SLUG_TO_DISPLAY: Record<string, string> = {
  "abbvie":              "AbbVie",
  "almirall":            "Almirall",
  "amgen":               "Amgen",
  "astellas":            "Astellas",
  "astrazeneca":         "AstraZeneca",
  "bayer":               "Bayer",
  "biogen":              "Biogen",
  "bristol-myers-squibb":"Bristol-Myers Squibb",
  "daiichi-sankyo":      "Daiichi Sankyo",
  "eisai":               "Eisai",
  "eli-lilly":           "Eli Lilly",
  "gilead":              "Gilead Sciences",
  "gsk":                 "GSK",
  "incyte":              "Incyte",
  "ipsen":               "Ipsen",
  "johnson-and-johnson": "Janssen / J&J",
  "lundbeck":            "Lundbeck",
  "merck":               "MSD / Merck",
  "merck-kgaa":          "Merck KGaA",
  "novartis":            "Novartis",
  "novo-nordisk":        "Novo Nordisk",
  "organon":             "Organon",
  "pfizer":              "Pfizer",
  "roche":               "Roche",
  "sanofi":              "Sanofi",
  "sobi":                "Swedish Orphan Biovitrum",
  "takeda":              "Takeda",
  "ucb":                 "UCB",
};

// Bouw omgekeerde map: ruwe MVH-waarde → canonical display name
const MVH_TO_DISPLAY: Record<string, string> = {};
for (const [slug, aliases] of Object.entries(COMPANY_MVH_ALIASES)) {
  const display = SLUG_TO_DISPLAY[slug];
  if (display) {
    for (const alias of aliases) MVH_TO_DISPLAY[alias] = display;
  }
}

/** Geeft de gestandaardiseerde bedrijfsnaam terug; onbekende waarden ongewijzigd. */
export function getMvhCanonicalName(mvh: string): string {
  return MVH_TO_DISPLAY[mvh] ?? mvh;
}

// Omgekeerde map: ruwe MVH-waarde → company slug
const MVH_TO_SLUG: Record<string, string> = {};
for (const [slug, aliases] of Object.entries(COMPANY_MVH_ALIASES)) {
  for (const alias of aliases) MVH_TO_SLUG[alias] = slug;
}

/** Geeft de company-slug terug voor een ruwe MVH-waarde, of undefined. */
export function getMvhSlug(mvh: string): string | undefined {
  return MVH_TO_SLUG[mvh];
}
