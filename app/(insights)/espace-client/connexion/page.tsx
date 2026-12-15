import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ClientLoginForm } from "@/components/client-space/ClientLoginForm";
import { RefusedNoticeInner } from "@/components/client-space/RefusedNotice";

/** Shown when a signed-in account was turned away (access not active). */
function RefusedNotice({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={null}>
      <RefusedNoticeInner searchParams={searchParams} message="Votre accès n’est pas actif. Contactez votre coach." />
    </Suspense>
  );
}

export const metadata: Metadata = {
  title: "Espace client",
  description: "Connexion à l’espace client Peak Athletic Force.",
};

const MARK = {
  maskImage: "url(/images/logo/paf-mark.png)",
  WebkitMaskImage: "url(/images/logo/paf-mark.png)",
  maskSize: "contain",
  WebkitMaskSize: "contain",
  maskRepeat: "no-repeat",
  WebkitMaskRepeat: "no-repeat",
} as React.CSSProperties;

export default function ClientLoginPage({ searchParams }: PageProps<"/espace-client/connexion">) {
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
          <p className="text-[0.8rem] font-medium tracking-wide text-white/60">Espace client</p>
          <h1 className="mt-3 text-[2.6rem] leading-[1.05] font-semibold tracking-[-0.02em]">Suivez votre progression</h1>
          <p className="mt-5 text-[0.95rem] leading-relaxed text-white/70">
            Vos séances effectuées, celles qui vous restent et vos prochains rendez-vous avec votre coach.
          </p>
        </div>
        <p className="relative text-xs text-white/45">Vos identifiants sont personnels, ne les partagez pas.</p>
      </section>

      <section className="flex items-center justify-center bg-in-bg px-5 py-16 sm:px-10">
        <div className="w-full max-w-[22rem]">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <span aria-hidden="true" className="block h-7 w-8 bg-in-accent" style={MARK} />
            <span className="text-sm font-semibold">Espace client</span>
          </div>
          <h2 className="text-[1.6rem] font-semibold tracking-[-0.015em]">Connexion</h2>
          <p className="mt-1.5 mb-8 text-sm text-in-muted">Pour les clients du centre : entrez l’e-mail et le mot de passe enregistrés par votre coach.</p>
          <RefusedNotice searchParams={searchParams} />
          <ClientLoginForm />
          <p className="mt-10 text-xs text-in-faint">
            Vous suivez un cours en ligne ?{" "}
            <Link href="/mon-programme/connexion" className="font-medium text-in-muted underline-offset-4 hover:text-in-fg hover:underline">
              Cours en ligne
            </Link>
            {" · "}
            <Link href="/connexion" className="font-medium text-in-muted underline-offset-4 hover:text-in-fg hover:underline">
              Espace coach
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
