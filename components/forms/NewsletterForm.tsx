"use client";

import { useActionState } from "react";
import { subscribe, type NewsletterState } from "@/app/actions/newsletter";
import { Arrow } from "@/components/ui/Button";

const initial: NewsletterState = { status: "idle" };

export function NewsletterForm() {
  const [state, action, pending] = useActionState(subscribe, initial);

  return (
    <form action={action} noValidate>
      <label htmlFor="newsletter-email" className="sr-only">
        Adresse e-mail
      </label>
      <div className="flex rounded-full border border-white/15 bg-white/5 p-1.5 transition-colors focus-within:border-purple">
        <input
          id="newsletter-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="Votre adresse e-mail"
          className="h-10 min-w-0 flex-1 bg-transparent px-4 text-sm text-white placeholder:text-white/40 focus:outline-none"
        />
        <button
          type="submit"
          disabled={pending}
          aria-label="S’inscrire à la newsletter"
          className="group flex h-10 shrink-0 items-center gap-2 rounded-full bg-purple px-4 text-sm font-semibold text-ink transition-colors duration-300 hover:bg-white disabled:opacity-60"
        >
          <span className="hidden sm:inline">{pending ? "Envoi…" : "S’inscrire"}</span>
          <Arrow />
        </button>
      </div>
      <p
        aria-live="polite"
        className={`mt-3 min-h-5 text-sm ${state.status === "error" ? "text-purple" : "text-fog"}`}
      >
        {state.message ?? "Conseils, nouveaux programmes et actualités de la salle. Pas de spam."}
      </p>
    </form>
  );
}
