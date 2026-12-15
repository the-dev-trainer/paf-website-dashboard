import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EbookCover } from "@/components/ebooks/EbookCover";
import { Arrow } from "@/components/ui/Button";
import { Eyebrow, Title, wrap } from "@/components/univers/ui";
import { EBOOK_PRICE, lines } from "@/lib/ebooks/model";
import { listPublishedEbooks } from "@/lib/ebooks/service";
import { formatPrice, routes } from "@/lib/site";

export const metadata: Metadata = {
  title: "E-books",
  description: `Les e-books Peak Athletic Force : des guides PDF à télécharger, rédigés par nos coachs. ${formatPrice(EBOOK_PRICE)} l’e-book.`,
};

const price = formatPrice(EBOOK_PRICE);

const STEPS = [
  { title: "Choisissez", text: "Parcourez la bibliothèque et ouvrez l’e-book qui correspond à votre objectif." },
  { title: "Payez par Wave", text: `Envoyez ${price} par Wave, puis saisissez la référence de la transaction.` },
  { title: "Validation", text: "Nous vérifions votre paiement à la main, généralement dans la journée." },
  { title: "Téléchargez", text: "Votre PDF s’ouvre dans votre espace : « Télécharger mon E-book », à vie." },
];

export default function EbooksPage() {
  return (
    <>
      <section aria-labelledby="ebooks-title" className="bg-ink pt-32 pb-16 text-white sm:pt-40 sm:pb-20">
        <div className={`${wrap} grid gap-10 lg:grid-cols-12 lg:items-end`}>
          <div className="lg:col-span-7">
            <Eyebrow tone="dark">E-books</Eyebrow>
            <Title
              as="h1"
              id="ebooks-title"
              tone="dark"
              lines="La bibliothèque"
              accent="Peak Athletic Force"
              className="rise mt-6 text-[3rem] sm:text-7xl lg:text-[5.2rem]"
            />
            <p className="rise mt-6 max-w-xl text-[1.05rem] leading-relaxed text-fog">
              Nos méthodes d’entraînement et de nutrition, réunies dans des guides PDF clairs et pratiques. Achetés une fois,
              à vous pour toujours.
            </p>
          </div>
          <dl className="rise grid grid-cols-3 gap-px overflow-hidden rounded-2xl bg-white/10 lg:col-span-5">
            {[
              ["Prix", price],
              ["Format", "PDF"],
              ["Accès", "À vie"],
            ].map(([label, value]) => (
              <div key={label} className="bg-night px-4 py-4 sm:px-5">
                <dt className="text-[0.62rem] font-semibold tracking-[0.24em] text-purple uppercase">{label}</dt>
                <dd className="mt-1.5 text-sm font-semibold text-white sm:text-base">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-label="Catalogue des e-books" className="bg-paper py-16 sm:py-20">
        <div className={wrap}>
          <Suspense fallback={<CatalogueSkeleton />}>
            <Catalogue />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="ebooks-how" className="bg-white py-16 sm:py-20">
        <div className={wrap}>
          <Eyebrow>Comment ça marche</Eyebrow>
          <Title id="ebooks-how" lines="De votre choix" accent="à votre lecture" stacked={false} className="mt-5 text-[2.4rem] sm:text-5xl" />
          <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-line bg-paper p-6">
                <span className="font-condensed text-4xl leading-none text-purple-deep/40">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="font-condensed mt-4 text-2xl text-ink">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-steel">{s.text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-sm text-steel">
            Déjà acheté ?{" "}
            <Link href={routes.memberLogin} className="font-semibold text-purple-deep underline-offset-4 hover:underline">
              Connectez-vous pour télécharger vos e-books
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}

async function Catalogue() {
  const books = await listPublishedEbooks();
  if (!books.length)
    return (
      <div className="rounded-2xl border border-dashed border-line bg-white px-6 py-16 text-center">
        <p className="font-condensed text-3xl text-ink">Nos premiers e-books arrivent bientôt</p>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-steel">
          En attendant, découvrez nos programmes en ligne ou réservez une consultation.
        </p>
        <Link href={routes.programmes} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-purple-deep hover:underline">
          Voir les cours en ligne <Arrow />
        </Link>
      </div>
    );

  return (
    <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
      {books.map((b) => {
        const audience = lines(b.audience).slice(0, 2);
        return (
          <li key={b.id}>
            <Link
              href={routes.ebook(b.slug)}
              className="lift group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition-colors duration-500 hover:border-purple-deep/40"
            >
              <div className="bg-mist px-10 pt-10 pb-8 sm:px-14">
                <EbookCover
                  title={b.title}
                  coverUrl={b.coverUrl}
                  sizes="(min-width: 1280px) 22vw, (min-width: 640px) 35vw, 70vw"
                  className="mx-auto max-w-[15rem] transition-transform duration-700 ease-out-soft group-hover:-translate-y-1.5 group-hover:-rotate-1"
                />
              </div>
              <div className="flex flex-1 flex-col p-6">
                <h2 className="text-xl font-bold tracking-tight text-ink">{b.title}</h2>
                {b.tagline && <p className="mt-1.5 text-sm leading-relaxed text-steel">{b.tagline}</p>}
                {audience.length > 0 && (
                  <div className="mt-4">
                    <p className="text-[0.66rem] font-semibold tracking-[0.24em] text-purple-deep uppercase">Pour qui</p>
                    <ul className="mt-2 space-y-1">
                      {audience.map((a) => (
                        <li key={a} className="flex gap-2 text-sm text-ink">
                          <span aria-hidden="true" className="mt-[0.55rem] h-1 w-1 shrink-0 rounded-full bg-purple-deep" />
                          {a}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="mt-auto flex items-center justify-between gap-4 pt-6">
                  <p className="text-lg font-bold text-ink">{formatPrice(b.price)}</p>
                  <span className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-300 group-hover:bg-purple-deep">
                    Découvrir <Arrow />
                  </span>
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function CatalogueSkeleton() {
  return (
    <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <li key={i} className="h-[34rem] animate-pulse rounded-2xl bg-white" />
      ))}
    </ul>
  );
}
