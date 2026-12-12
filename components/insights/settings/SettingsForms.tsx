"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { resetDemoAction, updateProfileAction, type FormState } from "@/app/(insights)/insights/actions";
import { Dialog } from "../Dialog";
import { btn, Field, inputCls } from "../ui";
import { useToast } from "../Toaster";

function useResultToast(state: FormState) {
  const toast = useToast();
  const seen = useRef<FormState | null>(null);
  useEffect(() => {
    if (state.message && seen.current !== state) {
      seen.current = state;
      toast({ tone: state.ok ? "success" : "error", title: state.message });
    }
  }, [state, toast]);
}

export function ProfileForm({ name, title }: { name: string; title: string }) {
  const [state, action, pending] = useActionState(updateProfileAction, {});
  useResultToast(state);
  const e = state.errors ?? {};
  return (
    <form action={action} noValidate className="grid gap-5 sm:grid-cols-2">
      <Field label="Nom affiché" htmlFor="p-name" error={e.name}>
        <input id="p-name" name="name" defaultValue={name} className={inputCls} aria-invalid={!!e.name || undefined} />
      </Field>
      <Field label="Fonction" htmlFor="p-title" error={e.title}>
        <input id="p-title" name="title" defaultValue={title} className={inputCls} aria-invalid={!!e.title || undefined} />
      </Field>
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className={btn("primary")}>
          {pending ? "Enregistrement…" : "Enregistrer le profil"}
        </button>
      </div>
    </form>
  );
}

export function ResetDemo() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState>(async () => {
    const result = await resetDemoAction();
    if (result.ok) setOpen(false);
    return result;
  }, {});
  useResultToast(state);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={btn("secondary")}>
        Réinitialiser les données
      </button>
      <Dialog
        open={open}
        onClose={() => !pending && setOpen(false)}
        title="Réinitialiser les données de démonstration ?"
        description="Les clients, séances, consultations et notifications reviennent à leur état initial. Les modifications faites depuis seront perdues."
      >
        <form action={action} className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => setOpen(false)} disabled={pending} className={btn("secondary")}>
            Annuler
          </button>
          <button type="submit" disabled={pending} className={btn("danger")}>
            {pending ? "Réinitialisation…" : "Réinitialiser"}
          </button>
        </form>
      </Dialog>
    </>
  );
}
