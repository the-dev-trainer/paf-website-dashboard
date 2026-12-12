# Photos Peak Athletic Force

Place your photographs in these folders, then reference them in `lib/site.ts`
by setting the `src` field (e.g. `src: "/images/hero/coach-alioune-01.jpg"`).
Placeholders disappear automatically once `src` is set.

| Folder           | Used by                         | Recommended size / ratio          |
| ---------------- | ------------------------------- | --------------------------------- |
| `hero/`          | Hero carousel (`heroSlides`)    | ≥ 2400 × 1500 px, landscape       |
| `consultations/` | Consultation cards + approach   | ≥ 1600 × 1200 px (4:3)            |
| `programmes/`    | Online course cards             | ≥ 1200 × 1500 px (4:5, portrait)  |
| `fondateurs/`    | Founder portraits               | ≥ 1600 × 2000 px (4:5, portrait)  |

JPG or WebP, high quality. Next.js resizes and converts them (AVIF/WebP)
automatically. Use `focus` on hero slides (e.g. `"50% 30%"`) to control
which part of the photo stays visible on narrow screens.
