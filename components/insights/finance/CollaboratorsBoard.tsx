"use client";

import { useState } from "react";
import { decideCollaboratorAction, payCollaboratorAction } from "@/app/(insights)/insights/budget/actions";
import { T } from "@/components/insights/i18n";
import { COLLABORATOR_STATUS, MONTHLY_MAX } from "@/lib/collaborators/model";
import type { Collaborator, Earnings } from "@/lib/collaborators/service";
import type { FinanceMethod } from "@/lib/finance/model";
import { formatPrice } from "@/lib/site";
import { Dialog } from "../Dialog";
import { btn, Field, inputCls, Pill } from "../ui";
import { DialogButtons, MethodSelect } from "./PaymentDialogs";
import { useAction } from "./useAction";

type Person = Collaborator & Earnings;

/** Accept or stop collaborators, and record what was paid to them. */
export function CollaboratorsBoard({ people, today }: { people: Person[]; today: string }) {
  const { busy, run } = useAction();
  const [paying, setPaying] = useState<Person | null>(null);
  const decide = (p: Person, active: boolean) => run(() => decideCollaboratorAction({ id: p.id, active }));

  return (
    <>
      <ul className="divide-y divide-in-border">
        {people.map((p) => (
          <li key={p.id} className="flex flex-col gap-4 px-5 py-4 text-sm lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 space-y-1">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">
                  {p.firstName} {p.lastName}
                </span>
                <span className="font-mono text-in-muted select-all">{p.code}</span>
                <Pill tone={COLLABORATOR_STATUS[p.status].tone}>
                  <T>{COLLABORATOR_STATUS[p.status].label}</T>
                </Pill>
              </p>
              <p className="text-xs break-words text-in-muted">
                <a href={`tel:${p.phone.replace(/\s/g, "")}`} className="hover:underline">
                  {p.phone}
                </a>
                {" · "}
                <a href={`mailto:${p.email}`} className="hover:underline">
                  {p.email}
                </a>
              </p>
              {p.status !== "pending" && (
                <p className="text-xs text-in-muted tabular-nums">
                  <T>{`${p.successful} clients · ${p.pending} en attente · ${formatPrice(p.paid)} déjà versés`}</T>
                  <br />
                  <T>{`${formatPrice(p.month)} ce mois-ci sur ${formatPrice(MONTHLY_MAX)}`}</T>
                </p>
              )}
              {p.due !== 0 && (
                <p className={`font-medium tabular-nums ${p.due < 0 ? "text-in-warn" : ""}`}>
                  <T>{p.due > 0 ? `À verser : ${formatPrice(p.due)}` : `Trop versé : ${formatPrice(-p.due)}, à déduire des prochaines commissions`}</T>
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap gap-1.5">
              {p.due > 0 && (
                <button type="button" onClick={() => setPaying(p)} disabled={busy} className={btn("primary", "sm")}>
                  <T>Verser</T>
                </button>
              )}
              {p.status !== "active" && (
                <button type="button" onClick={() => decide(p, true)} disabled={busy} className={btn(p.status === "pending" ? "primary" : "secondary", "sm")}>
                  <T>{p.status === "pending" ? "Accepter" : "Réactiver"}</T>
                </button>
              )}
              {p.status !== "blocked" && (
                <button type="button" onClick={() => decide(p, false)} disabled={busy} className={btn("secondary", "sm")}>
                  <T>{p.status === "pending" ? "Refuser" : "Désactiver"}</T>
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <Dialog open={!!paying} onClose={() => setPaying(null)} title="Enregistrer un versement" description={paying ? `${paying.firstName} ${paying.lastName}` : undefined}>
        {paying && <PayoutForm key={paying.id} person={paying} today={today} onClose={() => setPaying(null)} />}
      </Dialog>
    </>
  );
}

function PayoutForm({ person: p, today, onClose }: { person: Person; today: string; onClose: () => void }) {
  const { busy, run } = useAction();
  const [requestId] = useState(() => crypto.randomUUID());
  const [method, setMethod] = useState<FinanceMethod | "">("");
  const [paidOn, setPaidOn] = useState(today);
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => payCollaboratorAction({ id: p.id, amount: p.due, method: method as FinanceMethod, paidOn, requestId }), onClose);
      }}
    >
      <p className="rounded-lg bg-in-subtle px-4 py-3 text-sm leading-relaxed">
        <T>Envoyez d’abord</T> <b className="font-semibold tabular-nums">{formatPrice(p.due)}</b>{" "}
        <T>{`au ${p.phone}, puis enregistrez le versement ici. Il s’ajoute aux dépenses du budget.`}</T>
      </p>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Moyen de paiement" htmlFor="payout-method">
          <MethodSelect id="payout-method" value={method} onChange={setMethod} />
        </Field>
        <Field label="Date du paiement" htmlFor="payout-date">
          <input id="payout-date" type="date" max={today} required value={paidOn} onChange={(e) => setPaidOn(e.target.value)} className={inputCls} />
        </Field>
      </div>
      <DialogButtons busy={busy} onCancel={onClose} label="Enregistrer" />
    </form>
  );
}
