"use client";

import { T, useTr } from "@/components/insights/i18n";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  approveEbookPurchaseAction,
  deleteEbookAction,
  rejectEbookPurchaseAction,
  saveEbookAction,
  startEbookUploadAction,
} from "@/app/(insights)/insights/ebooks/actions";
import { REJECT_REASONS, slugify, type EbookRejectReason } from "@/lib/ebooks/model";
import { formatPrice } from "@/lib/site";
import { Dialog } from "../Dialog";
import { IconCheck, IconClose, IconEdit, IconPlus } from "../icons";
import { useToast } from "../Toaster";
import { btn, Field, inputCls } from "../ui";

/* ------------------------------------------------------------------ */
/* Purchases                                                           */
/* ------------------------------------------------------------------ */

/** Approve (full amount received on Wave) or reject (with the reason) one purchase. */
export function PurchaseDecision({
  id,
  member,
  title,
  reference,
  amount,
}: {
  id: string;
  member: string;
  title: string;
  reference: string;
  amount: number;
}) {
  const tr = useTr();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [rejecting, setRejecting] = useState(false);

  const approve = () => {
    if (
      !window.confirm(
        tr(`Valider l’achat de ${member} ?\n\nConfirmez seulement si vous avez vu ${formatPrice(amount)} reçus sur Wave avec la référence ${reference}. ${member} pourra alors télécharger « ${title} ».`),
      )
    )
      return;
    start(async () => {
      const r = await approveEbookPurchaseAction(id);
      toast({ tone: r.ok ? "success" : "error", title: r.ok ? "Achat validé" : "Action impossible", body: r.message });
    });
  };

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={pending} onClick={approve} className={btn("primary", "sm")}>
        <IconCheck className="h-4 w-4" />
        <T>{pending ? "…" : "Valider"}</T>
      </button>
      <button type="button" disabled={pending} onClick={() => setRejecting(true)} className={btn("ghost", "sm")}>
        <IconClose className="h-4 w-4" />
        <T>Refuser</T>
      </button>
      <RejectDialog
        key={String(rejecting)}
        open={rejecting}
        onClose={() => setRejecting(false)}
        id={id}
        member={member}
        reference={reference}
        amount={amount}
      />
    </div>
  );
}

function RejectDialog({
  open,
  onClose,
  id,
  member,
  reference,
  amount,
}: {
  open: boolean;
  onClose: () => void;
  id: string;
  member: string;
  reference: string;
  amount: number;
}) {
  const toast = useToast();
  const [reason, setReason] = useState<EbookRejectReason>("not_received");
  const [received, setReceived] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const value = Number(received);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reason === "insufficient" && (received.trim() === "" || !Number.isInteger(value) || value < 0 || value >= amount))
      return setError(`Indiquez le montant reçu, entre 0 et ${formatPrice(amount - 1)}.`);
    start(async () => {
      const r = await rejectEbookPurchaseAction(id, reason, reason === "insufficient" ? value : undefined);
      if (!r.ok) return setError(r.message);
      toast({ tone: "success", title: "Achat refusé", body: r.message });
      onClose();
    });
  };

  return (
    <Dialog
      open={open}
      onClose={() => !pending && onClose()}
      title="Refuser l’achat"
      description={`${member} · réf. ${reference} · ${formatPrice(amount)} attendus`}
    >
      <form onSubmit={submit} noValidate className="space-y-5">
        <fieldset>
          <legend className="mb-2 text-[0.8rem] font-medium"><T>Motif</T></legend>
          <div className="space-y-2">
            {REJECT_REASONS.map((r) => (
              <label
                key={r.id}
                className="flex cursor-pointer gap-3 rounded-lg border border-in-border px-3 py-2.5 text-sm transition-colors hover:bg-in-subtle has-checked:border-in-accent has-checked:bg-in-accent-soft"
              >
                <input
                  type="radio"
                  name="reason"
                  value={r.id}
                  checked={reason === r.id}
                  onChange={() => {
                    setReason(r.id);
                    setError(null);
                  }}
                  className="mt-0.5 accent-in-accent"
                />
                <span>
                  <span className="block font-medium"><T>{r.label}</T></span>
                  <span className="block text-xs text-in-muted">{r.buyer}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {reason === "insufficient" && (
          <Field label="Montant reçu sur Wave (FCFA)" htmlFor={`received-${id}`} error={error ?? undefined}>
            <input
              id={`received-${id}`}
              inputMode="numeric"
              value={received}
              onChange={(e) => {
                setReceived(e.target.value.replace(/[^0-9]/g, ""));
                setError(null);
              }}
              className={inputCls}
              aria-invalid={!!error || undefined}
            />
          </Field>
        )}
        {error && reason !== "insufficient" && (
          <p role="alert" className="text-[0.8rem] text-in-urgent">
            <T>{error}</T>
          </p>
        )}
        <p className="text-[0.8rem] text-in-muted"><T>Le client est prévenu par e-mail, avec le motif, et peut envoyer une nouvelle référence.</T></p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={pending} className={btn("secondary")}>
            <T>Annuler</T>
          </button>
          <button type="submit" disabled={pending} className={btn("primary")}>
            <T>{pending ? "Enregistrement…" : "Refuser l’achat"}</T>
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Catalogue                                                           */
/* ------------------------------------------------------------------ */

export type EditableEbook = {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  audience: string;
  objectives: string;
  pages: number | null;
  published: boolean;
  hasPdf: boolean;
  hasCover: boolean;
  purchases: number;
};

/** Sends a file straight to storage through a one-time link. */
async function upload(kind: "pdf" | "cover", file: File, onProgress: (p: number) => void) {
  const contentType = file.type || (kind === "pdf" ? "application/pdf" : "image/jpeg");
  const start = await startEbookUploadAction({ kind, fileName: file.name, contentType });
  if (!start.ok) return start;
  return new Promise<{ ok: true; path: string } | { ok: false; message: string }>((resolve) => {
    const req = new XMLHttpRequest();
    req.open("PUT", start.signedUrl);
    req.setRequestHeader("content-type", contentType);
    req.upload.onprogress = (ev) => ev.lengthComputable && onProgress(Math.round((ev.loaded / ev.total) * 100));
    req.onload = () =>
      resolve(
        req.status >= 200 && req.status < 300
          ? { ok: true, path: start.path }
          : { ok: false, message: /size|large|exceed/i.test(req.responseText) ? "Fichier trop lourd pour votre formule Supabase." : `Envoi refusé (${req.status}).` },
      );
    req.onerror = () => resolve({ ok: false, message: "La connexion a été interrompue. Réessayez." });
    req.send(file);
  });
}

/** "Ajouter un e-book" or the edit button of one, opening the form. */
export function EbookEditor({ ebook }: { ebook?: EditableEbook }) {
  const tr = useTr();
  const [open, setOpen] = useState(false);
  return (
    <>
      {ebook ? (
        <button type="button" onClick={() => setOpen(true)} className={btn("ghost", "sm")} aria-label={tr(`Modifier « ${ebook.title} »`)}>
          <IconEdit className="h-4 w-4" />
          <T>Modifier</T>
        </button>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className={btn("primary", "sm")}>
          <IconPlus className="h-4 w-4" />
          <T>Ajouter un e-book</T>
        </button>
      )}
      <EbookDialog key={String(open)} open={open} onClose={() => setOpen(false)} ebook={ebook} />
    </>
  );
}

function EbookDialog({ open, onClose, ebook }: { open: boolean; onClose: () => void; ebook?: EditableEbook }) {
  const tr = useTr();
  const toast = useToast();
  const router = useRouter();
  const [title, setTitle] = useState(ebook?.title ?? "");
  const [slug, setSlug] = useState(ebook?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!ebook);
  const [published, setPublished] = useState(ebook?.published ?? false);
  const [pdf, setPdf] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();
  const busy = progress !== null;

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    if (published && !pdf && !ebook?.hasPdf) return setError("Ajoutez le PDF avant de mettre l’e-book en vente.");

    let pdfPath: string | undefined;
    let coverPath: string | undefined;
    if (cover) {
      setProgress("Envoi de la couverture…");
      const r = await upload("cover", cover, (p) => setProgress(`Envoi de la couverture… ${p} %`));
      if (!r.ok) return (setProgress(null), setError(r.message));
      coverPath = r.path;
    }
    if (pdf) {
      setProgress("Envoi du PDF…");
      const r = await upload("pdf", pdf, (p) => setProgress(`Envoi du PDF… ${p} %`));
      if (!r.ok) return (setProgress(null), setError(r.message));
      pdfPath = r.path;
    }
    setProgress("Enregistrement…");
    const r = await saveEbookAction(ebook?.id ?? null, {
      title,
      slug,
      tagline: String(fd.get("tagline") ?? ""),
      description: String(fd.get("description") ?? ""),
      audience: String(fd.get("audience") ?? ""),
      objectives: String(fd.get("objectives") ?? ""),
      pages: Number(fd.get("pages")) || null,
      published,
      pdfPath,
      coverPath,
    });
    setProgress(null);
    if (!r.ok) return setError(r.message);
    toast({ tone: "success", title: r.message });
    onClose();
    router.refresh();
  };

  const remove = () => {
    if (!ebook || !window.confirm(tr(`Supprimer « ${ebook.title} » du catalogue ? Le PDF et la couverture seront effacés.`))) return;
    startDelete(async () => {
      const r = await deleteEbookAction(ebook.id);
      if (!r.ok) return setError(r.message);
      toast({ tone: "success", title: r.message });
      onClose();
    });
  };

  const area = `${inputCls} h-auto py-2.5`;

  return (
    <Dialog open={open} onClose={() => !busy && onClose()} wide title={ebook ? "Modifier l’e-book" : "Ajouter un e-book"}>
      <form onSubmit={submit} noValidate className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Titre" htmlFor="eb-title">
            <input
              id="eb-title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
              required
              maxLength={120}
              className={inputCls}
            />
          </Field>
          <Field label="Adresse de la page" htmlFor="eb-slug" hint={`/ebooks/${slug || "…"}`}>
            <input
              id="eb-slug"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugify(e.target.value));
              }}
              required
              maxLength={60}
              className={inputCls}
            />
          </Field>
        </div>
        <Field label="Accroche" htmlFor="eb-tagline" hint="Une phrase sous le titre, sur la carte du catalogue.">
          <input id="eb-tagline" name="tagline" defaultValue={ebook?.tagline} maxLength={200} className={inputCls} />
        </Field>
        <Field label="Description" htmlFor="eb-description" hint="Le contenu de l’e-book. Laissez une ligne vide entre deux paragraphes.">
          <textarea id="eb-description" name="description" rows={5} defaultValue={ebook?.description} className={area} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Pour qui ?" htmlFor="eb-audience" hint="Une ligne par profil.">
            <textarea id="eb-audience" name="audience" rows={4} defaultValue={ebook?.audience} className={area} />
          </Field>
          <Field label="Objectifs" htmlFor="eb-objectives" hint="Une ligne par objectif.">
            <textarea id="eb-objectives" name="objectives" rows={4} defaultValue={ebook?.objectives} className={area} />
          </Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Nombre de pages" htmlFor="eb-pages">
            <input id="eb-pages" name="pages" inputMode="numeric" defaultValue={ebook?.pages ?? ""} className={inputCls} />
          </Field>
          <Field label="Couverture" htmlFor="eb-cover" hint={ebook?.hasCover ? "Déjà ajoutée : choisissez-en une pour la remplacer." : "JPG, PNG ou WebP, format portrait."}>
            <input
              id="eb-cover"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={(e) => setCover(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-in-muted file:mr-3 file:rounded-md file:border-0 file:bg-in-subtle file:px-3 file:py-2 file:text-sm file:font-medium file:text-in-fg"
            />
          </Field>
          <Field label="Fichier PDF" htmlFor="eb-pdf" hint={ebook?.hasPdf ? "Déjà ajouté : choisissez-en un pour le remplacer." : "Stocké en privé."}>
            <input
              id="eb-pdf"
              type="file"
              accept="application/pdf"
              disabled={busy}
              onChange={(e) => setPdf(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-in-muted file:mr-3 file:rounded-md file:border-0 file:bg-in-subtle file:px-3 file:py-2 file:text-sm file:font-medium file:text-in-fg"
            />
          </Field>
        </div>
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-in-border px-3 py-3 text-sm">
          <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} className="mt-0.5 accent-in-accent" />
          <span>
            <span className="block font-medium"><T>En vente sur le site</T></span>
            <span className="block text-xs text-in-muted">
              <T>Décochez pour le retirer du catalogue. Les acheteurs validés gardent leur accès.</T>
            </span>
          </span>
        </label>
        {error && (
          <p role="alert" className="rounded-lg bg-in-urgent-soft px-3 py-2.5 text-[0.8rem] text-in-urgent">
            <T>{error}</T>
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
          {ebook && ebook.purchases === 0 && (
            <button type="button" onClick={remove} disabled={busy || deleting} className={`${btn("ghost")} sm:mr-auto`}>
              <T>Supprimer</T>
            </button>
          )}
          {progress && <p className="text-[0.8rem] text-in-muted sm:mr-auto">{progress}</p>}
          <button type="button" onClick={onClose} disabled={busy} className={btn("secondary")}>
            <T>Annuler</T>
          </button>
          <button type="submit" disabled={busy || title.trim().length < 2 || !slug} className={btn("primary")}>
            <T>{busy ? "Enregistrement…" : "Enregistrer"}</T>
          </button>
        </div>
      </form>
    </Dialog>
  );
}
