"use client";

import { useActionState, useState } from "react";
import { registerAction, type RegistrationState } from "@/app/(site)/inscription/actions";
import { Turnstile } from "@/components/security/Turnstile";
import { submitKeeping } from "@/components/submitKeeping";
import { PLANS, planInfo, type Plan } from "@/lib/packs";
import { formatPrice } from "@/lib/site";

/** Pack choice and personal details. The price shown is only a reminder: the server sets it. */
export function RegistrationForm({ initialPlan, initialCode }: { initialPlan: Plan | null; initialCode: string }) {
  const [state, action, pending] = useActionState<RegistrationState, FormData>(registerAction, { status: "idle" });
  const [plan, setPlan] = useState<Plan | null>(initialPlan);
  const err = state.errors ?? {};
  const v = state.values ?? {};
  const chosen = plan && planInfo(plan);

  return (
    <form action={action} onSubmit={submitKeeping(action)} noValidate>
      {/* Anti-spam: hidden from people, filled by bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Site web <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <fieldset>
        <legend className="sr-only">Choisissez votre pack</legend>
        <div className="grid gap-5 lg:grid-cols-3">
          {PLANS.map((p) => {
            const on = plan === p.id;
            return (
              <label
                key={p.id}
                className={`relative flex cursor-pointer flex-col rounded-2xl border p-6 transition-colors focus-within:ring-2 focus-within:ring-purple focus-within:ring-offset-2 focus-within:ring-offset-ink sm:p-7 ${
                  on ? "border-purple bg-purple text-ink" : "border-white/15 bg-white/[0.04] text-white hover:border-white/40"
                }`}
              >
                <input type="radio" name="plan" value={p.id} checked={on} onChange={() => setPlan(p.id)} className="sr-only" />
                <span className="flex items-center justify-between gap-3">
                  <span className="font-condensed text-4xl">{p.name}</span>
                  <span
                    aria-hidden="true"
                    className={`grid h-6 w-6 place-items-center rounded-full border ${on ? "border-ink bg-ink text-purple" : "border-white/30"}`}
                  >
                    {on && (
                      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4">
                        <path d="m3.5 8.5 3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </span>
                </span>
                <span className={`mt-2 text-sm ${on ? "text-ink/75" : "text-fog"}`}>{p.tagline}</span>
                <span className="mt-6 text-2xl font-bold tracking-tight">
                  {p.custom && <span className="block text-sm font-medium">À partir de</span>}
                  {formatPrice(p.price)}
                </span>
                <span className={`mt-1 text-xs leading-relaxed ${on ? "text-ink/75" : "text-fog"}`}>{p.priceNote}</span>
                <ul className={`mt-6 space-y-2.5 border-t pt-6 text-sm leading-snug ${on ? "border-ink/15" : "border-white/10"}`}>
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2.5">
                      <svg viewBox="0 0 16 16" className={`mt-0.5 h-4 w-4 shrink-0 ${on ? "text-ink" : "text-purple"}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="m3.5 8.5 3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {f}
                    </li>
                  ))}
                </ul>
              </label>
            );
          })}
        </div>
        {err.plan && (
          <p className="mt-4 text-sm font-medium text-purple" role="alert">
            {err.plan}
          </p>
        )}
      </fieldset>

      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="space-y-4 rounded-2xl bg-white p-6 text-ink sm:p-8">
          <h2 className="text-xl font-bold tracking-tight">Vos informations</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="firstName" label="Prénom" autoComplete="given-name" required defaultValue={v.firstName} error={err.firstName} />
            <Field name="lastName" label="Nom" autoComplete="family-name" required defaultValue={v.lastName} error={err.lastName} />
            <Field name="phone" label="Téléphone (WhatsApp)" type="tel" autoComplete="tel" placeholder="77 123 45 67" required defaultValue={v.phone} error={err.phone} />
            <Field name="email" label="E-mail" type="email" autoComplete="email" required defaultValue={v.email} error={err.email} />
            <Field name="birthDate" label="Date de naissance" type="date" autoComplete="bday" required defaultValue={v.birthDate} error={err.birthDate} />
            <Field
              name="code"
              label="Code de parrainage ou code promo"
              autoComplete="off"
              placeholder="PAF-XXXXX"
              defaultValue={v.code ?? initialCode}
              error={err.code}
              hint="Facultatif : le code d’un client PAF ou d’un collaborateur vous donne une remise."
            />
          </div>
          <label className="block">
            <span className="text-sm font-medium">Vos objectifs, blessures ou remarques</span>
            <textarea
              name="goals"
              rows={3}
              maxLength={600}
              defaultValue={v.goals}
              className="mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-3 text-sm outline-none focus:border-purple-deep"
            />
          </label>
        </div>

        <aside className="rounded-2xl border border-white/15 bg-white/[0.04] p-6 text-white lg:sticky lg:top-28">
          <p className="text-sm text-fog">Votre choix</p>
          <p className="font-condensed mt-1 text-3xl">{chosen ? `Pack ${chosen.name}` : "Aucun pack"}</p>
          {chosen && (
            <p className="mt-2 text-lg font-semibold">
              {chosen.custom && "À partir de "}
              {formatPrice(chosen.price)}
            </p>
          )}
          <ol className="mt-5 space-y-2 border-t border-white/10 pt-5 text-sm text-fog">
            {(chosen?.custom
              ? ["Les cofondateurs fixent votre tarif", "Vous payez par Wave ou Orange Money", "Nous vérifions le paiement", "Vous choisissez votre rendez-vous"]
              : ["Vous payez par Wave ou Orange Money", "Nous vérifions le paiement", "Vous choisissez votre rendez-vous"]
            ).map((step, i) => (
              <li key={step} className="flex gap-2.5">
                <span className="font-semibold text-purple tabular-nums">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
          {state.status === "error" && state.message && (
            <p className="mt-5 rounded-xl bg-white p-3 text-sm font-medium text-red-700" role="alert">
              {state.message}
            </p>
          )}
          <div className="mt-5">
            <Turnstile resetKey={state} />
          </div>
          <button
            type="submit"
            disabled={pending || !plan}
            className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-purple px-6 text-[0.95rem] font-semibold text-ink transition-colors hover:bg-white disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-white/60"
          >
            {pending ? "Envoi…" : !chosen ? "Choisissez un pack" : chosen.custom ? "Demander mon tarif" : "Continuer vers le paiement"}
          </button>
        </aside>
      </div>
    </form>
  );
}

export function Field({
  name,
  label,
  error,
  hint,
  ...props
}: { name: string; label: string; error?: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = `registration-${name}`;
  return (
    <label htmlFor={id} className="block">
      <span className="text-sm font-medium">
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
        aria-describedby={error || hint ? `${id}-note` : undefined}
        className={`mt-1.5 h-12 w-full rounded-xl border bg-white px-4 text-sm outline-none placeholder:text-steel/60 focus:border-purple-deep ${error ? "border-red-600" : "border-line"}`}
        {...props}
      />
      {(error || hint) && (
        <span id={`${id}-note`} className={`mt-1 block text-xs ${error ? "font-medium text-red-700" : "text-steel"}`}>
          {error ?? hint}
        </span>
      )}
    </label>
  );
}
