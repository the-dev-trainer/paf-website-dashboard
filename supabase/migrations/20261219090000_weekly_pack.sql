-- Weekly pack ("Pack hebdomadaire"): 3 sessions in 7 days, chosen in the
-- dashboard only. Prices are in lib/packs.ts.
--
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run,
-- after 20261217200000_packs_budget_referrals.sql. Safe to run again. No
-- existing pack or payment is changed.
alter table public.client_packs drop constraint if exists client_packs_plan_check;
alter table public.client_packs add constraint client_packs_plan_check check (plan in ('standard', 'gold', 'premium', 'weekly'));
alter table public.payments drop constraint if exists payments_plan_check;
alter table public.payments add constraint payments_plan_check check (plan in ('standard', 'gold', 'premium', 'weekly'));

notify pgrst, 'reload schema';
