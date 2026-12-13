-- Online booking of consultations from the public website.
--
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
--
-- One scheduled consultation per date and time: two people clicking the same
-- slot at the same moment can never both get it.
create unique index if not exists consultations_one_per_slot
  on public.consultations (date, time)
  where status = 'scheduled';
