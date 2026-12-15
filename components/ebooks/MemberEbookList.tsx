import Link from "next/link";
import { EbookCover } from "@/components/ebooks/EbookCover";
import { IconChevronRight } from "@/components/insights/icons";
import { Pill } from "@/components/insights/ui";
import type { MemberEbook } from "@/lib/ebooks/service";

/** Where the member stands for one e-book, in one word. */
export function EbookPill({ state }: { state: MemberEbook["state"] }) {
  if (state.approved) return <Pill tone="ok">Disponible</Pill>;
  if (state.pending) return <Pill tone="warn">Paiement en vérification</Pill>;
  if (state.rejected) return <Pill tone="urgent">Paiement refusé</Pill>;
  return <Pill tone="neutral">À payer</Pill>;
}

export function EbookList({ list }: { list: MemberEbook[] }) {
  if (!list.length)
    return (
      <p className="mt-8 rounded-xl border border-dashed border-in-border px-5 py-10 text-center text-sm text-in-muted">
        Vous n’avez pas encore d’e-book.{" "}
        <Link href="/ebooks" className="font-medium text-in-accent-text underline-offset-4 hover:underline">
          Voir les e-books
        </Link>
      </p>
    );
  return (
    <ul className="mt-6 divide-y divide-in-border overflow-hidden rounded-xl border border-in-border bg-in-surface">
      {list.map(({ ebook, state }) => (
        <li key={ebook.id}>
          <Link
            href={`/mon-programme/ebooks/${ebook.slug}`}
            className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-in-subtle"
          >
            <span className="flex min-w-0 items-center gap-4">
              <EbookCover title={ebook.title} coverUrl={ebook.coverUrl} sizes="3rem" className="w-11 shrink-0 rounded-sm" />
              <span className="min-w-0">
                <span className="block truncate font-medium">{ebook.title}</span>
                <span className="block text-xs text-in-muted">
                  {state.approved ? "Télécharger mon E-book" : state.pending ? "Nous vérifions votre paiement" : "Paiement à envoyer"}
                </span>
              </span>
            </span>
            <span className="flex items-center gap-3">
              <EbookPill state={state} />
              <IconChevronRight className="h-4 w-4 text-in-faint" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
