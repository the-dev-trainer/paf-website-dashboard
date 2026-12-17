import { Labelled, T } from "@/components/insights/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EbookCover } from "@/components/ebooks/EbookCover";
import { EbookEditor, PurchaseDecision } from "@/components/insights/ebooks/EbookAdmin";
import { IconBook, IconExternal } from "@/components/insights/icons";
import { EmptyState, PageHeader, PageSkeleton, Panel, Pill } from "@/components/insights/ui";
import { requireAdmin } from "@/lib/insights/auth/access";
import { STATUS_LABEL, describePdf, rejectReason } from "@/lib/ebooks/model";
import { getEbooksAdmin, type AdminPurchaseRow } from "@/lib/ebooks/service";
import { formatPrice } from "@/lib/site";

export const metadata: Metadata = { title: "Validation des E-books" };

const when = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Dakar" }).format(
    new Date(iso),
  );

export default function EbooksAdminPage() {
  return (
    <>
      <PageHeader
        title="Validation des E-books"
        description="Achats d’e-books à valider (paiement Wave vérifié à la main) et catalogue. Indépendant des abonnements aux programmes en ligne."
      />
      <Suspense fallback={<PageSkeleton rows={6} />}>
        <Content />
      </Suspense>
    </>
  );
}

const TONE = { pending: "warn", approved: "ok", rejected: "urgent" } as const;

function Buyer({ p }: { p: AdminPurchaseRow }) {
  return (
    <>
      <p className="font-medium">
        {p.member.firstName} {p.member.lastName}
        <span className="font-normal text-in-muted"> · « {p.ebookTitle} »</span>
      </p>
      <p className="mt-0.5 text-in-muted">
        <span className="font-medium text-in-fg tabular-nums">{formatPrice(p.amount)}</span> <T>par Wave · réf.</T>{" "}
        <span className="font-mono text-in-fg select-all">{p.reference}</span>
      </p>
      <p className="mt-0.5 text-xs text-in-faint">
        <T>{p.member.email} · {p.member.phone} · envoyé le {when(p.submittedAt)}</T>
      </p>
    </>
  );
}

async function Content() {
  const admin = await requireAdmin();
  const { pending, decided, ebooks } = await getEbooksAdmin(admin);
  const approved = decided.filter((d) => d.status === "approved");
  const revenue = approved.reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-6">
      <Labelled as="section" label="Chiffres" className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-in-border bg-in-border">
        {[
          ["En attente", String(pending.length), pending.length ? "text-in-warn" : ""],
          ["Achats validés", String(approved.length), ""],
          ["Encaissé", formatPrice(revenue), ""],
        ].map(([label, value, tone]) => (
          <div key={label} className="bg-in-surface px-5 py-4">
            <p className="text-[0.78rem] font-medium text-in-muted"><T>{label}</T></p>
            <p className={`mt-1 text-xl font-semibold tabular-nums ${tone}`}>{value}</p>
          </div>
        ))}
      </Labelled>

      <Panel
        title={
          <span className="flex items-center gap-2">
            <T>Achats à valider</T>
            {pending.length > 0 && <Pill tone="warn">{pending.length}</Pill>}
          </span>
        }
      >
        {pending.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-in-muted"><T>Aucun achat en attente.</T></p>
        ) : (
          <>
            <p className="border-b border-in-border bg-in-subtle/60 px-5 py-2.5 text-xs text-in-muted">
              <T>Une référence Wave n’est pas une preuve de paiement : validez seulement après avoir vu le montant complet arriver sur le compte Wave.</T>
            </p>
            <ul className="divide-y divide-in-border">
              {pending.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                  <div className="min-w-0 text-sm">
                    <Buyer p={p} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Pill tone="warn"><T>{STATUS_LABEL.pending}</T></Pill>
                    <PurchaseDecision
                      id={p.id}
                      member={`${p.member.firstName} ${p.member.lastName}`}
                      title={p.ebookTitle}
                      reference={p.reference}
                      amount={p.amount}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>

      <Panel title="Catalogue" action={<EbookEditor />}>
        {ebooks.length === 0 ? (
          <EmptyState
            icon={<IconBook />}
            title="Aucun e-book pour l’instant"
            text="Ajoutez un e-book avec sa couverture, sa description et son PDF, puis mettez-le en vente."
          />
        ) : (
          <ul className="divide-y divide-in-border">
            {ebooks.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-3">
                <div className="flex min-w-0 items-center gap-4">
                  <EbookCover title={b.title} coverUrl={b.coverUrl} sizes="3rem" className="w-11 shrink-0 rounded-sm" />
                  <div className="min-w-0 text-sm">
                    <p className="truncate font-medium">{b.title}</p>
                    <p className="text-xs text-in-muted">
                      <T>{formatPrice(b.price)} · {b.pdfPath ? describePdf(b) : "PDF manquant"} · {b.sold} vendu{b.sold > 1 ? "s" : ""}</T>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {b.published ? <Pill tone="ok"><T>En vente</T></Pill> : <Pill tone="neutral"><T>Brouillon</T></Pill>}
                  {b.published && (
                    <Link href={`/ebooks/${b.slug}`} target="_blank" className="rounded-md p-1.5 text-in-muted hover:text-in-fg">
                      <IconExternal className="h-4 w-4" />
                      <span className="sr-only"><T>Voir « {b.title} » sur le site</T></span>
                    </Link>
                  )}
                  <EbookEditor
                    ebook={{
                      id: b.id,
                      slug: b.slug,
                      title: b.title,
                      tagline: b.tagline,
                      description: b.description,
                      audience: b.audience,
                      objectives: b.objectives,
                      pages: b.pages,
                      published: b.published,
                      hasPdf: !!b.pdfPath,
                      hasCover: !!b.coverPath,
                      purchases: b.purchases,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {decided.length > 0 && (
        <Panel title="Historique des achats">
          <ul className="divide-y divide-in-border">
            {decided.slice(0, 50).map((p) => {
              const why = rejectReason(p.rejectReason);
              return (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
                  <div className="min-w-0 text-sm">
                    <Buyer p={p} />
                    {p.status === "rejected" && why && (
                      <p className="mt-0.5 text-xs text-in-urgent">
                        <T>{why.label}
                        {p.rejectReason === "insufficient" && p.amountReceived !== null && ` : ${formatPrice(p.amountReceived)} reçus`}</T>
                      </p>
                    )}
                  </div>
                  <span className="flex items-center gap-2 text-xs text-in-faint">
                    {p.decidedAt && when(p.decidedAt)}
                    <Pill tone={TONE[p.status]}><T>{STATUS_LABEL[p.status]}</T></Pill>
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
    </div>
  );
}
