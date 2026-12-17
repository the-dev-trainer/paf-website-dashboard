"use client";

import Link from "next/link";
import { useState } from "react";
import { addIncomeAction } from "@/app/(insights)/insights/budget/actions";
import { T, useTr } from "@/components/insights/i18n";
import { methodLabel, sourceLabel, TRANSACTION_STATUS, type FinanceMethod, type Transaction } from "@/lib/finance/model";
import { formatPrice } from "@/lib/site";
import { Dialog } from "../Dialog";
import { IconPlus } from "../icons";
import { btn, EmptyState, Field, inputCls, Panel, Pill } from "../ui";
import { ChangePaymentDialog, ConfirmPaymentDialog, DialogButtons, MethodSelect, type PaymentChange, type PaymentToConfirm } from "./PaymentDialogs";
import { useAction } from "./useAction";

export type TransactionRow = Transaction & { when: string; inPeriod: boolean };

const TABS = [
  { id: "paid", label: "Payées" },
  { id: "open", label: "En attente" },
  { id: "all", label: "Toutes" },
] as const;
type Tab = (typeof TABS)[number]["id"];
const OPEN = ["due", "review", "rejected"];
/** Payments decided elsewhere: the link to their own page. */
const PAGE: Record<string, string> = { ebook: "/insights/ebooks", programme: "/insights/programmes", consultation: "/insights/consultations" };
const STEP = 25;

/** Income, one line per payment. "En attente" ignores the period: money still expected. */
export function TransactionsPanel({
  rows,
  coaches,
  clients,
  today,
}: {
  rows: TransactionRow[];
  coaches: { id: string; name: string }[];
  clients: { id: string; name: string }[];
  today: string;
}) {
  const [tab, setTab] = useState<Tab>("paid");
  const [shown, setShown] = useState(STEP);
  const [confirming, setConfirming] = useState<PaymentToConfirm | null>(null);
  const [change, setChange] = useState<PaymentChange | null>(null);
  const [adding, setAdding] = useState(false);

  const of = (t: Tab) => rows.filter((r) => (t === "open" ? OPEN.includes(r.status) : r.inPeriod && (t === "all" || r.status === "paid")));
  const list = of(tab);

  return (
    <Panel
      title="Revenus"
      action={
        <button type="button" onClick={() => setAdding(true)} className={btn("secondary", "sm")}>
          <IconPlus className="h-4 w-4" />
          <T>Autre service</T>
        </button>
      }
    >
      <div className="flex gap-1 border-b border-in-border px-4 py-2.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={tab === t.id}
            onClick={() => {
              setTab(t.id);
              setShown(STEP);
            }}
            className={`flex h-8 items-center gap-2 rounded-lg px-3 text-[0.8rem] font-medium transition-colors ${
              tab === t.id ? "bg-in-accent-soft text-in-accent-text" : "text-in-muted hover:bg-in-subtle hover:text-in-fg"
            }`}
          >
            <T>{t.label}</T>
            <span className="text-xs tabular-nums">{of(t.id).length}</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <EmptyState title={tab === "open" ? "Aucun paiement en attente" : "Aucun paiement sur cette période"} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] text-left text-sm">
            <thead>
              <tr className="border-b border-in-border text-xs text-in-muted">
                {["Date", "Client", "Catégorie", "Moyen et référence", "Montant", "Statut", "Actions"].map((h) => (
                  <th key={h} scope="col" className={`px-3 py-3 font-medium first:pl-5 last:pr-5 ${h === "Montant" ? "text-right" : ""}`}>
                    <T>{h}</T>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-in-border">
              {list.slice(0, shown).map((r) => (
                <tr key={`${r.origin}-${r.id}`}>
                  <td className="px-3 py-3 pl-5 whitespace-nowrap text-in-muted">
                    <T>{r.when}</T>
                  </td>
                  <td className="px-3 py-3 font-medium">
                    {r.clientId ? (
                      <Link href={`/insights/clients/${r.clientId}`} className="hover:underline">
                        {r.client}
                      </Link>
                    ) : (
                      r.client || "–"
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <T>{sourceLabel(r.source)}</T>
                    <span className="block text-xs text-in-muted">
                      <T>{r.label}</T>
                    </span>
                  </td>
                  <td className="px-3 py-3 text-in-muted">
                    <T>{methodLabel(r.method)}</T>
                    {r.reference && <span className="block font-mono text-xs text-in-fg select-all">{r.reference}</span>}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold whitespace-nowrap tabular-nums">
                    {formatPrice(r.amount)}
                    {r.discount > 0 && (
                      <span className="block text-xs font-normal text-in-muted">
                        <T>remise {formatPrice(r.discount)}</T>
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <Pill tone={TRANSACTION_STATUS[r.status].tone}>
                      <T>{TRANSACTION_STATUS[r.status].label}</T>
                    </Pill>
                  </td>
                  <td className="px-3 py-3 pr-5">
                    <Actions r={r} onConfirm={setConfirming} onChange={setChange} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.length > shown && (
        <div className="border-t border-in-border p-3 text-center">
          <button type="button" onClick={() => setShown((n) => n + STEP)} className={btn("ghost", "sm")}>
            <T>Afficher plus</T>
          </button>
        </div>
      )}
      <ConfirmPaymentDialog payment={confirming} coaches={coaches} today={today} onClose={() => setConfirming(null)} />
      <ChangePaymentDialog change={change} onClose={() => setChange(null)} />
      <Dialog open={adding} onClose={() => setAdding(false)} title="Ajouter un revenu" description="Pour un autre service de PAF. Les packs, programmes, e-books et consultations sont ajoutés tout seuls.">
        <IncomeForm clients={clients} today={today} onClose={() => setAdding(false)} />
      </Dialog>
    </Panel>
  );
}

function Actions({ r, onConfirm, onChange }: { r: TransactionRow; onConfirm: (p: PaymentToConfirm) => void; onChange: (c: PaymentChange) => void }) {
  if (r.origin !== "payments")
    return OPEN.includes(r.status) ? (
      <Link href={PAGE[r.origin]} className={btn("ghost", "sm")}>
        <T>Ouvrir</T>
      </Link>
    ) : null;
  if (r.status === "cancelled") return null;
  const change = (action: PaymentChange["action"]) => () => onChange({ id: r.id, client: r.client, action });
  return (
    <div className="flex gap-1">
      {r.status === "paid" ? (
        <button type="button" onClick={change("undo")} className={btn("ghost", "sm")}>
          <T>Remettre en attente</T>
        </button>
      ) : (
        <>
          <button
            type="button"
            onClick={() => onConfirm({ id: r.id, client: r.client, label: r.label, amount: r.amount, method: r.method, reference: r.reference, createsClient: !!r.registrationId })}
            className={btn("secondary", "sm")}
          >
            <T>Paiement reçu</T>
          </button>
          <button type="button" onClick={change("cancel")} className={btn("ghost", "sm")}>
            <T>Annuler</T>
          </button>
        </>
      )}
    </div>
  );
}

function IncomeForm({ clients, today, onClose }: { clients: { id: string; name: string }[]; today: string; onClose: () => void }) {
  const tr = useTr();
  const { busy, run } = useAction();
  const [method, setMethod] = useState<FinanceMethod | "">("");
  const [clientId, setClientId] = useState("");
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const v = (k: string) => String(fd.get(k) ?? "");
        run(
          () =>
            addIncomeAction({
              label: v("label"),
              payer: v("payer"),
              clientId: clientId || null,
              amount: Number(v("amount")),
              method: method as FinanceMethod,
              reference: v("reference"),
              paidOn: v("paidOn"),
            }),
          onClose,
        );
      }}
    >
      <Field label="Service" htmlFor="in-label">
        <input id="in-label" name="label" required maxLength={120} className={inputCls} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Client" htmlFor="in-client">
          <select id="in-client" value={clientId} onChange={(e) => setClientId(e.target.value)} className={inputCls}>
            <option value="">{tr("Personne sans fiche client")}</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        {!clientId && (
          <Field label="Nom de la personne" htmlFor="in-payer">
            <input id="in-payer" name="payer" required maxLength={120} className={inputCls} />
          </Field>
        )}
        <Field label="Montant (FCFA)" htmlFor="in-amount">
          <input id="in-amount" name="amount" type="number" inputMode="numeric" min={1} step={1} required className={inputCls} />
        </Field>
        <Field label="Date du paiement" htmlFor="in-date">
          <input id="in-date" name="paidOn" type="date" max={today} defaultValue={today} required className={inputCls} />
        </Field>
        <Field label="Moyen de paiement" htmlFor="in-method">
          <MethodSelect id="in-method" value={method} onChange={setMethod} />
        </Field>
        <Field label="Référence de la transaction" htmlFor="in-ref" hint="Obligatoire pour Wave et Orange Money.">
          <input id="in-ref" name="reference" maxLength={60} autoComplete="off" className={inputCls} />
        </Field>
      </div>
      <DialogButtons busy={busy} onCancel={onClose} label="Ajouter le revenu" />
    </form>
  );
}
