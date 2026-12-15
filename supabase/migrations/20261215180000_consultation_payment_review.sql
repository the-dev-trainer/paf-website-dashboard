-- Payment review of consultations booked on the website.
--
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again.
--
-- Besides "Paiement reçu", a coach can now answer a declared payment with:
--   rejected      "Paiement non reçu": nothing arrived with that reference
--   insufficient  "Paiement insuffisant": less than the price arrived
-- The client sees it on their booking page and sends a new reference;
-- the payment then goes back to "submitted".
--
-- payment_amount_received: what has arrived so far, in FCFA (set with
-- "insuffisant", so the client is asked for the rest only).

alter table public.consultations
  drop constraint if exists consultations_payment_status_check;

alter table public.consultations
  add constraint consultations_payment_status_check
    check (payment_status in ('none', 'pending', 'submitted', 'paid', 'rejected', 'insufficient'));

alter table public.consultations
  add column if not exists payment_amount_received integer
    check (payment_amount_received is null or payment_amount_received >= 0);
