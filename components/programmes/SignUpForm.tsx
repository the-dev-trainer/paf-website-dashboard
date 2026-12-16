"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { joinProgramme, signUpToProgramme, type SignUpState } from "@/app/(site)/cours-en-ligne/actions";
import { signUpForEbook } from "@/app/(site)/ebooks/actions";
import { Turnstile } from "@/components/security/Turnstile";

const button =
  "inline-flex min-h-12 w-full items-center justify-center rounded-full bg-purple px-6 text-[0.95rem] font-semibold text-ink transition-colors hover:bg-ink hover:text-white disabled:cursor-not-allowed disabled:bg-mist disabled:text-steel";

/**
 * Account creation for a new member: to follow the programme `slug`, or,
 * with `ebook`, to buy that e-book (same online account).
 */
export function SignUpForm({ slug, ebook = false }: { slug: string; ebook?: boolean }) {
  const [state, action, pending] = useActionState<SignUpState, FormData>(
    (ebook ? signUpForEbook : signUpToProgramme).bind(null, slug),
    { status: "idle" },
  );
  const loginHref = `/mon-programme/connexion?${ebook ? "ebook" : "programme"}=${slug}`;
  const [show, setShow] = useState(false);
  const err = state.errors ?? {};
  const v = state.values ?? {};

  return (
    <form action={action} className="space-y-4" noValidate>
      {/* Anti-spam: hidden from people, filled by bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Site web <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="firstName" label="Prénom" autoComplete="given-name" required defaultValue={v.firstName} error={err.firstName} />
        <Field name="lastName" label="Nom" autoComplete="family-name" required defaultValue={v.lastName} error={err.lastName} />
      </div>
      <Field
        name="phone"
        label="Téléphone (WhatsApp)"
        type="tel"
        autoComplete="tel"
        placeholder="77 123 45 67"
        required
        defaultValue={v.phone}
        error={err.phone}
      />
      <Field name="email" label="E-mail" type="email" autoComplete="email" required defaultValue={v.email} error={err.email} />
      <div className="relative">
        <Field
          name="password"
          label="Mot de passe"
          type={show ? "text" : "password"}
          autoComplete="new-password"
          required
          minLength={8}
          error={err.password}
          hint={`Au moins 8 caractères. Il vous servira à retrouver ${ebook ? "vos e-books" : "vos vidéos"}.`}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-pressed={show}
          className="absolute top-[2.15rem] right-2 rounded-full px-3 py-1.5 text-xs font-semibold text-steel hover:bg-mist hover:text-ink"
        >
          {show ? "Masquer" : "Afficher"}
        </button>
      </div>

      {state.status === "error" && state.message && (
        <p className="text-sm font-medium text-red-700" role="alert">
          {state.message}{" "}
          {state.existing && (
            <Link href={loginHref} className="underline underline-offset-4">
              Se connecter
            </Link>
          )}
        </p>
      )}

      <Turnstile resetKey={state} />

      <button type="submit" disabled={pending} className={`${button} mt-2`}>
        {pending ? "Création du compte…" : "Créer mon compte et passer au paiement"}
      </button>
      <p className="text-center text-xs text-steel">
        Vos informations servent uniquement à suivre {ebook ? "votre achat" : "votre programme"} et votre paiement.
      </p>
    </form>
  );
}

/** For a member already signed in: one click to add the programme. */
export function JoinButton({ slug }: { slug: string }) {
  return (
    <form action={joinProgramme.bind(null, slug)}>
      <button type="submit" className={button}>
        Commencer ce programme et passer au paiement
      </button>
    </form>
  );
}

function Field({
  name,
  label,
  error,
  hint,
  ...props
}: { name: string; label: string; error?: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = `signup-${name}`;
  return (
    <label htmlFor={id} className="block">
      <span className="text-sm font-medium text-ink">
        {label}
        {props.required && (
          <span className="text-purple-deep" aria-hidden="true">
            {" "}*
          </span>
        )}
      </span>
      <input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`mt-1.5 h-12 w-full rounded-xl border bg-white px-4 text-sm text-ink outline-none placeholder:text-steel/60 focus:border-purple-deep ${
          error ? "border-red-600" : "border-line"
        }`}
        {...props}
      />
      {error ? (
        <span id={`${id}-error`} className="mt-1 block text-xs font-medium text-red-700">
          {error}
        </span>
      ) : (
        hint && (
          <span id={`${id}-hint`} className="mt-1 block text-xs text-steel">
            {hint}
          </span>
        )
      )}
    </label>
  );
}
