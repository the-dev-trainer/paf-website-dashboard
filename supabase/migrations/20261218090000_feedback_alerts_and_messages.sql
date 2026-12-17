-- Missing feedback alerts, and messages between the clients and the admins.
--
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run. Safe
-- to run again. Until it is run, everything works except these two.

-- ---------------------------------------------------------------------------
-- 1. Two sessions in a row without feedback: alert for the admins
--
-- Coaches only record sessions. The rating and the answers come from the client
-- alone, in their space; a session waits for them while client_signed_at is null.
-- ---------------------------------------------------------------------------
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications
  add constraint notifications_kind_check
    check (kind in ('pack_warning', 'pack_urgent', 'pack_completed', 'booking_cancelled', 'low_rating', 'recap_to_sign', 'feedback_missing'));

-- Called each time the dashboard is opened. Clients have 24 hours to answer
-- after a session is recorded. One alert per pair of sessions: the next one
-- comes only after two more sessions without feedback.
create or replace function public.alert_missing_feedback() returns void
language sql set search_path = '' as $$
  insert into public.notifications (kind, client_id, pack_id, remaining, total, dedupe_key)
  select 'feedback_missing', c.id, last.packs[1], 2, p.total_sessions, 'feedback:' || last.ids[1]
  from public.clients c
  cross join lateral (
    select array_agg(s.id order by s.n) as ids, array_agg(s.pack_id order by s.n) as packs, bool_and(s.waiting) as missing
    from (
      select t.id, t.pack_id, t.client_signed_at is null and k.recap_client_signed_at is null as waiting,
        row_number() over (order by t.performed_on desc, t.recorded_at desc, t.id) as n
      from public.training_sessions t join public.client_packs k on k.id = t.pack_id
      where t.client_id = c.id and t.status = 'completed' and t.recorded_at < now() - interval '24 hours'
      order by n limit 2) s) last
  join public.client_packs p on p.id = last.packs[1]
  -- Only clients who can open their space.
  where c.status = 'active' and c.portal_active and c.user_id is not null
    and cardinality(last.ids) = 2 and last.missing
    and not exists (
      select 1 from public.notifications x
      where x.dedupe_key in ('feedback:' || last.ids[1], 'feedback:' || last.ids[2]))
  on conflict (dedupe_key) do nothing
$$;

revoke all on function public.alert_missing_feedback() from public, anon, authenticated;
grant execute on function public.alert_missing_feedback() to service_role;

-- ---------------------------------------------------------------------------
-- 2. Messages: one conversation per client, shared by all the admins
-- ---------------------------------------------------------------------------
create table if not exists public.client_messages (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references public.clients (id) on delete cascade,
  from_client  boolean not null,
  -- The admin who wrote it; null for the client's own messages.
  coach_id     uuid references public.coaches (id) on delete set null,
  body         text not null check (char_length(body) between 1 and 2000),
  created_at   timestamptz not null default clock_timestamp(),
  -- Read by the client, or by one of the admins.
  read_at      timestamptz,
  check (not from_client or coach_id is null)
);
create index if not exists client_messages_thread on public.client_messages (client_id, created_at desc);
create index if not exists client_messages_unread on public.client_messages (client_id) where read_at is null;

-- The last message of each conversation, and how many the admins have not read.
create or replace function public.message_threads()
returns table (client_id uuid, body text, from_client boolean, created_at timestamptz, unread bigint)
language sql stable set search_path = '' as $$
  select distinct on (m.client_id) m.client_id, left(m.body, 120), m.from_client, m.created_at,
    (select count(*) from public.client_messages u where u.client_id = m.client_id and u.from_client and u.read_at is null)
  from public.client_messages m
  order by m.client_id, m.created_at desc, m.id
$$;

-- Server only, like every other table.
alter table public.client_messages enable row level security;
revoke all on public.client_messages from anon, authenticated;
revoke all on function public.message_threads() from public, anon, authenticated;
grant execute on function public.message_threads() to service_role;

notify pgrst, 'reload schema';
