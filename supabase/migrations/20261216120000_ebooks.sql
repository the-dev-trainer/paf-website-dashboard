-- E-books: a catalogue of PDF books sold one by one (50 000 FCFA), separate
-- from the online programmes (monthly video subscriptions).
--
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again. Run it after 20261215120000_online_programmes.sql:
-- buyers use the same online account (programme_members) as programme
-- members, so they sign in at the same place.
--
-- A buyer pays by Wave (by hand), then enters the transaction reference.
-- A reference is never proof of payment: the purchase stays "pending" until
-- an admin checks the Wave account and approves it in the dashboard. Only
-- then can the buyer download the PDF, through a short-lived link the server
-- creates after checking the purchase.

-- ---------------------------------------------------------------------------
-- Catalogue (managed in PAF Insights > Validation des E-books > Catalogue)
-- ---------------------------------------------------------------------------

create table if not exists public.ebooks (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title        text not null,
  -- One line under the title on the cards.
  tagline      text not null default '',
  description  text not null default '',
  -- "Pour qui ?" and the objectives, one per line.
  audience     text not null default '',
  objectives   text not null default '',
  pages        integer check (pages is null or pages > 0),
  price        integer not null default 50000 check (price > 0),
  cover_path   text,           -- in the public "ebook-covers" bucket
  pdf_path     text,           -- in the private "ebooks" bucket
  pdf_size     bigint,
  -- Shown on the website only when published (and once it has a PDF).
  published    boolean not null default false,
  position     integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint ebooks_published_has_pdf check (not published or pdf_path is not null)
);

-- ---------------------------------------------------------------------------
-- Purchases
--   pending   the buyer sent a Wave reference: to verify (no access)
--   approved  an admin found the full amount: the buyer can download
--   rejected  not received, insufficient or invalid: the buyer can retry
-- ---------------------------------------------------------------------------

create table if not exists public.ebook_purchases (
  id               uuid primary key default gen_random_uuid(),
  ebook_id         uuid not null references public.ebooks (id) on delete restrict,
  member_id        uuid not null references public.programme_members (id) on delete cascade,
  amount           integer not null check (amount > 0),
  method           text not null default 'wave' check (method in ('wave', 'orange_money')),
  reference        text not null,
  status           text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason    text check (reject_reason in ('not_received', 'insufficient', 'invalid')),
  amount_received  integer check (amount_received is null or amount_received >= 0),
  submitted_at     timestamptz not null default now(),
  decided_at       timestamptz,
  decided_by       uuid references public.coaches (id) on delete set null,
  constraint ebook_purchases_rejected_has_reason check (status <> 'rejected' or reject_reason is not null)
);

-- One live purchase per buyer and e-book: a pending or approved one blocks a
-- second; after a rejection the buyer can send a new reference.
create unique index if not exists ebook_purchases_one_live
  on public.ebook_purchases (ebook_id, member_id) where status <> 'rejected';
create index if not exists ebook_purchases_status on public.ebook_purchases (status, submitted_at);
create index if not exists ebook_purchases_member on public.ebook_purchases (member_id);

-- Only the server (secret key) reads and writes these tables.
alter table public.ebooks          enable row level security;
alter table public.ebook_purchases enable row level security;

-- PDFs: private bucket, no policies. Nobody can list or read it directly;
-- the server hands a link valid for one minute to approved buyers only.
insert into storage.buckets (id, name, public, allowed_mime_types)
values ('ebooks', 'ebooks', false, array['application/pdf'])
on conflict (id) do nothing;

-- Covers: shown on the website, so public.
insert into storage.buckets (id, name, public, allowed_mime_types)
values ('ebook-covers', 'ebook-covers', true, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
