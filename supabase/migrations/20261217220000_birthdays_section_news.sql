-- Birthday gifts (one free session a year) and the numbers of the sidebar.
--
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run,
-- after 20261217200000_packs_budget_referrals.sql. Safe to run again. Until it
-- is run, the dashboard works as before, without birthdays or new numbers.

-- ---------------------------------------------------------------------------
-- 1. Sessions offered on a pack. total_sessions includes them; the pack itself
--    still has 12 sessions at most.
-- ---------------------------------------------------------------------------
alter table public.client_packs add column if not exists gift_sessions integer not null default 0 check (gift_sessions between 0 and 12);
alter table public.client_packs drop constraint if exists client_packs_total_sessions_check;
alter table public.client_packs add constraint client_packs_total_sessions_check
  check (total_sessions between 1 + gift_sessions and 12 + gift_sessions);

-- One row per client and birthday. pack_id stays null until the session can be
-- added: no pack in progress, or a pack whose recap is already signed.
create table if not exists public.birthday_gifts (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients (id) on delete cascade,
  birthday    date not null,
  pack_id     uuid references public.client_packs (id) on delete set null,
  added_at    timestamptz,
  created_at  timestamptz not null default now(),
  unique (client_id, birthday)
);
create index if not exists birthday_gifts_created on public.birthday_gifts (created_at desc);

-- Called each time the dashboard or a client space is open. A birthday is
-- caught up for 7 days, in case nobody opened anything that day.
create or replace function public.grant_birthday_gifts(p_today date) returns void
language plpgsql set search_path = '' as $$
declare
  g record;
  pack uuid;
begin
  insert into public.birthday_gifts (client_id, birthday)
  select c.id, b.day
  from public.clients c
  cross join lateral (
    -- Born on 29 February: 28 February in the other years.
    select (c.birth_date + make_interval(years => extract(year from p_today)::integer - n - extract(year from c.birth_date)::integer))::date as day
    from generate_series(0, 1) n) b
  where c.status = 'active' and c.birth_date is not null
    and b.day between p_today - 7 and p_today and b.day > c.birth_date
    -- Already a client that day, and one gift a year even if the date of birth is corrected.
    and c.created_at::date <= b.day
    and not exists (select 1 from public.birthday_gifts x where x.client_id = c.id and x.birthday > b.day - 300)
  on conflict (client_id, birthday) do nothing;

  for g in
    select x.id, x.client_id from public.birthday_gifts x join public.clients c on c.id = x.client_id
    where x.added_at is null and c.status = 'active' order by x.created_at
    for update of x skip locked
  loop
    update public.client_packs set total_sessions = total_sessions + 1, gift_sessions = gift_sessions + 1
    where client_id = g.client_id and status = 'active' and recap_client_signed_at is null and gift_sessions < 12
    returning id into pack;
    continue when pack is null;
    update public.birthday_gifts set pack_id = pack, added_at = now() where id = g.id;
    insert into public.activity_log (type, client_id, coach_id, message)
    select 'birthday_gift', c.id, c.coach_id, 'Anniversaire de ' || c.first_name || ' ' || c.last_name || ' : 1 séance offerte ajoutée à son pack.'
    from public.clients c where c.id = g.client_id;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 2. What is new in each section since a coach last opened it
-- ---------------------------------------------------------------------------
create table if not exists public.section_seen (
  coach_id  uuid not null references public.coaches (id) on delete cascade,
  section   text not null,
  seen_at   timestamptz not null default now(),
  primary key (coach_id, section)
);

-- What someone else did since then, plus what still waits for an admin.
create or replace function public.section_counts(p_coach uuid) returns jsonb
language sql stable set search_path = '' as $$
  with seen as materialized (select section, seen_at from public.section_seen where coach_id = p_coach),
  acts as (
    select case when a.type like 'consultation%' then 'consultations' when a.type = 'coach_updated' then 'coachs' else 'clients' end as section, a.created_at
    from public.activity_log a
    -- The log names the coach concerned, even for what a client or a visitor did.
    where a.created_at > (select min(seen_at) from seen)
      and (a.coach_id is distinct from p_coach or a.type in ('feedback_signed', 'birthday_gift')
        or a.message like '% a annulé sa séance du %' or a.message like '% a signé le bilan de son %'
        or a.message like 'Rendez-vous demandé : %' or a.message like 'Réservation en ligne : %' or a.message like 'Paiement à vérifier : %'))
  select jsonb_object_agg(s.section, case s.section
    when 'inscriptions' then (
      select count(*) from public.pack_registrations r
      where r.status <> 'cancelled' and (r.status = 'quote' or r.created_at > s.seen_at
        or exists (select 1 from public.payments p where p.registration_id = r.id and p.status = 'submitted')
        or exists (select 1 from public.consultations c where c.id = r.consultation_id and c.approval = 'pending' and c.status = 'scheduled')))
    when 'budget' then (
      select count(*) from public.finance_log f
      where f.created_at > s.seen_at and f.actor_id is distinct from p_coach and f.entity <> 'referral_settings')
    when 'parrainage' then (
      select count(*) from public.referrals r where r.created_at > s.seen_at or r.decided_at > s.seen_at)
    when 'programmes' then (
      (select count(*) from public.programme_payments p where p.status = 'submitted')
      + (select count(*) from public.programme_enrollments e where e.created_at > s.seen_at
           and not exists (select 1 from public.programme_payments p where p.enrollment_id = e.id and p.status = 'submitted')))
    when 'ebooks' then (select count(*) from public.ebook_purchases p where p.status = 'pending')
    when 'connexions' then (
      select count(*) from public.user_events e where e.type = 'login' and e.created_at > s.seen_at and e.person_id <> p_coach)
    else (select count(*) from acts a where a.section = s.section and a.created_at > s.seen_at)
  end)
  from seen s where s.section <> 'birthdays'
$$;

-- The numbers for one admin. `p_open`: the section on their screen, seen from
-- now on. `fresh` tells that page that it has something new to show.
create or replace function public.section_news(p_coach uuid, p_open text) returns jsonb
language plpgsql set search_path = '' as $$
declare
  before jsonb;
  fresh boolean := false;
begin
  -- Counting starts the first time, not from the beginning of the history.
  insert into public.section_seen (coach_id, section)
  select p_coach, s from unnest(array['clients', 'consultations', 'inscriptions', 'budget', 'parrainage', 'programmes', 'ebooks', 'coachs', 'connexions']) s
  on conflict do nothing;
  if p_open is not null then
    before := public.section_counts(p_coach);
    update public.section_seen set seen_at = clock_timestamp() where coach_id = p_coach and section = p_open and section <> 'birthdays';
    fresh := public.section_counts(p_coach) -> p_open is distinct from before -> p_open;
  end if;
  return jsonb_build_object('counts', public.section_counts(p_coach), 'fresh', fresh);
end $$;

-- The birthdays up to `p_until` were shown to this coach.
create or replace function public.birthdays_seen(p_coach uuid, p_until timestamptz) returns void
language sql set search_path = '' as $$
  insert into public.section_seen (coach_id, section, seen_at) values (p_coach, 'birthdays', least(p_until, now()))
  on conflict (coach_id, section) do update set seen_at = greatest(public.section_seen.seen_at, excluded.seen_at)
$$;

-- ---------------------------------------------------------------------------
-- 3. Server only, like every other table
-- ---------------------------------------------------------------------------
alter table public.birthday_gifts enable row level security;
alter table public.section_seen   enable row level security;
revoke all on public.birthday_gifts, public.section_seen from anon, authenticated;

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = any (array['grant_birthday_gifts', 'section_counts', 'section_news', 'birthdays_seen'])
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

notify pgrst, 'reload schema';
