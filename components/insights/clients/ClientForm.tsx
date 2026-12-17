"use client";

import { T, useTr } from "@/components/insights/i18n";
import Link from "next/link";
import { useActionState } from "react";
import type { FormState } from "@/app/(insights)/insights/actions";
import { MAX_PACK_SESSIONS, PACK_SIZES, packLabel } from "@/lib/insights/domain/packs";
import { submitKeeping } from "@/components/submitKeeping";
import { PackSaleFields } from "../finance/PackSaleFields";
import { btn, Field, inputCls } from "../ui";

export type ClientFormValues = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  coachId: string;
  status: "active" | "inactive";
  notes: string;
  totalSessions: number;
  startDate: string;
  expiresAt: string;
  birthDate: string;
};

export function ClientForm({
  action,
  defaults,
  coaches,
  completed = 0,
  lockedSize = false,
  sale,
  cancelHref,
  submitLabel,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  defaults: ClientFormValues;
  coaches: { id: string; name: string }[];
  /** Sessions already done on the current pack: the total cannot go below it. */
  completed?: number;
  /** The client signed the pack's recap: its size can no longer change. */
  lockedSize?: boolean;
  /** New client: the formula and its payment, instead of the size of the current pack. */
  sale?: { isAdmin: boolean; today: string };
  cancelHref: string;
  submitLabel: string;
}) {
  const tr = useTr();
  const [state, formAction, pending] = useActionState(action, {});
  const e = state.errors ?? {};
  const invalid = (k: string) => (e[k] ? { "aria-invalid": true, "aria-describedby": `${k}-error` } : {});
  const sizes = lockedSize
    ? [defaults.totalSessions]
    : Array.from(new Set([...PACK_SIZES, defaults.totalSessions])).sort((a, b) => b - a);

  return (
    <form action={formAction} onSubmit={submitKeeping(formAction)} noValidate className="space-y-6">
      {state.message && (
        <p role="alert" className="rounded-lg bg-in-urgent-soft px-4 py-3 text-sm text-in-urgent">
          <T>{state.message}</T>
        </p>
      )}

      <section className="rounded-xl border border-in-border bg-in-surface">
        <h2 className="border-b border-in-border px-5 py-3.5 text-sm font-semibold"><T>Informations du client</T></h2>
        <div className="grid gap-5 p-5 sm:grid-cols-2">
          <Field label="Prénom" htmlFor="firstName" error={e.firstName}>
            <input id="firstName" name="firstName" defaultValue={defaults.firstName} autoComplete="off" required className={inputCls} {...invalid("firstName")} />
          </Field>
          <Field label="Nom" htmlFor="lastName" error={e.lastName}>
            <input id="lastName" name="lastName" defaultValue={defaults.lastName} autoComplete="off" required className={inputCls} {...invalid("lastName")} />
          </Field>
          <Field label="Téléphone" htmlFor="phone" error={e.phone}>
            <input id="phone" name="phone" type="tel" defaultValue={defaults.phone} placeholder="06 12 34 56 78" required className={inputCls} {...invalid("phone")} />
          </Field>
          <Field label="Adresse e-mail" htmlFor="email" error={e.email}>
            <input id="email" name="email" type="email" defaultValue={defaults.email} placeholder={tr("prenom.nom@exemple.fr")} required className={inputCls} {...invalid("email")} />
          </Field>
          <Field label="Date de naissance" htmlFor="birthDate" error={e.birthDate} hint="Facultative.">
            <input id="birthDate" name="birthDate" type="date" defaultValue={defaults.birthDate} className={inputCls} {...invalid("birthDate")} />
          </Field>
          <Field label="Coach référent" htmlFor="coachId" error={e.coachId}>
            <select id="coachId" name="coachId" defaultValue={defaults.coachId} className={inputCls} {...invalid("coachId")}>
              {coaches.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Statut" htmlFor="status">
            <select id="status" name="status" defaultValue={defaults.status} className={inputCls}>
              <option value="active"><T>Actif</T></option>
              <option value="inactive"><T>Inactif</T></option>
            </select>
          </Field>
        </div>
      </section>

      <section className="rounded-xl border border-in-border bg-in-surface">
        <div className="border-b border-in-border px-5 py-3.5">
          <h2 className="text-sm font-semibold"><T>{sale ? "Pack et paiement" : "Pack de séances"}</T></h2>
          {completed > 0 && (
            <p className="mt-0.5 text-xs text-in-muted">
              <T>{completed} séance{completed > 1 ? "s" : ""} déjà effectuée{completed > 1 ? "s" : ""} sur ce pack.</T>
            </p>
          )}
        </div>
        {sale ? (
          <div className="p-5">
            <PackSaleFields first isAdmin={sale.isAdmin} today={sale.today} errors={e} />
          </div>
        ) : (
        <div className="grid gap-5 p-5 sm:grid-cols-3">
          <Field
            label="Séances achetées"
            htmlFor="totalSessions"
            error={e.totalSessions}
            hint={lockedSize ? "Bilan signé par le client : le pack est clôturé." : `Maximum ${MAX_PACK_SESSIONS} séances par pack. Le montant à payer ne change pas.`}
          >
            <select id="totalSessions" name="totalSessions" defaultValue={defaults.totalSessions} className={inputCls} {...invalid("totalSessions")}>
              {sizes.map((n) => (
                <option key={n} value={n} disabled={n < completed}>
                  <T>{packLabel(n)}</T>
                </option>
              ))}
            </select>
          </Field>
          <Field label="Date de début" htmlFor="startDate" error={e.startDate}>
            <input id="startDate" name="startDate" type="date" defaultValue={defaults.startDate} required className={inputCls} {...invalid("startDate")} />
          </Field>
          <Field label="Date d’expiration" htmlFor="expiresAt" error={e.expiresAt} hint="Facultative.">
            <input id="expiresAt" name="expiresAt" type="date" defaultValue={defaults.expiresAt} className={inputCls} {...invalid("expiresAt")} />
          </Field>
        </div>
        )}
      </section>

      <section className="rounded-xl border border-in-border bg-in-surface">
        <h2 className="border-b border-in-border px-5 py-3.5 text-sm font-semibold"><T>Notes</T></h2>
        <div className="p-5">
          <Field label="Notes internes" htmlFor="notes" error={e.notes} hint="Objectifs, blessures, disponibilités. Visibles uniquement par les coachs.">
            <textarea id="notes" name="notes" rows={4} defaultValue={defaults.notes} className={`${inputCls} h-auto py-2.5`} {...invalid("notes")} />
          </Field>
        </div>
      </section>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link href={cancelHref} className={btn("secondary")}>
          <T>Annuler</T>
        </Link>
        <button type="submit" disabled={pending} className={btn("primary")}>
          <T>{pending ? "Enregistrement…" : submitLabel}</T>
        </button>
      </div>
    </form>
  );
}
