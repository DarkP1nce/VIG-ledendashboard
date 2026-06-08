/**
 * VIG Brand Color Palette
 * Derived from the official VIG infographic style guide.
 * These hex values are the single source of truth for all charts and diagrams.
 *
 * Core palette (from official VIG publications):
 *   Oncologie                  #C5BA7A  sandy khaki
 *   Immunologie                #003087  dark navy
 *   Neurologie                 #9BC2D2  powder blue
 *   Cardiologie                #E8683C  orange-coral
 *   Endocrinologie/Metabolisme #E8A0B8  rose pink
 *   Infectieziekten            #7A1D4A  dark burgundy
 *   Vaccins                    #C8A87A  warm cream
 *   Oogheelkunde               #1B5D4C  forest green
 *   Psychiatrie                #7B6FA8  muted violet
 *   Respiratoire Ziekten       #5BA3C9  sky blue
 *   Overig                     #BEBEBE  gray
 */

// ── Chart hex colors (used in Recharts Cell / stroke / fill) ─────────────────

export const VIG_TA_HEX: Record<string, string> = {
  "Oncologie":                    "#C5BA7A",
  "Immunologie":                  "#003087",
  "Neurologie":                   "#9BC2D2",
  "Cardiologie":                  "#E8683C",
  "Endocrinologie / Metabolisme": "#E8A0B8",
  "Infectieziekten":              "#7A1D4A",
  "Vaccins":                      "#C8A87A",
  "Oogheelkunde":                 "#1B5D4C",
  "Psychiatrie":                  "#7B6FA8",
  "Respiratoire Ziekten":         "#5BA3C9",
  "Hematologie":                  "#A63060",
  "Zeldzame Ziekten":             "#4A8EA8",
  "Vrouwengezondheid":            "#D4809A",
  "Botgezondheid":                "#A89268",
  "Gastro-enterologie":           "#5A9470",
  "Dermatologie":                 "#C8785A",
  "Biosimilars":                  "#6A8EA8",
  "Overig":                       "#BEBEBE",
  // Horizonscan-aligned display names (alias to original colors)
  "Chronische immuunziekten":        "#003087",
  "Neurologische aandoeningen":      "#9BC2D2",
  "Cardiovasculaire aandoeningen":   "#E8683C",
  "Stofwisseling en endocrinologie": "#E8A0B8",
  "Longziekten algemeen":            "#5BA3C9",
};

// ── Geographic region hex colors ─────────────────────────────────────────────

export const VIG_GEO_HEX: Record<string, string> = {
  "North America":              "#003087",
  "Europe":                     "#9BC2D2",
  "Japan":                      "#E8683C",
  "Asia-Pacific (excl. Japan)": "#C5BA7A",
  "Latin America":              "#E8A0B8",
  "Rest of World":              "#BEBEBE",
};

// ── Pipeline phase hex colors (progression: light → dark) ────────────────────

export const VIG_PHASE_HEX: Record<number, string> = {
  1: "#9BC2D2",  // Fase I  — powder blue
  2: "#C5BA7A",  // Fase II — khaki
  3: "#003087",  // Fase III — dark navy
  4: "#1B5D4C",  // Ingediend — forest green
};

// ── Tailwind chip classes for TA badges (approximations of VIG palette) ───────

export const VIG_TA_CHIPS: Record<string, { bg: string; text: string }> = {
  "Oncologie":                    { bg: "bg-yellow-100",  text: "text-yellow-800"  },
  "Immunologie":                  { bg: "bg-blue-100",    text: "text-blue-900"    },
  "Neurologie":                   { bg: "bg-sky-100",     text: "text-sky-800"     },
  "Cardiologie":                  { bg: "bg-orange-100",  text: "text-orange-800"  },
  "Endocrinologie / Metabolisme": { bg: "bg-pink-100",    text: "text-pink-800"    },
  "Infectieziekten":              { bg: "bg-rose-100",    text: "text-rose-900"    },
  "Vaccins":                      { bg: "bg-amber-50",    text: "text-amber-800"   },
  "Oogheelkunde":                 { bg: "bg-teal-100",    text: "text-teal-900"    },
  "Psychiatrie":                  { bg: "bg-violet-100",  text: "text-violet-900"  },
  "Respiratoire Ziekten":         { bg: "bg-sky-50",      text: "text-sky-700"     },
  "Hematologie":                  { bg: "bg-purple-100",  text: "text-purple-900"  },
  "Zeldzame Ziekten":             { bg: "bg-cyan-100",    text: "text-cyan-900"    },
  "Vrouwengezondheid":            { bg: "bg-pink-100",    text: "text-pink-700"    },
  "Botgezondheid":                { bg: "bg-stone-100",   text: "text-stone-700"   },
  "Gastro-enterologie":           { bg: "bg-emerald-100", text: "text-emerald-800" },
  "Dermatologie":                 { bg: "bg-amber-100",   text: "text-amber-800"   },
  "Biosimilars":                  { bg: "bg-slate-100",   text: "text-slate-700"   },
  "Overig":                       { bg: "bg-zinc-100",    text: "text-zinc-600"    },
  // Horizonscan-aligned display names
  "Chronische immuunziekten":        { bg: "bg-blue-100",   text: "text-blue-900"   },
  "Neurologische aandoeningen":      { bg: "bg-sky-100",    text: "text-sky-800"    },
  "Cardiovasculaire aandoeningen":   { bg: "bg-orange-100", text: "text-orange-800" },
  "Stofwisseling en endocrinologie": { bg: "bg-pink-100",   text: "text-pink-800"   },
  "Longziekten algemeen":            { bg: "bg-sky-50",     text: "text-sky-700"    },
};
