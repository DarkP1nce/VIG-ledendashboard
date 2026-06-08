export interface EfpiaWaitEntry {
  domein: string;
  nl_dagen: number;
  eu_dagen: number;
  nl_positie: number;
  totaal_landen: number;
}

export const EFPIA_WAIT: EfpiaWaitEntry[] = [
  { domein: "Oncologie", nl_dagen: 525, eu_dagen: 655, nl_positie: 14, totaal_landen: 27 },
];
// All other domains: no entry (no EFPIA data available)
