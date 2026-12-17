"use client";

import { useActionState, useState } from "react";
import { clientSignIn, type ClientLoginState } from "@/app/(insights)/espace-client/actions";
import { btn, inputCls } from "@/components/insights/ui";

const initial: ClientLoginState = { status: "idle" };

/** Also used for the collaborators, with their own sign-in action. */
export function ClientLoginForm({
  signIn = clientSignIn,
  hint = "Votre coach vous communique vos identifiants.",
}: {
  signIn?: (prev: ClientLoginState, fd: FormData) => Promise<ClientLoginState>;
  hint?: string;
}) {
  const [state, action, pending] = useActionState(signIn, initial);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={action} className="space-y-5" noValidate>
      <div>
        <label htmlFor="email" className="mb-1.5 block text-[0.8rem] font-medium">
          Adresse e-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          autoFocus
          defaultValue={state.email}
          aria-invalid={state.status === "error" || undefined}
          className={`${inputCls} h-11`}
        />
      </div>

      <div>
        <label htmlFor="password" className="mb-1.5 block text-[0.8rem] font-medium">
          Mot de passe
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            aria-invalid={state.status === "error" || undefined}
            className={`${inputCls} h-11 pr-20`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-pressed={showPassword}
            aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            className="absolute inset-y-0 right-1.5 my-auto h-8 rounded-md px-2.5 text-xs font-medium text-in-muted transition-colors hover:bg-in-subtle hover:text-in-fg"
          >
            {showPassword ? "Masquer" : "Afficher"}
          </button>
        </div>
        <p className="mt-1.5 text-xs text-in-faint">{hint}</p>
      </div>

      <div aria-live="polite" className="min-h-5">
        {state.status === "error" && (
          <p className="rounded-lg bg-in-urgent-soft px-3 py-2.5 text-[0.8rem] leading-snug text-in-urgent">{state.message}</p>
        )}
      </div>

      <button type="submit" disabled={pending} className={`${btn("primary")} h-11 w-full`}>
        {pending ? "Connexion…" : "Accéder à mon espace"}
      </button>
    </form>
  );
}
