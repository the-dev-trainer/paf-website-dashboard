import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RefusedNoticeInner } from "@/components/client-space/RefusedNotice";
import { LoginForm } from "@/components/forms/LoginForm";

export const metadata: Metadata = {
  title: "Connexion",
  description: "Connexion à PAF Insights, l’espace privé des coachs de Peak Athletic Force.",
};

const MARK = {
  maskImage: "url(/images/logo/paf-mark.png)",
  WebkitMaskImage: "url(/images/logo/paf-mark.png)",
  maskSize: "contain",
  WebkitMaskSize: "contain",
  maskRepeat: "no-repeat",
  WebkitMaskRepeat: "no-repeat",
} as React.CSSProperties;

export default function LoginPage({ searchParams }: PageProps<"/connexion">) {
  return (
    <main className="grid min-h-svh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {/* Brand panel */}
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
          <p className="text-[0.8rem] font-medium tracking-wide text-white/60">Espace privé des coachs</p>
          <h1 className="mt-3 text-[2.6rem] leading-[1.05] font-semibold tracking-[-0.02em]">PAF Insights</h1>
          <p className="mt-5 text-[0.95rem] leading-relaxed text-white/70">
            Suivi des clients, des packs de séances et des consultations du centre, au même endroit.
          </p>
        </div>
        <p className="relative text-xs text-white/45">Accès réservé. Toute connexion est personnelle.</p>
      </section>

      {/* Form */}
      <section className="flex items-center justify-center bg-in-bg px-5 py-16 sm:px-10">
        <div className="w-full max-w-[22rem]">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <span aria-hidden="true" className="block h-7 w-8 bg-in-accent" style={MARK} />
            <span className="text-sm font-semibold">PAF Insights</span>
          </div>
          <h2 className="text-[1.6rem] font-semibold tracking-[-0.015em]">Connexion</h2>
          <p className="mt-1.5 mb-8 text-sm text-in-muted">Connectez-vous avec vos identifiants de coach.</p>
          <Suspense fallback={<div className="h-72" />}>
            <RefusedNoticeInner searchParams={searchParams} message="Ce compte n’a pas accès à PAF Insights." />
            <LoginForm searchParams={searchParams} />
          </Suspense>
          <p className="mt-10 text-xs text-in-faint">
            Vous êtes client ?{" "}
            <Link href="/espace-client/connexion" className="font-medium text-in-muted underline-offset-4 hover:text-in-fg hover:underline">
              Espace client
            </Link>
            {" · "}
            <Link href="/mon-programme/connexion" className="font-medium text-in-muted underline-offset-4 hover:text-in-fg hover:underline">
              Cours en ligne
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
