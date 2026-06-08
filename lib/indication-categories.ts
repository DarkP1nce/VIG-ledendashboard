import { VIG_TA_HEX } from "./vig-colors";

export interface IndicationCategory {
  test: RegExp;
  color: string;
  label: string;
}

// Order matters: more specific patterns must come before broader ones.
// When adding a new company: run `npm run audit` and check the "Overig" list.
export const INDICATION_CATEGORIES: IndicationCategory[] = [
  { test: /vaccin|gordelroos|griepvaccin|rsv\b|meningitis.vaccin/i,
    color: VIG_TA_HEX["Vaccins"],                      label: "Vaccins" },
  { test: /vruchtbaar|fertilit|anticonceptie|contracepti/i,
    color: VIG_TA_HEX["Botgezondheid"],                label: "Vruchtbaarheid" },
  { test: /neurofibromatose|desmoid|amyloidose|zeldzame|hypofostatasie|alagille|friedreich|pnh|ahus/i,
    color: VIG_TA_HEX["Zeldzame Ziekten"],             label: "Zeldzame Ziekten" },
  { test: /leukemie|myelofibrose|trombocyto|hematol|polycythemia|anemie|\bmds\b|\baml\b|\ball\b|\bcll\b|neutropenie|gvhd|lymfoom|myeloom|btk-remmer|parp|hemofilie|stollingsfactor/i,
    color: VIG_TA_HEX["Hematologie"],                  label: "Hematologie" },
  { test: /kanker|tumor|melanoom|sarcoom|carcinoom|mesothelioom|botmetastasen|oncologie|hormoontherapie/i,
    color: VIG_TA_HEX["Oncologie"],                    label: "Oncologie" },
  { test: /infect|antiviraal|hiv|hepatit|covid/i,
    color: VIG_TA_HEX["Infectieziekten"],              label: "Infectieziekten" },
  { test: /hartfalen|cardiov|cholesterol|antistolling|anticoagulatie|hypertensie|hypertrofisch|hartaandoening|pulmonale|cardiomyo/i,
    color: VIG_TA_HEX["Cardiologie"],                  label: "Hart & Vaten" },
  { test: /artritis|psoriasis|auto-inflamm|immunol|lupus|jicht|gicht|eczeem|alopecia areata|colitis|crohn|\bibd\b|primaire biliaire|transplantaat/i,
    color: VIG_TA_HEX["Immunologie"],                  label: "Immunologie" },
  { test: /astma|respiratoir|urticaria|allergi|\bcopd\b|eosinofiel/i,
    color: VIG_TA_HEX["Respiratoire Ziekten"],         label: "Respiratoir" },
  { test: /sclerose|musculaire|neurolog|migraine|epilepsie|lennox.gastaut|alzheimer|parkinson|depressie|schizofrenie|bipolaire|angststoornis|spasticit|ataxie|orthostatische hypotensie/i,
    color: VIG_TA_HEX["Neurologie"],                   label: "Neurologie & Psychiatrie" },
  { test: /diabetes|schildklier|groeihormoon|endocrin|metabol|obesitas|acromegalie|osteoporose|menopauze|opvlieger/i,
    color: VIG_TA_HEX["Endocrinologie / Metabolisme"], label: "Metabolisme" },
  { test: /macula|oogheelkunde|geografische atrofie|oogziekte/i,
    color: VIG_TA_HEX["Oogheelkunde"],                 label: "Oogheelkunde" },
];

export function getIndicationMeta(indication: string): { color: string; label: string } {
  return (
    INDICATION_CATEGORIES.find(({ test }) => test.test(indication)) ??
    { color: VIG_TA_HEX["Overig"], label: "Overig" }
  );
}
