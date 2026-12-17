"use client";

import { useRef, useState, useTransition } from "react";
import { signFeedbackAction } from "@/app/(insights)/espace-client/actions";
import { RatingPicker } from "@/components/insights/clients/SessionFeedback";
import { useToast } from "@/components/insights/Toaster";
import { btn, inputCls } from "@/components/insights/ui";
import { formatDate } from "@/lib/insights/domain/dates";
import { FEEDBACK_TEXT_MAX } from "@/lib/insights/domain/feedback";

export type FeedbackToSign = { id: string; performedOn: string };

/** One form per session that waits for the client's feedback. Coaches never fill it in. */
export function SignFeedback({ sessions }: { sessions: FeedbackToSign[] }) {
  return (
    <ul className="divide-y divide-in-border">
      {sessions.map((s) => (
        <li key={s.id}>
          <SignOne session={s} />
        </li>
      ))}
    </ul>
  );
}

function SignOne({ session }: { session: FeedbackToSign }) {
  const toast = useToast();
  const [experience, setExperience] = useState("");
  const [discomfort, setDiscomfort] = useState("");
  const [rating, setRating] = useState<number | null>(null);
  const [certified, setCertified] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const inFlight = useRef(false);
  const id = session.id;

  const complete = experience.trim().length >= 2 && discomfort.trim().length >= 2 && rating !== null && certified;

  const sign = () => {
    if (inFlight.current || !complete || rating === null) return;
    inFlight.current = true;
    setError(null);
    start(async () => {
      const r = await signFeedbackAction({ sessionId: id, experience, discomfort, rating });
      inFlight.current = false;
      if (!r.ok) {
        setError(r.message);
        return;
      }
      toast({ tone: "success", title: r.message });
    });
  };

  return (
    <div className="px-5 py-5">
      <p className="text-sm font-semibold">Séance du {formatDate(session.performedOn)}</p>
      <p className="mt-0.5 text-xs text-in-muted">
        Vos réponses sont lues par les administrateurs. Elles nous aident à adapter votre suivi.
      </p>

      <label htmlFor={`exp-${id}`} className="mt-4 mb-1.5 block text-[0.8rem] font-medium">
        Comment s’est passée la séance ?
      </label>
      <textarea
        id={`exp-${id}`}
        rows={3}
        maxLength={FEEDBACK_TEXT_MAX}
        value={experience}
        onChange={(e) => setExperience(e.target.value)}
        disabled={pending}
        placeholder="Ex. : bonne énergie, exercices bien compris…"
        className={`${inputCls} h-auto py-2.5`}
      />

      <label htmlFor={`dis-${id}`} className="mt-4 mb-1.5 block text-[0.8rem] font-medium">
        Avec quoi n’avez-vous pas été à l’aise ?
      </label>
      <textarea
        id={`dis-${id}`}
        rows={3}
        maxLength={FEEDBACK_TEXT_MAX}
        value={discomfort}
        onChange={(e) => setDiscomfort(e.target.value)}
        disabled={pending}
        placeholder="Ex. : les fentes, le rythme… ou « Rien »"
        className={`${inputCls} h-auto py-2.5`}
      />

      <p className="mt-4 mb-1.5 text-[0.8rem] font-medium">Quelle note donnez-vous à votre coach ?</p>
      <RatingPicker value={rating} onChange={setRating} disabled={pending} />

      <label className="mt-5 flex items-start gap-2.5 text-[0.8rem] leading-snug">
        <input
          type="checkbox"
          checked={certified}
          onChange={(e) => setCertified(e.target.checked)}
          disabled={pending}
          className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--in-accent)]"
        />
        <span>
          Je certifie que ces réponses et cette note sont les miennes. Une fois envoyées, elles ne pourront plus être
          modifiées.
        </span>
      </label>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-in-urgent-soft px-3 py-2.5 text-[0.8rem] text-in-urgent">
          {error}
        </p>
      )}

      <div className="mt-5 flex justify-end">
        <button type="button" onClick={sign} disabled={pending || !complete} className={btn("primary")}>
          {pending ? "Envoi…" : "Envoyer mon avis"}
        </button>
      </div>
    </div>
  );
}
