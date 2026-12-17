"use client";

import { T } from "@/components/insights/i18n";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { openDossierAction, reopenDossierAction, sendReportAction } from "@/app/(insights)/insights/consultations/actions";
import { Dialog } from "../Dialog";
import { IconEdit, IconMail } from "../icons";
import { btn, inputCls } from "../ui";

/** "Télécharger", "Envoyer au client" and "Modifier" for a finalized compte rendu. */
export function ReportActions({
  consultationId,
  dossierId,
  pdfHref,
  dossierHref,
  recipient,
  sent,
}: {
  consultationId: string;
  dossierId: string;
  pdfHref: string;
  dossierHref: string;
  recipient: string;
  sent: { at: string; to: string; by: string } | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState(recipient);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [sending, startSend] = useTransition();
  const [reopening, startReopen] = useTransition();

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    startSend(async () => {
      const r = await sendReportAction(consultationId, to);
      setMessage({ ok: r.ok, text: r.message ?? (r.ok ? "Envoyé." : "L’envoi a échoué.") });
      if (r.ok) {
        setOpen(false);
        router.refresh();
      }
    });
  };

  const reopen = () =>
    startReopen(async () => {
      const r = await reopenDossierAction(dossierId);
      if (!r.ok) return setMessage({ ok: false, text: r.message ?? "Impossible de rouvrir le dossier." });
      router.push(dossierHref);
    });

  return (
    <div className="mb-5 rounded-xl border border-in-border bg-in-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <a href={`${pdfHref}?download=1`} className={btn("primary", "sm")}>
          <T>Télécharger le PDF</T>
        </a>
        <a href={pdfHref} target="_blank" rel="noopener" className={btn("secondary", "sm")}>
          <T>Ouvrir · imprimer</T>
        </a>
        <button type="button" className={btn("secondary", "sm")} onClick={() => setOpen(true)}>
          <IconMail className="h-3.5 w-3.5" /> <T>Envoyer au client</T>
        </button>
        <button type="button" className={`${btn("ghost", "sm")} sm:ml-auto`} onClick={reopen} disabled={reopening}>
          <IconEdit className="h-3.5 w-3.5" /> <T>{reopening ? "Ouverture…" : "Modifier le dossier"}</T>
        </button>
      </div>
      <p className="mt-3 text-xs text-in-muted">
        <T>{sent
          ? `Envoyé le ${new Date(sent.at).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })} à ${sent.to}, par ${sent.by}.`
          : "Pas encore envoyé au client."}</T>
      </p>
      {message && (
        <p role="status" className={`mt-2 text-sm ${message.ok ? "text-in-ok" : "text-in-urgent"}`}>
          <T>{message.text}</T>
        </p>
      )}

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Envoyer le compte rendu"
        description="Le compte rendu part en pièce jointe PDF, au nom du Docteur Aroua, depuis l’adresse Gmail de Peak Athletic Force."
      >
        <form onSubmit={send} className="space-y-4">
          <div>
            <label htmlFor="report-to" className="mb-1.5 block text-[0.8rem] font-medium">
              <T>Adresse e-mail du client</T>
            </label>
            <input id="report-to" type="email" required className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} />
            {sent && <p className="mt-1.5 text-xs text-in-faint"><T>Déjà envoyé à {sent.to} : un nouvel envoi repart avec la version actuelle.</T></p>}
          </div>
          {message && !message.ok && (
            <p role="alert" className="text-sm text-in-urgent">
              <T>{message.text}</T>
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className={btn("ghost")} onClick={() => setOpen(false)}>
              <T>Annuler</T>
            </button>
            <button type="submit" className={btn("primary")} disabled={sending}>
              <T>{sending ? "Envoi…" : "Envoyer"}</T>
            </button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

/** Creates the dossier of a consultation (pre-filled), then opens it. */
export function StartDossierButton({
  consultationId,
  href,
  label = "Remplir le dossier",
  size = "md",
  variant = "primary",
}: {
  consultationId: string;
  href: string;
  label?: string;
  size?: "sm" | "md";
  variant?: "primary" | "secondary";
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        className={btn(variant, size)}
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const r = await openDossierAction(consultationId);
            if (!r.ok) return setError(r.message ?? "Impossible d’ouvrir le dossier.");
            router.push(href);
          })
        }
      >
        <T>{pending ? "Ouverture…" : label}</T>
      </button>
      {error && (
        <span role="alert" className="text-xs text-in-urgent">
          <T>{error}</T>
        </span>
      )}
    </>
  );
}
