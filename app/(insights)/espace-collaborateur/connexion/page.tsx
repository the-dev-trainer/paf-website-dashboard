import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { collaboratorSignIn } from "@/app/(insights)/espace-collaborateur/actions";
import { ClientLoginForm } from "@/components/client-space/ClientLoginForm";
import { RefusedNoticeInner } from "@/components/client-space/RefusedNotice";
import { MARK } from "@/components/programmes/member/mark";
import { routes } from "@/lib/site";

export const metadata: Metadata = {
  title: "Espace collaborateur",
  description: "Connexion des collaborateurs Peak Athletic Force.",
};

const link = "font-medium text-in-muted underline-offset-4 hover:text-in-fg hover:underline";

export default function CollaboratorLoginPage({ searchParams }: PageProps<"/espace-collaborateur/connexion">) {
  return (
    <main className="grid min-h-svh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-[#2b1d5c] p-12 text-white lg:flex">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -bottom-24 h-[30rem] w-[36rem] bg-white/[0.05]" style={MARK} />
        <Link href="/" className="relative inline-flex items-center gap-3 text-sm font-medium text-white/80 hover:text-white">
          <span aria-hidden="true" className="block h-7 w-8 bg-current" style={MARK} />
          Peak Athletic Force
        </Link>
        <div className="relative max-w-md">
          <p className="text-[0.8rem] font-medium tracking-wide text-white/60">Espace collaborateur</p>
          <h1 className="mt-3 text-[2.6rem] leading-[1.05] font-semibold tracking-[-0.02em]">Suivez vos clients et vos gains</h1>
          <p className="mt-5 text-[0.95rem] leading-relaxed text-white/70">Votre code promo, les personnes inscrites grâce à vous et vos commissions.</p>
        </div>
        <p className="relative text-xs text-white/45">Vos identifiants sont personnels, ne les partagez pas.</p>
      </section>

      <section className="flex items-center justify-center bg-in-bg px-5 py-16 sm:px-10">
        <div className="w-full max-w-[22rem]">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <span aria-hidden="true" className="block h-7 w-8 bg-in-accent" style={MARK} />
            <span className="text-sm font-semibold">Espace collaborateur</span>
          </div>
          <h2 className="text-[1.6rem] font-semibold tracking-[-0.015em]">Connexion</h2>
          <p className="mt-1.5 mb-8 text-sm text-in-muted">L’e-mail et le mot de passe choisis à votre inscription.</p>
          <Suspense fallback={null}>
            <RefusedNoticeInner searchParams={searchParams} message="Ce compte n’est pas un compte collaborateur." />
          </Suspense>
          <ClientLoginForm signIn={collaboratorSignIn} hint="Mot de passe oublié ? Contactez-nous sur WhatsApp." />
          <p className="mt-10 text-xs text-in-faint">
            Pas encore collaborateur ?{" "}
            <Link href={routes.collaborator} className={link}>
              S’inscrire
            </Link>
            {" · "}
            <Link href={routes.clientLogin} className={link}>
              Espace client
            </Link>
            {" · "}
            <Link href="/" className={link}>
              Retour au site
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
