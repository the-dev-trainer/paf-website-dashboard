-- Online programmes: members, monthly paid access and videos.
--
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again.
--
-- A visitor signs up to a programme on the website (account = Supabase Auth
-- user with role "member"), pays one month (Wave / Orange Money by hand) and
-- enters the transaction reference. An admin confirms the payment in the
-- dashboard: the member then has 30 days of access. Each payment unlocks the
-- next month of videos, up to month 6.

-- ---------------------------------------------------------------------------
-- Members: people who follow an online programme (not training clients).
-- ---------------------------------------------------------------------------

create table if not exists public.programme_members (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid unique references auth.users (id) on delete set null,
  first_name  text not null,
  last_name   text not null,
  email       text not null unique,
  phone       text not null,
  created_at  timestamptz not null default now()
);

-- One row per member and programme.
create table if not exists public.programme_enrollments (
  id              uuid primary key default gen_random_uuid(),
  member_id       uuid not null references public.programme_members (id) on delete cascade,
  programme_slug  text not null,
  created_at      timestamptz not null default now(),
  unique (member_id, programme_slug)
);

-- ---------------------------------------------------------------------------
-- Payments: one per month of the programme.
--   submitted  the member entered a transaction reference: to verify
--   paid       an admin confirmed it; access_from .. access_until is open
--   rejected   the admin did not find the payment; the member can retry
-- ---------------------------------------------------------------------------

create table if not exists public.programme_payments (
  id             uuid primary key default gen_random_uuid(),
  enrollment_id  uuid not null references public.programme_enrollments (id) on delete cascade,
  month          integer not null check (month between 1 and 6),
  amount         integer not null check (amount > 0),
  method         text not null check (method in ('wave', 'orange_money')),
  reference      text not null,
  status         text not null default 'submitted' check (status in ('submitted', 'paid', 'rejected')),
  submitted_at   timestamptz not null default now(),
  decided_at     timestamptz,
  decided_by     uuid references public.coaches (id) on delete set null,
  access_from    timestamptz,
  access_until   timestamptz,
  constraint programme_payments_paid_has_access
    check (status <> 'paid' or (access_from is not null and access_until is not null))
);

-- A month is paid (or waiting for verification) at most once.
create unique index if not exists programme_payments_one_per_month
  on public.programme_payments (enrollment_id, month) where status <> 'rejected';
create index if not exists programme_payments_status on public.programme_payments (status, submitted_at);

-- ---------------------------------------------------------------------------
-- Videos, stored in the private "programme-videos" bucket. Only the server
-- (secret key) reads them, and hands short-lived links to members whose
-- access covers the video's month.
-- ---------------------------------------------------------------------------

create table if not exists public.programme_videos (
  id              uuid primary key default gen_random_uuid(),
  programme_slug  text not null,
  month           integer not null check (month between 1 and 6),
  title           text not null,
  description     text not null default '',
  storage_path    text not null unique,
  size_bytes      bigint,
  position        integer not null default 0,
  created_at      timestamptz not null default now(),
  created_by      uuid references public.coaches (id) on delete set null
);
create index if not exists programme_videos_month on public.programme_videos (programme_slug, month, position);

alter table public.programme_members     enable row level security;
alter table public.programme_enrollments enable row level security;
alter table public.programme_payments    enable row level security;
alter table public.programme_videos      enable row level security;

-- Private bucket: no policies, so neither visitors nor members can list or
-- read it directly.
insert into storage.buckets (id, name, public)
values ('programme-videos', 'programme-videos', false)
on conflict (id) do nothing;
