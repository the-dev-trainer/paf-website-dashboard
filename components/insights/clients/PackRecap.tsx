import { T } from "@/components/insights/i18n";
import Link from "next/link";
import { formatDate, formatRelative } from "@/lib/insights/domain/dates";
import type { PackRecap as Recap } from "@/lib/insights/services/recaps";
import { IconCheck } from "../icons";
import { Pill } from "../ui";
import { RecapSignButton } from "./RecapSignButton";
import { FeedbackDetails, RatingBadge } from "./SessionFeedback";

const STATUS: Record<Recap["status"], { tone: "warn" | "ok" | "neutral"; label: string }> = {
  in_progress: { tone: "neutral", label: "Pack en cours" },
  client: { tone: "warn", label: "À signer par le client" },
  coach: { tone: "warn", label: "À signer par le coach" },
  done: { tone: "ok", label: "Signé par les deux" },
};

/**
 * End-of-pack recap: sessions, ratings and feedback, and the two signatures.
 * `signAs`: shows the signature form for this person, when it is their turn.
 */
export function PackRecap({
  recap,
  coachName,
  signAs,
  audience,
}: {
  recap: Recap;
  coachName: string;
  signAs: "client" | "coach" | null;
  /** Wording: "client" speaks to the client ("vous"), "coach" about them. */
  audience: "client" | "coach";
}) {
  const s = STATUS[recap.status];
  const you = audience === "client";
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold"><T>Bilan · {recap.label}</T></p>
        <Pill tone={s.tone}><T>{s.label}</T></Pill>
      </div>

      <dl className="mt-4 grid grid-cols-2 overflow-hidden rounded-lg border border-in-border text-center sm:grid-cols-4">
        <div className="p-3">
          <dt className="text-xs text-in-muted"><T>Séances</T></dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums">
            {recap.completed}
            <span className="text-sm font-normal text-in-muted">/{recap.total}</span>
          </dd>
        </div>
        <div className="border-l border-in-border p-3">
          <dt className="text-xs text-in-muted"><T>Période</T></dt>
          <dd className="mt-1.5 text-[0.8rem] font-medium">
            <T>{recap.firstOn && recap.lastOn ? `${formatDate(recap.firstOn)} → ${formatDate(recap.lastOn)}` : "–"}</T>
          </dd>
        </div>
        <div className="border-t border-in-border p-3 sm:border-t-0 sm:border-l">
          <dt className="text-xs text-in-muted"><T>{you ? "Vos annulations" : "Annulations du client"}</T></dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums">{recap.clientCancellations}</dd>
        </div>
        <div className="border-t border-l border-in-border p-3 sm:border-t-0">
          <dt className="text-xs text-in-muted"><T>Note moyenne</T></dt>
          <dd className="mt-1">{recap.average !== null ? <RatingBadge rating={recap.average} withLabel={false} /> : "–"}</dd>
        </div>
      </dl>

      <ol className="mt-4 divide-y divide-in-border rounded-lg border border-in-border">
        {recap.sessions.map((x) => (
          <li key={x.id} className="px-4 py-2.5">
            <div className="flex items-center gap-3 text-sm">
              <span className="w-10 shrink-0 text-xs font-semibold text-in-muted tabular-nums">
                {x.number}/{recap.total}
              </span>
              <span className="flex-1"><T>{formatDate(x.performedOn)}</T></span>
              {x.rating !== null && <RatingBadge rating={x.rating} withLabel={false} />}
              {x.signed && (
                <>
                  <IconCheck className="h-4 w-4 text-in-ok" />
                  <span className="sr-only"><T>Avis signé</T></span>
                </>
              )}
              {x.waiting && <span className="text-[0.7rem] text-in-warn"><T>Avis en attente</T></span>}
            </div>
            {(x.experience || x.discomfort) && (
              <details className="mt-1.5 ml-13">
                <summary className="cursor-pointer text-xs text-in-accent-text select-none hover:underline">
                  <T>{you ? "Votre retour" : "Retour du client"}</T>
                </summary>
                <div className="mt-2 rounded-lg bg-in-subtle px-3 py-2.5">
                  <FeedbackDetails experience={x.experience} discomfort={x.discomfort} own={you} />
                </div>
              </details>
            )}
          </li>
        ))}
      </ol>

      <dl className="mt-4 grid gap-2 text-[0.8rem] sm:grid-cols-2">
        <div className="rounded-lg bg-in-subtle px-3 py-2.5">
          <dt className="text-in-muted"><T>{you ? "Votre signature" : "Signature du client"}</T></dt>
          <dd className="mt-0.5 font-medium">
            <T>{recap.clientSignedAt ? `Signé ${formatRelative(recap.clientSignedAt)}` : "En attente"}</T>
          </dd>
        </div>
        <div className="rounded-lg bg-in-subtle px-3 py-2.5">
          <dt className="text-in-muted"><T>Signature du coach ({coachName})</T></dt>
          <dd className="mt-0.5 font-medium">
            <T>{recap.coachSignedAt
              ? `Signé ${formatRelative(recap.coachSignedAt)}`
              : recap.clientSignedAt
                ? "En attente"
                : "Après la signature du client"}</T>
          </dd>
        </div>
      </dl>

      {signAs && (
        <div className="mt-5 border-t border-in-border pt-4">
          {signAs === "client" && recap.feedbackToSign > 0 ? (
            <p className="rounded-lg bg-in-warn-soft px-3 py-2.5 text-[0.8rem] text-in-warn">
              Avant de signer, donnez votre avis sur {recap.feedbackToSign === 1 ? "votre dernière séance en attente" : `vos ${recap.feedbackToSign} séances en attente`}.{" "}
              <Link href="/espace-client/avis" className="font-semibold underline underline-offset-2">Donner mon avis</Link>
            </p>
          ) : (
            <RecapSignButton packId={recap.packId} as={signAs} />
          )}
        </div>
      )}
    </div>
  );
}
