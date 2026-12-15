-- Admin coaches and end-of-pack recaps.
--
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again.

-- ---------------------------------------------------------------------------
-- Coaches: admins and access
--
--   is_admin  Coach Alioune and Coach Aroua. Admins see every client, the
--             consultations, the clients' ratings and feedback, and manage
--             the other coaches.
--             Other coaches only see the clients assigned to them, never the
--             consultations, and never the ratings or feedback (except in the
--             end-of-pack recap they sign).
--   active    A coach can sign in only while this is true. Admins turn it
--             off when a coach leaves.
-- ---------------------------------------------------------------------------

alter table public.coaches
  add column if not exists is_admin boolean not null default false,
  add column if not exists active boolean not null default true;

update public.coaches set is_admin = true where name in ('Coach Alioune', 'Coach Aroua');

-- ---------------------------------------------------------------------------
-- End-of-pack recap
--
-- When all the sessions of a pack are done, the client signs the recap of
-- their pack from their space (sessions, dates, ratings and feedback), then
-- the coach who follows them signs it too.
--   recap_client_signed_at  when the client signed
--   recap_coach_id          the coach who has to sign (the client's coach)
--   recap_coach_signed_at   when that coach signed
-- ---------------------------------------------------------------------------

alter table public.client_packs
  add column if not exists recap_client_signed_at timestamptz,
  add column if not exists recap_coach_id uuid references public.coaches (id) on delete set null,
  add column if not exists recap_coach_signed_at timestamptz;

-- Once the client has signed the recap, the pack is final: its size cannot
-- change and the signatures cannot be removed.
create or replace function public.lock_recapped_packs() returns trigger
language plpgsql as $$
begin
  if old.recap_client_signed_at is not null and (
       new.total_sessions          is distinct from old.total_sessions
    or new.recap_client_signed_at  is distinct from old.recap_client_signed_at
    or (old.recap_coach_signed_at is not null
        and new.recap_coach_signed_at is distinct from old.recap_coach_signed_at)
  ) then
    raise exception 'pack_recap_signed' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists client_packs_lock_recap on public.client_packs;
create trigger client_packs_lock_recap
  before update on public.client_packs
  for each row execute function public.lock_recapped_packs();

-- Nor can a session of that pack be cancelled any more.
create or replace function public.lock_recapped_pack_sessions() returns trigger
language plpgsql as $$
begin
  if new.status is distinct from old.status and exists (
    select 1 from public.client_packs
     where id = new.pack_id and recap_client_signed_at is not null
  ) then
    raise exception 'pack_recap_signed' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists training_sessions_lock_recap on public.training_sessions;
create trigger training_sessions_lock_recap
  before update of status on public.training_sessions
  for each row execute function public.lock_recapped_pack_sessions();

revoke execute on function public.lock_recapped_packs() from public, anon, authenticated;
revoke execute on function public.lock_recapped_pack_sessions() from public, anon, authenticated;

-- The client signed: the coach is told to sign in turn.
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications
  add constraint notifications_kind_check
    check (kind in ('pack_warning', 'pack_urgent', 'pack_completed', 'booking_cancelled', 'low_rating', 'recap_to_sign'));
