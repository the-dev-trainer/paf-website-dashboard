"use client";

import Link from "next/link";
import { useState } from "react";
import { cancelRegistrationAction, decideAppointmentAction, setPremiumPriceAction } from "@/app/(insights)/insights/budget/actions";
import { T } from "@/components/insights/i18n";
import { methodLabel } from "@/lib/finance/model";
import type { AdminRegistration } from "@/lib/finance/service";
import { planInfo } from "@/lib/packs";
import { formatPrice } from "@/lib/site";
import { Dialog } from "../Dialog";
import { IconCalendar, IconCheck, IconClose, IconWallet } from "../icons";
import { btn, EmptyState, Field, inputCls, Panel, Pill } from "../ui";
import { ChangePaymentDialog, ConfirmPaymentDialog, DialogButtons, type PaymentChange, type PaymentToConfirm } from "./PaymentDialogs";
import { useAction } from "./useAction";

export type RegistrationRow = AdminRegistration & { when: string };
export type AppointmentRow = { id: string; clientName: string; clientId: string | null; when: string };

const toConfirm = (r: RegistrationRow): PaymentToConfirm => ({
  id: r.paymentId!,
  client: r.name,
  label: `Pack ${planInfo(r.plan).name}`,
  amount: r.amount ?? 0,
  method: r.method,
  reference: r.reference,
  createsClient: r.status !== "converted",
});

/** Online registrations, by what an admin has to do next. */
export function RegistrationsBoard({
  rows,
  appointments,
  coaches,
  today,
}: {
  rows: RegistrationRow[];
  appointments: AppointmentRow[];
  coaches: { id: string; name: string }[];
  today: string;
}) {
  const [confirming, setConfirming] = useState<PaymentToConfirm | null>(null);
  const [change, setChange] = useState<PaymentChange | null>(null);
  const [pricing, setPricing] = useState<RegistrationRow | null>(null);
  const [cancelling, setCancelling] = useState<RegistrationRow | null>(null);
  const { busy, run } = useAction();

  const live = rows.filter((r) => r.paymentStatus !== "cancelled" && r.status !== "cancelled");
  const review = live.filter((r) => r.paymentStatus === "submitted");
  const quotes = live.filter((r) => r.status === "quote");
  const waiting = live.filter((r) => r.paymentStatus === "pending" || r.paymentStatus === "rejected");
  const done = rows.filter((r) => !review.includes(r) && !quotes.includes(r) && !waiting.includes(r));

  const cancel = (r: RegistrationRow) => (
    <button type="button" onClick={() => setCancelling(r)} className={btn("ghost", "sm")}>
      <T>Annuler</T>
    </button>
  );
  const price = (r: RegistrationRow) =>
    r.plan === "premium" && r.status !== "converted" ? (
      <button type="button" onClick={() => setPricing(r)} className={btn(r.status === "quote" ? "primary" : "ghost", "sm")}>
        <T>{r.status === "quote" ? "Fixer le tarif" : "Modifier le tarif"}</T>
      </button>
    ) : null;

  return (
    <div className="space-y-6">
      <Panel title="Paiements à vérifier" action={<Count n={review.length} />}>
        {review.length === 0 ? (
          <EmptyState icon={<IconWallet />} title="Aucun paiement à vérifier" text="Les références envoyées par les clients arrivent ici." />
        ) : (
          <List>
            {review.map((r) => (
              <Row key={r.id} r={r}>
                <button type="button" onClick={() => setConfirming(toConfirm(r))} className={btn("primary", "sm")}>
                  <IconCheck className="h-4 w-4" />
                  <T>Paiement reçu</T>
                </button>
                <button type="button" onClick={() => setChange({ id: r.paymentId!, client: r.name, action: "reject" })} className={btn("ghost", "sm")}>
                  <IconClose className="h-4 w-4" />
                  <T>Non reçu</T>
                </button>
              </Row>
            ))}
          </List>
        )}
      </Panel>

      {appointments.length > 0 && (
        <Panel title="Rendez-vous à confirmer" action={<Count n={appointments.length} />}>
          <List>
            {appointments.map((a) => (
              <li key={a.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3 text-sm">
                  <IconCalendar className="h-5 w-5 text-in-faint" />
                  <div>
                    <p className="font-medium">
                      {a.clientId ? (
                        <Link href={`/insights/clients/${a.clientId}`} className="hover:underline">
                          {a.clientName}
                        </Link>
                      ) : (
                        a.clientName
                      )}
                    </p>
                    <p className="text-in-muted">
                      <T>{a.when}</T>
                    </p>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button type="button" disabled={busy} onClick={() => run(() => decideAppointmentAction({ id: a.id, accept: true }))} className={btn("primary", "sm")}>
                    <IconCheck className="h-4 w-4" />
                    <T>Confirmer</T>
                  </button>
                  <button type="button" disabled={busy} onClick={() => run(() => decideAppointmentAction({ id: a.id, accept: false }))} className={btn("ghost", "sm")}>
                    <IconClose className="h-4 w-4" />
                    <T>Refuser</T>
                  </button>
                </div>
              </li>
            ))}
          </List>
        </Panel>
      )}

      {quotes.length > 0 && (
        <Panel title="Tarifs Premium à fixer" action={<Count n={quotes.length} />}>
          <List>
            {quotes.map((r) => (
              <Row key={r.id} r={r}>
                {price(r)}
                {cancel(r)}
              </Row>
            ))}
          </List>
        </Panel>
      )}

      {waiting.length > 0 && (
        <Panel title="En attente du paiement du client" action={<Count n={waiting.length} />}>
          <List>
            {waiting.map((r) => (
              <Row key={r.id} r={r}>
                <button type="button" onClick={() => setConfirming(toConfirm(r))} className={btn("secondary", "sm")}>
                  <T>Encaisser</T>
                </button>
                {price(r)}
                {r.status !== "converted" && cancel(r)}
              </Row>
            ))}
          </List>
        </Panel>
      )}

      {done.length > 0 && (
        <Panel title="Inscriptions terminées ou annulées">
          <List>
            {done.slice(0, 50).map((r) => (
              <Row key={r.id} r={r}>
                {r.clientId && (
                  <Link href={`/insights/clients/${r.clientId}`} className={btn("secondary", "sm")}>
                    <T>Fiche client</T>
                  </Link>
                )}
              </Row>
            ))}
          </List>
        </Panel>
      )}

      <ConfirmPaymentDialog payment={confirming} coaches={coaches} today={today} onClose={() => setConfirming(null)} />
      <ChangePaymentDialog change={change} onClose={() => setChange(null)} />
      <PriceDialog key={pricing?.id ?? "none"} row={pricing} onClose={() => setPricing(null)} />
      <Dialog open={!!cancelling} onClose={() => setCancelling(null)} title="Annuler cette inscription" description={cancelling?.name}>
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => cancelRegistrationAction(cancelling!.id),
              () => setCancelling(null),
            );
          }}
        >
          <p className="text-sm text-in-muted">
            <T>Le client ne pourra plus payer depuis sa page d’inscription.</T>
          </p>
          <DialogButtons busy={busy} onCancel={() => setCancelling(null)} label="Annuler l’inscription" danger />
        </form>
      </Dialog>
    </div>
  );
}

const List = ({ children }: { children: React.ReactNode }) => <ul className="divide-y divide-in-border">{children}</ul>;
const Count = ({ n }: { n: number }) => <span className="text-xs text-in-muted tabular-nums">{n}</span>;

function Row({ r, children }: { r: RegistrationRow; children: React.ReactNode }) {
  return (
    <li className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0 text-sm">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
          {r.name}
          <span className="font-normal text-in-muted">
            <T>Pack {planInfo(r.plan).name}</T>
          </span>
          {r.amount !== null && <span className="tabular-nums">{formatPrice(r.amount)}</span>}
          {r.paymentStatus === "rejected" && (
            <Pill tone="urgent">
              <T>Non reçu</T>
            </Pill>
          )}
          {r.paymentStatus === "paid" && (
            <Pill tone="ok">
              <T>Payé</T>
            </Pill>
          )}
          {(r.status === "cancelled" || r.paymentStatus === "cancelled") && (
            <Pill tone="neutral">
              <T>Annulé</T>
            </Pill>
          )}
        </p>
        {r.reference && (
          <p className="mt-0.5 text-in-muted">
            <T>{methodLabel(r.method)}</T> <T>· réf.</T> <span className="font-mono text-in-fg select-all">{r.reference}</span>
          </p>
        )}
        <p className="mt-0.5 text-xs text-in-muted">
          <a href={`tel:${r.phone.replace(/\s/g, "")}`} className="hover:underline">
            {r.phone}
          </a>
          {" · "}
          <a href={`mailto:${r.email}`} className="hover:underline">
            {r.email}
          </a>
          {" · "}
          <T>{r.when}</T>
        </p>
        {r.code && (
          <p className="mt-0.5 text-xs text-in-muted">
            <T>
              Code {r.code} de {r.referrer ?? "un ancien client"}, remise de {formatPrice(r.discount)}
            </T>
          </p>
        )}
        {r.goals && <p className="mt-1.5 max-w-2xl text-xs whitespace-pre-line text-in-muted">{r.goals}</p>}
      </div>
      <div className="flex shrink-0 flex-wrap gap-1.5">{children}</div>
    </li>
  );
}

function PriceDialog({ row, onClose }: { row: RegistrationRow | null; onClose: () => void }) {
  const { busy, run } = useAction();
  const min = planInfo("premium").price;
  const [price, setPrice] = useState(String(row?.listPrice ?? ""));
  return (
    <Dialog
      open={!!row}
      onClose={onClose}
      title="Tarif du pack Premium"
      description="Selon les besoins nutritionnels, les repas, les ingrédients, la livraison et la complexité."
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => setPremiumPriceAction({ id: row!.id, price: Number(price) }), onClose);
        }}
      >
        <Field label="Tarif (FCFA)" htmlFor="premium-price" hint={`À partir de ${formatPrice(min)}. Le client reçoit le tarif par e-mail.`}>
          <input id="premium-price" type="number" inputMode="numeric" min={min} step={1} required value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} />
        </Field>
        {row && row.discount > 0 && (
          <p className="text-sm text-in-muted">
            <T>Une remise de {formatPrice(row.discount)} sera déduite (code utilisé à l’inscription).</T>
          </p>
        )}
        <DialogButtons busy={busy} onCancel={onClose} label="Fixer le tarif" />
      </form>
    </Dialog>
  );
}
