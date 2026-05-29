import type { CompanyAnnualPoint } from "./indexed-revenue-chart";

export function pickLatestAndPrior(annual: CompanyAnnualPoint[]) {
  type Row = {
    endDate: string;
    revenue: number | null;
    netIncome: number | null;
    grossProfit: number | null;
    operatingIncome: number | null;
  };
  const rows: Row[] = annual.map((p) => ({
    endDate: p.endDate,
    revenue: p.revenue,
    netIncome: p.netIncome ?? null,
    grossProfit: p.grossProfit ?? null,
    operatingIncome: p.operatingIncome ?? null,
  }));
  const sorted = [...rows].sort((a, b) => b.endDate.localeCompare(a.endDate));
  const latestRow = sorted.find((r) => r.revenue !== null) ?? null;
  const latestYear = latestRow ? new Date(latestRow.endDate).getUTCFullYear() : null;
  const priorRow =
    latestYear !== null
      ? sorted.find(
          (r) =>
            r.revenue !== null &&
            new Date(r.endDate).getUTCFullYear() === latestYear - 1,
        ) ?? null
      : null;
  return {
    latest: latestRow?.revenue ?? null,
    prior: priorRow?.revenue ?? null,
    netIncome: latestRow?.netIncome ?? null,
    priorNetIncome: priorRow?.netIncome ?? null,
    grossProfit: latestRow?.grossProfit ?? null,
    operatingIncome: latestRow?.operatingIncome ?? null,
  };
}
