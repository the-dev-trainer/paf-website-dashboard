-- PAF Insights: coach dashboard and client space.
--
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
--
-- Security model: Row Level Security is ON for every table and there are no
-- policies, so the public (publishable) key cannot read or write anything.
-- Only the Next.js server, using the secret key, reaches these tables, and it
-- checks the signed-in coach or client on every page and action.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.coaches (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid unique references auth.users (id) on delete set null,
  name        text not null,
  title       text not null default '',
  email       text,
  avatar      text,
  created_at  timestamptz not null default now()
);
create unique index coaches_email_key on public.coaches (lower(email));

create table public.clients (
  id             uuid primary key default gen_random_uuid(),
  -- Supabase Auth account of the client, created by a coach.
  user_id        uuid unique references auth.users (id) on delete set null,
  -- The client can sign in only while this is true (and status is active).
  portal_active  boolean not null default false,
  first_name     text not null,
  last_name      text not null,
  phone          text not null default '',
  email          text not null,
  coach_id       uuid references public.coaches (id) on delete set null,
  status         text not null default 'active' check (status in ('active', 'inactive')),
  notes          text not null default '',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index clients_email_key on public.clients (lower(email));

create table public.client_packs (
  id              uuid primary key default gen_random_uuid(),
  client_id       uuid not null references public.clients (id) on delete cascade,
  total_sessions  integer not null check (total_sessions between 1 and 12),
  start_date      date not null,
  expires_at      date,
  status          text not null default 'active' check (status in ('active', 'archived')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
-- A client has at most one active pack.
create unique index client_packs_one_active on public.client_packs (client_id) where status = 'active';
create index client_packs_client on public.client_packs (client_id);

create table public.training_sessions (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.clients (id) on delete cascade,
  pack_id       uuid not null references public.client_packs (id) on delete cascade,
  coach_id      uuid references public.coaches (id) on delete set null,
  performed_on  date not null,
  recorded_at   timestamptz not null default now(),
  status        text not null default 'completed' check (status in ('completed', 'voided')),
  voided_at     timestamptz,
  void_reason   text,
  -- One-time key sent with the confirmation: a double submit records once.
  request_id    text not null unique
);
create index training_sessions_pack on public.training_sessions (pack_id);
create index training_sessions_client on public.training_sessions (client_id);

create table public.bookings (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.clients (id) on delete cascade,
  pack_id       uuid not null references public.client_packs (id) on delete cascade,
  coach_id      uuid references public.coaches (id) on delete set null,
  date          date not null,
  time          text not null check (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  status        text not null default 'scheduled' check (status in ('scheduled', 'cancelled')),
  cancelled_at  timestamptz,
  cancelled_by  text check (cancelled_by in ('client', 'coach')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index bookings_pack on public.bookings (pack_id);
create index bookings_client on public.bookings (client_id);

create table public.consultations (
  id               uuid primary key default gen_random_uuid(),
  client_id        uuid references public.clients (id) on delete set null,
  client_name      text not null,
  type             text not null,
  date             date not null,
  time             text not null,
  professional_id  uuid references public.coaches (id) on delete set null,
  status           text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  notes            text not null default '',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('pack_warning', 'pack_urgent', 'pack_completed', 'booking_cancelled')),
  client_id   uuid not null references public.clients (id) on delete cascade,
  pack_id     uuid not null references public.client_packs (id) on delete cascade,
  remaining   integer not null,
  total       integer not null,
  dedupe_key  text not null unique,
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);

create table public.activity_log (
  id          uuid primary key default gen_random_uuid(),
  type        text not null,
  client_id   uuid references public.clients (id) on delete cascade,
  coach_id    uuid references public.coaches (id) on delete set null,
  message     text not null,
  created_at  timestamptz not null default now()
);
create index activity_log_client on public.activity_log (client_id, created_at desc);
create index activity_log_created on public.activity_log (created_at desc);

-- ---------------------------------------------------------------------------
-- Business rules enforced by the database itself, so two clicks at the same
-- moment can never break them.
-- ---------------------------------------------------------------------------

-- A pack never counts more completed sessions than it contains.
create function public.enforce_pack_capacity() returns trigger
language plpgsql as $$
declare
  cap   integer;
  done  integer;
begin
  if new.status <> 'completed' then return new; end if;
  select total_sessions into cap from public.client_packs where id = new.pack_id for update;
  select count(*) into done from public.training_sessions
   where pack_id = new.pack_id and status = 'completed' and id <> new.id;
  if done >= cap then
    raise exception 'pack_full' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger training_sessions_capacity
  before insert or update of status on public.training_sessions
  for each row execute function public.enforce_pack_capacity();

-- A client cancels at most 2 planned sessions per pack.
create function public.enforce_client_cancellations() returns trigger
language plpgsql as $$
declare
  used integer;
begin
  if not (new.status = 'cancelled' and new.cancelled_by = 'client' and old.status = 'scheduled') then
    return new;
  end if;
  perform 1 from public.client_packs where id = new.pack_id for update;
  select count(*) into used from public.bookings
   where pack_id = new.pack_id and status = 'cancelled' and cancelled_by = 'client' and id <> new.id;
  if used >= 2 then
    raise exception 'cancel_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger bookings_cancel_limit
  before update of status on public.bookings
  for each row execute function public.enforce_client_cancellations();

-- updated_at maintenance
create function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger clients_touch before update on public.clients for each row execute function public.touch_updated_at();
create trigger client_packs_touch before update on public.client_packs for each row execute function public.touch_updated_at();
create trigger bookings_touch before update on public.bookings for each row execute function public.touch_updated_at();
create trigger consultations_touch before update on public.consultations for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security: on everywhere, no policies (server-only access).
-- ---------------------------------------------------------------------------

alter table public.coaches            enable row level security;
alter table public.clients            enable row level security;
alter table public.client_packs       enable row level security;
alter table public.training_sessions  enable row level security;
alter table public.bookings           enable row level security;
alter table public.consultations      enable row level security;
alter table public.notifications      enable row level security;
alter table public.activity_log       enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke execute on function public.enforce_pack_capacity() from public, anon, authenticated;
revoke execute on function public.enforce_client_cancellations() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- The two coaches. Their e-mails are set during setup (see README).
-- ---------------------------------------------------------------------------

insert into public.coaches (name, title, avatar) values
  ('Coach Alioune', 'Co-fondateur', '/images/fondateurs/coach-alioune.jpg'),
  ('Coach Aroua', 'Co-fondatrice', '/images/fondateurs/coach-aroua.jpg');
