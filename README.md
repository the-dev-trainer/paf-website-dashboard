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
