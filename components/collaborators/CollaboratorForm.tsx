"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { collaboratorSignUpAction, type CollaboratorFormState } from "@/app/(site)/inscription/collaborateur/actions";
import { Field } from "@/components/inscription/RegistrationForm";
import { Turnstile } from "@/components/security/Turnstile";
import { submitKeeping } from "@/components/submitKeeping";
import { routes } from "@/lib/site";

/** The button only appears once the commitment is ticked; the server checks it again. */
export function CollaboratorForm() {
  const [state, action, pending] = useActionState<CollaboratorFormState, FormData>(collaboratorSignUpAction, { status: "idle" });
  const [committed, setCommitted] = useState(false);
  const err = state.errors ?? {};

  return (
    <form action={action} onSubmit={submitKeeping(action)} noValidate className="space-y-4 rounded-2xl bg-white p-6 text-ink sm:p-8">
      {/* Anti-spam: hidden from people, filled by bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Site web <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <h2 className="text-xl font-bold tracking-tight">Vos informations</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="lastName" label="Nom" autoComplete="family-name" required error={err.lastName} />
        <Field name="firstName" label="Prénom" autoComplete="given-name" required error={err.firstName} />
        <Field name="phone" label="Numéro (WhatsApp)" type="tel" autoComplete="tel" placeholder="77 123 45 67" required error={err.phone} />
        <Field name="email" label="E-mail" type="email" autoComplete="email" required error={err.email} />
      </div>
      <Field
        name="password"
        label="Mot de passe"
        type="password"
        autoComplete="new-password"
        required
        error={err.password}
        hint="Au moins 8 caractères. Il vous servira à ouvrir votre espace collaborateur."
      />

      <label className="flex cursor-pointer gap-3 rounded-xl bg-mist p-4 text-sm leading-relaxed">
        <input
          type="checkbox"
          name="commitment"
          checked={committed}
          onChange={(e) => setCommitted(e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 accent-purple-deep"
        />
        <span>
          <b className="font-semibold">Je m’engage</b> à respecter les conditions de la collaboration, à présenter PAF honnêtement, sans promettre
          d’autres prix ou résultats, et à n’utiliser mon code que pour de vrais nouveaux clients. En cas d’abus, PAF peut désactiver mon code.
        </span>
      </label>
      {err.commitment && <p className="text-xs font-medium text-red-700">{err.commitment}</p>}

      <Turnstile resetKey={state} />

      {state.status === "error" && state.message && (
        <p className="text-sm font-medium text-red-700" role="alert">
          {state.message}{" "}
          {state.existing && (
            <Link href={routes.collaboratorLogin} className="underline underline-offset-4">
              Se connecter
            </Link>
          )}
        </p>
      )}

      <div aria-live="polite">
        {committed ? (
          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-purple px-6 text-[0.95rem] font-semibold text-ink transition-colors hover:bg-ink hover:text-white disabled:cursor-not-allowed disabled:bg-mist disabled:text-steel"
          >
            {pending ? "Création du code…" : "Générer mon code promo"}
          </button>
        ) : (
          <p className="text-center text-sm text-steel">Cochez l’engagement pour générer votre code promo.</p>
        )}
      </div>
      <p className="text-center text-xs text-steel">
        Déjà collaborateur ?{" "}
        <Link href={routes.collaboratorLogin} className="font-semibold underline underline-offset-4">
          Se connecter
        </Link>
      </p>
    </form>
  );
}
