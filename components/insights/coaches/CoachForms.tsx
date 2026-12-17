"use client";

import { T, useTr } from "@/components/insights/i18n";
import { useActionState, useEffect, useRef, useTransition } from "react";
import { createCoachAction, setCoachActiveAction, type FormState } from "@/app/(insights)/insights/actions";
import { useToast } from "../Toaster";
import { btn, Field, inputCls } from "../ui";

/** Admins create a coach account: name, title, e-mail and a first password. */
export function NewCoachForm() {
  const tr = useTr();
  const toast = useToast();
  const seen = useRef<FormState | null>(null);
  const [state, action, pending] = useActionState(createCoachAction, {});
  useEffect(() => {
    if (state.message && seen.current !== state) {
      seen.current = state;
      toast({ tone: state.ok ? "success" : "error", title: state.message });
    }
  }, [state, toast]);

  return (
    <form action={action} className="grid gap-5 p-5 sm:grid-cols-2">
      <Field label="Nom affiché" htmlFor="c-name">
        <input id="c-name" name="name" required minLength={2} maxLength={60} placeholder={tr("Ex. : Coach Fatou")} className={inputCls} />
      </Field>
      <Field label="Fonction" htmlFor="c-title">
        <input id="c-title" name="title" maxLength={60} placeholder={tr("Ex. : Coach sportif")} className={inputCls} />
      </Field>
      <Field label="E-mail de connexion" htmlFor="c-email">
        <input id="c-email" name="email" type="email" required autoComplete="off" className={inputCls} />
      </Field>
      <Field label="Mot de passe" htmlFor="c-password" hint="8 caractères minimum. Communiquez-le au coach : il pourra le changer dans Paramètres.">
        <input id="c-password" name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className={inputCls} />
      </Field>
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className={btn("primary")}>
          <T>{pending ? "Création…" : "Ajouter le coach"}</T>
        </button>
      </div>
    </form>
  );
}

export function CoachAccessToggle({ coachId, active, name }: { coachId: string; active: boolean; name: string }) {
  const tr = useTr();
  const toast = useToast();
  const [pending, start] = useTransition();
  const toggle = () => {
    if (active && !confirm(tr(`Désactiver l’accès de ${name} ? Il ne pourra plus se connecter.`))) return;
    start(async () => {
      const r = await setCoachActiveAction(coachId, !active);
      toast({ tone: r.ok ? "success" : "error", title: r.message ?? "" });
    });
  };
  return (
    <button type="button" onClick={toggle} disabled={pending} className={btn(active ? "ghost" : "secondary", "sm")}>
      <T>{pending ? "…" : active ? "Désactiver" : "Réactiver"}</T>
    </button>
  );
}
