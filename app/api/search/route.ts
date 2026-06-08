import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { normaliseerMerknaam } from "@/lib/doorlooptijden-normalisatie";

interface Suggestion {
  inn_naam:  string;
  merknamen: string[];
  fabrikant: string | null;
  domein:    string | null;
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json([]);

  // Escape PostgreSQL ilike wildcards to prevent pattern injection
  const safe = q.replace(/[%_\\]/g, "\\$&");

  // Two parallel queries:
  // 1. stofnaam prefix-match — "Budesonide" matches "Budesonide" but NOT
  //    "Formoterol / glycopyronium / budesonide" (combination drugs need their
  //    first component to be searched, e.g. "Formoterol")
  // 2. merknaam substring-match — brand names like "Kinpeygo" or "Trixeo"
  const [byStof, byMerk] = await Promise.all([
    supabase
      .from("horizonscan_middelen")
      .select("stofnaam, merknaam, fabrikant, domein")
      .ilike("stofnaam", `${safe}%`)
      .order("stofnaam")
      .limit(80),
    supabase
      .from("horizonscan_middelen")
      .select("stofnaam, merknaam, fabrikant, domein")
      .ilike("merknaam", `%${safe}%`)
      .order("stofnaam")
      .limit(80),
  ]);

  // Merge rows and deduplicate on primary key (stofnaam + fabrikant + merknaam)
  type Row = { stofnaam: string; merknaam: string | null; fabrikant: string | null; domein: string | null };
  const seen = new Set<string>();
  const allRows: Row[] = [];

  for (const row of [...(byStof.data ?? []), ...(byMerk.data ?? [])]) {
    const pk = `${row.stofnaam}::${row.fabrikant ?? ""}::${row.merknaam ?? ""}`;
    if (!seen.has(pk)) {
      seen.add(pk);
      allRows.push(row as Row);
    }
  }

  // Group by stofnaam + merknaam (co-marketing = 1 middel); fallback op fabrikant
  const groepen = new Map<string, Suggestion>();
  for (const row of allRows) {
    const normMerk = normaliseerMerknaam(row.merknaam);
    const key = normMerk
      ? `${row.stofnaam.toLowerCase()}::${normMerk}`
      : `${row.stofnaam.toLowerCase()}::fab:${row.fabrikant ?? ""}`;
    if (!groepen.has(key)) {
      groepen.set(key, {
        inn_naam:  row.stofnaam,
        merknamen: [],
        fabrikant: row.fabrikant,
        domein:    row.domein,
      });
    }
    const g = groepen.get(key)!;
    if (normMerk && !g.merknamen.includes(normMerk)) {
      g.merknamen.push(normMerk);
    }
  }

  // Sort: exacte match op stofnaam eerst, dan alfabetisch
  const lq = q.toLowerCase();
  const results = Array.from(groepen.values())
    .sort((a, b) => {
      const aExact = a.inn_naam.toLowerCase() === lq;
      const bExact = b.inn_naam.toLowerCase() === lq;
      if (aExact !== bExact) return aExact ? -1 : 1;
      return a.inn_naam.localeCompare(b.inn_naam, "nl");
    })
    .slice(0, 8);

  return NextResponse.json(results);
}
