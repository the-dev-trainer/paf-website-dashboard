"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { declarePaymentAction, type PaymentState } from "@/app/(site)/consultations/actions";
import type { PaymentMethod } from "@/lib/insights/types";
import { PAYMENT_METHODS, PAYMENT_NUMBER } from "@/lib/payment";

/** Payment instructions + the form where the client enters the transaction reference. */
export function PaymentForm({
  token,
  price,
  initialMethod,
  initialReference,
  action: send = declarePaymentAction,
}: {
  token: string;
  price: string;
  initialMethod: PaymentMethod | null;
  initialReference?: string | null;
  /** Server action receiving the reference; a consultation booking by default. */
  action?: (token: string, prev: PaymentState, fd: FormData) => Promise<PaymentState>;
}) {
  const [method, setMethod] = useState<PaymentMethod>(initialMethod ?? "wave");
  const [state, action, pending] = useActionState<PaymentState, FormData>(send.bind(null, token), {
    status: "idle",
  });
  const [reference, setReference] = useState(initialReference ?? "");
  const current = PAYMENT_METHODS.find((m) => m.id === method)!;
  const ready = /^[A-Za-z0-9 ._:/-]{4,60}$/.test(reference.trim());

  return (
    <form action={action} className="space-y-6">
      <fieldset>
        <legend className="text-sm font-semibold text-ink">Mode de paiement</legend>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {PAYMENT_METHODS.map((m) => (
            <label
              key={m.id}
              className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 text-sm font-semibold text-ink transition-colors hover:border-purple-deep has-checked:border-purple-deep has-checked:bg-violet-soft/50"
            >
              <input
                type="radio"
                name="paymentMethod"
                value={m.id}
                checked={method === m.id}
                onChange={() => setMethod(m.id)}
                className="h-4 w-4 accent-purple-deep"
              />
              {m.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="rounded-2xl bg-ink p-5 text-white sm:p-6">
        <p className="text-[0.66rem] font-semibold tracking-[0.24em] text-purple uppercase">Montant à envoyer</p>
        <p className="mt-1 text-3xl font-bold">{price}</p>
        <p className="mt-5 text-[0.66rem] font-semibold tracking-[0.24em] text-purple uppercase">
          Numéro {current.label}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <p className="text-2xl font-bold tracking-wide">{PAYMENT_NUMBER.label}</p>
          <CopyButton value={PAYMENT_NUMBER.digits} />
        </div>
        <ol className="mt-6 space-y-2 text-sm text-fog">
          {current.steps.map((step, i) => (
            <li key={step} className="flex gap-3">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/10 text-[0.7rem] font-bold text-white">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </div>

      <label className="block">
        <span className="text-sm font-semibold text-ink">
          Référence de la transaction <span className="text-purple-deep">*</span>
        </span>
        <input
          name="reference"
          required
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          maxLength={60}
          autoComplete="off"
          placeholder={method === "wave" ? "Ex. : T_ABC123XYZ" : "Ex. : MP250101.1234.A12345"}
          aria-invalid={state.status === "error" || undefined}
          className="mt-1.5 h-12 w-full rounded-xl border border-line bg-white px-4 text-sm text-ink outline-none placeholder:text-steel/60 focus:border-purple-deep"
        />
        <span className="mt-1.5 block text-xs text-steel">
          Elle figure dans le SMS de confirmation ou dans l’historique de l’application.
        </span>
      </label>

      {state.status === "error" && state.message && (
        <p className="text-sm font-medium text-red-700" role="alert">
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={!ready || pending}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-purple px-6 text-[0.95rem] font-semibold text-ink transition-colors hover:bg-ink hover:text-white disabled:cursor-not-allowed disabled:bg-mist disabled:text-steel"
      >
        {pending ? "Envoi…" : ready ? "J’ai payé, envoyer la référence" : "Saisissez la référence de la transaction"}
      </button>
    </form>
  );
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          /* Clipboard unavailable: the number stays visible. */
        }
      }}
      className="rounded-full border border-white/25 px-3 py-1 text-xs font-semibold transition-colors hover:border-white hover:bg-white hover:text-ink"
    >
      {copied ? "Copié !" : "Copier"}
    </button>
  );
}

/** Reloads the page data regularly while a payment waits for confirmation. */
export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = window.setInterval(() => router.refresh(), seconds * 1000);
    return () => window.clearInterval(id);
  }, [router, seconds]);
  return null;
}
