-- Quarterly checking, and who is connected to the dashboard.
--
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again. Until it is run, the rest of the dashboard works as
-- before: no status dots, and "Faire le checking" asks for this migration.

-- ---------------------------------------------------------------------------
-- 1. A third consultation form: the checking done every 3 months
-- ---------------------------------------------------------------------------
alter table public.consultation_dossiers drop constraint if exists consultation_dossiers_kind_check;
alter table public.consultation_dossiers
  add constraint consultation_dossiers_kind_check check (kind in ('dossier', 'suivi', 'checking'));

-- ---------------------------------------------------------------------------
-- 2. Presence: one row per coach or client (lib/insights/services/presence.ts)
-- ---------------------------------------------------------------------------
--   last_seen_at    last signal sent by an open page (one per minute)
--   last_active_at  last time the person clicked, typed, scrolled or moved
--   signed_out_at   set by "Se déconnecter", cleared by the next signal
create table if not exists public.user_presence (
  id              uuid primary key,  -- coaches.id or clients.id
  kind            text not null check (kind in ('coach', 'client')),
  page            text,
  last_seen_at    timestamptz not null default now(),
  last_active_at  timestamptz not null default now(),
  signed_out_at   timestamptz
);

-- Sign-ins, sign-outs and pages opened. Rows older than 30 days are deleted by the app.
create table if not exists public.user_events (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null,
  kind        text not null check (kind in ('coach', 'client')),
  type        text not null check (type in ('login', 'logout', 'page')),
  message     text not null,
  created_at  timestamptz not null default now()
);
create index if not exists user_events_created on public.user_events (created_at desc);

-- Server only, like every other table.
alter table public.user_presence enable row level security;
alter table public.user_events   enable row level security;
revoke all on public.user_presence, public.user_events from anon, authenticated;
