"use client";

import { useActionState, useState } from "react";
import { voidSessionAction, type FormState } from "@/app/(insights)/insights/actions";
import { formatDate, formatRelative } from "@/lib/insights/domain/dates";
import type { TrainingSession } from "@/lib/insights/types";
import { Dialog } from "../Dialog";
import { IconSessions, IconUndo } from "../icons";
import { btn, EmptyState, inputCls } from "../ui";
import { useToast } from "../Toaster";

export function SessionHistory({ sessions, total }: { sessions: TrainingSession[]; total: number }) {
  const [target, setTarget] = useState<TrainingSession | null>(null);

  // Number completed sessions in chronological order (voided ones are not counted).
  const order = new Map<string, number>();
  [...sessions]
    .filter((s) => s.status === "completed")
    .sort((a, b) => a.performedOn.localeCompare(b.performedOn) || a.recordedAt.localeCompare(b.recordedAt))
    .forEach((s, i) => order.set(s.id, i + 1));

  if (sessions.length === 0) {
    return <EmptyState icon={<IconSessions />} title="Aucune séance sur ce pack" text="Les séances confirmées apparaîtront ici." />;
  }

  return (
    <>
      <ol className="divide-y divide-in-border">
        {sessions.map((s) => {
          const voided = s.status === "voided";
          return (
            <li key={s.id} className="flex items-center gap-4 px-5 py-3">
              <span
                className={`flex h-8 w-12 shrink-0 items-center justify-center rounded-md text-xs font-semibold tabular-nums ${
                  voided ? "bg-in-subtle text-in-faint" : "bg-in-accent-soft text-in-accent-text"
                }`}
              >
                {voided ? "Ann." : `${order.get(s.id)}/${total}`}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-medium ${voided ? "text-in-faint line-through" : ""}`}>
                  Séance du {formatDate(s.performedOn)}
                </p>
                <p className="truncate text-xs text-in-muted">
                  {voided
                    ? `Annulée ${s.voidedAt ? formatRelative(s.voidedAt) : ""} : ${s.voidReason}`
                    : `Enregistrée ${formatRelative(s.recordedAt)}`}
                </p>
              </div>
              {!voided && (
                <button type="button" onClick={() => setTarget(s)} className={btn("ghost", "sm")}>
                  <IconUndo className="h-4 w-4" />
                  Corriger
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <VoidDialog key={target?.id ?? "none"} session={target} onClose={() => setTarget(null)} />
    </>
  );
}

function VoidDialog({ session, onClose }: { session: TrainingSession | null; onClose: () => void }) {
  const toast = useToast();
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const result = await voidSessionAction(prev, fd);
    if (result.ok) {
      toast({ tone: "success", title: "Séance corrigée", body: result.message });
      onClose();
    }
    return result;
  }, {});

  return (
    <Dialog
      open={!!session}
      onClose={() => !pending && onClose()}
      title="Corriger une séance"
      description={session ? `Séance du ${formatDate(session.performedOn)}` : undefined}
    >
      <form action={action}>
        <input type="hidden" name="sessionId" value={session?.id ?? ""} />
        <p className="text-sm leading-relaxed text-in-muted">
          La séance sera marquée comme annulée et ne sera plus comptée. Elle reste visible dans l’historique avec la raison indiquée.
        </p>
        <label htmlFor="reason" className="mt-5 mb-1.5 block text-[0.8rem] font-medium">
          Raison de la correction
        </label>
        <textarea
          id="reason"
          name="reason"
          rows={3}
          required
          minLength={3}
          maxLength={240}
          placeholder="Ex. : séance enregistrée sur le mauvais client"
          className={`${inputCls} h-auto py-2.5`}
        />
        {state.message && !state.ok && (
          <p role="alert" className="mt-3 text-[0.8rem] text-in-urgent">
            {state.message}
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={pending} className={btn("secondary")}>
            Annuler
          </button>
          <button type="submit" disabled={pending} className={btn("danger")}>
            {pending ? "Correction…" : "Annuler cette séance"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
