import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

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

const PAT = env.SUPABASE_ACCESS_TOKEN;
const PROJECT_REF = "ctvjfqjpnschznqlopzz";
const API = `https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`;

if (!PAT) {
  console.error("❌  SUPABASE_ACCESS_TOKEN niet gevonden in .env.local");
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runQuery(query, retries = 4) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(API, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${PAT}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query }),
    });
    if (res.status === 429) {
      const wait = 1500 * Math.pow(2, attempt);
      await sleep(wait);
      continue;
    }
    const text = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`);
    return JSON.parse(text);
  }
  throw new Error("Rate limit: te veel pogingen");
}

// ── Correcte SQL-parser (handelt '' escapes af) ───────────────────────────────
function splitStatements(sql) {
  const stmts = [];
  let buf = "";
  let inStr = false;
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    if (!inStr && ch === "'") {
      inStr = true;
      buf += ch;
    } else if (inStr && ch === "'") {
      buf += ch;
      if (sql[i + 1] === "'") {
        // escaped quote inside string
        buf += sql[i + 1];
        i += 2;
        continue;
      } else {
        inStr = false;
      }
    } else if (!inStr && ch === ";") {
      const s = buf.trim();
      if (s && !s.startsWith("--")) stmts.push(s);
      buf = "";
    } else {
      buf += ch;
    }
    i++;
  }
  const last = buf.trim();
  if (last && !last.startsWith("--")) stmts.push(last);
  return stmts;
}

const sqlFile = "/Users/lukasprinsen/Downloads/files/supabase_import.sql";
const raw = readFileSync(sqlFile, "utf8");
const allStmts = splitStatements(raw).filter((s) => {
  const u = s.toUpperCase().trimStart();
  return u.startsWith("CREATE") || u.startsWith("DROP") ||
         u.startsWith("INSERT") || u.startsWith("ALTER");
});

// ── Splits in batches: DDL solo, INSERT in groepen van 30 ─────────────────────
const batches = [];
let insertBuf = [];
for (const stmt of allStmts) {
  const u = stmt.toUpperCase().trimStart();
  if (u.startsWith("INSERT")) {
    insertBuf.push(stmt);
    if (insertBuf.length >= 30) {
      batches.push(insertBuf.join(";\n") + ";");
      insertBuf = [];
    }
  } else {
    if (insertBuf.length) {
      batches.push(insertBuf.join(";\n") + ";");
      insertBuf = [];
    }
    batches.push(stmt + ";");
  }
}
if (insertBuf.length) batches.push(insertBuf.join(";\n") + ";");

console.log(`🔌  Project: ${PROJECT_REF}.supabase.co`);
console.log(`📄  ${allStmts.length} statements → ${batches.length} batches\n`);

// ── Uitvoeren ─────────────────────────────────────────────────────────────────
let done = 0;
for (const batch of batches) {
  const preview = batch.slice(0, 55).replace(/\n/g, " ");
  try {
    await runQuery(batch);
    done++;
    const isDDL = batch.toUpperCase().trimStart().startsWith("CREATE") ||
                  batch.toUpperCase().trimStart().startsWith("DROP");
    if (isDDL || done % 5 === 0) {
      process.stdout.write(`  ✅ [${done}/${batches.length}] ${preview}…\n`);
    } else {
      process.stdout.write(`  ✅ ${done}/${batches.length}\r`);
    }
    // kleine pauze tussen batches
    await sleep(80);
  } catch (err) {
    console.error(`\n  ❌ [${done + 1}/${batches.length}] ${preview}`);
    console.error(`     ${err.message}`);
    process.exit(1);
  }
}

console.log(`\n\n✅  Alle batches uitgevoerd\n`);

// ── COUNT per tabel ───────────────────────────────────────────────────────────
const tables = [
  "doorlooptijden_indicaties",
  "doorlooptijden_middelen",
  "doorlooptijden_trends",
  "doorlooptijden_lopend",
];

console.log("📊  Rijen per tabel:");
console.log("─".repeat(46));
for (const tabel of tables) {
  const rows = await runQuery(`SELECT COUNT(*)::int AS n FROM ${tabel}`);
  const n = rows[0]?.n ?? 0;
  const icon = n > 0 ? "✅" : "⚠️ ";
  console.log(`${icon}  ${tabel.padEnd(34)} ${String(n).padStart(4)} rijen`);
}
console.log("─".repeat(46));
console.log("\n🎉  Import voltooid!");
