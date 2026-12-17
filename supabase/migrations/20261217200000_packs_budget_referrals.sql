-- Packs (Standard, Gold, Premium), online registration, payments, expenses
-- and referral discounts.
--
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again. Run it after every earlier file.
--
-- Money rules kept by the database itself:
--   * a payment counts as revenue only with the status "paid", set by an admin;
--   * a transaction reference can be used only once;
--   * a step that touches several tables (confirming a payment creates the
--     client, the pack and the referral) happens entirely or not at all;
--   * expenses are never erased (deleted_at) and the history cannot be changed.
--
-- E-books, online programmes and consultations keep their own payment tables:
-- the budget reads them there, nothing is copied, so nothing counts twice.

-- ---------------------------------------------------------------------------
-- Clients: date of birth and personal referral code
-- ---------------------------------------------------------------------------
alter table public.clients add column if not exists birth_date date;
alter table public.clients add column if not exists referral_code text;
create unique index if not exists clients_referral_code_key on public.clients (referral_code);

-- "PAF-7KQ2M": no 0/O or 1/I/L, easy to read aloud.
create or replace function public.new_referral_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  bytes bytea;
  code text;
begin
  loop
    bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    code := 'PAF-';
    -- Bytes 6 and 8 of a UUID are not fully random: use the last ones.
    for i in 10..14 loop
      code := code || substr(alphabet, 1 + get_byte(bytes, i) % length(alphabet), 1);
    end loop;
    exit when not exists (select 1 from public.clients where referral_code = code);
  end loop;
  return code;
end $$;

do $$
declare c record;
begin
  for c in select id from public.clients where referral_code is null loop
    update public.clients set referral_code = public.new_referral_code() where id = c.id;
  end loop;
end $$;
alter table public.clients alter column referral_code set default public.new_referral_code();
alter table public.clients alter column referral_code set not null;

-- The formula of a pack; null for a custom number of sessions.
alter table public.client_packs add column if not exists plan text check (plan in ('standard', 'gold', 'premium'));

-- ---------------------------------------------------------------------------
-- Consultations: appointments asked online wait for an admin
-- ---------------------------------------------------------------------------
alter table public.consultations add column if not exists approval text not null default 'confirmed'
  check (approval in ('pending', 'confirmed', 'rejected'));

-- ---------------------------------------------------------------------------
-- Online registrations
--   quote      Premium: the co-founders have not set the price yet
--   open       waiting for the payment, or for its verification
--   converted  payment verified: client and pack created
--   cancelled
-- ---------------------------------------------------------------------------
create table if not exists public.pack_registrations (
  id               uuid primary key default gen_random_uuid(),
  -- Secret of the client's private link (/inscription/<token>).
  access_token     text not null unique,
  plan             text not null check (plan in ('standard', 'gold', 'premium')),
  first_name       text not null,
  last_name        text not null,
  phone            text not null,
  email            text not null,
  birth_date       date not null,
  goals            text not null default '',
  status           text not null check (status in ('quote', 'open', 'converted', 'cancelled')),
  client_id        uuid references public.clients (id) on delete set null,
  consultation_id  uuid references public.consultations (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists pack_registrations_status on public.pack_registrations (status, created_at);

-- ---------------------------------------------------------------------------
-- Payments of packs and other services (FCFA, whole numbers)
--   pending    to pay                submitted  reference sent: to verify
--   paid       verified by an admin  rejected   not found: the client retries
--   cancelled  will not be paid
-- ---------------------------------------------------------------------------
create table if not exists public.payments (
  id               uuid primary key default gen_random_uuid(),
  kind             text not null check (kind in ('pack_new', 'pack_renewal', 'other')),
  plan             text check (plan in ('standard', 'gold', 'premium')),
  client_id        uuid references public.clients (id) on delete set null,
  pack_id          uuid references public.client_packs (id) on delete set null,
  registration_id  uuid unique references public.pack_registrations (id) on delete set null,
  payer_name       text not null default '',
  label            text not null,
  list_price       integer not null check (list_price > 0),
  discount         integer not null default 0 check (discount >= 0),
  amount           integer generated always as (list_price - discount) stored,
  method           text check (method in ('wave', 'orange_money', 'cash', 'bank_transfer', 'card', 'other')),
  reference        text,
  status           text not null default 'pending' check (status in ('pending', 'submitted', 'paid', 'rejected', 'cancelled')),
  paid_on          date,
  reject_reason    text,
  submitted_at     timestamptz,
  decided_at       timestamptz,
  decided_by       uuid references public.coaches (id) on delete set null,
  created_by       uuid references public.coaches (id) on delete set null,
  created_at       timestamptz not null default now(),
  constraint payments_discount_within_price check (discount <= list_price),
  constraint payments_paid_is_complete check (status <> 'paid' or (paid_on is not null and method is not null))
);
create unique index if not exists payments_reference_once
  on public.payments (method, upper(regexp_replace(reference, '\s', '', 'g')))
  where reference is not null and status in ('submitted', 'paid');
create index if not exists payments_status on public.payments (status, paid_on);
create index if not exists payments_client on public.payments (client_id);

-- ---------------------------------------------------------------------------
-- Referrals
-- ---------------------------------------------------------------------------
-- One row: the rules, changed by admins in the dashboard.
create table if not exists public.referral_settings (
  id                   boolean primary key default true check (id),
  enabled              boolean not null default true,
  -- Taken off the first pack of the person who uses a code.
  new_client_discount  integer not null default 10000 check (new_client_discount >= 0),
  max_referrals        integer not null default 6 check (max_referrals between 1 and 1000),
  -- The maximum applies to each client's code, or to all codes together.
  scope                text not null default 'client' check (scope in ('client', 'global')),
  updated_at           timestamptz not null default now(),
  updated_by           uuid references public.coaches (id) on delete set null
);
-- Taken off every pack the code's owner pays, per successful referral: it
-- depends on the pack the new client bought. Added apart from the table so
-- that a database with the first version (one amount for all) is updated too.
alter table public.referral_settings
  add column if not exists reward_standard integer not null default 5000 check (reward_standard >= 0),
  add column if not exists reward_gold     integer not null default 7000 check (reward_gold >= 0),
  add column if not exists reward_premium  integer not null default 10000 check (reward_premium >= 0),
  -- The most these rewards can add up to on one pack.
  add column if not exists max_discount    integer not null default 30000 check (max_discount >= 0),
  drop column if exists reward;
insert into public.referral_settings (id) values (true) on conflict (id) do nothing;

--   pending     the new client has not paid yet
--   successful  payment verified: the owner has the discount
--   over_limit  payment verified, but the maximum was already reached
--   cancelled
create table if not exists public.referrals (
  id                   uuid primary key default gen_random_uuid(),
  referrer_client_id   uuid references public.clients (id) on delete set null,
  code                 text not null,
  referred_name        text not null,
  referred_client_id   uuid unique references public.clients (id) on delete set null,
  payment_id           uuid unique references public.payments (id) on delete set null,
  registration_id      uuid unique references public.pack_registrations (id) on delete set null,
  reward               integer not null default 0 check (reward >= 0),
  new_client_discount  integer not null default 0 check (new_client_discount >= 0),
  status               text not null default 'pending' check (status in ('pending', 'successful', 'over_limit', 'cancelled')),
  created_at           timestamptz not null default now(),
  decided_at           timestamptz
);
create index if not exists referrals_owner on public.referrals (referrer_client_id, status);

-- ---------------------------------------------------------------------------
-- Expenses
-- ---------------------------------------------------------------------------
create table if not exists public.expense_categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(name) between 2 and 60),
  built_in    boolean not null default false,
  position    integer not null default 100,
  created_at  timestamptz not null default now()
);
create unique index if not exists expense_categories_name_key on public.expense_categories (lower(name));
insert into public.expense_categories (name, built_in, position) values
  ('Loyer de la salle', true, 1),
  ('Électricité et eau', true, 2),
  ('Salaires des employés', true, 3),
  ('Paiement des coachs', true, 4),
  ('Commissions des employés', true, 5),
  ('Achat d’équipement', true, 6),
  ('Entretien de l’équipement', true, 7),
  ('Alimentation et ingrédients (clients Premium)', true, 8),
  ('Préparation et livraison des repas', true, 9),
  ('Marketing et publicité', true, 10),
  ('Site web et logiciels', true, 11),
  ('Autres dépenses', true, 99)
on conflict do nothing;

create table if not exists public.expenses (
  id            uuid primary key default gen_random_uuid(),
  label         text not null check (length(label) between 2 and 160),
  category_id   uuid not null references public.expense_categories (id) on delete restrict,
  amount        integer not null check (amount > 0),
  spent_on      date not null,
  method        text not null check (method in ('wave', 'orange_money', 'cash', 'bank_transfer', 'card', 'other')),
  receipt_path  text,
  receipt_name  text,
  -- One-time key of the form: a double click records one expense.
  request_id    text not null unique,
  created_by    uuid references public.coaches (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz
);
create index if not exists expenses_date on public.expenses (spent_on) where deleted_at is null;

-- Receipts: private, opened through a link valid for one minute.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- History of financial operations: rows are added, never changed
-- ---------------------------------------------------------------------------
create table if not exists public.finance_log (
  id          bigint generated always as identity primary key,
  -- No foreign key: the history must survive anything else being removed.
  actor_id    uuid,
  actor_name  text not null default '',
  entity      text not null,
  entity_id   uuid,
  message     text not null,
  amount      integer,
  created_at  timestamptz not null default now()
);
create index if not exists finance_log_date on public.finance_log (created_at desc);

create or replace function public.finance_log_is_final() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'finance_log_is_final';
end $$;
drop trigger if exists finance_log_no_change on public.finance_log;
create trigger finance_log_no_change before update or delete on public.finance_log
  for each row execute function public.finance_log_is_final();

create or replace function public.finance_note(p_actor uuid, p_entity text, p_id uuid, p_message text, p_amount integer)
returns void language sql set search_path = '' as $$
  insert into public.finance_log (actor_id, actor_name, entity, entity_id, message, amount)
  values (p_actor, coalesce((select name from public.coaches where id = p_actor), ''), p_entity, p_id, p_message, p_amount)
$$;

-- Decisions taken on the other payment tables are part of the history too.
create or replace function public.log_other_payment() returns trigger
language plpgsql set search_path = '' as $$
declare
  who uuid;
  total integer;
  what text;
  now_paid boolean;
  was_paid boolean;
begin
  if tg_table_name = 'consultations' then
    if new.payment_status is not distinct from old.payment_status then return new; end if;
    now_paid := new.payment_status = 'paid';
    was_paid := old.payment_status = 'paid';
    total := new.payment_amount_received;
    what := 'consultation de ' || new.client_name;
  else
    if new.status is not distinct from old.status then return new; end if;
    now_paid := new.status in ('paid', 'approved');
    was_paid := old.status in ('paid', 'approved');
    who := new.decided_by;
    total := new.amount;
    what := case tg_table_name when 'ebook_purchases' then 'e-book' else 'programme en ligne' end || ' (réf. ' || new.reference || ')';
  end if;
  if now_paid then
    perform public.finance_note(who, tg_table_name, new.id, 'Paiement vérifié : ' || what || '.', total);
  elsif was_paid then
    perform public.finance_note(who, tg_table_name, new.id, 'Paiement annulé : ' || what || '.', total);
  elsif (to_jsonb(new) ->> case tg_table_name when 'consultations' then 'payment_status' else 'status' end) = 'rejected' then
    perform public.finance_note(who, tg_table_name, new.id, 'Paiement refusé : ' || what || '.', total);
  end if;
  return new;
end $$;
do $$
declare t text;
begin
  foreach t in array array['consultations', 'ebook_purchases', 'programme_payments'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_finance_log', t);
    execute format('create trigger %I after update on public.%I for each row execute function public.log_other_payment()', t || '_finance_log', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Functions. Every one is called by the server only, after it checked who is
-- signed in. Errors start with "paf:" and are translated by the app.
-- ---------------------------------------------------------------------------

-- Refuses a transaction reference already used anywhere on the site.
create or replace function public.check_reference(p_method text, p_reference text, p_self uuid)
returns void language plpgsql set search_path = '' as $$
declare r text := upper(regexp_replace(coalesce(p_reference, ''), '\s', '', 'g'));
begin
  if r = '' then return; end if;
  -- Two requests with the same reference wait for each other.
  perform pg_advisory_xact_lock(hashtext('paf-reference:' || r));
  if exists (select 1 from public.payments where id is distinct from p_self and method = p_method
             and status in ('submitted', 'paid') and upper(regexp_replace(reference, '\s', '', 'g')) = r)
  or exists (select 1 from public.consultations where id is distinct from p_self and payment_method = p_method
             and payment_status in ('submitted', 'paid', 'insufficient') and upper(regexp_replace(payment_reference, '\s', '', 'g')) = r)
  or exists (select 1 from public.ebook_purchases where id is distinct from p_self and method = p_method
             and status in ('pending', 'approved') and upper(regexp_replace(reference, '\s', '', 'g')) = r)
  or exists (select 1 from public.programme_payments where id is distinct from p_self and method = p_method
             and status in ('submitted', 'paid') and upper(regexp_replace(reference, '\s', '', 'g')) = r)
  then raise exception 'paf:reference_used'; end if;
end $$;

-- Successful referrals counted against the maximum, for one code.
create or replace function public.referral_slots_left(p_owner uuid) returns integer
language sql stable set search_path = '' as $$
  select greatest(0, s.max_referrals - (
    select count(*) from public.referrals r
    where r.status = 'successful' and (s.scope = 'global' or r.referrer_client_id = p_owner)))::integer
  from public.referral_settings s
$$;

-- What the owner of a code gets off each pack.
-- What each successful referral really gives: {referral id: amount}. Oldest
-- first, until the maximum is reached (per code owner, or for all codes).
create or replace function public.referral_grants() returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_object_agg(g.id, greatest(0, least(g.reward, g.max_discount - g.total + g.reward))), '{}'::jsonb)
  from (
    select r.id, r.reward, s.max_discount,
      sum(r.reward) over (
        partition by case when s.scope = 'client' then coalesce(r.referrer_client_id, r.id) end
        order by r.decided_at, r.id) as total
    from public.referrals r cross join public.referral_settings s
    where r.status = 'successful') g
$$;

create or replace function public.referral_discount(p_client uuid) returns integer
language sql stable set search_path = '' as $$
  with g as materialized (select public.referral_grants() as amounts)
  select coalesce(sum((g.amounts ->> r.id::text)::integer), 0)::integer
  from public.referrals r cross join g
  where r.referrer_client_id = p_client and r.status = 'successful'
$$;

-- The client behind a code that can be used now; raises otherwise.
create or replace function public.referral_owner(p_code text) returns uuid
language plpgsql stable set search_path = '' as $$
declare owner uuid;
begin
  if not (select enabled from public.referral_settings) then raise exception 'paf:referral_off'; end if;
  select id into owner from public.clients where referral_code = upper(trim(p_code));
  if owner is null then raise exception 'paf:referral_unknown'; end if;
  if public.referral_slots_left(owner) <= 0 then raise exception 'paf:referral_full'; end if;
  return owner;
end $$;

-- Adds the referral and returns the new client's discount.
create or replace function public.add_referral(p_code text, p_name text, p_phone text, p_price integer, p_registration uuid, p_payment uuid, p_client uuid)
returns integer language plpgsql set search_path = '' as $$
declare
  owner uuid := public.referral_owner(p_code);
  tail text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 9);
  off integer;
begin
  -- For new clients only, and never on one's own code.
  if exists (select 1 from public.clients where id is distinct from p_client
             and length(tail) = 9 and right(regexp_replace(phone, '\D', '', 'g'), 9) = tail)
  then raise exception 'paf:referral_not_new'; end if;
  select new_client_discount into off from public.referral_settings;
  -- A pack is never free: at least 1 FCFA is due.
  if p_price is not null then off := least(off, p_price - 1); end if;
  insert into public.referrals (referrer_client_id, code, referred_name, referred_client_id, registration_id, payment_id, new_client_discount)
  values (owner, upper(trim(p_code)), p_name, p_client, p_registration, p_payment, off);
  return off;
end $$;

-- The referred client's payment was verified: gives the owner the discount,
-- unless the maximum is reached. One at a time, so the maximum always holds.
create or replace function public.settle_referral(p_payment uuid, p_client uuid) returns void
language plpgsql set search_path = '' as $$
declare r public.referrals;
begin
  perform 1 from public.referral_settings for update;
  select * into r from public.referrals where payment_id = p_payment and status = 'pending' for update;
  if not found then return; end if;
  if r.referrer_client_id is not null and public.referral_slots_left(r.referrer_client_id) > 0 then
    update public.referrals set status = 'successful', decided_at = now(), referred_client_id = p_client,
      -- The rate of the pack this person bought; packs à la carte count as Standard.
      reward = (select case p.plan when 'premium' then s.reward_premium when 'gold' then s.reward_gold else s.reward_standard end
                from public.referral_settings s, public.payments p where p.id = p_payment)
    where id = r.id;
  else
    update public.referrals set status = 'over_limit', decided_at = now(), referred_client_id = p_client, reward = 0 where id = r.id;
  end if;
end $$;

-- Archives the current pack and starts a new one.
create or replace function public.open_pack(p_client uuid, p_plan text, p_sessions integer, p_start date, p_expires date)
returns uuid language plpgsql set search_path = '' as $$
declare pack uuid;
begin
  perform 1 from public.clients where id = p_client for update;
  update public.client_packs set status = 'archived', updated_at = now() where client_id = p_client and status = 'active';
  insert into public.client_packs (client_id, total_sessions, start_date, expires_at, status, plan)
  values (p_client, p_sessions, p_start, p_expires, 'active', p_plan) returning id into pack;
  update public.clients set status = 'active', updated_at = now() where id = p_client and status = 'inactive';
  return pack;
end $$;

-- A visitor registers online. `price` is null for Premium (set later).
create or replace function public.create_registration(p jsonb) returns text
language plpgsql set search_path = '' as $$
declare
  reg public.pack_registrations;
  price integer := (p ->> 'price')::integer;
  pay uuid;
  who text := (p ->> 'first_name') || ' ' || (p ->> 'last_name');
begin
  if exists (select 1 from public.clients where lower(email) = lower(p ->> 'email')) then raise exception 'paf:already_client'; end if;
  insert into public.pack_registrations (access_token, plan, first_name, last_name, phone, email, birth_date, goals, status)
  values (p ->> 'token', p ->> 'plan', p ->> 'first_name', p ->> 'last_name', p ->> 'phone', p ->> 'email',
          (p ->> 'birth_date')::date, coalesce(p ->> 'goals', ''), case when price is null then 'quote' else 'open' end)
  returning * into reg;
  if price is not null then
    insert into public.payments (kind, plan, registration_id, payer_name, label, list_price)
    values ('pack_new', reg.plan, reg.id, who, p ->> 'label', price) returning id into pay;
  end if;
  if coalesce(trim(p ->> 'code'), '') <> '' then
    if price is null then
      perform public.add_referral(p ->> 'code', who, reg.phone, null, reg.id, null, null);
    else
      update public.payments set discount = public.add_referral(p ->> 'code', who, reg.phone, price, reg.id, pay, null) where id = pay;
    end if;
  end if;
  return reg.access_token;
end $$;

-- The co-founders set (or change) the price of a Premium registration.
create or replace function public.set_registration_price(p_registration uuid, p_price integer, p_label text, p_actor uuid)
returns void language plpgsql set search_path = '' as $$
declare
  reg public.pack_registrations;
  pay public.payments;
  off integer;
begin
  select * into reg from public.pack_registrations where id = p_registration for update;
  if not found then raise exception 'paf:registration_missing'; end if;
  if reg.plan <> 'premium' or reg.status not in ('quote', 'open') then raise exception 'paf:price_locked'; end if;
  select * into pay from public.payments where registration_id = reg.id for update;
  if found and pay.status not in ('pending', 'rejected') then raise exception 'paf:price_locked'; end if;
  select least(new_client_discount, p_price - 1) into off from public.referrals where registration_id = reg.id and status = 'pending';
  if pay.id is null then
    insert into public.payments (kind, plan, registration_id, payer_name, label, list_price, discount, created_by)
    values ('pack_new', reg.plan, reg.id, reg.first_name || ' ' || reg.last_name, p_label, p_price, coalesce(off, 0), p_actor)
    returning * into pay;
  else
    update public.payments set list_price = p_price, discount = coalesce(off, 0) where id = pay.id;
  end if;
  update public.referrals set payment_id = pay.id where registration_id = reg.id;
  update public.pack_registrations set status = 'open', updated_at = now() where id = reg.id;
  perform public.finance_note(p_actor, 'payments', pay.id, 'Tarif Premium fixé pour ' || reg.first_name || ' ' || reg.last_name || '.', p_price - coalesce(off, 0));
end $$;

-- The client gives the reference of their transfer: never enough to be "paid".
create or replace function public.submit_registration_payment(p_token text, p_method text, p_reference text)
returns uuid language plpgsql set search_path = '' as $$
declare
  reg public.pack_registrations;
  pay public.payments;
begin
  select * into reg from public.pack_registrations where access_token = p_token for update;
  if not found then raise exception 'paf:registration_missing'; end if;
  select * into pay from public.payments where registration_id = reg.id for update;
  -- "converted": an admin put a verified payment back to "to pay".
  if not found or reg.status not in ('open', 'converted') or pay.status not in ('pending', 'submitted', 'rejected') then raise exception 'paf:payment_closed'; end if;
  if p_method not in ('wave', 'orange_money') then raise exception 'paf:payment_closed'; end if;
  perform public.check_reference(p_method, p_reference, pay.id);
  update public.payments set method = p_method, reference = trim(p_reference), status = 'submitted', submitted_at = now(), reject_reason = null where id = pay.id;
  perform public.finance_note(null, 'payments', pay.id, 'Référence envoyée par ' || pay.payer_name || ' : ' || trim(p_reference) || '.', pay.amount);
  return pay.id;
end $$;

-- An admin saw the money: the only way a payment becomes revenue. For an
-- online registration, also creates the client and the 12-session pack.
create or replace function public.confirm_payment(p_payment uuid, p_method text, p_reference text, p_paid_on date, p_coach uuid, p_actor uuid)
returns uuid language plpgsql set search_path = '' as $$
declare
  pay public.payments;
  reg public.pack_registrations;
  client uuid;
  pack uuid;
begin
  select * into pay from public.payments where id = p_payment for update;
  if not found then raise exception 'paf:payment_missing'; end if;
  if pay.status = 'paid' or pay.status = 'cancelled' then raise exception 'paf:payment_decided'; end if;
  perform public.check_reference(p_method, p_reference, pay.id);
  client := pay.client_id;
  pack := pay.pack_id;

  if pay.registration_id is not null then
    select * into reg from public.pack_registrations where id = pay.registration_id for update;
    if reg.status = 'cancelled' then raise exception 'paf:payment_decided'; end if;
    if reg.status <> 'converted' then
      if exists (select 1 from public.clients where lower(email) = lower(reg.email)) then raise exception 'paf:client_exists'; end if;
      if p_coach is null then raise exception 'paf:coach_missing'; end if;
      insert into public.clients (first_name, last_name, phone, email, coach_id, status, notes, birth_date)
      values (reg.first_name, reg.last_name, reg.phone, lower(reg.email), p_coach, 'active', reg.goals, reg.birth_date) returning id into client;
      pack := public.open_pack(client, reg.plan, 12, p_paid_on, null);
      update public.pack_registrations set status = 'converted', client_id = client, updated_at = now() where id = reg.id;
      insert into public.activity_log (type, client_id, coach_id, message)
      values ('client_created', client, p_actor, 'Nouveau client inscrit en ligne : ' || pay.payer_name || '.');
    end if;
  end if;

  update public.payments set status = 'paid', method = p_method, reference = nullif(trim(coalesce(p_reference, '')), ''), paid_on = p_paid_on,
    reject_reason = null, decided_at = now(), decided_by = p_actor, client_id = client, pack_id = pack where id = pay.id;
  perform public.settle_referral(pay.id, client);
  perform public.finance_note(p_actor, 'payments', pay.id, 'Paiement vérifié : ' || pay.payer_name || ', ' || pay.label || '.', pay.amount);
  return client;
end $$;

-- rejected: not found, the client can send another reference.
-- cancelled: will not be paid. undo: marked paid by mistake, back to pending.
create or replace function public.change_payment(p_payment uuid, p_action text, p_reason text, p_actor uuid)
returns void language plpgsql set search_path = '' as $$
declare pay public.payments;
begin
  select * into pay from public.payments where id = p_payment for update;
  if not found then raise exception 'paf:payment_missing'; end if;

  if p_action = 'reject' then
    if pay.status <> 'submitted' then raise exception 'paf:payment_decided'; end if;
    update public.payments set status = 'rejected', reject_reason = nullif(trim(p_reason), ''), decided_at = now(), decided_by = p_actor where id = pay.id;
    perform public.finance_note(p_actor, 'payments', pay.id, 'Paiement refusé : ' || pay.payer_name || ', ' || pay.label || '.', pay.amount);

  elsif p_action = 'undo' then
    if pay.status <> 'paid' then raise exception 'paf:payment_decided'; end if;
    update public.payments set status = 'pending', paid_on = null, decided_at = now(), decided_by = p_actor where id = pay.id;
    update public.referrals set status = 'pending', reward = 0, decided_at = null where payment_id = pay.id and status in ('successful', 'over_limit');
    perform public.finance_note(p_actor, 'payments', pay.id, 'Paiement remis en attente : ' || pay.payer_name || ', ' || pay.label || '.', pay.amount);

  elsif p_action = 'cancel' then
    if pay.status in ('paid', 'cancelled') then raise exception 'paf:payment_decided'; end if;
    update public.payments set status = 'cancelled', reject_reason = nullif(trim(p_reason), ''), decided_at = now(), decided_by = p_actor where id = pay.id;
    update public.pack_registrations set status = 'cancelled', updated_at = now() where id = pay.registration_id and status in ('quote', 'open');
    update public.referrals set status = 'cancelled', decided_at = now() where payment_id = pay.id and status = 'pending';
    perform public.finance_note(p_actor, 'payments', pay.id, 'Paiement annulé : ' || pay.payer_name || ', ' || pay.label || '.', pay.amount);
  else
    raise exception 'paf:payment_decided';
  end if;
end $$;

-- A Premium request without a price has no payment yet.
create or replace function public.cancel_registration(p_registration uuid, p_actor uuid) returns void
language plpgsql set search_path = '' as $$
declare
  reg public.pack_registrations;
  pay uuid;
begin
  select * into reg from public.pack_registrations where id = p_registration for update;
  if not found then raise exception 'paf:registration_missing'; end if;
  if reg.status not in ('quote', 'open') then raise exception 'paf:payment_decided'; end if;
  select id into pay from public.payments where registration_id = reg.id;
  if pay is not null then
    perform public.change_payment(pay, 'cancel', '', p_actor);
  else
    update public.pack_registrations set status = 'cancelled', updated_at = now() where id = reg.id;
    update public.referrals set status = 'cancelled', decided_at = now() where registration_id = reg.id and status = 'pending';
    perform public.finance_note(p_actor, 'pack_registrations', reg.id, 'Demande Premium annulée : ' || reg.first_name || ' ' || reg.last_name || '.', null);
  end if;
end $$;

-- A coach creates a client (p_client null) or renews a pack, with its payment.
create or replace function public.start_pack(p_client uuid, p jsonb, p_actor uuid) returns uuid
language plpgsql set search_path = '' as $$
declare
  client uuid := p_client;
  pack uuid;
  pay uuid;
  who text;
  price integer := (p ->> 'price')::integer;
  off integer := 0;
  paid boolean := coalesce((p ->> 'paid')::boolean, false);
begin
  if client is null then
    insert into public.clients (first_name, last_name, phone, email, coach_id, status, notes, birth_date)
    values (p ->> 'first_name', p ->> 'last_name', p ->> 'phone', p ->> 'email', (p ->> 'coach_id')::uuid, p ->> 'status',
            coalesce(p ->> 'notes', ''), nullif(p ->> 'birth_date', '')::date) returning id into client;
  else
    off := least(public.referral_discount(client), price - 1);
  end if;
  select first_name || ' ' || last_name into who from public.clients where id = client;
  if who is null then raise exception 'paf:client_missing'; end if;

  pack := public.open_pack(client, nullif(p ->> 'plan', ''), (p ->> 'sessions')::integer, (p ->> 'start')::date, nullif(p ->> 'expires', '')::date);
  -- open_pack reactivates the client: a new file keeps the chosen status.
  if p_client is null then update public.clients set status = p ->> 'status' where id = client; end if;

  insert into public.payments (kind, plan, client_id, pack_id, payer_name, label, list_price, discount, created_by)
  values (case when p_client is null then 'pack_new' else 'pack_renewal' end, nullif(p ->> 'plan', ''), client, pack, who, p ->> 'label', price, off, p_actor)
  returning id into pay;
  if p_client is null and coalesce(trim(p ->> 'code'), '') <> '' then
    update public.payments set discount = public.add_referral(p ->> 'code', who, p ->> 'phone', price, null, pay, client) where id = pay;
  end if;
  if paid then
    perform public.confirm_payment(pay, p ->> 'method', p ->> 'reference', (p ->> 'paid_on')::date, null, p_actor);
  else
    perform public.finance_note(p_actor, 'payments', pay, 'À payer : ' || who || ', ' || (p ->> 'label') || '.', price - (select discount from public.payments where id = pay));
  end if;
  return client;
end $$;

-- Money received for another service, entered by an admin.
create or replace function public.add_other_income(p_label text, p_payer text, p_client uuid, p_amount integer, p_method text, p_reference text, p_paid_on date, p_actor uuid)
returns uuid language plpgsql set search_path = '' as $$
declare pay uuid;
begin
  insert into public.payments (kind, client_id, payer_name, label, list_price, created_by)
  values ('other', p_client, p_payer, p_label, p_amount, p_actor) returning id into pay;
  perform public.confirm_payment(pay, p_method, p_reference, p_paid_on, null, p_actor);
  return pay;
end $$;

-- The consultation of a registration: only once the payment is verified, and
-- one appointment at a time. It waits for an admin's approval.
create or replace function public.book_registration(p_token text, p_date date, p_time text, p_professional uuid)
returns uuid language plpgsql set search_path = '' as $$
declare
  reg public.pack_registrations;
  booked uuid;
begin
  select * into reg from public.pack_registrations where access_token = p_token for update;
  if not found then raise exception 'paf:registration_missing'; end if;
  if reg.status <> 'converted' or not exists (select 1 from public.payments where registration_id = reg.id and status = 'paid')
  then raise exception 'paf:not_paid'; end if;
  if exists (select 1 from public.consultations where id = reg.consultation_id and status <> 'cancelled') then raise exception 'paf:already_booked'; end if;
  insert into public.consultations (client_id, client_name, type, date, time, professional_id, status, notes, approval)
  values (reg.client_id, reg.first_name || ' ' || reg.last_name, 'Consultation générale', p_date, p_time, p_professional, 'scheduled',
          'Consultation incluse dans le pack (inscription en ligne).', 'pending') returning id into booked;
  update public.pack_registrations set consultation_id = booked, updated_at = now() where id = reg.id;
  return booked;
end $$;

-- Expenses: saving and deleting always leave a trace.
create or replace function public.save_expense(p_id uuid, p jsonb, p_actor uuid) returns uuid
language plpgsql set search_path = '' as $$
declare
  e public.expenses;
  saved uuid;
begin
  if p_id is null then
    select id into saved from public.expenses where request_id = p ->> 'request_id';
    if saved is not null then return saved; end if;
    insert into public.expenses (label, category_id, amount, spent_on, method, receipt_path, receipt_name, request_id, created_by)
    values (p ->> 'label', (p ->> 'category_id')::uuid, (p ->> 'amount')::integer, (p ->> 'spent_on')::date, p ->> 'method',
            p ->> 'receipt_path', p ->> 'receipt_name', p ->> 'request_id', p_actor) returning id into saved;
    perform public.finance_note(p_actor, 'expenses', saved, 'Dépense ajoutée : ' || (p ->> 'label') || '.', (p ->> 'amount')::integer);
    return saved;
  end if;
  select * into e from public.expenses where id = p_id and deleted_at is null for update;
  if not found then raise exception 'paf:expense_missing'; end if;
  update public.expenses set label = p ->> 'label', category_id = (p ->> 'category_id')::uuid, amount = (p ->> 'amount')::integer,
    spent_on = (p ->> 'spent_on')::date, method = p ->> 'method',
    receipt_path = coalesce(p ->> 'receipt_path', receipt_path), receipt_name = coalesce(p ->> 'receipt_name', receipt_name), updated_at = now()
  where id = p_id;
  perform public.finance_note(p_actor, 'expenses', p_id,
    'Dépense modifiée : ' || (p ->> 'label') || case when e.amount <> (p ->> 'amount')::integer then ' (avant : ' || e.amount || ' FCFA)' else '' end || '.',
    (p ->> 'amount')::integer);
  return p_id;
end $$;

create or replace function public.delete_expense(p_id uuid, p_actor uuid) returns void
language plpgsql set search_path = '' as $$
declare e public.expenses;
begin
  update public.expenses set deleted_at = now() where id = p_id and deleted_at is null returning * into e;
  if e.id is null then raise exception 'paf:expense_missing'; end if;
  perform public.finance_note(p_actor, 'expenses', p_id, 'Dépense supprimée : ' || e.label || '.', e.amount);
end $$;

create or replace function public.save_referral_settings(p jsonb, p_actor uuid) returns void
language plpgsql set search_path = '' as $$
begin
  update public.referral_settings set enabled = (p ->> 'enabled')::boolean, reward_standard = (p ->> 'reward_standard')::integer,
    reward_gold = (p ->> 'reward_gold')::integer, reward_premium = (p ->> 'reward_premium')::integer, max_discount = (p ->> 'max_discount')::integer,
    new_client_discount = (p ->> 'new_client_discount')::integer, max_referrals = (p ->> 'max_referrals')::integer,
    scope = p ->> 'scope', updated_at = now(), updated_by = p_actor;
  perform public.finance_note(p_actor, 'referral_settings', null, 'Règles de parrainage modifiées.', null);
end $$;

-- ---------------------------------------------------------------------------
-- Security: server only, like every other table. The admin policies are the
-- second lock of 20261216150000_security_policies.sql.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['pack_registrations', 'payments', 'referral_settings', 'referrals', 'expense_categories', 'expenses', 'finance_log'] loop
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
      'new_referral_code', 'finance_log_is_final', 'finance_note', 'log_other_payment', 'check_reference', 'referral_slots_left',
      'referral_grants', 'referral_discount', 'referral_owner', 'add_referral', 'settle_referral', 'open_pack', 'create_registration',
      'set_registration_price', 'submit_registration_payment', 'confirm_payment', 'change_payment', 'cancel_registration',
      'start_pack', 'add_other_income', 'book_registration', 'save_expense', 'delete_expense', 'save_referral_settings'])
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

-- The API learns about the new tables and functions right away.
notify pgrst, 'reload schema';
