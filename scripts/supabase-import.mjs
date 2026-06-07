import { readFileSync } from "fs";
import { createRequire } from "module";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const require = createRequire(import.meta.url);
const { Client } = require("pg");

// ── Laad .env.local handmatig ─────────────────────────────────────────────────
const __dir = dirname(fileURLToPath(import.meta.url));
const envPath = join(__dir, "../.env.local");
const env = Object.fromEntries(
  readFileSync(envPath, "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => {
      const idx = l.indexOf("=");
      return [l.slice(0, idx).trim(), l.slice(idx + 1).trim()];
    })
);

const password = env.DATABASE_PASSWORD;
const projectRef = "ctvjfqjpnschznqlopzz";

if (!password) {
  console.error("❌  DATABASE_PASSWORD niet gevonden in .env.local");
  console.error("    Voeg toe: DATABASE_PASSWORD=<jouw-wachtwoord>");
  process.exit(1);
}

const client = new Client({
  host: `db.${projectRef}.supabase.co`,
  port: 5432,
  database: "postgres",
  user: "postgres",
  password,
  ssl: { rejectUnauthorized: false },
});

const sqlFile = "/Users/lukasprinsen/Downloads/files/supabase_import.sql";
const sql = readFileSync(sqlFile, "utf8");

console.log("🔌  Verbinding maken met Supabase PostgreSQL...");
await client.connect();
console.log("✅  Verbonden.\n");

console.log("🚀  SQL uitvoeren (CREATE TABLE + INSERT)...");
await client.query(sql);
console.log("✅  SQL uitgevoerd.\n");

// ── Controleer rijen per tabel ────────────────────────────────────────────────
const tables = [
  "doorlooptijden_indicaties",
  "doorlooptijden_middelen",
  "doorlooptijden_trends",
  "doorlooptijden_lopend",
];

console.log("📊  Rijen per tabel:");
console.log("─".repeat(44));
let ok = true;
for (const tabel of tables) {
  const { rows } = await client.query(
    `SELECT COUNT(*)::int AS n FROM ${tabel}`
  );
  const n = rows[0].n;
  const check = n > 0 ? "✅" : "⚠️ ";
  if (n === 0) ok = false;
  console.log(`${check}  ${tabel.padEnd(32)} ${n} rijen`);
}
console.log("─".repeat(44));
console.log(ok ? "\n🎉  Import geslaagd!" : "\n⚠️   Controleer de lege tabellen.");

await client.end();
