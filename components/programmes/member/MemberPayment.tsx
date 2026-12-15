"use client";

import { useActionState, useState } from "react";
import { declareEbookPayment, declareProgrammePayment, type MemberPaymentState } from "@/app/(insights)/mon-programme/actions";
import { btn, inputCls } from "@/components/insights/ui";
import type { PaymentMethod } from "@/lib/insights/types";
import { PAYMENT_METHODS, PAYMENT_NUMBER } from "@/lib/payment";
import { REFERENCE } from "@/lib/programmes/model";

/**
 * Payment instructions and the field for the transaction reference: for the
 * next month of the programme `slug`, or, with `ebook`, for that e-book
 * (Wave only).
 */
export function MemberPayment({
  slug,
  price,
  initialMethod,
  ebook = false,
}: {
  slug: string;
  price: string;
  initialMethod?: PaymentMethod;
  ebook?: boolean;
}) {
  const methods = ebook ? PAYMENT_METHODS.filter((m) => m.id === "wave") : PAYMENT_METHODS;
  const [method, setMethod] = useState<PaymentMethod>(ebook ? "wave" : (initialMethod ?? "wave"));
  const [state, action, pending] = useActionState<MemberPaymentState, FormData>(
    (ebook ? declareEbookPayment : declareProgrammePayment).bind(null, slug),
    { status: "idle" },
  );
  const [reference, setReference] = useState("");
  const current = PAYMENT_METHODS.find((m) => m.id === method)!;
  const ready = REFERENCE.test(reference.trim());
  const [copied, setCopied] = useState(false);

  return (
    <form action={action} className="space-y-5">
      <fieldset>
        <legend className="mb-2 text-[0.8rem] font-medium">Mode de paiement</legend>
        <div className="grid grid-cols-2 gap-2">
          {methods.map((m) => (
            <label
              key={m.id}
              className="flex h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-in-border px-3 text-sm font-medium transition-colors hover:bg-in-subtle has-checked:border-in-accent has-checked:bg-in-accent-soft"
            >
              <input
                type="radio"
                name="paymentMethod"
                value={m.id}
                checked={method === m.id}
                onChange={() => setMethod(m.id)}
                className="accent-in-accent"
              />
              {m.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="rounded-xl bg-in-subtle p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs text-in-muted">Montant à envoyer</p>
            <p className="text-xl font-semibold tabular-nums">{price}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-in-muted">Numéro {current.label}</p>
            <p className="flex items-center gap-2 text-base font-semibold tabular-nums">
              {PAYMENT_NUMBER.label}
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(PAYMENT_NUMBER.digits);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  } catch {
                    /* Clipboard unavailable: the number stays visible. */
                  }
                }}
                className={btn("secondary", "sm")}
              >
                {copied ? "Copié" : "Copier"}
              </button>
            </p>
          </div>
        </div>
        <ol className="mt-4 space-y-1.5 text-[0.85rem] text-in-muted">
          {current.steps.map((step, i) => (
            <li key={step} className="flex gap-2.5">
              <span className="w-4 shrink-0 text-right font-semibold text-in-fg tabular-nums">{i + 1}.</span>
              {step.replace("de la consultation", ebook ? "de l’e-book" : "du mois")}
            </li>
          ))}
        </ol>
      </div>

      <div>
        <label htmlFor="reference" className="mb-1.5 block text-[0.8rem] font-medium">
          Référence de la transaction
        </label>
        <input
          id="reference"
          name="reference"
          required
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          maxLength={60}
          autoComplete="off"
          placeholder={method === "wave" ? "Ex. : T_ABC123XYZ" : "Ex. : MP250101.1234.A12345"}
          aria-invalid={state.status === "error" || undefined}
          className={`${inputCls} h-11`}
        />
        <p className="mt-1.5 text-xs text-in-faint">Elle figure dans le SMS de confirmation ou dans l’historique de l’application.</p>
      </div>

      {state.status === "error" && state.message && (
        <p role="alert" className="rounded-lg bg-in-urgent-soft px-3 py-2.5 text-[0.8rem] text-in-urgent">
          {state.message}
        </p>
      )}

      <button type="submit" disabled={!ready || pending} className={`${btn("primary")} h-11 w-full`}>
        {pending ? "Envoi…" : ready ? "J’ai payé, envoyer la référence" : "Saisissez la référence de la transaction"}
      </button>
    </form>
  );
}
