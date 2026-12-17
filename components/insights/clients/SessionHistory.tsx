"use client";

import { T, useTr } from "@/components/insights/i18n";
import { useActionState, useState } from "react";
import { voidSessionAction, type FormState } from "@/app/(insights)/insights/actions";
import { formatDate, formatRelative } from "@/lib/insights/domain/dates";
import type { TrainingSession } from "@/lib/insights/types";

/**
 * What the browser receives for one session. Without the right to see
 * feedback (non-admin coaches), the answers and ratings are left out on the
 * server, not just hidden: see `sessionView`.
 */
export type SessionView = Omit<TrainingSession, "requestId" | "coachId" | "clientId" | "packId"> & { hasFeedback: boolean };
import { Dialog } from "../Dialog";
import { IconCheck, IconSessions, IconUndo } from "../icons";
import { btn, EmptyState, inputCls } from "../ui";
import { useToast } from "../Toaster";
import { FeedbackDetails, RatingBadge } from "./SessionFeedback";

export function SessionHistory({
  sessions,
  total,
  clientHasAccess,
  showFeedback,
}: {
  sessions: SessionView[];
  total: number;
  /** Ratings and written feedback: admins only. */
  showFeedback: boolean;
  /** Whether the client can sign in to their space to sign their feedback. */
  clientHasAccess: boolean;
}) {
  const [target, setTarget] = useState<SessionView | null>(null);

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
          const hasFeedback =
            showFeedback && (s.feedbackRating !== null || !!s.feedbackExperience || !!s.feedbackDiscomfort);
          return (
            <li key={s.id} className="px-5 py-3">
              <div className="flex items-center gap-4">
                <span
                  className={`flex h-8 w-12 shrink-0 items-center justify-center rounded-md text-xs font-semibold tabular-nums ${
                    voided ? "bg-in-subtle text-in-faint" : "bg-in-accent-soft text-in-accent-text"
                  }`}
                >
                  <T>{voided ? "Ann." : `${order.get(s.id)}/${total}`}</T>
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-medium ${voided ? "text-in-faint line-through" : ""}`}>
                    <T>Séance du {formatDate(s.performedOn)}</T>
                  </p>
                  <p className="truncate text-xs text-in-muted">
                    <T>{voided
                      ? `Annulée ${s.voidedAt ? formatRelative(s.voidedAt) : ""} : ${s.voidReason}`
                      : `Enregistrée ${formatRelative(s.recordedAt)}`}</T>
                  </p>
                </div>
                {showFeedback && s.feedbackRating !== null && !voided && (
                  <RatingBadge rating={s.feedbackRating} withLabel={false} />
                )}
                {s.hasFeedback && !voided && <SignatureStatus session={s} clientHasAccess={clientHasAccess} />}
                {!voided && !s.clientSignedAt && (
                  <button type="button" onClick={() => setTarget(s)} className={btn("ghost", "sm")}>
                    <IconUndo className="h-4 w-4" />
                    <T>Corriger</T>
                  </button>
                )}
              </div>
              {hasFeedback && !voided && (
                <details className="group mt-2 ml-16">
                  <summary className="cursor-pointer text-xs font-medium text-in-accent-text select-none hover:underline">
                    <T>Retour du client</T>
                  </summary>
                  <div className="mt-2 rounded-lg bg-in-subtle px-3 py-2.5">
                    <FeedbackDetails experience={s.feedbackExperience} discomfort={s.feedbackDiscomfort} />
                    {s.clientSignedAt && (
                      <p className="mt-2.5 border-t border-in-border pt-2 text-[0.72rem] text-in-muted">
                        <T>Signé par le client {formatRelative(s.clientSignedAt)}
                        {s.clientChangedFeedback &&
                          (s.feedbackRatingByCoach !== null && s.feedbackRatingByCoach !== s.feedbackRating
                            ? ` · le client a corrigé la note saisie (${s.feedbackRatingByCoach}/10 → ${s.feedbackRating}/10)`
                            : " · le client a corrigé les réponses saisies")}</T>
                      </p>
                    )}
                  </div>
                </details>
              )}
            </li>
          );
        })}
      </ol>
      <VoidDialog key={target?.id ?? "none"} session={target} onClose={() => setTarget(null)} />
    </>
  );
}

function SignatureStatus({ session, clientHasAccess }: { session: SessionView; clientHasAccess: boolean }) {
  const tr = useTr();
  if (session.clientSignedAt)
    return (
      <span
        title={tr(session.clientChangedFeedback ? "Signé après correction par le client" : "Signé par le client")}
        className={`inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap ${
          session.clientChangedFeedback ? "bg-in-warn-soft text-in-warn" : "bg-in-ok-soft text-in-ok"
        }`}
      >
        <IconCheck className="h-3.5 w-3.5" />
        <T>{session.clientChangedFeedback ? "Signé, corrigé" : "Signé"}</T>
      </span>
    );
  return (
    <span
      title={
        tr(clientHasAccess
          ? "Le client doit signer son retour depuis son espace"
          : "Le client n’a pas d’accès actif à son espace : il ne peut pas signer")
      }
      className="inline-flex h-6 items-center rounded-full bg-in-subtle px-2 text-xs font-medium whitespace-nowrap text-in-muted"
    >
      <T>{clientHasAccess ? "À signer" : "Sans accès client"}</T>
    </span>
  );
}

function VoidDialog({ session, onClose }: { session: SessionView | null; onClose: () => void }) {
  const tr = useTr();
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
          <T>La séance sera marquée comme annulée et ne sera plus comptée. Elle reste visible dans l’historique avec la raison indiquée.</T>
        </p>
        <label htmlFor="reason" className="mt-5 mb-1.5 block text-[0.8rem] font-medium">
          <T>Raison de la correction</T>
        </label>
        <textarea
          id="reason"
          name="reason"
          rows={3}
          required
          minLength={3}
          maxLength={240}
          placeholder={tr("Ex. : séance enregistrée sur le mauvais client")}
          className={`${inputCls} h-auto py-2.5`}
        />
        {state.message && !state.ok && (
          <p role="alert" className="mt-3 text-[0.8rem] text-in-urgent">
            <T>{state.message}</T>
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={pending} className={btn("secondary")}>
            <T>Annuler</T>
          </button>
          <button type="submit" disabled={pending} className={btn("danger")}>
            <T>{pending ? "Correction…" : "Annuler cette séance"}</T>
          </button>
        </div>
      </form>
    </Dialog>
  );
}
