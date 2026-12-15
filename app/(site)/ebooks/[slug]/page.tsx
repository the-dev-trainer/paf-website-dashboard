import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EbookCover } from "@/components/ebooks/EbookCover";
import { Button } from "@/components/ui/Button";
import { Eyebrow, Title, wrap } from "@/components/univers/ui";
import { describePdf, lines } from "@/lib/ebooks/model";
import { getPublishedEbook } from "@/lib/ebooks/service";
import { formatPrice, routes } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/ebooks/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const book = await getPublishedEbook(slug).catch(() => null);
  return book ? { title: `E-book : ${book.title}`, description: book.tagline || book.description.slice(0, 160) } : {};
}

// The catalogue is managed in the dashboard: each page is rendered on request.
export const instant = false;

export default function EbookPage({ params }: PageProps<"/ebooks/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-svh bg-ink" />}>
      <EbookContent params={params} />
    </Suspense>
  );
}

const Check = () => (
  <span aria-hidden="true" className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-violet-soft text-purple-deep">
    <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3">
      <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>
);

async function EbookContent({ params }: Pick<PageProps<"/ebooks/[slug]">, "params">) {
  const { slug } = await params;
  const book = await getPublishedEbook(slug);
  if (!book) notFound();
  const buy = `${routes.ebook(book.slug)}/achat`;
  const audience = lines(book.audience);
  const objectives = lines(book.objectives);
  const paragraphs = book.description.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

  return (
    <>
      <section aria-labelledby="ebook-title" className="bg-ink pt-32 pb-16 text-white sm:pt-36 lg:pb-24">
        <div className={`${wrap} grid gap-12 lg:grid-cols-12 lg:items-center`}>
          <div className="lg:col-span-7">
            <Link href={routes.ebooks} className="label inline-flex items-center gap-2 text-purple transition-colors hover:text-white">
              <span aria-hidden="true">←</span> Tous les e-books
            </Link>
            <Title as="h1" id="ebook-title" tone="dark" lines={book.title} stacked={false} className="rise mt-6 text-[2.8rem] sm:text-6xl lg:text-[4.4rem]" />
            {book.tagline && <p className="rise mt-5 max-w-xl text-[1.05rem] leading-relaxed text-fog">{book.tagline}</p>}

            <dl className="rise mt-10 grid max-w-xl grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/10">
              {[
                ["Prix", formatPrice(book.price)],
                ["Format", describePdf(book)],
                ["Paiement", "Wave, une seule fois"],
                ["Accès", "Téléchargement à vie"],
              ].map(([label, value]) => (
                <div key={label} className="bg-night px-5 py-4">
                  <dt className="text-[0.66rem] font-semibold tracking-[0.24em] text-purple uppercase">{label}</dt>
                  <dd className={`mt-1.5 text-white ${label === "Prix" ? "text-2xl font-bold" : "text-sm font-medium"}`}>{value}</dd>
                </div>
              ))}
            </dl>

            <div className="rise mt-10 flex flex-col gap-3 sm:flex-row">
              <Button href={buy}>Acheter cet e-book</Button>
              <Button href="#ebook-details" variant="outline-light">
                En savoir plus
              </Button>
            </div>
          </div>
          <div className="lg:col-span-4 lg:col-start-9">
            <EbookCover title={book.title} coverUrl={book.coverUrl} priority sizes="(min-width: 1024px) 28vw, 80vw" className="settle mx-auto max-w-sm" />
          </div>
        </div>
      </section>

      <section id="ebook-details" aria-labelledby="ebook-about" className="scroll-mt-16 bg-white py-20 sm:py-24">
        <div className={`${wrap} grid gap-14 lg:grid-cols-12 lg:gap-10`}>
          <div className="lg:col-span-6">
            <Eyebrow>L’e-book</Eyebrow>
            <Title id="ebook-about" lines="Ce que" accent="vous allez lire" stacked={false} className="mt-5 text-[2.4rem] sm:text-5xl" />
            <div className="mt-8 space-y-4 text-base leading-relaxed text-steel">
              {paragraphs.length ? paragraphs.map((p) => <p key={p}>{p}</p>) : <p>{book.tagline}</p>}
            </div>
            {objectives.length > 0 && (
              <>
                <h2 className="font-condensed mt-12 text-2xl text-ink sm:text-3xl">Les objectifs</h2>
                <ol className="mt-5 grid gap-3">
                  {objectives.map((o, i) => (
                    <li key={o} className="flex gap-5 rounded-2xl border border-line bg-paper p-5">
                      <span className="font-condensed text-3xl leading-none text-purple-deep/40">{String(i + 1).padStart(2, "0")}</span>
                      <span className="text-base leading-relaxed text-ink">{o}</span>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </div>

          <div className="lg:col-span-5 lg:col-start-8">
            {audience.length > 0 && (
              <div className="rounded-2xl bg-paper p-6 sm:p-8">
                <Eyebrow>Pour qui</Eyebrow>
                <p className="font-condensed mt-4 text-2xl text-ink sm:text-3xl">Cet e-book est fait pour vous si…</p>
                <ul className="mt-6 space-y-3">
                  {audience.map((a) => (
                    <li key={a} className="flex gap-3 text-base leading-relaxed text-steel">
                      <Check />
                      {a}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-6 rounded-2xl bg-ink p-6 text-white sm:p-8">
              <p className="text-[0.66rem] font-semibold tracking-[0.24em] text-purple uppercase">Votre e-book</p>
              <p className="mt-2 text-3xl font-bold">{formatPrice(book.price)}</p>
              <ul className="mt-5 space-y-2 text-sm text-fog">
                <li>Paiement unique par Wave</li>
                <li>Paiement vérifié par notre équipe avant l’accès</li>
                <li>PDF à télécharger depuis votre espace, à vie</li>
              </ul>
              <Button href={buy} className="mt-7 w-full">
                Acheter cet e-book
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
