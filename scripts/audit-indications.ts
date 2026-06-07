/**
 * VIG Dashboard — Data Audit Script
 *
 * Standard procedure after adding a new annual report:
 *   npm run audit
 *
 * Generates four reports:
 *   1. Indicatie classificatie audit  — which products landed in "Overig"
 *   2. Best presterende middelen      — top products per company (latest year)
 *   3. Aandelen in ziektegebieden     — TA share per company (latest year)
 *   4. Geografische spreiding         — geo share per company (latest year)
 */

import { segments } from "../data/segments";
import { companies } from "../data/companies";
import { INDICATION_CATEGORIES } from "../lib/indication-categories";
import { VIG_TA_HEX } from "../lib/vig-colors";

// ── Helpers ──────────────────────────────────────────────────────────────────

function classify(indication: string): string {
  return (
    INDICATION_CATEGORIES.find(({ test }) => test.test(indication))?.label ??
    "Overig"
  );
}

function pad(s: string, n: number): string {
  return s.length >= n ? s.slice(0, n) : s + " ".repeat(n - s.length);
}

function rpad(s: string, n: number): string {
  return s.length >= n ? s.slice(0, n) : " ".repeat(n - s.length) + s;
}

function bar(pct: number, width = 30): string {
  const filled = Math.round((pct / 100) * width);
  return "█".repeat(filled) + "░".repeat(width - filled);
}

function fmt(n: number): string {
  return n.toLocaleString("nl-NL");
}

const W = 72;
const LINE = "─".repeat(W);
const DLINE = "═".repeat(W);

function header(title: string): void {
  console.log("\n" + DLINE);
  console.log("  " + title);
  console.log(DLINE);
}

function section(title: string): void {
  console.log("\n" + LINE);
  console.log("  " + title);
  console.log(LINE);
}

// ── Company lookup ────────────────────────────────────────────────────────────

const companyMap = new Map(companies.map((c) => [c.ticker, c]));

function getCompany(ticker: string) {
  return companyMap.get(ticker) ?? { shortName: ticker, currency: "?" };
}

// ── 1. Indicatie classificatie audit ─────────────────────────────────────────

function auditClassifications(): void {
  section("1.  INDICATIE CLASSIFICATIE AUDIT");

  const overigItems: { ticker: string; year: number; product: string; indication: string }[] = [];
  let total = 0;

  for (const [ticker, years] of Object.entries(segments)) {
    for (const yr of years) {
      for (const p of yr.topProducts ?? []) {
        total++;
        const label = classify(p.indication ?? "");
        if (label === "Overig") {
          overigItems.push({ ticker, year: yr.fiscalYear, product: p.name, indication: p.indication ?? "(geen)" });
        }
      }
    }
  }

  const correct = total - overigItems.length;
  const pct = total > 0 ? ((correct / total) * 100).toFixed(1) : "0.0";

  console.log(`\n  Totaal producten gecontroleerd : ${fmt(total)}`);
  console.log(`  Correct geclassificeerd        : ${fmt(correct)} (${pct}%)`);
  console.log(`  Niet geclassificeerd (Overig)  : ${fmt(overigItems.length)}`);

  if (overigItems.length === 0) {
    console.log("\n  ✅  Alle producten zijn correct geclassificeerd.");
  } else {
    console.log("\n  ⚠   Voeg de volgende indicaties toe aan lib/indication-categories.ts:\n");
    console.log("  " + pad("Ticker", 10) + pad("Jaar", 6) + pad("Product", 30) + "Indicatie");
    console.log("  " + "─".repeat(66));
    for (const item of overigItems) {
      console.log(
        "  " +
          pad(item.ticker, 10) +
          pad(String(item.year), 6) +
          pad(item.product, 30) +
          item.indication,
      );
    }
  }
}

// ── 2. Best presterende middelen ──────────────────────────────────────────────

interface ProductEntry {
  ticker: string;
  shortName: string;
  currency: string;
  year: number;
  product: string;
  indication: string;
  category: string;
  revenueM: number;
}

function topProducts(limit = 20): void {
  section("2.  BEST PRESTERENDE MIDDELEN  (meest recente jaar per bedrijf)");

  const rows: ProductEntry[] = [];

  for (const [ticker, years] of Object.entries(segments)) {
    const latest = [...years].sort((a, b) => b.fiscalYear - a.fiscalYear)[0];
    if (!latest?.topProducts?.length) continue;
    const co = getCompany(ticker);
    for (const p of latest.topProducts) {
      rows.push({
        ticker,
        shortName: co.shortName,
        currency: co.currency,
        year: latest.fiscalYear,
        product: p.name,
        indication: p.indication ?? "",
        category: classify(p.indication ?? ""),
        revenueM: p.revenueM,
      });
    }
  }

  // Sort by revenueM descending (same-currency only comparison — mixed currencies noted)
  rows.sort((a, b) => b.revenueM - a.revenueM);
  const top = rows.slice(0, limit);

  console.log("\n  Let op: omzetbedragen zijn in lokale valuta (niet FX-gecorrigeerd).\n");
  console.log(
    "  " +
      rpad("#", 4) +
      pad("Product", 26) +
      pad("Bedrijf", 14) +
      rpad("Jaar", 5) +
      rpad("Omzet (M)", 12) +
      pad("Valuta", 7) +
      "Categorie",
  );
  console.log("  " + "─".repeat(W - 2));

  top.forEach((r, i) => {
    console.log(
      "  " +
        rpad(String(i + 1), 4) +
        pad(r.product, 26) +
        pad(r.shortName, 14) +
        rpad(String(r.year), 5) +
        rpad(fmt(r.revenueM), 12) +
        pad(r.currency, 7) +
        r.category,
    );
  });
}

// ── 3. Aandelen in ziektegebieden ────────────────────────────────────────────

function diseaseAreaShares(): void {
  section("3.  AANDELEN IN ZIEKTEGEBIEDEN  (meest recente jaar per bedrijf)");

  // Accumulate TA shares: label → { totalShare, count }
  const acc: Map<string, { totalShare: number; count: number }> = new Map();

  for (const [, years] of Object.entries(segments)) {
    const latest = [...years].sort((a, b) => b.fiscalYear - a.fiscalYear)[0];
    if (!latest?.therapeuticAreas?.length) continue;
    for (const ta of latest.therapeuticAreas) {
      const existing = acc.get(ta.name) ?? { totalShare: 0, count: 0 };
      acc.set(ta.name, {
        totalShare: existing.totalShare + ta.revenueShare,
        count: existing.count + 1,
      });
    }
  }

  const sorted = [...acc.entries()]
    .map(([name, { totalShare, count }]) => ({ name, avg: totalShare / count, count }))
    .sort((a, b) => b.avg - a.avg);

  console.log("\n  Gemiddeld aandeel over alle bedrijven (ongewogen).\n");
  console.log("  " + pad("Ziektegebied", 32) + pad("Gem. aandeel", 14) + pad("Bedrijven", 10) + "Spreiding");
  console.log("  " + "─".repeat(W - 2));

  for (const row of sorted) {
    const avgStr = row.avg.toFixed(1) + "%";
    console.log(
      "  " +
        pad(row.name, 32) +
        rpad(avgStr, 14) +
        rpad(String(row.count), 10) +
        bar(row.avg, 24),
    );
  }
}

// ── 4. Geografische spreiding ─────────────────────────────────────────────────

function geoShares(): void {
  section("4.  GEOGRAFISCHE SPREIDING  (meest recente jaar per bedrijf)");

  const acc: Map<string, { totalShare: number; count: number }> = new Map();

  for (const [, years] of Object.entries(segments)) {
    const latest = [...years].sort((a, b) => b.fiscalYear - a.fiscalYear)[0];
    if (!latest?.geographicSegments?.length) continue;
    for (const geo of latest.geographicSegments) {
      const existing = acc.get(geo.region) ?? { totalShare: 0, count: 0 };
      acc.set(geo.region, {
        totalShare: existing.totalShare + geo.revenueShare,
        count: existing.count + 1,
      });
    }
  }

  const sorted = [...acc.entries()]
    .map(([region, { totalShare, count }]) => ({ region, avg: totalShare / count, count }))
    .sort((a, b) => b.avg - a.avg);

  console.log("\n  Gemiddeld aandeel over alle bedrijven (ongewogen).\n");
  console.log("  " + pad("Regio", 32) + pad("Gem. aandeel", 14) + pad("Bedrijven", 10) + "Spreiding");
  console.log("  " + "─".repeat(W - 2));

  for (const row of sorted) {
    const avgStr = row.avg.toFixed(1) + "%";
    console.log(
      "  " +
        pad(row.region, 32) +
        rpad(avgStr, 14) +
        rpad(String(row.count), 10) +
        bar(row.avg, 24),
    );
  }
}

// ── Main ──────────────────────────────────────────────────────────────────────

header(`VIG Dashboard — Data Audit  |  ${new Date().toISOString().slice(0, 10)}`);
auditClassifications();
topProducts(20);
diseaseAreaShares();
geoShares();
console.log("\n" + DLINE + "\n");
