import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AutoRefresh } from "@/components/consultations/PaymentClient";
import { EbookCover } from "@/components/ebooks/EbookCover";
import { IconAlert, IconArrowLeft, IconCheck, IconDownload } from "@/components/insights/icons";
import { PageSkeleton, Panel, Pill } from "@/components/insights/ui";
import { MemberHeader } from "@/components/programmes/member/MemberHeader";
import { MemberPayment } from "@/components/programmes/member/MemberPayment";
import { STATUS_LABEL, describePdf, rejectReason, type EbookPurchase } from "@/lib/ebooks/model";
import { getMemberEbook, type MemberEbook } from "@/lib/ebooks/service";
import { formatLongDate } from "@/lib/programmes/model";
import { requireMember } from "@/lib/programmes/service";
import { formatPrice } from "@/lib/site";

export const metadata: Metadata = { title: "Mon e-book" };

// Private, per-request page.
export const instant = false;

export default function MemberEbookPage({ params }: PageProps<"/mon-programme/ebooks/[slug]">) {
  return (
    <div className="min-h-svh bg-in-bg">
      <MemberHeader />
      <main id="contenu" className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10">
        <Suspense fallback={<PageSkeleton rows={5} />}>
          <Ebook params={params} />
        </Suspense>
      </main>
    </div>
  );
}

const TONE = { pending: "warn", approved: "ok", rejected: "urgent" } as const;

async function Ebook({ params }: Pick<PageProps<"/mon-programme/ebooks/[slug]">, "params">) {
  const { slug } = await params;
  const member = await requireMember();
  const data = await getMemberEbook(member, slug);
  if (!data) notFound();
  const { ebook, purchases } = data;

  return (
    <div className="space-y-6">
      <Link href="/mon-programme/ebooks" className="inline-flex items-center gap-1.5 text-sm text-in-muted hover:text-in-fg">
        <IconArrowLeft className="h-4 w-4" /> Mes e-books
      </Link>

      <div className="grid gap-6 md:grid-cols-[12rem_minmax(0,1fr)] md:items-start">
        <EbookCover title={ebook.title} coverUrl={ebook.coverUrl} sizes="12rem" className="w-36 md:w-48" />
        <div className="space-y-6">
          <div>
            <p className="text-sm text-in-muted">E-book · {describePdf(ebook)}</p>
            <h1 className="mt-0.5 text-[1.6rem] leading-tight font-semibold tracking-[-0.015em]">{ebook.title}</h1>
            {ebook.tagline && <p className="mt-1 text-sm text-in-muted">{ebook.tagline}</p>}
          </div>
          <Status data={data} slug={slug} />
        </div>
      </div>

      {purchases.length > 0 && (
        <Panel title="Mes paiements">
          <ul className="divide-y divide-in-border">
            {[...purchases].reverse().map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <span>
                  <span className="font-medium tabular-nums">{formatPrice(p.amount)}</span>
                  <span className="text-in-muted">
                    {" "}
                    par Wave · réf. {p.reference} · le {formatLongDate(p.submittedAt)}
                  </span>
                </span>
                <Pill tone={TONE[p.status]}>{STATUS_LABEL[p.status]}</Pill>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

function Status({ data, slug }: { data: MemberEbook; slug: string }) {
  const { ebook, state } = data;
  const price = formatPrice(ebook.price);

  if (state.approved)
    return (
      <div className="rounded-xl border border-in-border bg-in-surface p-5">
        <p className="flex items-center gap-2 font-medium text-in-ok">
          <IconCheck className="h-5 w-5" /> Paiement validé
        </p>
        <p className="mt-1 text-sm text-in-muted">
          Votre e-book est à vous{state.approved.decidedAt ? ` depuis le ${formatLongDate(state.approved.decidedAt)}` : ""}. Vous pouvez le
          télécharger à tout moment.
        </p>
        {/* A real link, not prefetched: each click asks the server for a fresh one-minute download link. */}
        <a
          href={`/mon-programme/ebooks/${slug}/telecharger`}
          className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-in-accent px-5 text-sm font-semibold text-in-accent-fg transition-opacity hover:opacity-90"
        >
          <IconDownload className="h-4 w-4" />
          Télécharger mon E-book
        </a>
      </div>
    );

  if (state.pending)
    return (
      <div className="rounded-xl border border-in-border bg-in-surface p-5">
        <AutoRefresh seconds={30} />
        <p className="font-medium">Paiement en cours de vérification</p>
        <p className="mt-1 text-sm text-in-muted">
          Nous avons bien reçu votre référence Wave <span className="font-medium text-in-fg">{state.pending.reference}</span>. Notre équipe vérifie
          le paiement de {price} sur notre compte Wave. Dès qu’il est validé, le bouton « Télécharger mon E-book » apparaît ici et vous recevez un
          e-mail.
        </p>
      </div>
    );

  return (
    <div className="rounded-xl border border-in-border bg-in-surface p-5">
      {state.rejected && <Rejected p={state.rejected} />}
      <p className="font-medium">{state.rejected ? "Envoyer une nouvelle référence" : `Payer ${price} par Wave`}</p>
      <p className="mt-1 mb-5 text-sm text-in-muted">
        Envoyez {price} par Wave, puis saisissez la référence de la transaction. L’e-book sera disponible dès que notre équipe aura vérifié le
        paiement.
      </p>
      <MemberPayment slug={slug} price={price} ebook />
    </div>
  );
}

function Rejected({ p }: { p: EbookPurchase }) {
  const why = rejectReason(p.rejectReason);
  return (
    <div role="status" className="mb-5 flex gap-3 rounded-lg bg-in-urgent-soft px-4 py-3 text-sm text-in-urgent">
      <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <p className="font-medium">Paiement refusé{why ? ` : ${why.label.toLowerCase()}` : ""}</p>
        <p className="mt-0.5">
          {why?.buyer}
          {p.rejectReason === "insufficient" && p.amountReceived !== null && ` Nous avons reçu ${formatPrice(p.amountReceived)} sur ${formatPrice(p.amount)}.`}{" "}
          (réf. {p.reference})
        </p>
      </div>
    </div>
  );
}
