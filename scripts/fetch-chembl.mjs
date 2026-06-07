#!/usr/bin/env node
/**
 * Haalt ChEMBL-data op voor alle stofnamen in stofnaam_koppeltabel
 * en vult chembl_id, synoniemen en ontwikkelcodes aan via Management API.
 *
 * Gebruik: node scripts/fetch-chembl.mjs
 */

import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dir = dirname(fileURLToPath(import.meta.url));

// ── .env.local inlezen ────────────────────────────────────────────────────────

function loadEnv() {
  const lines = readFileSync(join(__dir, "..", ".env.local"), "utf-8").split("\n");
  const env = {};
  for (const line of lines) {
    const [key, ...vals] = line.split("=");
    if (key && vals.length) env[key.trim()] = vals.join("=").trim();
  }
  return env;
}

const env = loadEnv();
const SUPABASE_URL    = env["NEXT_PUBLIC_SUPABASE_URL"];
const SUPABASE_KEY    = env["NEXT_PUBLIC_SUPABASE_ANON_KEY"];
const MGMT_TOKEN      = env["SUPABASE_ACCESS_TOKEN"];
const PROJECT_REF     = SUPABASE_URL?.match(/https:\/\/([^.]+)\.supabase\.co/)?.[1];

if (!SUPABASE_URL || !SUPABASE_KEY || !MGMT_TOKEN || !PROJECT_REF) {
  console.error("Ontbrekende env vars"); process.exit(1);
}

const MGMT_URL = `https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`;

// ── Supabase lezen (anon key) ─────────────────────────────────────────────────

async function getStofnamen() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/stofnaam_koppeltabel?select=inn_naam&limit=1000`,
    { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } },
  );
  if (!res.ok) throw new Error(`Supabase leesfout: ${res.status}`);
  return (await res.json()).map((r) => r.inn_naam);
}

// ── Management API (schrijven) ────────────────────────────────────────────────

async function runSQL(sql) {
  const res = await fetch(MGMT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${MGMT_TOKEN}`,
    },
    body: JSON.stringify({ query: sql }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Management API fout ${res.status}: ${err}`);
  }
  return res.json();
}

async function batchUpdate(records) {
  if (records.length === 0) return;

  // Bouw één grote SQL UPDATE via VALUES-tabel
  const rows = records
    .map(({ inn_naam, chembl_id, synoniemen, ontwikkelcodes }) => {
      const esc = (s) => s.replace(/'/g, "''");
      const arr = (a) => `ARRAY[${a.map((v) => `'${esc(v)}'`).join(",")}]::TEXT[]`;
      const cId = chembl_id ? `'${esc(chembl_id)}'` : "NULL";
      return `('${esc(inn_naam)}', ${cId}, ${arr(synoniemen)}, ${arr(ontwikkelcodes)})`;
    })
    .join(",\n  ");

  const sql = `
UPDATE stofnaam_koppeltabel AS t
SET
  chembl_id      = v.chembl_id,
  synoniemen     = v.synoniemen,
  ontwikkelcodes = v.ontwikkelcodes,
  updated_at     = NOW()
FROM (VALUES
  ${rows}
) AS v(inn_naam, chembl_id, synoniemen, ontwikkelcodes)
WHERE t.inn_naam = v.inn_naam;
`;
  await runSQL(sql);
}

// ── ChEMBL API ────────────────────────────────────────────────────────────────

const SYNONIEM_TYPEN = new Set(["USAN", "BAN", "FDA_SRS", "BRAND", "TRADE_NAME", "INN", "OTHER"]);

async function fetchChEMBL(stofnaam) {
  const url = `https://www.ebi.ac.uk/chembl/api/data/molecule?pref_name__iexact=${encodeURIComponent(stofnaam)}&format=json`;
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const molecules = data.molecules ?? [];
    return molecules.length > 0 ? molecules[0] : null;
  } catch {
    return null;
  }
}

function extractData(mol, inn_naam) {
  const syns = mol.molecule_synonyms ?? [];
  const innL = inn_naam.toLowerCase();

  const ontwikkelcodes = [...new Set(
    syns.filter((s) => s.syn_type === "RESEARCH_CODE")
        .map((s) => s.molecule_synonym).filter(Boolean),
  )];

  const synoniemen = [...new Set(
    syns.filter((s) => SYNONIEM_TYPEN.has(s.syn_type) && s.molecule_synonym?.toLowerCase() !== innL)
        .map((s) => s.molecule_synonym).filter(Boolean),
  )];

  return { chembl_id: mol.molecule_chembl_id ?? null, synoniemen, ontwikkelcodes };
}

// ── Hoofd ─────────────────────────────────────────────────────────────────────

const BATCH_SIZE = 50; // update per 50 rijen naar Management API

const stofnamen = await getStofnamen();
console.log(`${stofnamen.length} stofnamen verwerken via ChEMBL...\n`);

let gevonden = 0;
const nietGevonden = [];
const batch = [];

for (let i = 0; i < stofnamen.length; i++) {
  const naam = stofnamen[i];
  process.stdout.write(`[${i + 1}/${stofnamen.length}] ${naam} ... `);

  const mol = await fetchChEMBL(naam);

  if (!mol) {
    console.log("niet gevonden");
    nietGevonden.push(naam);
  } else {
    const extracted = extractData(mol, naam);
    batch.push({ inn_naam: naam, ...extracted });
    console.log(`✓ ${extracted.chembl_id} | ${extracted.synoniemen.length} syn | ${extracted.ontwikkelcodes.length} codes`);
    gevonden++;
  }

  // Stuur batch naar Supabase elke BATCH_SIZE rijen
  if (batch.length >= BATCH_SIZE) {
    process.stdout.write(`  → batch van ${batch.length} opslaan... `);
    await batchUpdate(batch);
    console.log("opgeslagen");
    batch.length = 0;
  }

  // Respecteer ChEMBL rate limit (~3 req/s)
  await new Promise((r) => setTimeout(r, 350));
}

// Resterende batch
if (batch.length > 0) {
  process.stdout.write(`\n→ laatste batch van ${batch.length} opslaan... `);
  await batchUpdate(batch);
  console.log("opgeslagen");
}

console.log(`
══════════════════════════════════════
Gevonden in ChEMBL : ${gevonden}
Niet gevonden      : ${nietGevonden.length}
══════════════════════════════════════
`);

if (nietGevonden.length > 0) {
  console.log("Niet gevonden in ChEMBL (verwacht voor combinatieprep. / extracten):");
  for (const naam of nietGevonden) console.log(`  - ${naam}`);
}
