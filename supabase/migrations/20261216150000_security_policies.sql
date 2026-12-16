-- Security hardening: RLS everywhere, no table access for the public key,
-- and per-coach policies as a second lock.
--
-- REVIEW BEFORE RUNNING. Then: Supabase > SQL Editor > New query > paste > Run.
-- Safe to run more than once.
--
-- How access works today, and stays after this file:
--   * The browser never talks to the database. Every page and action runs on
--     the Next.js server, checks the signed-in coach/client/member there
--     (lib/insights/auth), then uses the secret key, which bypasses RLS.
--   * The public (publishable) key can read and write nothing.
--
-- What this file adds:
--   1. RLS switched on for every table in `public`, including any added later
--      by hand and forgotten.
--   2. Table, sequence and function privileges taken away from `anon` and
--      `authenticated` (the roles behind the public key), now and for future
--      tables. Tables created after the first migration still had Supabase's
--      default grants; RLS blocked them, this removes the grants too.
--   3. Per-coach policies. They grant nothing on their own, because step 2
--      removed the privileges: they only matter if one day the app reads the
--      database with a signed-in user's token instead of the secret key. Then
--      a coach sees only their own clients and those clients' records, admins
--      see everything, and the `with check` clauses stop a coach from moving a
--      client to another coach (coach_id), making themselves admin (is_admin)
--      or changing prices (ebooks.price, payment amounts).

-- ---------------------------------------------------------------------------
-- 1. RLS on every table
-- ---------------------------------------------------------------------------
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 2. No privileges for the public key's roles
-- ---------------------------------------------------------------------------
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Per-coach policies (second lock, see above)
-- ---------------------------------------------------------------------------
-- Helpers live in a schema the API does not expose.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- The active coach behind the signed-in user, or null.
create or replace function private.my_coach_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.coaches where user_id = auth.uid() and active
$$;

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin from public.coaches where user_id = auth.uid() and active), false)
$$;

-- The client belongs to the signed-in coach (or the coach is an admin).
create or replace function private.owns_client(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin()
      or exists (select 1 from public.clients c where c.id = cid and c.coach_id = private.my_coach_id())
$$;

revoke all on function private.my_coach_id(), private.is_admin(), private.owns_client(uuid) from public, anon;
grant execute on function private.my_coach_id(), private.is_admin(), private.owns_client(uuid) to authenticated;

-- Coaches: see yourself (admins see all); only admins change coaches.
drop policy if exists coaches_read on public.coaches;
create policy coaches_read on public.coaches for select to authenticated
  using (private.is_admin() or id = private.my_coach_id());
drop policy if exists coaches_admin_write on public.coaches;
create policy coaches_admin_write on public.coaches for all to authenticated
  using (private.is_admin()) with check (private.is_admin());

-- Clients: your own; a client can't be moved to another coach.
drop policy if exists clients_own on public.clients;
create policy clients_own on public.clients for all to authenticated
  using (private.is_admin() or coach_id = private.my_coach_id())
  with check (private.is_admin() or coach_id = private.my_coach_id());

-- Records of your own clients.
drop policy if exists client_packs_own on public.client_packs;
create policy client_packs_own on public.client_packs for all to authenticated
  using (private.owns_client(client_id)) with check (private.owns_client(client_id));

drop policy if exists training_sessions_own on public.training_sessions;
create policy training_sessions_own on public.training_sessions for all to authenticated
  using (private.owns_client(client_id)) with check (private.owns_client(client_id));

drop policy if exists bookings_own on public.bookings;
create policy bookings_own on public.bookings for all to authenticated
  using (private.owns_client(client_id)) with check (private.owns_client(client_id));

-- Rating alerts are for admins only.
drop policy if exists notifications_own on public.notifications;
create policy notifications_own on public.notifications for all to authenticated
  using (private.is_admin() or (kind <> 'low_rating' and private.owns_client(client_id)))
  with check (private.is_admin() or (kind <> 'low_rating' and private.owns_client(client_id)));

drop policy if exists activity_log_own on public.activity_log;
create policy activity_log_own on public.activity_log for select to authenticated
  using (private.is_admin() or (client_id is not null and private.owns_client(client_id)));

-- Admin only: consultations, medical dossiers, e-books, online programmes.
do $$
declare t text;
begin
  foreach t in array array[
    'consultations', 'consultation_dossiers', 'ebooks', 'ebook_purchases',
    'programme_members', 'programme_enrollments', 'programme_payments', 'programme_videos'
  ] loop
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format(
      'create policy %I on public.%I for all to authenticated using (private.is_admin()) with check (private.is_admin())',
      t || '_admin', t);
  end loop;
end $$;
