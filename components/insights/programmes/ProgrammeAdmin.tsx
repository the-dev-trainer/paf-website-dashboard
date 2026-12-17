"use client";

import { T, useTr } from "@/components/insights/i18n";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import {
  confirmProgrammePaymentAction,
  deleteVideoAction,
  moveVideoAction,
  rejectProgrammePaymentAction,
  saveVideoAction,
  startVideoUploadAction,
  updateVideoAction,
} from "@/app/(insights)/insights/programmes/actions";
import { useToast } from "../Toaster";
import { btn, Field, inputCls } from "../ui";

/* ------------------------------------------------------------------ */
/* Payments                                                            */
/* ------------------------------------------------------------------ */

export function PaymentDecision({ paymentId, member, reference }: { paymentId: string; member: string; reference: string }) {
  const tr = useTr();
  const toast = useToast();
  const [pending, start] = useTransition();
  const run = (confirmIt: boolean) => {
    const question = confirmIt
      ? `Confirmer le paiement de ${member} (réf. ${reference}) ? Son accès s’ouvre pour 30 jours.`
      : `Paiement introuvable ? ${member} sera prévenu par e-mail et pourra renvoyer une référence.`;
    if (!window.confirm(tr(question))) return;
    start(async () => {
      const r = await (confirmIt ? confirmProgrammePaymentAction : rejectProgrammePaymentAction)(paymentId);
      toast({ tone: r.ok ? "success" : "error", title: r.message });
    });
  };
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={pending} onClick={() => run(true)} className={btn("primary", "sm")}>
        <T>{pending ? "…" : "Confirmer le paiement"}</T>
      </button>
      <button type="button" disabled={pending} onClick={() => run(false)} className={btn("ghost", "sm")}>
        <T>Introuvable</T>
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Videos                                                              */
/* ------------------------------------------------------------------ */

const ACCEPT = "video/mp4,video/quicktime,video/webm,video/x-m4v";

/** Sends the file straight to storage (with progress), then lists it in the month. */
export function VideoUploader({ slug, month }: { slug: string; month: number }) {
  const tr = useTr();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const xhr = useRef<XMLHttpRequest | null>(null);
  const busy = progress !== null;

  const reset = () => {
    setFile(null);
    setTitle("");
    setDescription("");
    setProgress(null);
    setOpen(false);
  };

  const upload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !title.trim()) return;
    setProgress(0);
    const contentType = file.type || "video/mp4";
    const start = await startVideoUploadAction({ slug, month, fileName: file.name, contentType });
    if (!start.ok) {
      setProgress(null);
      toast({ tone: "error", title: start.message });
      return;
    }

    const sent = await new Promise<{ ok: boolean; message?: string }>((resolve) => {
      const req = new XMLHttpRequest();
      xhr.current = req;
      req.open("PUT", start.signedUrl);
      req.setRequestHeader("content-type", contentType);
      req.setRequestHeader("cache-control", "max-age=3600");
      req.upload.onprogress = (ev) => ev.lengthComputable && setProgress(Math.round((ev.loaded / ev.total) * 100));
      req.onload = () => {
        if (req.status >= 200 && req.status < 300) return resolve({ ok: true });
        let message = `Envoi refusé (${req.status}).`;
        try {
          const body = JSON.parse(req.responseText) as { message?: string; error?: string };
          if (/size|large|exceed/i.test(`${body.message} ${body.error}`))
            message = "Vidéo trop lourde pour votre formule Supabase. Compressez-la ou augmentez la limite de taille des fichiers.";
          else if (body.message) message = body.message;
        } catch {
          /* keep the status message */
        }
        resolve({ ok: false, message });
      };
      req.onerror = () => resolve({ ok: false, message: "La connexion a été interrompue. Réessayez." });
      req.onabort = () => resolve({ ok: false, message: "Envoi annulé." });
      req.send(file);
    });
    xhr.current = null;
    if (!sent.ok) {
      setProgress(null);
      toast({ tone: "error", title: sent.message ?? "L’envoi a échoué." });
      return;
    }

    const saved = await saveVideoAction({ slug, month, title, description, path: start.path });
    toast({ tone: saved.ok ? "success" : "error", title: saved.message });
    if (saved.ok) {
      reset();
      router.refresh();
    } else setProgress(null);
  };

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className={btn("secondary", "sm")}>
        <T>+ Ajouter une vidéo</T>
      </button>
    );

  return (
    <form onSubmit={upload} className="space-y-4 rounded-lg border border-in-border bg-in-subtle/50 p-4">
      <Field label="Fichier vidéo" htmlFor={`file-${month}`} hint="MP4 conseillé. Gardez cette page ouverte pendant l’envoi.">
        <input
          id={`file-${month}`}
          type="file"
          accept={ACCEPT}
          required
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            setFile(f);
            if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
          }}
          className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-in-surface file:px-3 file:py-1.5 file:text-sm file:font-medium"
        />
      </Field>
      <Field label="Titre" htmlFor={`title-${month}`}>
        <input
          id={`title-${month}`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          maxLength={120}
          disabled={busy}
          placeholder={tr("Ex. : Séance 1 : mobilité du bas du corps")}
          className={inputCls}
        />
      </Field>
      <Field label="Description (facultatif)" htmlFor={`desc-${month}`}>
        <textarea
          id={`desc-${month}`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={2000}
          rows={3}
          disabled={busy}
          placeholder={tr("Matériel, consignes, nombre de répétitions…")}
          className={`${inputCls} h-auto py-2`}
        />
      </Field>
      {busy && (
        <div>
          <div className="h-2 overflow-hidden rounded-full bg-in-border">
            <div className="h-full bg-in-accent transition-[width]" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-in-muted tabular-nums">
            <T>{progress! < 100 ? `Envoi… ${progress} %` : "Enregistrement…"}</T>
          </p>
        </div>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={busy || !file || !title.trim()} className={btn("primary", "sm")}>
          <T>Envoyer la vidéo</T>
        </button>
        <button
          type="button"
          onClick={() => (busy ? xhr.current?.abort() : reset())}
          className={btn("ghost", "sm")}
        >
          <T>Annuler</T>
        </button>
      </div>
    </form>
  );
}

export function VideoRowActions({
  id,
  title,
  description,
  first,
  last,
}: {
  id: string;
  title: string;
  description: string;
  first: boolean;
  last: boolean;
}) {
  const tr = useTr();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [t, setT] = useState(title);
  const [d, setD] = useState(description);

  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await fn();
      if (r.message || !r.ok) toast({ tone: r.ok ? "success" : "error", title: r.message || "Erreur." });
      if (r.ok) setEditing(false);
    });

  if (editing)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() => updateVideoAction(id, { title: t, description: d }));
        }}
        className="mt-3 w-full space-y-3"
      >
        <input value={t} onChange={(e) => setT(e.target.value)} required maxLength={120} className={inputCls} aria-label={tr("Titre")} />
        <textarea
          value={d}
          onChange={(e) => setD(e.target.value)}
          maxLength={2000}
          rows={3}
          className={`${inputCls} h-auto py-2`}
          aria-label={tr("Description")}
        />
        <div className="flex gap-2">
          <button type="submit" disabled={pending} className={btn("primary", "sm")}>
            <T>Enregistrer</T>
          </button>
          <button type="button" onClick={() => setEditing(false)} className={btn("ghost", "sm")}>
            <T>Annuler</T>
          </button>
        </div>
      </form>
    );

  return (
    <div className="flex shrink-0 items-center gap-1">
      <button
        type="button"
        disabled={pending || first}
        onClick={() => run(() => moveVideoAction(id, -1))}
        aria-label={tr("Monter")}
        className={btn("ghost", "sm")}
      >
        ↑
      </button>
      <button
        type="button"
        disabled={pending || last}
        onClick={() => run(() => moveVideoAction(id, 1))}
        aria-label={tr("Descendre")}
        className={btn("ghost", "sm")}
      >
        ↓
      </button>
      <button type="button" disabled={pending} onClick={() => setEditing(true)} className={btn("ghost", "sm")}>
        <T>Modifier</T>
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (window.confirm(tr(`Supprimer la vidéo « ${title} » ? Les membres ne la verront plus.`)))
            run(() => deleteVideoAction(id));
        }}
        className={`${btn("ghost", "sm")} text-in-urgent`}
      >
        <T>Supprimer</T>
      </button>
    </div>
  );
}
