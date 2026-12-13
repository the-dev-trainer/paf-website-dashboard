"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import {
  saveConsultationAction,
  setConsultationPaidAction,
  setConsultationStatusAction,
  type FormState,
} from "@/app/(insights)/insights/actions";
import type { ConsultationStatus, PaymentMethod, PaymentStatus } from "@/lib/insights/types";
import { paymentLabel } from "@/lib/payment";
import { Dialog } from "../Dialog";
import { IconCalendar, IconCheck, IconClose, IconEdit, IconPlus, IconUndo } from "../icons";
import { btn, EmptyState, Field, inputCls, Pill } from "../ui";
import { useToast } from "../Toaster";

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
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
  paymentReference: string | null;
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
};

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
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("upcoming");
  // Opened directly from "Planifier une consultation" on the overview.
  const [editing, setEditing] = useState<ConsultationRow | "new" | null>(() => (params.has("nouvelle") ? "new" : null));
  const [busy, startTransition] = useTransition();

  // Clean the URL so a refresh does not reopen the form.
  useEffect(() => {
    if (params.has("nouvelle")) router.replace(pathname, { scroll: false });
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
      if (res.ok) toast({ tone: "success", title: message, body: `${r.clientName}, ${r.dateLabel}` });
      else toast({ tone: "error", title: "Action impossible", body: res.message });
    });

  const setPaid = (r: ConsultationRow, paid: boolean) =>
    startTransition(async () => {
      const res = await setConsultationPaidAction(r.id, paid);
      if (res.ok)
        toast({
          tone: "success",
          title: paid ? "Paiement confirmé" : "Paiement remis en attente",
          body: paid ? `${r.clientName} voit maintenant « Paiement réussi ».` : `${r.clientName}, ${r.dateLabel}`,
        });
      else toast({ tone: "error", title: "Action impossible", body: res.message });
    });

  return (
    <>
      <section className="overflow-hidden rounded-xl border border-in-border bg-in-surface">
        <div className="flex flex-col gap-3 border-b border-in-border p-3 sm:flex-row sm:items-center sm:justify-between">
          <div role="tablist" aria-label="Filtrer les consultations" className="-mx-1 flex gap-1 overflow-x-auto px-1">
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
                {t.label}
                <span className={`text-xs tabular-nums ${tab === t.key ? "" : "text-in-faint"}`}>{count(t.key)}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setEditing("new")} className={btn("primary", "sm")}>
            <IconPlus className="h-4 w-4" />
            Planifier une consultation
          </button>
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
                        {r.dateLabel} à {r.time.replace(":", "h")}
                      </span>
                    </p>
                    <p className="truncate text-xs text-in-muted">
                      {r.type} · {r.professionalName}
                      {r.notes && <span className="text-in-faint"> · {r.notes}</span>}
                    </p>
                    {r.paymentStatus !== "none" && r.paymentMethod && (
                      <p className="mt-0.5 text-xs text-in-muted">
                        {paymentLabel(r.paymentMethod)}
                        {r.paymentReference ? (
                          <>
                            {" "}· réf. <span className="font-medium text-in-fg select-all">{r.paymentReference}</span>
                          </>
                        ) : (
                          " · référence pas encore envoyée"
                        )}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                  {r.paymentStatus !== "none" && r.status !== "cancelled" && (
                    <Pill tone={PAYMENT[r.paymentStatus].tone}>{PAYMENT[r.paymentStatus].label}</Pill>
                  )}
                  <Pill tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Pill>
                  {(r.paymentStatus === "pending" || r.paymentStatus === "submitted") && r.status !== "cancelled" && (
                    <button type="button" disabled={busy} onClick={() => setPaid(r, true)} className={btn("primary", "sm")}>
                      <IconCheck className="h-4 w-4" />
                      Paiement reçu
                    </button>
                  )}
                  {r.paymentStatus === "paid" && (
                    <button type="button" disabled={busy} onClick={() => setPaid(r, false)} className={btn("ghost", "sm")}>
                      <IconUndo className="h-4 w-4" />
                      Annuler le paiement
                    </button>
                  )}
                  {r.status === "scheduled" && (
                    <>
                      <button type="button" disabled={busy} onClick={() => setStatus(r, "completed", "Consultation effectuée")} className={btn("ghost", "sm")}>
                        <IconCheck className="h-4 w-4" />
                        Effectuée
                      </button>
                      <button type="button" disabled={busy} onClick={() => setStatus(r, "cancelled", "Consultation annulée")} className={btn("ghost", "sm")}>
                        <IconClose className="h-4 w-4" />
                        Annuler
                      </button>
                    </>
                  )}
                  {r.status === "cancelled" && (
                    <button type="button" disabled={busy} onClick={() => setStatus(r, "scheduled", "Consultation replanifiée")} className={btn("ghost", "sm")}>
                      <IconUndo className="h-4 w-4" />
                      Rétablir
                    </button>
                  )}
                  <button type="button" onClick={() => setEditing(r)} aria-label={`Modifier la consultation de ${r.clientName}`} className={btn("ghost", "sm")}>
                    <IconEdit className="h-4 w-4" />
                    <span className="sm:sr-only">Modifier</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConsultationDialog
        key={editing === "new" ? "new" : (editing?.id ?? "closed")}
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
  editing: ConsultationRow | "new" | null;
  onClose: () => void;
  today: string;
  types: readonly string[];
  clients: { id: string; name: string }[];
  professionals: { id: string; name: string }[];
}) {
  const toast = useToast();
  const row = editing && editing !== "new" ? editing : null;
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const result = await saveConsultationAction(row?.id ?? null, prev, fd);
    if (result.ok) {
      toast({ tone: "success", title: result.message ?? "Consultation enregistrée." });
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
      title={row ? "Modifier la consultation" : "Planifier une consultation"}
    >
      <form action={action} noValidate className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Client" htmlFor="c-client" error={e.clientId}>
            <select id="c-client" name="clientId" value={clientId} onChange={(ev) => setClientId(ev.target.value)} className={inputCls}>
              <option value="">Personne sans fiche client</option>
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
              <input id="c-name" name="clientName" defaultValue={row && !row.clientId ? row.clientName : ""} className={inputCls} aria-invalid={!!e.clientName || undefined} />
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
          <Field label="Date" htmlFor="c-date" error={e.date}>
            <input id="c-date" name="date" type="date" defaultValue={row?.date ?? today} className={inputCls} aria-invalid={!!e.date || undefined} />
          </Field>
          <Field label="Heure" htmlFor="c-time" error={e.time}>
            <input id="c-time" name="time" type="time" step={900} defaultValue={row?.time ?? "10:00"} className={inputCls} aria-invalid={!!e.time || undefined} />
          </Field>
          {row && (
            <Field label="Statut" htmlFor="c-status">
              <select id="c-status" name="status" defaultValue={row.status} className={inputCls}>
                <option value="scheduled">Planifiée</option>
                <option value="completed">Effectuée</option>
                <option value="cancelled">Annulée</option>
              </select>
            </Field>
          )}
        </div>
        <Field label="Notes" htmlFor="c-notes" error={e.notes}>
          <textarea id="c-notes" name="notes" rows={3} defaultValue={row?.notes ?? ""} className={`${inputCls} h-auto py-2.5`} />
        </Field>
        {state.message && !state.ok && (
          <p role="alert" className="text-[0.8rem] text-in-urgent">
            {state.message}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={pending} className={btn("secondary")}>
            Annuler
          </button>
          <button type="submit" disabled={pending} className={btn("primary")}>
            {pending ? "Enregistrement…" : row ? "Enregistrer" : "Planifier"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
