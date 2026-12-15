import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, use } from "react";
import { RefusedNoticeInner } from "@/components/client-space/RefusedNotice";
import { MemberLoginForm } from "@/components/programmes/member/MemberLoginForm";
import { MARK } from "@/components/programmes/member/mark";

export const metadata: Metadata = {
  title: "Cours en ligne & e-books",
  description: "Connexion aux programmes en ligne et aux e-books Peak Athletic Force.",
};

export default function MemberLoginPage({ searchParams }: PageProps<"/mon-programme/connexion">) {
  return (
    <main className="grid min-h-svh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-[#2b1d5c] p-12 text-white lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -bottom-24 h-[30rem] w-[36rem] bg-white/[0.05]"
          style={MARK}
        />
        <Link href="/" className="relative inline-flex items-center gap-3 text-sm font-medium text-white/80 hover:text-white">
          <span aria-hidden="true" className="block h-7 w-8 bg-current" style={MARK} />
          Peak Athletic Force
        </Link>
        <div className="relative max-w-md">
          <p className="text-[0.8rem] font-medium tracking-wide text-white/60">Cours en ligne</p>
          <h1 className="mt-3 text-[2.6rem] leading-[1.05] font-semibold tracking-[-0.02em]">Vos vidéos, mois après mois</h1>
          <p className="mt-5 text-[0.95rem] leading-relaxed text-white/70">
            Retrouvez les séances de votre programme, vos e-books et vos paiements.
          </p>
        </div>
        <p className="relative text-xs text-white/45">Votre accès est personnel, ne partagez pas vos identifiants.</p>
      </section>

      <section className="flex items-center justify-center bg-in-bg px-5 py-16 sm:px-10">
        <div className="w-full max-w-[22rem]">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <span aria-hidden="true" className="block h-7 w-8 bg-in-accent" style={MARK} />
            <span className="text-sm font-semibold">Cours en ligne</span>
          </div>
          <h2 className="text-[1.6rem] font-semibold tracking-[-0.015em]">Connexion</h2>
          <p className="mt-1.5 mb-8 text-sm text-in-muted">
            Cours en ligne et e-books : l’e-mail et le mot de passe choisis à votre inscription.
          </p>
          <Suspense fallback={<div className="h-72" />}>
            <RefusedNoticeInner
              searchParams={searchParams}
              message="Ce compte n’est pas un compte de cours en ligne ou d’e-books. Créez-le depuis la page d’un programme ou d’un e-book."
            />
            <Form searchParams={searchParams} />
          </Suspense>
          <p className="mt-10 text-xs text-in-faint">
            Pas encore inscrit ?{" "}
            <Link href="/#programmes" className="font-medium text-in-muted underline-offset-4 hover:text-in-fg hover:underline">
              Voir les programmes
            </Link>
            {" · "}
            <Link href="/ebooks" className="font-medium text-in-muted underline-offset-4 hover:text-in-fg hover:underline">
              E-books
            </Link>
            {" · "}
            <Link href="/espace-client/connexion" className="font-medium text-in-muted underline-offset-4 hover:text-in-fg hover:underline">
              Client du centre
            </Link>
            {" · "}
            <Link href="/" className="font-medium text-in-muted underline-offset-4 hover:text-in-fg hover:underline">
              Retour au site
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

function Form({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = use(searchParams);
  return (
    <MemberLoginForm
      programme={typeof params.programme === "string" ? params.programme : undefined}
      ebook={typeof params.ebook === "string" ? params.ebook : undefined}
    />
  );
}
