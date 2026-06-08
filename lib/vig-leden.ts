import { COMPANY_MVH_ALIASES } from "./doorlooptijden-normalisatie";
import { companies } from "@/data/companies";
import type { Company } from "@/data/companies";

// ── Exacte set voor doorlooptijden marktvergunninghouder-veld ─────────────────

const VIG_MVH_SET = new Set(
  Object.values(COMPANY_MVH_ALIASES).flat().map((s) => s.toLowerCase())
);

/** Geeft true als de waarde exact overeenkomt met een bekende VIG-lid MVH-string. */
export function isVigLid(mvh: string | null | undefined): boolean {
  if (!mvh) return false;
  return VIG_MVH_SET.has(mvh.toLowerCase());
}

// ── Fuzzy lookup voor fabrikant/sponsor-velden (voor monogramweergave) ────────

/** Geeft het Company-object op basis van een fabrikant- of sponsor-string. */
export function getVigCompany(fabrikant: string | null | undefined): Company | null {
  if (!fabrikant) return null;
  const lower = fabrikant.toLowerCase();
  for (const [slug, aliases] of Object.entries(COMPANY_MVH_ALIASES)) {
    if (aliases.some((a) => lower.includes(a.toLowerCase()))) {
      return companies.find((c) => c.slug === slug) ?? null;
    }
  }
  return null;
}
