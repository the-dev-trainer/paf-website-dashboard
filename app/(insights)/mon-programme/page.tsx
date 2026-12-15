import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { IconChevronRight } from "@/components/insights/icons";
import { PageSkeleton } from "@/components/insights/ui";
import { AccessPill } from "@/components/programmes/member/AccessPill";
import { MemberHeader } from "@/components/programmes/member/MemberHeader";
import { PROGRAMME_MONTHS, formatLongDate } from "@/lib/programmes/model";
import { EbookList } from "@/components/ebooks/MemberEbookList";
import { listMemberEbooks } from "@/lib/ebooks/service";
import { listMemberProgrammes, requireMember } from "@/lib/programmes/service";

export const metadata: Metadata = { title: "Mon espace" };

// Private, per-request page.
export const instant = false;

export default function MemberHome() {
  return (
    <div className="min-h-svh bg-in-bg">
      <MemberHeader />
      <main id="contenu" className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10">
        <Suspense fallback={<PageSkeleton rows={4} />}>
          <Programmes />
        </Suspense>
      </main>
    </div>
  );
}

async function Programmes() {
  const member = await requireMember();
  const [list, ebooks] = await Promise.all([listMemberProgrammes(member), listMemberEbooks(member)]);
  // Only one programme and no e-book: straight to it. Only e-books: to them.
  if (list.length === 1 && !ebooks.length) redirect(`/mon-programme/${list[0].enrollment.programmeSlug}`);
  if (!list.length && ebooks.length) redirect("/mon-programme/ebooks");

  return (
    <>
      <h1 className="text-[1.6rem] leading-tight font-semibold tracking-[-0.015em]">Bonjour {member.firstName}</h1>
      <h2 className="mt-6 text-sm font-semibold">Mes programmes en ligne</h2>
      {list.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-in-border px-5 py-10 text-center text-sm text-in-muted">
          Vous ne suivez encore aucun programme.{" "}
          <Link href="/#programmes" className="font-medium text-in-accent-text underline-offset-4 hover:underline">
            Choisir un programme
          </Link>
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-in-border overflow-hidden rounded-xl border border-in-border bg-in-surface">
          {list.map(({ enrollment, title, access }) => (
            <li key={enrollment.id}>
              <Link
                href={`/mon-programme/${enrollment.programmeSlug}`}
                className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-in-subtle"
              >
                <span>
                  <span className="block font-medium">{title}</span>
                  <span className="block text-xs text-in-muted">
                    {access.unlockedMonths
                      ? `Mois ${access.unlockedMonths} sur ${PROGRAMME_MONTHS}`
                      : "Premier mois à payer"}
                    {access.active && access.accessUntil && ` · accès jusqu’au ${formatLongDate(access.accessUntil)}`}
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  <AccessPill access={access} />
                  <IconChevronRight className="h-4 w-4 text-in-faint" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <h2 className="mt-10 text-sm font-semibold">Mes e-books</h2>
      <EbookList list={ebooks} />
    </>
  );
}
