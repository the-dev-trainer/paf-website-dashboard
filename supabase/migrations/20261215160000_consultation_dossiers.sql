-- Consultation dossiers: the form filled in during a consultation and the
-- compte rendu generated from it.
--
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again.
--
-- One dossier per consultation. Its kind follows the consultation type:
--   dossier  "Dossier médical" (PDF: sections A to F), for a first consultation
--   suivi    "Mon suivi PAF", the monthly point (type "Bilan de suivi")
-- The answers are stored as one JSON object (field key -> value) so the form
-- can change without a migration. The dossier is a draft until an admin
-- finalises it; the compte rendu is then generated and can be e-mailed.

create table if not exists public.consultation_dossiers (
  id               uuid primary key default gen_random_uuid(),
  consultation_id  uuid not null unique references public.consultations (id) on delete cascade,
  client_id        uuid references public.clients (id) on delete set null,
  kind             text not null check (kind in ('dossier', 'suivi')),
  answers          jsonb not null default '{}'::jsonb,
  status           text not null default 'draft' check (status in ('draft', 'completed')),
  completed_at     timestamptz,
  completed_by     uuid references public.coaches (id) on delete set null,
  sent_at          timestamptz,
  sent_by          uuid references public.coaches (id) on delete set null,
  sent_to          text,
  created_by       uuid references public.coaches (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint consultation_dossiers_completed_has_date check (status <> 'completed' or completed_at is not null)
);

create index if not exists consultation_dossiers_client_idx on public.consultation_dossiers (client_id);

-- Only the server (secret key) reads and writes dossiers: medical data.
alter table public.consultation_dossiers enable row level security;
