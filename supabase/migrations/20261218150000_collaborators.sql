-- Collaborators: people who are not clients and bring new clients to PAF with
-- a promo code, against a commission.
--
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run,
-- after 20261217200000_packs_budget_referrals.sql. Safe to run again.
--
-- Rules (the same amounts are shown by lib/collaborators/model.ts):
--   * the code works on the website only, for new clients only, once an admin
--     has accepted the collaborator;
--   * the new client pays 10 000 FCFA less on the first payment;
--   * the collaborator earns 15 000 FCFA when an admin has verified that
--     payment, up to 150 000 FCFA per calendar month (month of verification).

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------
create table if not exists public.collaborators (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid unique references auth.users (id) on delete set null,
  first_name   text not null check (length(first_name) between 1 and 60),
  last_name    text not null check (length(last_name) between 1 and 60),
  phone        text not null,
  email        text not null unique,
  promo_code   text not null unique,
  --   pending  waits for an admin: the code is not accepted yet
  --   active   the code works
  --   blocked  refused or stopped: what was already earned stays due
  status       text not null default 'pending' check (status in ('pending', 'active', 'blocked')),
  -- When the person ticked the commitment.
  accepted_terms_at  timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  decided_at   timestamptz,
  decided_by   uuid references public.coaches (id) on delete set null
);

-- "PRO-7KQ2M": the prefix keeps these apart from the clients' "PAF-" codes.
create or replace function public.new_promo_code() returns text
language plpgsql volatile set search_path = '' as $$
declare code text;
begin
  loop
    code := 'PRO-' || substr(public.new_referral_code(), 5);
    exit when not exists (select 1 from public.collaborators where promo_code = code);
  end loop;
  return code;
end $$;
alter table public.collaborators alter column promo_code set default public.new_promo_code();

-- One row per registration made with a promo code.
--   pending     the payment is not verified yet
--   earned      payment verified: commission due
--   over_limit  payment verified, but the month's maximum was reached
--   cancelled
create table if not exists public.collaborator_clients (
  id               uuid primary key default gen_random_uuid(),
  collaborator_id  uuid not null references public.collaborators (id) on delete restrict,
  registration_id  uuid unique references public.pack_registrations (id) on delete set null,
  first_name       text not null,
  last_name        text not null,
  discount         integer not null check (discount >= 0),
  commission       integer not null default 0 check (commission >= 0),
  status           text not null default 'pending' check (status in ('pending', 'earned', 'over_limit', 'cancelled')),
  created_at       timestamptz not null default now(),
  decided_at       timestamptz
);
create index if not exists collaborator_clients_owner on public.collaborator_clients (collaborator_id, status);

-- A commission paid out is an expense of the budget: corrected or deleted
-- there, it is corrected for the collaborator too.
alter table public.expenses add column if not exists collaborator_id uuid references public.collaborators (id) on delete restrict;
create index if not exists expenses_collaborator on public.expenses (collaborator_id) where collaborator_id is not null;
insert into public.expense_categories (name, built_in, position) values ('Commissions des collaborateurs', true, 5)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 2. Registration with a promo code
-- ---------------------------------------------------------------------------
create or replace function public.create_collaborator_registration(p jsonb) returns text
language plpgsql set search_path = '' as $$
declare
  c public.collaborators;
  reg public.pack_registrations;
  token text;
  tail text := right(regexp_replace(coalesce(p ->> 'phone', ''), '\D', '', 'g'), 9);
  off constant integer := 10000;
begin
  select * into c from public.collaborators where promo_code = upper(trim(p ->> 'code'));
  if not found then raise exception 'paf:promo_unknown'; end if;
  if c.status <> 'active' then raise exception 'paf:promo_inactive'; end if;
  if lower(c.email) = lower(p ->> 'email') or (length(tail) = 9 and right(regexp_replace(c.phone, '\D', '', 'g'), 9) = tail)
  then raise exception 'paf:promo_self'; end if;
  if length(tail) = 9 and exists (select 1 from public.clients where right(regexp_replace(phone, '\D', '', 'g'), 9) = tail)
  then raise exception 'paf:promo_not_new'; end if;

  token := public.create_registration(p || '{"code": ""}'::jsonb);
  select * into reg from public.pack_registrations where access_token = token;
  insert into public.collaborator_clients (collaborator_id, registration_id, first_name, last_name, discount)
  values (c.id, reg.id, reg.first_name, reg.last_name, off);
  -- A pack is never free: at least 1 FCFA is due. Premium has no price yet.
  update public.payments set discount = least(off, list_price - 1) where registration_id = reg.id;
  return token;
end $$;

-- Premium: the discount is taken off whenever the co-founders set the price.
create or replace function public.promo_discount() returns trigger
language plpgsql set search_path = '' as $$
declare off integer;
begin
  if new.registration_id is null then return new; end if;
  select discount into off from public.collaborator_clients where registration_id = new.registration_id and status = 'pending';
  if found then
    new.discount := least(off, new.list_price - 1);
    perform public.finance_note(null, 'payments', new.id, 'Remise du code promo déduite : ' || new.payer_name || '.', new.discount);
  end if;
  return new;
end $$;
drop trigger if exists payments_promo_discount on public.payments;
create trigger payments_promo_discount before insert or update of list_price on public.payments
  for each row execute function public.promo_discount();

-- ---------------------------------------------------------------------------
-- 3. The commission follows the payment, and only the payment
-- ---------------------------------------------------------------------------
create or replace function public.settle_commission() returns trigger
language plpgsql set search_path = '' as $$
declare
  r public.collaborator_clients;
  month_total integer;
begin
  if new.registration_id is null or new.status = old.status then return new; end if;
  select * into r from public.collaborator_clients where registration_id = new.registration_id;
  if not found then return new; end if;
  -- One at a time for each collaborator, so the maximum always holds.
  perform 1 from public.collaborators where id = r.collaborator_id for update;
  if new.status = 'paid' then
    select coalesce(sum(commission), 0) into month_total from public.collaborator_clients
    where collaborator_id = r.collaborator_id and status = 'earned' and id <> r.id and date_trunc('month', decided_at) = date_trunc('month', now());
    r.commission := least(15000, greatest(0, 150000 - month_total));
    update public.collaborator_clients set commission = r.commission, decided_at = now(),
      status = case when r.commission > 0 then 'earned' else 'over_limit' end
    where id = r.id;
  elsif old.status = 'paid' then
    update public.collaborator_clients set commission = 0, decided_at = null, status = 'pending' where id = r.id;
  elsif new.status = 'cancelled' then
    update public.collaborator_clients set decided_at = now(), status = 'cancelled' where id = r.id and status = 'pending';
  end if;
  return new;
end $$;
drop trigger if exists payments_settle_commission on public.payments;
create trigger payments_settle_commission after update of status on public.payments
  for each row execute function public.settle_commission();

-- A Premium request cancelled before it had a price.
create or replace function public.cancel_commission() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    update public.collaborator_clients set status = 'cancelled', decided_at = now() where registration_id = new.id and status = 'pending';
  end if;
  return new;
end $$;
drop trigger if exists registrations_cancel_commission on public.pack_registrations;
create trigger registrations_cancel_commission after update of status on public.pack_registrations
  for each row execute function public.cancel_commission();

-- ---------------------------------------------------------------------------
-- 4. Admins
-- ---------------------------------------------------------------------------
create or replace function public.decide_collaborator(p_id uuid, p_active boolean, p_actor uuid) returns void
language plpgsql set search_path = '' as $$
declare
  c public.collaborators;
  next text := case when p_active then 'active' else 'blocked' end;
begin
  select * into c from public.collaborators where id = p_id for update;
  if not found then raise exception 'paf:collaborator_missing'; end if;
  if c.status = next then raise exception 'paf:collaborator_decided'; end if;
  update public.collaborators set status = next, decided_at = now(), decided_by = p_actor where id = c.id;
  perform public.finance_note(p_actor, 'collaborators', c.id,
    case when p_active then 'Code promo activé : ' else 'Code promo désactivé : ' end || c.first_name || ' ' || c.last_name || '.', null);
end $$;

-- Earned, minus what was paid out. Below zero when a payment was put back to
-- "to pay" after its commission was paid: taken off the next commissions.
create or replace function public.collaborator_balance(p_id uuid) returns integer
language sql stable set search_path = '' as $$
  select (coalesce((select sum(commission) from public.collaborator_clients where collaborator_id = p_id and status = 'earned'), 0)
        - coalesce((select sum(amount) from public.expenses where collaborator_id = p_id and deleted_at is null), 0))::integer
$$;

-- Records that everything due was sent. Moves no money: the admin sent it.
-- `amount` is what the admin saw: refused if it changed since, so a double
-- click or a second admin never pays twice.
create or replace function public.pay_collaborator(p_id uuid, p_amount integer, p_method text, p_paid_on date, p_request text, p_actor uuid) returns void
language plpgsql set search_path = '' as $$
declare
  c public.collaborators;
  expense uuid;
begin
  select * into c from public.collaborators where id = p_id for update;
  if not found then raise exception 'paf:collaborator_missing'; end if;
  if p_amount <= 0 or p_amount <> public.collaborator_balance(p_id) then raise exception 'paf:payout_changed'; end if;
  expense := public.save_expense(null, jsonb_build_object(
    'label', 'Commission collaborateur : ' || c.first_name || ' ' || c.last_name,
    'category_id', (select id from public.expense_categories where name = 'Commissions des collaborateurs'),
    'amount', p_amount, 'spent_on', p_paid_on, 'method', p_method, 'request_id', p_request), p_actor);
  update public.expenses set collaborator_id = c.id where id = expense;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Server only, like every other table
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['collaborators', 'collaborator_clients'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    if exists (select 1 from pg_namespace where nspname = 'private') then
      execute format('create policy %I on public.%I for select to authenticated using (private.is_admin())', t || '_admin', t);
    end if;
  end loop;
end $$;

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = any (array[
      'new_promo_code', 'create_collaborator_registration', 'promo_discount', 'settle_commission', 'cancel_commission',
      'decide_collaborator', 'collaborator_balance', 'pay_collaborator'])
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

notify pgrst, 'reload schema';
