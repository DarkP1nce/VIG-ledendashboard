-- ============================================================
-- VIG Dashboard — klinische studies Nederland
-- Voer dit script uit in: Supabase Dashboard → SQL Editor
-- ============================================================

-- 1. Tabel aanmaken
-- ─────────────────────────────────────────────────────────────
create table if not exists public.trials_nl (
  nct_id             text primary key,
  titel              text,
  status             text,
  fase               text,
  conditie           text,
  indicatiegebied    text,
  sponsor            text,
  sponsor_type       text,
  interventie        text,
  start_datum        text,          -- tekst i.p.v. date (ClinicalTrials geeft soms "2023-04", nooit trunceren)
  einddatum_primair  text,
  eerste_publicatie  text,
  laatste_update     text,
  nl_steden          text,
  nl_instellingen    text,
  nl_vestigingen     text,
  nl_locaties_detail text,
  aantal_deelnemers  integer,
  ingevoerd_op       timestamptz default now()
);

-- 2. Indices voor veelgebruikte filters
-- ─────────────────────────────────────────────────────────────
create index if not exists idx_trials_nl_indicatiegebied
  on public.trials_nl (indicatiegebied);

create index if not exists idx_trials_nl_status
  on public.trials_nl (status);

create index if not exists idx_trials_nl_sponsor_type
  on public.trials_nl (sponsor_type);

create index if not exists idx_trials_nl_start_datum
  on public.trials_nl (start_datum);

-- Fulltext-zoeken op titel + conditie + sponsor (optioneel, voor latere zoekfunctie)
create index if not exists idx_trials_nl_fts
  on public.trials_nl
  using gin (
    to_tsvector('dutch',
      coalesce(titel, '') || ' ' ||
      coalesce(conditie, '') || ' ' ||
      coalesce(sponsor, '')
    )
  );

-- 3. Row Level Security — iedereen mag lezen, niemand mag schrijven via de client
-- ─────────────────────────────────────────────────────────────
alter table public.trials_nl enable row level security;

create policy "Openbaar leesbaar"
  on public.trials_nl
  for select
  to public
  using (true);

-- 4. Handmatige CSV-import
-- ─────────────────────────────────────────────────────────────
-- Optie A: via Supabase Dashboard
--   Table Editor → trials_nl → Import data → selecteer scripts/output/trials_nl.csv
--
-- Optie B: via psql (vervang de connection string)
--   \COPY public.trials_nl (nct_id, titel, status, fase, conditie, indicatiegebied,
--     sponsor, sponsor_type, interventie, start_datum, einddatum_primair,
--     eerste_publicatie, laatste_update, nl_steden, nl_instellingen,
--     nl_vestigingen, nl_locaties_detail, aantal_deelnemers)
--   FROM 'scripts/output/trials_nl.csv'
--   WITH (FORMAT csv, HEADER true, ENCODING 'UTF8');
--
-- Optie C: bij herhaling (upsert — nieuwe runs overschrijven bestaande rijen)
--   Gebruik dezelfde \COPY maar voeg ON CONFLICT (nct_id) DO UPDATE toe,
--   of gebruik de Supabase dashboard import met "Upsert"-optie.

-- 5. Datum-hulpkolommen (optioneel, maakt filteren makkelijker later)
-- ─────────────────────────────────────────────────────────────
-- alter table public.trials_nl
--   add column if not exists start_jaar integer
--     generated always as (
--       case when start_datum ~ '^\d{4}' then left(start_datum, 4)::integer end
--     ) stored;
