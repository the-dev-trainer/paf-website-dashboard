-- Rate limiting for sign-in and public forms (lib/security/rate-limit.ts).
--
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Until it is run, the site works without limits (a warning is logged).
--
-- One row per attempt. `key` is a SHA-256 hash of the IP address or e-mail:
-- nothing readable is stored. Rows older than a day are deleted by the app.

create table if not exists public.rate_limit_hits (
  id          bigint generated always as identity primary key,
  bucket      text not null,
  key         text not null,
  created_at  timestamptz not null default now()
);
create index if not exists rate_limit_hits_lookup on public.rate_limit_hits (bucket, key, created_at);

-- Server only, like every other table.
alter table public.rate_limit_hits enable row level security;
revoke all on public.rate_limit_hits from anon, authenticated;
