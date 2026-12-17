"use client";

import { useState } from "react";
import { changePaymentAction, confirmPaymentAction } from "@/app/(insights)/insights/budget/actions";
import { T, useTr } from "@/components/insights/i18n";
import { METHODS, type FinanceMethod } from "@/lib/finance/model";
import { formatPrice } from "@/lib/site";
import { Dialog } from "../Dialog";
import { btn, Field, inputCls } from "../ui";
import { useAction } from "./useAction";

export function MethodSelect({ id, value, onChange }: { id: string; value: FinanceMethod | ""; onChange: (m: FinanceMethod) => void }) {
  const tr = useTr();
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value as FinanceMethod)} className={inputCls}>
      <option value="" disabled>
        {tr("Choisir")}
      </option>
      {METHODS.map((m) => (
        <option key={m.id} value={m.id}>
          {tr(m.label)}
        </option>
      ))}
    </select>
  );
}

export function DialogButtons({ busy, onCancel, label, danger = false }: { busy: boolean; onCancel: () => void; label: string; danger?: boolean }) {
  return (
    <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
      <button type="button" onClick={onCancel} disabled={busy} className={btn("secondary")}>
        <T>Annuler</T>
      </button>
      <button type="submit" disabled={busy} className={btn(danger ? "danger" : "primary")}>
        <T>{busy ? "Enregistrement…" : label}</T>
      </button>
    </div>
  );
}

export type PaymentToConfirm = {
  id: string;
  client: string;
  label: string;
  amount: number;
  method: string | null;
  reference: string | null;
  /** The payment of an online registration: confirming it creates the client. */
  createsClient: boolean;
};

/** An admin saw the money arrive: the only way a payment becomes revenue. */
export function ConfirmPaymentDialog({
  payment,
  coaches,
  today,
  onClose,
}: {
  payment: PaymentToConfirm | null;
  coaches: { id: string; name: string }[];
  today: string;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={!!payment}
      onClose={onClose}
      title="Confirmer le paiement reçu"
      description={payment ? `${payment.client} · ${payment.label}` : undefined}
    >
      {payment && <ConfirmForm key={payment.id} payment={payment} coaches={coaches} today={today} onClose={onClose} />}
    </Dialog>
  );
}

function ConfirmForm({ payment: p, coaches, today, onClose }: { payment: PaymentToConfirm; coaches: { id: string; name: string }[]; today: string; onClose: () => void }) {
  const { busy, run } = useAction();
  const [method, setMethod] = useState<FinanceMethod | "">((p.method as FinanceMethod | null) ?? "");
  const [reference, setReference] = useState(p.reference ?? "");
  const [paidOn, setPaidOn] = useState(today);
  const [coachId, setCoachId] = useState(coaches[0]?.id ?? "");

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => confirmPaymentAction({ id: p.id, method: method as FinanceMethod, reference, paidOn, coachId: p.createsClient ? coachId : null }),
          onClose,
        );
      }}
    >
      <p className="rounded-lg bg-in-subtle px-4 py-3 text-sm">
        <T>Vérifiez que vous avez bien reçu</T> <b className="font-semibold tabular-nums">{formatPrice(p.amount)}</b>.
      </p>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Moyen de paiement" htmlFor="pay-method">
          <MethodSelect id="pay-method" value={method} onChange={setMethod} />
        </Field>
        <Field label="Date du paiement" htmlFor="pay-date">
          <input id="pay-date" type="date" max={today} required value={paidOn} onChange={(e) => setPaidOn(e.target.value)} className={inputCls} />
        </Field>
      </div>
      <Field label="Référence de la transaction" htmlFor="pay-ref" hint="Obligatoire pour Wave et Orange Money.">
        <input id="pay-ref" value={reference} maxLength={60} autoComplete="off" onChange={(e) => setReference(e.target.value)} className={inputCls} />
      </Field>
      {p.createsClient && (
        <Field label="Coach référent" htmlFor="pay-coach" hint="La fiche client et le pack de 12 séances sont créés tout de suite.">
          <select id="pay-coach" value={coachId} onChange={(e) => setCoachId(e.target.value)} className={inputCls}>
            {coaches.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      <DialogButtons busy={busy} onCancel={onClose} label="Paiement reçu" />
    </form>
  );
}

export type PaymentChange = { id: string; client: string; action: "reject" | "undo" | "cancel" };
const CHANGE = {
  reject: { title: "Paiement non reçu", text: "Le client reçoit un e-mail et peut envoyer une autre référence.", label: "Paiement non reçu" },
  undo: { title: "Remettre le paiement en attente", text: "Le montant ne compte plus dans les revenus. L’opération reste dans l’historique.", label: "Remettre en attente" },
  cancel: { title: "Annuler ce paiement", text: "Ce montant ne sera plus attendu. L’opération reste dans l’historique.", label: "Annuler le paiement" },
} as const;

export function ChangePaymentDialog({ change, onClose }: { change: PaymentChange | null; onClose: () => void }) {
  const { busy, run } = useAction();
  const [reason, setReason] = useState("");
  const c = change && CHANGE[change.action];
  const close = () => {
    setReason("");
    onClose();
  };
  return (
    <Dialog open={!!change} onClose={close} title={c?.title ?? ""} description={change?.client}>
      {change && c && (
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => changePaymentAction({ id: change.id, action: change.action, reason }), close);
          }}
        >
          <p className="text-sm text-in-muted">
            <T>{c.text}</T>
          </p>
          {change.action === "reject" && (
            <Field label="Message au client" htmlFor="change-reason" hint="Facultatif.">
              <input id="change-reason" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} className={inputCls} />
            </Field>
          )}
          <DialogButtons busy={busy} onCancel={close} label={c.label} danger={change.action !== "undo"} />
        </form>
      )}
    </Dialog>
  );
}
