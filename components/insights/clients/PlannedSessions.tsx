"use client";

import { T } from "@/components/insights/i18n";
import { useActionState, useState, useTransition } from "react";
import { cancelBookingAction, scheduleBookingAction, type FormState } from "@/app/(insights)/insights/actions";
import { formatDate, formatWeekday } from "@/lib/insights/domain/dates";
import type { CancellationAllowance } from "@/lib/insights/domain/bookings";
import { Dialog } from "../Dialog";
import { IconCalendar, IconPlus } from "../icons";
import { btn, EmptyState, Field, inputCls, Pill } from "../ui";
import { useToast } from "../Toaster";

type PlannedBooking = { id: string; date: string; time: string };

/** Coach view of the sessions planned for the client, which the client sees in their space. */
export function PlannedSessions({
  clientId,
  bookings,
  cancellations,
  canSchedule,
  today,
}: {
  clientId: string;
  bookings: PlannedBooking[];
  cancellations: CancellationAllowance | null;
  canSchedule: boolean;
  today: string;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [cancelling, startCancel] = useTransition();
  const [target, setTarget] = useState<PlannedBooking | null>(null);
  const schedule = scheduleBookingAction.bind(null, clientId);
  const [state, formAction, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const result = await schedule(prev, fd);
    if (result.ok) {
      setOpen(false);
      toast({ tone: "success", title: result.message ?? "Séance planifiée." });
    }
    return result;
  }, {});
  const e = state.errors ?? {};

  const confirmCancel = () =>
    target &&
    startCancel(async () => {
      const r = await cancelBookingAction(target.id);
      setTarget(null);
      toast(r.ok ? { tone: "success", title: r.message ?? "Séance annulée." } : { tone: "error", title: r.message ?? "Erreur." });
    });

  return (
    <section className="rounded-xl border border-in-border bg-in-surface">
      <header className="flex min-h-13 flex-wrap items-center justify-between gap-3 border-b border-in-border px-5 py-2">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-semibold"><T>Séances planifiées</T></h2>
          {cancellations && (
            <Pill tone={cancellations.locked ? "urgent" : cancellations.used > 0 ? "warn" : "neutral"}>
              <T>{cancellations.used}/{cancellations.max} annulations du client</T>
            </Pill>
          )}
        </div>
        {canSchedule && (
          <button type="button" onClick={() => setOpen(true)} className={btn("secondary", "sm")}>
            <IconPlus className="h-4 w-4" />
            <T>Planifier</T>
          </button>
        )}
      </header>

      {bookings.length === 0 ? (
        <EmptyState
          icon={<IconCalendar />}
          title="Aucune séance planifiée"
          text="Les séances planifiées apparaissent aussi dans l’espace du client, qui peut en annuler deux par pack."
        />
      ) : (
        <ul className="divide-y divide-in-border">
          {bookings.map((b) => (
            <li key={b.id} className="flex items-center gap-4 px-5 py-3">
              <span className="flex h-10 w-12 shrink-0 flex-col items-center justify-center rounded-md bg-in-accent-soft text-in-accent-text">
                <span className="text-[0.65rem] leading-none uppercase"><T>{formatWeekday(b.date)}</T></span>
                <span className="mt-0.5 text-sm leading-none font-semibold">{b.date.slice(8)}</span>
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium"><T>{formatDate(b.date)}</T></p>
                <p className="text-xs text-in-muted">
                  <T>{b.time}
                  {b.date === today && " · aujourd’hui"}</T>
                </p>
              </div>
              <button type="button" onClick={() => setTarget(b)} className={btn("ghost", "sm")}>
                <T>Annuler</T>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={open}
        onClose={() => !pending && setOpen(false)}
        title="Planifier une séance"
        description="Le client la verra dans son espace et pourra l’annuler s’il lui reste des annulations."
      >
        <form action={formAction} noValidate className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Date" htmlFor="booking-date" error={e.date}>
              <input id="booking-date" name="date" type="date" min={today} defaultValue={today} className={inputCls} />
            </Field>
            <Field label="Heure" htmlFor="booking-time" error={e.time}>
              <input id="booking-time" name="time" type="time" step={900} defaultValue="18:00" className={inputCls} />
            </Field>
          </div>
          {state.message && !state.ok && (
            <p role="alert" className="text-[0.8rem] text-in-urgent">
              <T>{state.message}</T>
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setOpen(false)} disabled={pending} className={btn("secondary")}>
              <T>Fermer</T>
            </button>
            <button type="submit" disabled={pending} className={btn("primary")}>
              <T>{pending ? "Enregistrement…" : "Planifier la séance"}</T>
            </button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={!!target}
        onClose={() => !cancelling && setTarget(null)}
        title="Annuler cette séance ?"
        description={
          target && (
            <>
              <T>Séance du {formatDate(target.date)} à {target.time}. Une annulation faite par le coach ne compte pas
              dans la limite du client.</T>
            </>
          )
        }
      >
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => setTarget(null)} disabled={cancelling} className={btn("secondary")}>
            <T>Garder la séance</T>
          </button>
          <button type="button" onClick={confirmCancel} disabled={cancelling} className={btn("danger")}>
            <T>{cancelling ? "Annulation…" : "Annuler la séance"}</T>
          </button>
        </div>
      </Dialog>
    </section>
  );
}
