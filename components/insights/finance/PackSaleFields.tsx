"use client";

import { useState } from "react";
import { T, useTr } from "@/components/insights/i18n";
import { METHODS } from "@/lib/finance/model";
import { addDays } from "@/lib/insights/domain/dates";
import { PACK_SIZES, packLabel } from "@/lib/insights/domain/packs";
import type { FieldErrors } from "@/lib/insights/services/validation";
import { PACK_PLANS, planSessions, usualPrice, WEEKLY, type PackPlan } from "@/lib/packs";
import { formatPrice } from "@/lib/site";
import { Field, inputCls } from "../ui";

/**
 * Pack formula, dates and payment, for a new client or a renewal. Only admins
 * see amounts: for another coach the usual price is recorded as "to pay".
 */
export function PackSaleFields({
  first,
  isAdmin,
  today,
  errors: e,
  discount = 0,
  initialPlan = "standard",
}: {
  /** First pack of a new client: the consultation is included, a referral code can be used. */
  first: boolean;
  isAdmin: boolean;
  today: string;
  errors: FieldErrors;
  /** Referral discount of the client, taken off a renewal. */
  discount?: number;
  initialPlan?: PackPlan;
}) {
  const tr = useTr();
  const [plan, setPlan] = useState<PackPlan | "">(initialPlan);
  const [sessions, setSessions] = useState<number>(PACK_SIZES[0]);
  const usual = usualPrice(plan || null, sessions, first);
  // Null while the admin has not typed another price.
  const [typed, setTyped] = useState<string | null>(null);
  const [start, setStart] = useState(today);
  // A weekly pack ends by itself after 7 days. Null while nobody typed another date.
  const [typedEnd, setTypedEnd] = useState<string | null>(null);
  const end = typedEnd ?? (plan === "weekly" && start ? addDays(start, WEEKLY.days) : "");
  const [paid, setPaid] = useState(false);
  const price = typed ?? (usual === null ? "" : String(usual));
  const due = Math.max(0, Number(price) - discount);

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Formule" htmlFor="sale-plan" error={e.plan}>
        <select
          id="sale-plan"
          name="plan"
          value={plan}
          onChange={(ev) => {
            setPlan(ev.target.value as PackPlan | "");
            setTyped(null);
          }}
          className={inputCls}
        >
          {PACK_PLANS.map((p) => (
            <option key={p.id} value={p.id}>
              {tr(`Pack ${p.name}`)}
            </option>
          ))}
          <option value="">{tr("Séances à la carte")}</option>
        </select>
      </Field>
      {plan ? (
        <Field label="Séances achetées" htmlFor="sale-sessions-fixed">
          <input type="hidden" name="totalSessions" value={planSessions(plan)} />
          <input id="sale-sessions-fixed" value={planSessions(plan)} readOnly tabIndex={-1} className={`${inputCls} bg-in-subtle text-in-muted`} />
        </Field>
      ) : (
        <Field label="Séances achetées" htmlFor="totalSessions" error={e.totalSessions}>
          <select
            id="totalSessions"
            name="totalSessions"
            value={sessions}
            onChange={(ev) => {
              setSessions(Number(ev.target.value));
              setTyped(null);
            }}
            className={inputCls}
          >
            {PACK_SIZES.map((n) => (
              <option key={n} value={n}>
                {tr(packLabel(n))}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Date de début" htmlFor="startDate" error={e.startDate}>
        <input id="startDate" name="startDate" type="date" value={start} onChange={(ev) => setStart(ev.target.value)} required className={inputCls} />
      </Field>
      <Field label="Date d’expiration" htmlFor="expiresAt" error={e.expiresAt} hint={plan === "weekly" ? "7 jours après le début. Vous pouvez la changer." : "Facultative."}>
        <input id="expiresAt" name="expiresAt" type="date" value={end} onChange={(ev) => setTypedEnd(ev.target.value)} className={inputCls} />
      </Field>

      {first && (
        <Field label="Code de parrainage" htmlFor="code" error={e.code} hint="Si un client PAF l’a recommandé.">
          <input id="code" name="code" placeholder="PAF-XXXXX" autoComplete="off" maxLength={20} className={`${inputCls} uppercase placeholder:normal-case`} />
        </Field>
      )}

      {isAdmin ? (
        <>
          <Field
            label="Tarif (FCFA)"
            htmlFor="price"
            error={e.price}
            hint={usual === null ? "À fixer par les cofondateurs, à partir de 300 000 FCFA." : `Tarif habituel : ${formatPrice(usual)}.`}
          >
            <input id="price" name="price" type="number" inputMode="numeric" min={1} step={1} required value={price} onChange={(ev) => setTyped(ev.target.value)} className={inputCls} />
          </Field>
          {discount > 0 && (
            <p className="rounded-lg bg-in-accent-soft px-4 py-3 text-sm text-in-accent-text sm:col-span-2">
              <T>
                Remise de parrainage : {formatPrice(discount)}. À payer : {formatPrice(due)}.
              </T>
            </p>
          )}
          <label className="flex items-center gap-2.5 text-sm font-medium sm:col-span-2">
            <input type="checkbox" name="paid" checked={paid} onChange={(ev) => setPaid(ev.target.checked)} className="h-4 w-4 accent-[var(--in-accent)]" />
            <T>Le paiement est déjà reçu et vérifié</T>
          </label>
          {paid && (
            <>
              <Field label="Moyen de paiement" htmlFor="method" error={e.method}>
                <select id="method" name="method" defaultValue="" className={inputCls}>
                  <option value="" disabled>
                    {tr("Choisir")}
                  </option>
                  {METHODS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {tr(m.label)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Date du paiement" htmlFor="paidOn" error={e.paidOn}>
                <input id="paidOn" name="paidOn" type="date" max={today} defaultValue={today} className={inputCls} />
              </Field>
              <Field label="Référence de la transaction" htmlFor="reference" error={e.reference} hint="Obligatoire pour Wave et Orange Money.">
                <input id="reference" name="reference" maxLength={60} autoComplete="off" className={inputCls} />
              </Field>
            </>
          )}
        </>
      ) : (
        <p className="text-xs text-in-muted sm:col-span-2">
          <T>Le paiement est noté « à payer ». Un administrateur le vérifie.</T>
        </p>
      )}
    </div>
  );
}
