import type { Metadata } from "next";
import { Suspense } from "react";
import { EbookList } from "@/components/ebooks/MemberEbookList";
import { PageSkeleton } from "@/components/insights/ui";
import { MemberHeader } from "@/components/programmes/member/MemberHeader";
import { listMemberEbooks } from "@/lib/ebooks/service";
import { requireMember } from "@/lib/programmes/service";

export const metadata: Metadata = { title: "Mes e-books" };

// Private, per-request page.
export const instant = false;

export default function MemberEbooksPage() {
  return (
    <div className="min-h-svh bg-in-bg">
      <MemberHeader />
      <main id="contenu" className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10">
        <Suspense fallback={<PageSkeleton rows={4} />}>
          <Ebooks />
        </Suspense>
      </main>
    </div>
  );
}

async function Ebooks() {
  const member = await requireMember();
  const list = await listMemberEbooks(member);
  return (
    <>
      <h1 className="text-[1.6rem] leading-tight font-semibold tracking-[-0.015em]">Mes e-books</h1>
      <p className="mt-1 text-sm text-in-muted">Vos achats et vos téléchargements.</p>
      <EbookList list={list} />
    </>
  );
}
