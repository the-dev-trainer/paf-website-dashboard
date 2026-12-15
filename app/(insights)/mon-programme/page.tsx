import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { IconChevronRight } from "@/components/insights/icons";
import { PageSkeleton } from "@/components/insights/ui";
import { AccessPill } from "@/components/programmes/member/AccessPill";
import { MemberHeader } from "@/components/programmes/member/MemberHeader";
import { PROGRAMME_MONTHS, formatLongDate } from "@/lib/programmes/model";
import { listMemberProgrammes, requireMember } from "@/lib/programmes/service";

export const metadata: Metadata = { title: "Mon programme" };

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
  const list = await listMemberProgrammes(member);
  // One programme: straight to it.
  if (list.length === 1) redirect(`/mon-programme/${list[0].enrollment.programmeSlug}`);

  return (
    <>
      <h1 className="text-[1.6rem] leading-tight font-semibold tracking-[-0.015em]">Bonjour {member.firstName}</h1>
      <p className="mt-1 text-sm text-in-muted">Vos programmes en ligne.</p>
      {list.length === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed border-in-border px-5 py-10 text-center text-sm text-in-muted">
          Vous ne suivez encore aucun programme.{" "}
          <Link href="/#programmes" className="font-medium text-in-accent-text underline-offset-4 hover:underline">
            Choisir un programme
          </Link>
        </p>
      ) : (
        <ul className="mt-8 divide-y divide-in-border overflow-hidden rounded-xl border border-in-border bg-in-surface">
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
    </>
  );
}
