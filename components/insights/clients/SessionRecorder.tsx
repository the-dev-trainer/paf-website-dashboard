"use client";

import { T, useTr } from "@/components/insights/i18n";
import { useRef, useState, useTransition } from "react";
import { recordSessionAction } from "@/app/(insights)/insights/actions";
import { formatDate } from "@/lib/insights/domain/dates";
import { FEEDBACK_TEXT_MAX, LOW_RATING_MAX } from "@/lib/insights/domain/feedback";
import { Dialog } from "../Dialog";
import { IconAlert, IconCheck, IconPlus } from "../icons";
import { btn, inputCls } from "../ui";
import { useToast } from "../Toaster";
import { RatingPicker } from "./SessionFeedback";

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * "Ajouter une séance effectuée": nothing is recorded until the coach
 * confirms in the dialog, after filling in the client's feedback (how the
 * session went, what they were not comfortable with, a rating out of 10). Each opening gets a unique request id, so a
 * double click or a network retry can never count the session twice.
 */
export function SessionRecorder({
  clientId,
  clientName,
  packId,
  completed,
  total,
  startDate,
  recordedToday,
}: {
  clientId: string;
  clientName: string;
  packId: string;
  completed: number;
  total: number;
  startDate: string;
  recordedToday: boolean;
}) {
  const tr = useTr();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [requestId, setRequestId] = useState("");
  const [date, setDate] = useState("");
  const [experience, setExperience] = useState("");
  const [discomfort, setDiscomfort] = useState("");
  const [rating, setRating] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Blocks repeated clicks synchronously, before React re-renders the disabled button.
  const inFlight = useRef(false);
  const remaining = total - completed;
  const today = localToday();

  const openDialog = () => {
    setRequestId(crypto.randomUUID());
    setDate(today);
    setExperience("");
    setDiscomfort("");
    setRating(null);
    setError(null);
    setOpen(true);
  };

  const feedbackComplete = experience.trim().length >= 2 && discomfort.trim().length >= 2 && rating !== null;

  const confirm = () => {
    if (inFlight.current) return;
    if (!feedbackComplete || rating === null) {
      setError("Remplissez les trois réponses du client avant de confirmer.");
      return;
    }
    inFlight.current = true;
    setError(null);
    startTransition(async () => {
      const r = await recordSessionAction({
        clientId,
        packId,
        requestId,
        performedOn: date,
        feedback: { experience, discomfort, rating },
      });
      inFlight.current = false;
      if (!r.ok) {
        setError(r.message ?? "La séance n’a pas pu être enregistrée.");
        return;
      }
      setOpen(false);
      toast({ tone: "success", title: r.message ?? "Séance enregistrée.", body: `${clientName} : ${r.remaining} séance${r.remaining === 1 ? "" : "s"} restante${r.remaining === 1 ? "" : "s"}.` });
      if (!r.duplicate && rating <= LOW_RATING_MAX)
        toast({ tone: "warning", title: "Note basse", body: `Note de ${rating}/10 : les administrateurs ont été alertés.` });
      if (r.alert) toast({ tone: "warning", title: r.remaining === 0 ? "Pack terminé" : "Fin de pack proche", body: r.alert });
    });
  };

  if (remaining <= 0) {
    return (
      <button type="button" disabled className={`${btn("primary")} w-full sm:w-auto`}>
        <IconCheck className="h-4 w-4" />
        <T>Toutes les séances sont effectuées</T>
      </button>
    );
  }

  return (
    <>
      <button type="button" onClick={openDialog} className={`${btn("primary")} h-11 w-full px-5 sm:w-auto`}>
        <IconPlus className="h-4 w-4" />
        <T>Ajouter une séance effectuée</T>
      </button>

      <Dialog
        open={open}
        onClose={() => !pending && setOpen(false)}
        title="Confirmer la séance effectuée"
        description={clientName}
        wide
      >
        <div className="grid grid-cols-3 overflow-hidden rounded-lg border border-in-border text-center">
          <div className="p-3">
            <p className="text-xs text-in-muted"><T>Séance</T></p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {completed + 1}
              <span className="text-sm font-normal text-in-muted">/{total}</span>
            </p>
          </div>
          <div className="border-x border-in-border p-3">
            <p className="text-xs text-in-muted"><T>Restantes ensuite</T></p>
            <p className={`mt-1 text-lg font-semibold tabular-nums ${remaining - 1 <= 2 ? "text-in-warn" : ""}`}>{remaining - 1}</p>
          </div>
          <div className="p-3">
            <p className="text-xs text-in-muted"><T>Effectuées</T></p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{completed + 1}</p>
          </div>
        </div>

        <label htmlFor="performedOn" className="mt-5 mb-1.5 block text-[0.8rem] font-medium">
          <T>Date de la séance</T>
        </label>
        <input
          id="performedOn"
          type="date"
          value={date}
          min={startDate}
          max={today}
          onChange={(e) => setDate(e.target.value)}
          className={inputCls}
        />

        <fieldset className="mt-6 border-t border-in-border pt-5">
          <legend className="sr-only"><T>Retour du client</T></legend>
          <p className="text-sm font-semibold"><T>Retour du client</T></p>
          <p className="mt-0.5 text-xs text-in-muted">
            <T>Posez ces questions au client et notez ses réponses. Il les vérifiera et les signera ensuite depuis son espace
            client : seules les notes signées comptent dans la moyenne du coach.</T>
          </p>

          <label htmlFor="feedbackExperience" className="mt-4 mb-1.5 block text-[0.8rem] font-medium">
            <T>Comment s’est passée la séance ?</T>
          </label>
          <textarea
            id="feedbackExperience"
            rows={3}
            required
            maxLength={FEEDBACK_TEXT_MAX}
            value={experience}
            onChange={(e) => setExperience(e.target.value)}
            disabled={pending}
            placeholder={tr("Ex. : bonne énergie, exercices bien compris…")}
            className={`${inputCls} h-auto py-2.5`}
          />

          <label htmlFor="feedbackDiscomfort" className="mt-4 mb-1.5 block text-[0.8rem] font-medium">
            <T>Avec quoi le client n’a-t-il pas été à l’aise ?</T>
          </label>
          <textarea
            id="feedbackDiscomfort"
            rows={3}
            required
            maxLength={FEEDBACK_TEXT_MAX}
            value={discomfort}
            onChange={(e) => setDiscomfort(e.target.value)}
            disabled={pending}
            placeholder={tr("Ex. : les fentes, le rythme… ou « Rien »")}
            className={`${inputCls} h-auto py-2.5`}
          />

          <p className="mt-4 mb-1.5 text-[0.8rem] font-medium"><T>Quelle note le client donne-t-il au coach ?</T></p>
          <RatingPicker value={rating} onChange={setRating} disabled={pending} />
        </fieldset>

        {recordedToday && date === today && (
          <p className="mt-4 flex gap-2.5 rounded-lg bg-in-warn-soft px-3 py-2.5 text-[0.8rem] leading-snug text-in-warn">
            <IconAlert className="mt-px h-4 w-4" />
            <T>Une séance a déjà été enregistrée aujourd’hui pour ce client. Confirmez uniquement s’il s’agit d’une deuxième séance.</T>
          </p>
        )}
        {remaining - 1 === 0 && (
          <p className="mt-4 rounded-lg bg-in-accent-soft px-3 py-2.5 text-[0.8rem] leading-snug text-in-accent-text">
            <T>C’est la dernière séance du pack. Il sera marqué comme terminé.</T>
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-lg bg-in-urgent-soft px-3 py-2.5 text-[0.8rem] text-in-urgent">
            <T>{error}</T>
          </p>
        )}

        <p className="mt-5 text-xs text-in-faint">
          <T>La séance du {date ? formatDate(date) : "jour"} sera ajoutée à l’historique. Une erreur pourra être corrigée depuis l’historique.</T>
        </p>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => setOpen(false)} disabled={pending} className={btn("secondary")}>
            <T>Annuler</T>
          </button>
          <button type="button" onClick={confirm} disabled={pending || !date || !feedbackComplete} className={btn("primary")}>
            <T>{pending ? "Enregistrement…" : "Confirmer la séance"}</T>
          </button>
        </div>
      </Dialog>
    </>
  );
}
