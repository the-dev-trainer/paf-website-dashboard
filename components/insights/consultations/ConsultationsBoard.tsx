"use client";

import { T, useTr } from "@/components/insights/i18n";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import {
  saveConsultationAction,
  reviewConsultationPaymentAction,
  setConsultationStatusAction,
  startConsultationAction,
  type FormState,
} from "@/app/(insights)/insights/actions";
import { decideAppointmentAction } from "@/app/(insights)/insights/budget/actions";
import type { ConsultationStatus, PaymentMethod, PaymentStatus } from "@/lib/insights/types";
import { paymentLabel } from "@/lib/payment";
import { formatPrice } from "@/lib/site";
import { Dialog } from "../Dialog";
import { IconCalendar, IconCheck, IconClose, IconEdit, IconPlus, IconUndo } from "../icons";
import { btn, EmptyState, Field, inputCls, Pill } from "../ui";
import { useToast } from "../Toaster";
import { StartDossierButton } from "../dossier/ReportActions";

export type ConsultationRow = {
  id: string;
  clientId: string | null;
  clientName: string;
  type: string;
  date: string;
  time: string;
  dateLabel: string;
  weekday: string;
  professionalId: string;
  professionalName: string;
  status: ConsultationStatus;
  notes: string;
  /** Asked from an online registration: an admin confirms or refuses it. */
  toApprove: boolean;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
  paymentReference: string | null;
  /** FCFA received so far (set with "Paiement insuffisant"). */
  paymentAmountReceived: number | null;
  /** Price of the consultation in FCFA, for online bookings. */
  price: number | null;
  /** The consultation form and its compte rendu, if started. */
  dossier: { status: "draft" | "completed"; sentAt: string | null } | null;
};

const TABS = [
  { key: "upcoming", label: "À venir" },
  { key: "past", label: "Passées" },
  { key: "cancelled", label: "Annulées" },
  { key: "all", label: "Toutes" },
] as const;
type Tab = (typeof TABS)[number]["key"];

const PAYMENT: Record<Exclude<PaymentStatus, "none">, { label: string; tone: "ok" | "warn" | "urgent" }> = {
  pending: { label: "Paiement en attente", tone: "urgent" },
  submitted: { label: "Paiement à vérifier", tone: "warn" },
  paid: { label: "Payé", tone: "ok" },
  rejected: { label: "Paiement non reçu", tone: "urgent" },
  insufficient: { label: "Paiement insuffisant", tone: "warn" },
};

/** Payments a coach still has to answer (or may answer again after a new reference). */
const TO_REVIEW: PaymentStatus[] = ["pending", "submitted", "rejected", "insufficient"];

/** Commencer la consultation (opens its form) → Continuer → Compte rendu (sent or not). */
function DossierLink({ row: r }: { row: ConsultationRow }) {
  const base = `/insights/consultations/${r.id}`;
  if (!r.dossier)
    return (
      <StartDossierButton consultationId={r.id} href={`${base}/dossier`} label="Commencer la consultation" size="sm" variant="secondary" />
    );
  if (r.dossier.status === "draft")
    return (
      <Link href={`${base}/dossier`} className={btn("secondary", "sm")}>
        <T>Continuer le dossier</T>
      </Link>
    );
  return (
    <>
      <Pill tone={r.dossier.sentAt ? "ok" : "warn"}><T>{r.dossier.sentAt ? "Compte rendu envoyé" : "Compte rendu à envoyer"}</T></Pill>
      <Link href={`${base}/compte-rendu`} className={btn("secondary", "sm")}>
        <T>Compte rendu</T>
      </Link>
    </>
  );
}

type Editing = ConsultationRow | "new" | "start" | null;

const STATUS: Record<ConsultationStatus, { label: string; tone: "ok" | "neutral" | "done" }> = {
  scheduled: { label: "Planifiée", tone: "done" },
  completed: { label: "Effectuée", tone: "ok" },
  cancelled: { label: "Annulée", tone: "neutral" },
};

export function ConsultationsBoard({
  rows,
  today,
  types,
  clients,
  professionals,
}: {
  rows: ConsultationRow[];
  today: string;
  types: readonly string[];
  clients: { id: string; name: string }[];
  professionals: { id: string; name: string }[];
}) {
  const tr = useTr();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("upcoming");
  // Opened directly from "Planifier" / "Commencer une consultation" on the overview.
  const [editing, setEditing] = useState<Editing>(() => (params.has("commencer") ? "start" : params.has("nouvelle") ? "new" : null));
  const [busy, startTransition] = useTransition();

  // Clean the URL so a refresh does not reopen the form.
  useEffect(() => {
    if (params.has("nouvelle") || params.has("commencer")) router.replace(pathname, { scroll: false });
  }, [params, router, pathname]);

  const isPast = (r: ConsultationRow) => r.date < today || r.status === "completed";
  const filtered = rows.filter((r) => {
    if (tab === "upcoming") return r.status === "scheduled" && r.date >= today;
    if (tab === "past") return r.status !== "cancelled" && isPast(r);
    if (tab === "cancelled") return r.status === "cancelled";
    return true;
  });
  if (tab === "past" || tab === "all") filtered.reverse();
  const count = (t: Tab) =>
    rows.filter((r) =>
      t === "upcoming"
        ? r.status === "scheduled" && r.date >= today
        : t === "past"
          ? r.status !== "cancelled" && isPast(r)
          : t === "cancelled"
            ? r.status === "cancelled"
            : true,
    ).length;

  const setStatus = (r: ConsultationRow, status: ConsultationStatus, message: string) =>
    startTransition(async () => {
      const res = await setConsultationStatusAction(r.id, status);
      if (res.ok)
        toast({
          tone: "success",
          title: message,
          body: `${r.clientName}, ${r.dateLabel}`,
        });
      else toast({ tone: "error", title: "Action impossible", body: res.message });
    });

  const approve = (r: ConsultationRow, accept: boolean) =>
    startTransition(async () => {
      const res = await decideAppointmentAction({ id: r.id, accept });
      toast(res.ok ? { tone: "success", title: res.message } : { tone: "error", title: "Action impossible", body: res.message });
    });

  const [insufficient, setInsufficient] = useState<ConsultationRow | null>(null);
  const review = (r: ConsultationRow, decision: "paid" | "rejected" | "undo") =>
    startTransition(async () => {
      const res = await reviewConsultationPaymentAction(r.id, decision);
      if (res.ok)
        toast({
          tone: "success",
          title: decision === "paid" ? "Paiement accepté" : decision === "rejected" ? "Paiement marqué non reçu" : "Paiement remis à vérifier",
          body:
            decision === "paid"
              ? `${r.clientName} voit maintenant « Paiement réussi ».`
              : decision === "rejected"
                ? `${r.clientName} est invité à vérifier son paiement et à renvoyer une référence.`
                : `${r.clientName}, ${r.dateLabel}`,
        });
      else toast({ tone: "error", title: "Action impossible", body: res.message });
    });

  return (
    <>
      <section className="overflow-hidden rounded-xl border border-in-border bg-in-surface">
        <div className="flex flex-col gap-3 border-b border-in-border p-3 sm:flex-row sm:items-center sm:justify-between">
          <div role="tablist" aria-label={tr("Filtrer les consultations")} className="-mx-1 flex gap-1 overflow-x-auto px-1">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={`flex h-8 shrink-0 items-center gap-2 rounded-lg px-3 text-[0.8rem] font-medium transition-colors ${
                  tab === t.key ? "bg-in-accent-soft text-in-accent-text" : "text-in-muted hover:bg-in-subtle hover:text-in-fg"
                }`}
              >
                <T>{t.label}</T>
                <span className={`text-xs tabular-nums ${tab === t.key ? "" : "text-in-faint"}`}>{count(t.key)}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setEditing("new")} className={btn("secondary", "sm")}>
              <IconCalendar className="h-4 w-4" />
              <T>Planifier une consultation</T>
            </button>
            <button type="button" onClick={() => setEditing("start")} className={btn("primary", "sm")}>
              <IconPlus className="h-4 w-4" />
              <T>Commencer une consultation</T>
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<IconCalendar />}
            title={tab === "upcoming" ? "Aucune consultation à venir" : "Aucune consultation ici"}
            text={tab === "upcoming" ? "Planifiez une consultation pour la retrouver dans l’agenda." : undefined}
          />
        ) : (
          <ul className={`divide-y divide-in-border transition-opacity ${busy ? "opacity-60" : ""}`}>
            {filtered.map((r) => (
              <li key={r.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <span className="flex w-12 shrink-0 flex-col items-center rounded-lg border border-in-border py-1.5 leading-none">
                    <span className="text-[0.62rem] font-medium text-in-muted uppercase">{r.weekday}</span>
                    <span className="mt-1 text-base font-semibold tabular-nums">{r.date.slice(8, 10)}</span>
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-2 text-sm font-medium">
                      {r.clientId ? (
                        <Link href={`/insights/clients/${r.clientId}`} className="hover:underline">
                          {r.clientName}
                        </Link>
                      ) : (
                        r.clientName
                      )}
                      <span className="text-xs font-normal text-in-muted">
                        <T>{r.dateLabel} à {r.time.replace(":", "h")}</T>
                      </span>
                    </p>
                    <p className="truncate text-xs text-in-muted">
                      <T>{r.type} · {r.professionalName}</T>
                      {r.notes && <span className="text-in-faint"> · {r.notes}</span>}
                    </p>
                    {r.paymentStatus !== "none" && r.paymentMethod && (
                      <p className="mt-0.5 text-xs text-in-muted">
                        {paymentLabel(r.paymentMethod)}
                        {r.paymentReference ? (
                          <>
                            {" "}
                            <T>· réf.</T> <span className="font-medium text-in-fg select-all">{r.paymentReference}</span>
                          </>
                        ) : (
                          <T> · référence pas encore envoyée</T>
                        )}
                        {r.paymentStatus === "insufficient" && r.price !== null && (
                          <span className="text-in-warn">
                            {" "}
                            <T>· {formatPrice(r.paymentAmountReceived ?? 0)} reçus sur {formatPrice(r.price)}</T>
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                  {r.paymentStatus !== "none" && r.status !== "cancelled" && (
                    <Pill tone={PAYMENT[r.paymentStatus].tone}><T>{PAYMENT[r.paymentStatus].label}</T></Pill>
                  )}
                  <Pill tone={r.toApprove ? "warn" : STATUS[r.status].tone}><T>{r.toApprove ? "À confirmer" : STATUS[r.status].label}</T></Pill>
                  {r.toApprove && (
                    <>
                      <button type="button" disabled={busy} onClick={() => approve(r, true)} className={btn("primary", "sm")}>
                        <IconCheck className="h-4 w-4" />
                        <T>Confirmer</T>
                      </button>
                      <button type="button" disabled={busy} onClick={() => approve(r, false)} className={btn("ghost", "sm")}>
                        <IconClose className="h-4 w-4" />
                        <T>Refuser</T>
                      </button>
                    </>
                  )}
                  {TO_REVIEW.includes(r.paymentStatus) && r.status !== "cancelled" && (
                    <>
                      <button type="button" disabled={busy} onClick={() => review(r, "paid")} className={btn("primary", "sm")}>
                        <IconCheck className="h-4 w-4" />
                        <T>Paiement reçu</T>
                      </button>
                      {r.paymentStatus !== "rejected" && (
                        <button type="button" disabled={busy} onClick={() => review(r, "rejected")} className={btn("ghost", "sm")}>
                          <IconClose className="h-4 w-4" />
                          <T>Non reçu</T>
                        </button>
                      )}
                      {r.price !== null && (
                        <button type="button" disabled={busy} onClick={() => setInsufficient(r)} className={btn("ghost", "sm")}>
                          <T>Insuffisant</T>
                        </button>
                      )}
                    </>
                  )}
                  {(r.paymentStatus === "paid" || r.paymentStatus === "rejected" || r.paymentStatus === "insufficient") && (
                    <button type="button" disabled={busy} onClick={() => review(r, "undo")} className={btn("ghost", "sm")}>
                      <IconUndo className="h-4 w-4" />
                      <T>{r.paymentStatus === "paid" ? "Annuler le paiement" : "Remettre à vérifier"}</T>
                    </button>
                  )}
                  {r.status === "scheduled" && !r.toApprove && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setStatus(r, "completed", "Consultation effectuée")}
                        className={btn("ghost", "sm")}
                      >
                        <IconCheck className="h-4 w-4" />
                        <T>Effectuée</T>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setStatus(r, "cancelled", "Consultation annulée")}
                        className={btn("ghost", "sm")}
                      >
                        <IconClose className="h-4 w-4" />
                        <T>Annuler</T>
                      </button>
                    </>
                  )}
                  {r.status === "cancelled" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setStatus(r, "scheduled", "Consultation replanifiée")}
                      className={btn("ghost", "sm")}
                    >
                      <IconUndo className="h-4 w-4" />
                      <T>Rétablir</T>
                    </button>
                  )}
                  {r.status !== "cancelled" && !r.toApprove && <DossierLink row={r} />}
                  <button
                    type="button"
                    onClick={() => setEditing(r)}
                    aria-label={tr(`Modifier la consultation de ${r.clientName}`)}
                    className={btn("ghost", "sm")}
                  >
                    <IconEdit className="h-4 w-4" />
                    <span className="sm:sr-only"><T>Modifier</T></span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <InsufficientDialog key={`insufficient-${insufficient?.id ?? "closed"}`} row={insufficient} onClose={() => setInsufficient(null)} />

      <ConsultationDialog
        key={`edit-${typeof editing === "string" ? editing : (editing?.id ?? "closed")}`}
        editing={editing}
        onClose={() => setEditing(null)}
        today={today}
        types={types}
        clients={clients}
        professionals={professionals}
      />
    </>
  );
}

function ConsultationDialog({
  editing,
  onClose,
  today,
  types,
  clients,
  professionals,
}: {
  editing: Editing;
  onClose: () => void;
  today: string;
  types: readonly string[];
  clients: { id: string; name: string }[];
  professionals: { id: string; name: string }[];
}) {
  const toast = useToast();
  const row = typeof editing === "object" ? editing : null;
  // "Commencer": the consultation happens now, so no date or time to choose;
  // on success the server action opens its form.
  const starting = editing === "start";
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    if (starting) return startConsultationAction(prev, fd);
    const result = await saveConsultationAction(row?.id ?? null, prev, fd);
    if (result.ok) {
      toast({
        tone: "success",
        title: result.message ?? "Consultation enregistrée.",
      });
      onClose();
    }
    return result;
  }, {});
  const [clientId, setClientId] = useState(row?.clientId ?? "");
  const e = state.errors ?? {};

  return (
    <Dialog
      open={!!editing}
      onClose={() => !pending && onClose()}
      wide
      title={row ? "Modifier la consultation" : starting ? "Commencer une consultation" : "Planifier une consultation"}
    >
      <form action={action} noValidate className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Client" htmlFor="c-client" error={e.clientId}>
            <select id="c-client" name="clientId" value={clientId} onChange={(ev) => setClientId(ev.target.value)} className={inputCls}>
              <option value=""><T>Personne sans fiche client</T></option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          {clientId ? (
            <div className="hidden sm:block" />
          ) : (
            <Field label="Nom de la personne" htmlFor="c-name" error={e.clientName}>
              <input
                id="c-name"
                name="clientName"
                defaultValue={row && !row.clientId ? row.clientName : ""}
                className={inputCls}
                aria-invalid={!!e.clientName || undefined}
              />
            </Field>
          )}
          <Field label="Type" htmlFor="c-type" error={e.type}>
            <select id="c-type" name="type" defaultValue={row?.type ?? types[0]} className={inputCls}>
              {types.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="Professionnel" htmlFor="c-pro" error={e.professionalId}>
            <select id="c-pro" name="professionalId" defaultValue={row?.professionalId ?? professionals[0]?.id} className={inputCls}>
              {professionals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          {!starting && (
            <>
              <Field label="Date" htmlFor="c-date" error={e.date}>
                <input
                  id="c-date"
                  name="date"
                  type="date"
                  defaultValue={row?.date ?? today}
                  className={inputCls}
                  aria-invalid={!!e.date || undefined}
                />
              </Field>
              <Field label="Heure" htmlFor="c-time" error={e.time}>
                <input
                  id="c-time"
                  name="time"
                  type="time"
                  step={900}
                  defaultValue={row?.time ?? "10:00"}
                  className={inputCls}
                  aria-invalid={!!e.time || undefined}
                />
              </Field>
            </>
          )}
          {row && (
            <Field label="Statut" htmlFor="c-status">
              <select id="c-status" name="status" defaultValue={row.status} className={inputCls}>
                <option value="scheduled"><T>Planifiée</T></option>
                <option value="completed"><T>Effectuée</T></option>
                <option value="cancelled"><T>Annulée</T></option>
              </select>
            </Field>
          )}
        </div>
        <Field label="Notes" htmlFor="c-notes" error={e.notes}>
          <textarea id="c-notes" name="notes" rows={3} defaultValue={row?.notes ?? ""} className={`${inputCls} h-auto py-2.5`} />
        </Field>
        {state.message && !state.ok && (
          <p role="alert" className="text-[0.8rem] text-in-urgent">
            <T>{state.message}</T>
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={pending} className={btn("secondary")}>
            <T>Annuler</T>
          </button>
          <button type="submit" disabled={pending} className={btn("primary")}>
            <T>{starting
              ? pending
                ? "Ouverture du formulaire…"
                : "Commencer"
              : pending
                ? "Enregistrement…"
                : row
                  ? "Enregistrer"
                  : "Planifier"}</T>
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/** "Paiement insuffisant": the coach says how much arrived; the client is asked for the rest. */
function InsufficientDialog({ row, onClose }: { row: ConsultationRow | null; onClose: () => void }) {
  const toast = useToast();
  const [amount, setAmount] = useState(row?.paymentAmountReceived ? String(row.paymentAmountReceived) : "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const price = row?.price ?? 0;
  const value = Number(amount);
  const valid = amount.trim() !== "" && Number.isInteger(value) && value >= 0 && value < price;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!row) return;
    if (!valid) return setError(`Indiquez un montant entre 0 et ${formatPrice(price - 1)}.`);
    start(async () => {
      const res = await reviewConsultationPaymentAction(row.id, "insufficient", value);
      if (!res.ok) return setError(res.message ?? "Action impossible.");
      toast({
        tone: "success",
        title: "Paiement marqué insuffisant",
        body: `${row.clientName} est invité à envoyer les ${formatPrice(price - value)} restants.`,
      });
      onClose();
    });
  };

  return (
    <Dialog
      open={!!row}
      onClose={() => !pending && onClose()}
      title="Paiement insuffisant"
      description={row ? `${row.clientName}, ${row.type.toLowerCase()} · tarif ${formatPrice(price)}` : undefined}
    >
      <form onSubmit={submit} noValidate className="space-y-5">
        <Field label="Montant reçu (FCFA)" htmlFor="pay-received" error={error ?? undefined}>
          <input
            id="pay-received"
            inputMode="numeric"
            autoFocus
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value.replace(/[^0-9]/g, ""));
              setError(null);
            }}
            className={inputCls}
            aria-invalid={!!error || undefined}
          />
        </Field>
        {valid && (
          <p className="text-[0.8rem] text-in-muted">
            <T>Le client verra « Paiement insuffisant » et devra envoyer les</T>{" "}
            <span className="font-medium text-in-fg">{formatPrice(price - value)}</span> <T>restants.</T>
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={pending} className={btn("secondary")}>
            <T>Annuler</T>
          </button>
          <button type="submit" disabled={pending} className={btn("primary")}>
            <T>{pending ? "Enregistrement…" : "Confirmer"}</T>
          </button>
        </div>
      </form>
    </Dialog>
  );
}
