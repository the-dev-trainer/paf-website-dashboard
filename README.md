# Peak Athletic Force — site officiel

Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · TypeScript. No other dependencies.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

## Where things live

| Path | Purpose |
| --- | --- |
| `lib/site.ts` | **All content**: nav, hero slides, consultations, programmes, values, founders, contact & social placeholders |
| `app/page.tsx` | Homepage (assembles the sections) |
| `components/home/` | Homepage sections + `HeroCarousel` |
| `components/layout/` | `Navbar`, `Footer` (`#contact`), `ComingSoon` |
| `components/ui/` | `ImageSlot`, `Button`, `SectionHeading`, `Logo`, `RevealObserver` |
| `app/consultations/[slug]`, `app/cours-en-ligne/[slug]` | Future detail pages (currently "en préparation") |
| `app/globals.css` | Design tokens (colors, fonts) and animations |
| `public/images/` | Your photos — see `public/images/README.md` |

## Adding photos

Drop the file in `public/images/<folder>/` and set its `src` in `lib/site.ts`.
The placeholder disappears automatically.

## Placeholders to confirm

Search the project for `[` … `à confirmer]`: third consultation title, founder roles and bios,
contact details, social links, domain (`site.url`), quote attribution.

## PAF Insights and the client space (Supabase)

Coaches use `/connexion` → `/insights`. Clients use `/espace-client/connexion` → `/espace-client`.
Auth and data live in Supabase. Tables have Row Level Security on with no policies: only the
Next.js server (secret key) reads or writes them, after checking who is signed in
(`lib/insights/auth/dal.ts`).

### One-time setup

1. **Keys.** Copy `.env.example` to `.env.local` and fill in the URL, publishable key and secret key
   (Supabase: Project Settings > API Keys).
2. **Database.** Supabase: SQL Editor > New query, paste
   `supabase/migrations/20261213120000_paf_insights.sql`, Run. This creates the tables, the rules
   (2 client cancellations per pack, pack capacity) and the two coaches.
3. **Coach accounts.** Supabase: Authentication > Users > Add user > Create new user, with
   "Auto Confirm User" ticked. One user per coach (e-mail + password).
4. **Link the coaches.** SQL Editor, with the e-mails from step 3:
   ```sql
   update public.coaches set email = 'alioune@example.com' where name = 'Coach Alioune';
   update public.coaches set email = 'aroua@example.com'   where name = 'Coach Aroua';
   ```
   The first sign in links each Supabase user to its coach.
5. **Turn off public sign ups.** Authentication > Sign In / Providers > uncheck
   "Allow new users to sign up". Accounts are only created by you (coaches) or by a coach
   (clients, from the client's page).

### Client accounts

On a client's page, panel **Espace client**: "Créer le compte" registers the client's e-mail
with a password you choose, then "Activer l'accès" lets them sign in. Deactivating blocks
them on their next page load.
