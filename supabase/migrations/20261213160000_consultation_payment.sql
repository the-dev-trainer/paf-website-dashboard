  -- Payment of consultations booked on the website (Wave / Orange Money).
  --
  -- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
  --
  -- The client pays the PAF number by hand, then enters the transaction
  -- reference on their booking page. A coach checks the phone and marks the
  -- payment as received in the dashboard.
  --
  --   none       consultation planned by a coach (no online payment)
  --   pending    booked online, payment not declared yet
  --   submitted  the client entered a transaction reference: to verify
  --   paid       a coach confirmed the payment

  alter table public.consultations
    add column if not exists payment_status text not null default 'none'
      check (payment_status in ('none', 'pending', 'submitted', 'paid')),
    add column if not exists payment_method text
      check (payment_method in ('wave', 'orange_money')),
    add column if not exists payment_reference text,
    add column if not exists paid_at timestamptz,
    -- Secret in the client's booking link (/consultations/reservation/<token>).
    add column if not exists access_token text unique;
