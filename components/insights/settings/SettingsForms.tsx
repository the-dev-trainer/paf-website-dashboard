"use client";

import { T } from "@/components/insights/i18n";
import { useActionState, useEffect, useRef } from "react";
import { changePasswordAction, updateProfileAction, type FormState } from "@/app/(insights)/insights/actions";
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
          <T>{pending ? "Enregistrement…" : "Enregistrer le profil"}</T>
        </button>
      </div>
    </form>
  );
}

/** `change`: the action of the client space; the coach's own by default. */
export function PasswordForm({ change = changePasswordAction }: { change?: (prev: FormState, fd: FormData) => Promise<FormState> }) {
  const [state, action, pending] = useActionState(change, {});
  useResultToast(state);
  const e = state.errors ?? {};
  return (
    <form action={action} noValidate className="grid gap-5 sm:grid-cols-2" key={state.ok ? "done" : "form"}>
      <Field label="Nouveau mot de passe" htmlFor="pw-new" error={e.password} hint="8 caractères minimum.">
        <input id="pw-new" name="password" type="password" autoComplete="new-password" className={inputCls} aria-invalid={!!e.password || undefined} />
      </Field>
      <Field label="Confirmer" htmlFor="pw-confirm" error={e.confirm}>
        <input id="pw-confirm" name="confirm" type="password" autoComplete="new-password" className={inputCls} aria-invalid={!!e.confirm || undefined} />
      </Field>
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className={btn("secondary")}>
          <T>{pending ? "Enregistrement…" : "Changer le mot de passe"}</T>
        </button>
      </div>
    </form>
  );
}
