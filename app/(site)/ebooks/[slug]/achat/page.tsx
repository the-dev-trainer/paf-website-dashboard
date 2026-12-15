import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { EbookCover } from "@/components/ebooks/EbookCover";
import { SignUpForm } from "@/components/programmes/SignUpForm";
import { wrap } from "@/components/univers/ui";
import { describePdf } from "@/lib/ebooks/model";
import { getPublishedEbook } from "@/lib/ebooks/service";
import { currentMember } from "@/lib/programmes/service";
import { formatPrice, routes } from "@/lib/site";

export const metadata: Metadata = { title: "Acheter un e-book", robots: { index: false, follow: true } };

// Depends on who is signed in.
export const instant = false;

export default function BuyEbookPage({ params }: PageProps<"/ebooks/[slug]/achat">) {
  return (
    <section className="min-h-svh bg-paper pt-28 pb-20 sm:pt-32">
      <div className={wrap}>
        <Suspense fallback={<div className="h-[40rem] animate-pulse rounded-2xl bg-white" />}>
          <Buy params={params} />
        </Suspense>
      </div>
    </section>
  );
}

async function Buy({ params }: Pick<PageProps<"/ebooks/[slug]/achat">, "params">) {
  const { slug } = await params;
  const book = await getPublishedEbook(slug);
  if (!book) notFound();
  // Already signed in: straight to the payment, in their space.
  if (await currentMember()) redirect(`/mon-programme/ebooks/${slug}`);
  const price = formatPrice(book.price);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
      <aside className="rounded-2xl bg-ink p-6 text-white sm:p-8">
        <Link href={routes.ebook(slug)} className="label inline-flex items-center gap-2 text-purple hover:text-white">
          <span aria-hidden="true">←</span> L’e-book
        </Link>
        <div className="mt-6 flex gap-5">
          <EbookCover title={book.title} coverUrl={book.coverUrl} sizes="7rem" className="w-24 shrink-0 sm:w-28" />
          <div>
            <p className="text-[0.66rem] font-semibold tracking-[0.24em] text-purple uppercase">E-book</p>
            <h1 className="font-condensed mt-2 text-3xl leading-[0.98] sm:text-4xl">{book.title}</h1>
            <p className="mt-3 text-2xl font-bold">{price}</p>
            <p className="mt-1 text-xs text-fog">{describePdf(book)}</p>
          </div>
        </div>
        <h2 className="mt-10 text-[0.66rem] font-semibold tracking-[0.24em] text-purple uppercase">Comment ça marche</h2>
        <ol className="mt-4 space-y-3 text-sm text-fog">
          {[
            "Créez votre compte en une minute.",
            `Envoyez ${price} par Wave et saisissez la référence de la transaction.`,
            "Nous vérifions votre paiement à la main : la référence seule ne suffit pas.",
            "Une fois le paiement validé, « Télécharger mon E-book » apparaît dans votre espace.",
          ].map((step, i) => (
            <li key={step} className="flex gap-3">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/10 text-[0.7rem] font-bold text-white">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </aside>

      <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
        <p className="label text-purple-deep">Étape 1 sur 2</p>
        <h2 className="mt-3 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Créez votre compte</h2>
        <p className="mt-3 mb-8 text-base leading-relaxed text-steel">
          Vous vous connecterez avec cet e-mail et ce mot de passe pour télécharger votre e-book.{" "}
          <Link href={`/mon-programme/connexion?ebook=${slug}`} className="font-semibold text-purple-deep underline-offset-4 hover:underline">
            Déjà un compte ? Connectez-vous
          </Link>
        </p>
        <SignUpForm slug={slug} ebook />
      </div>
    </div>
  );
}
