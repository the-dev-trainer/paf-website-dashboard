-- Client feedback on each training session.
--
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
--
-- When a coach records a completed session, they fill in the client's
-- answers: how the session went, what they were not comfortable with, and
-- the client's rating of the coach out of 10.
--   1 to 5   not good
--   6 to 8   normal
--   9 and 10 good
--
-- Sessions recorded before this migration keep empty feedback (null).

alter table public.training_sessions
  add column if not exists feedback_experience text,
  add column if not exists feedback_discomfort text,
  add column if not exists feedback_rating integer
    check (feedback_rating between 1 and 10);

-- A rating of 5 or below alerts the coaches (bell and notifications page).
-- For this kind, `remaining` holds the rating and `total` is 10.
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications
  add constraint notifications_kind_check
    check (kind in ('pack_warning', 'pack_urgent', 'pack_completed', 'booking_cancelled', 'low_rating'));

-- ---------------------------------------------------------------------------
-- Client signature: the client confirms the feedback from their own space.
--
-- The coach records the session with the client's answers. The client then
-- signs in to their space, reviews (and can correct) the answers and the
-- rating, and signs. Only signed ratings count in the coaches' averages, so a
-- coach cannot make up their own rating.
--   feedback_rating_by_coach    rating as the coach entered it (kept as is)
--   client_signed_at            when the client signed (null = not signed)
--   client_changed_feedback     the client corrected what the coach entered
-- ---------------------------------------------------------------------------

alter table public.training_sessions
  add column if not exists feedback_rating_by_coach integer
    check (feedback_rating_by_coach between 1 and 10),
  add column if not exists client_signed_at timestamptz,
  add column if not exists client_changed_feedback boolean not null default false;

update public.training_sessions
   set feedback_rating_by_coach = feedback_rating
 where feedback_rating_by_coach is null and feedback_rating is not null;

-- Once signed, a session is locked: its feedback, signature and status can no
-- longer change (a coach cannot cancel a session to hide a bad rating).
create or replace function public.lock_signed_sessions() returns trigger
language plpgsql as $$
begin
  if old.client_signed_at is not null and (
       new.status                    is distinct from old.status
    or new.feedback_experience       is distinct from old.feedback_experience
    or new.feedback_discomfort       is distinct from old.feedback_discomfort
    or new.feedback_rating           is distinct from old.feedback_rating
    or new.feedback_rating_by_coach  is distinct from old.feedback_rating_by_coach
    or new.client_signed_at          is distinct from old.client_signed_at
    or new.client_changed_feedback   is distinct from old.client_changed_feedback
  ) then
    raise exception 'session_signed' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists training_sessions_lock_signed on public.training_sessions;
create trigger training_sessions_lock_signed
  before update on public.training_sessions
  for each row execute function public.lock_signed_sessions();

revoke execute on function public.lock_signed_sessions() from public, anon, authenticated;
