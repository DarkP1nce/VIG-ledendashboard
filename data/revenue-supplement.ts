/**
 * Static revenue supplement for years Yahoo Finance no longer returns
 * (typically only the most recent ~4 fiscal years are available via the API).
 *
 * All figures in the company's local currency in ACTUAL units (not millions),
 * matching the raw values Yahoo Finance's fundamentalsTimeSeries returns.
 *
 * Source: official annual reports / 10-K / 20-F filings.
 *
 * endDate = last day of the fiscal year:
 *   - Calendar-year companies: YYYY-12-31
 *   - Japanese companies (FY ends March): YYYY-03-31
 */
export interface RevenuePoint {
  ticker: string;
  endDate: string;
  revenue: number;
}

export const REVENUE_SUPPLEMENT: RevenuePoint[] = [
  // ── AbbVie (USD) ──────────────────────────────────────────────────────────
  { ticker: "ABBV", endDate: "2019-12-31", revenue: 33_266_000_000 },
  { ticker: "ABBV", endDate: "2020-12-31", revenue: 45_804_000_000 },
  { ticker: "ABBV", endDate: "2021-12-31", revenue: 56_197_000_000 },

  // ── Amgen (USD) ───────────────────────────────────────────────────────────
  { ticker: "AMGN", endDate: "2019-12-31", revenue: 23_362_000_000 },
  { ticker: "AMGN", endDate: "2020-12-31", revenue: 25_424_000_000 },
  { ticker: "AMGN", endDate: "2021-12-31", revenue: 25_979_000_000 },

  // ── Astellas (JPY, FY ends 31 March) ──────────────────────────────────────
  { ticker: "4503.T", endDate: "2020-03-31", revenue: 1_301_059_000_000 },
  { ticker: "4503.T", endDate: "2021-03-31", revenue: 1_249_500_000_000 }, // FY2020 ¥1,249.5B — Astellas FY2020 Full Year Results (Apr 2021)

  // ── AstraZeneca (USD) ─────────────────────────────────────────────────────
  { ticker: "AZN", endDate: "2019-12-31", revenue: 24_384_000_000 },
  { ticker: "AZN", endDate: "2020-12-31", revenue: 26_617_000_000 },
  { ticker: "AZN", endDate: "2021-12-31", revenue: 37_417_000_000 },

  // ── Bayer (EUR) ───────────────────────────────────────────────────────────
  { ticker: "BAYN.DE", endDate: "2019-12-31", revenue: 43_545_000_000 },
  { ticker: "BAYN.DE", endDate: "2020-12-31", revenue: 43_545_000_000 },
  { ticker: "BAYN.DE", endDate: "2021-12-31", revenue: 44_081_000_000 },

  // ── Biogen (USD) ──────────────────────────────────────────────────────────
  { ticker: "BIIB", endDate: "2019-12-31", revenue: 14_378_000_000 },
  { ticker: "BIIB", endDate: "2020-12-31", revenue: 13_445_000_000 },
  { ticker: "BIIB", endDate: "2021-12-31", revenue: 10_982_000_000 },

  // ── Bristol-Myers Squibb (USD) ────────────────────────────────────────────
  { ticker: "BMY", endDate: "2019-12-31", revenue: 26_145_000_000 },
  { ticker: "BMY", endDate: "2020-12-31", revenue: 42_518_000_000 },
  { ticker: "BMY", endDate: "2021-12-31", revenue: 46_385_000_000 },

  // ── Daiichi Sankyo (JPY, FY ends 31 March) ────────────────────────────────
  { ticker: "4568.T", endDate: "2020-03-31", revenue: 879_836_000_000 },
  { ticker: "4568.T", endDate: "2021-03-31", revenue: 962_500_000_000 }, // FY2020 ¥962.5B — Daiichi Sankyo Value Report 2021

  // ── Eisai (JPY, FY ends 31 March) ─────────────────────────────────────────
  { ticker: "4523.T", endDate: "2020-03-31", revenue: 649_074_000_000 },
  { ticker: "4523.T", endDate: "2021-03-31", revenue: 645_900_000_000 }, // FY2020 ¥645.9B — Eisai Value Report 2021 (geverifieerd)

  // ── Eli Lilly (USD) ───────────────────────────────────────────────────────
  { ticker: "LLY", endDate: "2019-12-31", revenue: 22_320_000_000 },
  { ticker: "LLY", endDate: "2020-12-31", revenue: 24_540_000_000 },
  { ticker: "LLY", endDate: "2021-12-31", revenue: 28_318_000_000 },

  // ── Gilead Sciences (USD) ─────────────────────────────────────────────────
  { ticker: "GILD", endDate: "2019-12-31", revenue: 22_449_000_000 },
  { ticker: "GILD", endDate: "2020-12-31", revenue: 24_689_000_000 },
  { ticker: "GILD", endDate: "2021-12-31", revenue: 27_305_000_000 },

  // ── Incyte (USD) ──────────────────────────────────────────────────────────
  { ticker: "INCY", endDate: "2019-12-31", revenue: 2_157_000_000 },
  { ticker: "INCY", endDate: "2020-12-31", revenue: 2_473_000_000 },
  { ticker: "INCY", endDate: "2021-12-31", revenue: 3_230_000_000 },

  // ── Ipsen (EUR) ───────────────────────────────────────────────────────────
  { ticker: "IPN.PA", endDate: "2019-12-31", revenue: 2_497_000_000 },
  { ticker: "IPN.PA", endDate: "2020-12-31", revenue: 2_628_000_000 },
  { ticker: "IPN.PA", endDate: "2021-12-31", revenue: 3_094_000_000 },

  // ── Johnson & Johnson (USD) ───────────────────────────────────────────────
  { ticker: "JNJ", endDate: "2019-12-31", revenue: 82_059_000_000 },
  { ticker: "JNJ", endDate: "2020-12-31", revenue: 82_584_000_000 },
  { ticker: "JNJ", endDate: "2021-12-31", revenue: 93_775_000_000 },

  // ── Lundbeck (DKK) ────────────────────────────────────────────────────────
  // Source: Lundbeck Annual Report 2020 (Note 2). 2019 and 2020 verified against
  // official Note 2 tables. 2021 = 16,299M (not 17,793M — Northera LOE drove sharp decline).
  { ticker: "HLUN-B.CO", endDate: "2019-12-31", revenue: 17_036_000_000 },
  { ticker: "HLUN-B.CO", endDate: "2020-12-31", revenue: 17_672_000_000 },
  { ticker: "HLUN-B.CO", endDate: "2021-12-31", revenue: 16_299_000_000 },

  // ── Merck & Co. (USD) ─────────────────────────────────────────────────────
  { ticker: "MRK", endDate: "2019-12-31", revenue: 46_840_000_000 },
  { ticker: "MRK", endDate: "2020-12-31", revenue: 48_047_000_000 },
  { ticker: "MRK", endDate: "2021-12-31", revenue: 51_216_000_000 },

  // ── Merck KGaA (EUR) ──────────────────────────────────────────────────────
  { ticker: "MRK.DE", endDate: "2019-12-31", revenue: 16_152_000_000 },
  { ticker: "MRK.DE", endDate: "2020-12-31", revenue: 17_534_000_000 },
  { ticker: "MRK.DE", endDate: "2021-12-31", revenue: 19_687_000_000 },

  // ── Novo Nordisk (DKK) ────────────────────────────────────────────────────
  { ticker: "NOVO-B.CO", endDate: "2019-12-31", revenue: 122_021_000_000 },
  { ticker: "NOVO-B.CO", endDate: "2020-12-31", revenue: 126_946_000_000 },
  { ticker: "NOVO-B.CO", endDate: "2021-12-31", revenue: 141_956_000_000 },

  // ── Pfizer (USD) ──────────────────────────────────────────────────────────
  { ticker: "PFE", endDate: "2019-12-31", revenue: 51_750_000_000 },
  { ticker: "PFE", endDate: "2020-12-31", revenue: 41_908_000_000 },
  { ticker: "PFE", endDate: "2021-12-31", revenue: 81_288_000_000 },

  // ── Roche (CHF) ───────────────────────────────────────────────────────────
  { ticker: "RO.SW", endDate: "2019-12-31", revenue: 61_466_000_000 },
  { ticker: "RO.SW", endDate: "2020-12-31", revenue: 58_317_000_000 },
  { ticker: "RO.SW", endDate: "2021-12-31", revenue: 62_801_000_000 },

  // ── Sanofi (EUR) ──────────────────────────────────────────────────────────
  { ticker: "SAN.PA", endDate: "2019-12-31", revenue: 36_126_000_000 },
  { ticker: "SAN.PA", endDate: "2020-12-31", revenue: 36_042_000_000 },
  { ticker: "SAN.PA", endDate: "2021-12-31", revenue: 37_761_000_000 },

  // ── Swedish Orphan Biovitrum / SOBI (SEK) ─────────────────────────────────
  { ticker: "SOBI.ST", endDate: "2019-12-31", revenue: 12_826_000_000 },
  { ticker: "SOBI.ST", endDate: "2020-12-31", revenue: 14_023_000_000 },
  { ticker: "SOBI.ST", endDate: "2021-12-31", revenue: 15_702_000_000 },

  // ── Takeda (JPY, FY ends 31 March) ────────────────────────────────────────
  { ticker: "4502.T", endDate: "2020-03-31", revenue: 3_291_493_000_000 },
  { ticker: "4502.T", endDate: "2021-03-31", revenue: 3_197_840_000_000 },

  // ── UCB (EUR) ─────────────────────────────────────────────────────────────
  { ticker: "UCB.BR", endDate: "2019-12-31", revenue: 4_567_000_000 },
  { ticker: "UCB.BR", endDate: "2020-12-31", revenue: 4_472_000_000 },
  { ticker: "UCB.BR", endDate: "2021-12-31", revenue: 5_119_000_000 },

  // ── Almirall (EUR) ────────────────────────────────────────────────────────
  { ticker: "ALM.MC", endDate: "2019-12-31", revenue: 819_000_000 },
  { ticker: "ALM.MC", endDate: "2020-12-31", revenue: 833_000_000 },
  { ticker: "ALM.MC", endDate: "2021-12-31", revenue: 895_000_000 },

  // ── GSK and Novartis: omitted ─────────────────────────────────────────────
  // GSK reports in GBP but system currency is USD (ADR convention).
  // Novartis reports in USD but system currency is CHF.
  // Skipped to avoid double-conversion errors — Yahoo Finance handles these.
];
