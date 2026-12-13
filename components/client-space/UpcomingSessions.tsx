"use client";

import { useState, useTransition } from "react";
import { cancelMyBookingAction } from "@/app/(insights)/espace-client/actions";
import { Dialog } from "@/components/insights/Dialog";
import { IconCalendar } from "@/components/insights/icons";
import { useToast } from "@/components/insights/Toaster";
import { btn, EmptyState } from "@/components/insights/ui";
import { formatDate, formatWeekday } from "@/lib/insights/domain/dates";
import type { CancellationAllowance } from "@/lib/insights/domain/bookings";

type Upcoming = { id: string; date: string; time: string };

export function UpcomingSessions({
  bookings,
  allowance,
  today,
}: {
  bookings: Upcoming[];
  allowance: CancellationAllowance;
  today: string;
}) {
  const toast = useToast();
  const [target, setTarget] = useState<Upcoming | null>(null);
  const [pending, start] = useTransition();

  const askCancel = (b: Upcoming) => {
    if (allowance.locked) {
      toast({
        tone: "error",
        title: "Vous ne pouvez plus annuler",
        body: `Vous avez déjà annulé ${allowance.max} séances sur ce pack. Contactez votre coach si besoin.`,
      });
      return;
    }
    setTarget(b);
  };

  const confirm = () =>
    target &&
    start(async () => {
      const r = await cancelMyBookingAction(target.id);
      setTarget(null);
      toast({ tone: r.ok ? (r.locked ? "warning" : "success") : "error", title: r.message });
    });

  if (bookings.length === 0)
    return (
      <EmptyState
        icon={<IconCalendar />}
        title="Aucune séance planifiée"
        text="Votre coach planifie vos prochaines séances. Elles apparaîtront ici."
      />
    );

  return (
    <>
      <ul className="divide-y divide-in-border">
        {bookings.map((b) => (
          <li key={b.id} className="flex items-center gap-4 px-5 py-3.5">
            <span className="flex h-11 w-12 shrink-0 flex-col items-center justify-center rounded-md bg-in-accent-soft text-in-accent-text">
              <span className="text-[0.65rem] leading-none uppercase">{formatWeekday(b.date)}</span>
              <span className="mt-0.5 text-base leading-none font-semibold">{Number(b.date.slice(8))}</span>
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{formatDate(b.date)}</p>
              <p className="text-xs text-in-muted">
                {b.time}
                {b.date === today && " · aujourd’hui"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => askCancel(b)}
              aria-disabled={allowance.locked || undefined}
              className={`${btn("ghost", "sm")} ${allowance.locked ? "opacity-50" : ""}`}
            >
              Annuler
            </button>
          </li>
        ))}
      </ul>

      <Dialog
        open={!!target}
        onClose={() => !pending && setTarget(null)}
        title="Annuler cette séance ?"
        description={
          target && (
            <>
              Séance du {formatDate(target.date)} à {target.time}.{" "}
              {allowance.left === 1
                ? "C’est votre dernière annulation possible sur ce pack : après celle ci, vous ne pourrez plus annuler."
                : `Il vous restera ${allowance.left - 1} annulation possible sur ce pack.`}
            </>
          )
        }
      >
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => setTarget(null)} disabled={pending} className={btn("secondary")}>
            Garder la séance
          </button>
          <button type="button" onClick={confirm} disabled={pending} className={btn("danger")}>
            {pending ? "Annulation…" : "Annuler la séance"}
          </button>
        </div>
      </Dialog>
    </>
  );
}
