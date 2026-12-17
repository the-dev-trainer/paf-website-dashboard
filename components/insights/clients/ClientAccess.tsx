"use client";

import { T } from "@/components/insights/i18n";
import { useActionState, useState, useTransition } from "react";
import {
  createClientAccountAction,
  setClientPasswordAction,
  setPortalActiveAction,
  type FormState,
} from "@/app/(insights)/insights/actions";
import { Dialog } from "../Dialog";
import { btn, Field, inputCls, Panel, Pill } from "../ui";
import { useToast } from "../Toaster";

/**
 * The coach registers the client's login (their e-mail on the record and a
 * password), then activates it. Only an active account can sign in.
 */
export function ClientAccess({
  clientId,
  email,
  hasAccount,
  portalActive,
  clientActive,
}: {
  clientId: string;
  email: string;
  hasAccount: boolean;
  portalActive: boolean;
  clientActive: boolean;
}) {
  const toast = useToast();
  const [dialog, setDialog] = useState<"create" | "password" | null>(null);
  const [toggling, startToggle] = useTransition();

  const toggle = () =>
    startToggle(async () => {
      const r = await setPortalActiveAction(clientId, !portalActive);
      toast({ tone: r.ok ? "success" : "error", title: r.message ?? "Erreur." });
    });

  const status = !hasAccount ? (
    <Pill tone="neutral"><T>Pas de compte</T></Pill>
  ) : portalActive ? (
    <Pill tone="ok"><T>Accès actif</T></Pill>
  ) : (
    <Pill tone="warn"><T>Non activé</T></Pill>
  );

  return (
    <Panel title="Espace client" action={status}>
      <div className="space-y-4 px-5 py-4">
        <p className="text-[0.8rem] leading-relaxed text-in-muted">
          <T>{!hasAccount
            ? "Enregistrez un mot de passe pour ce client. Il se connectera avec son e-mail pour suivre sa progression et ses séances."
            : portalActive
              ? "Le client peut se connecter avec son e-mail et son mot de passe."
              : "Le compte existe mais le client ne peut pas encore se connecter. Activez le quand vous êtes prêt."}</T>
        </p>
        {hasAccount && (
          <p className="truncate text-[0.8rem]">
            <span className="text-in-muted"><T>Identifiant :</T> </span>
            <span className="font-medium">{email}</span>
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {!hasAccount ? (
            <button type="button" onClick={() => setDialog("create")} className={btn("primary", "sm")}>
              <T>Créer le compte</T>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={toggle}
                disabled={toggling || (!portalActive && !clientActive)}
                className={btn(portalActive ? "secondary" : "primary", "sm")}
              >
                <T>{toggling ? "Un instant…" : portalActive ? "Désactiver l’accès" : "Activer l’accès"}</T>
              </button>
              <button type="button" onClick={() => setDialog("password")} className={btn("ghost", "sm")}>
                <T>Changer le mot de passe</T>
              </button>
            </>
          )}
        </div>
        {!clientActive && <p className="text-[0.75rem] text-in-faint"><T>La fiche client est inactive : l’accès ne peut pas être activé.</T></p>}
      </div>

      <AccountDialog
        key={dialog ?? "closed"}
        mode={dialog}
        clientId={clientId}
        email={email}
        clientActive={clientActive}
        onClose={() => setDialog(null)}
      />
    </Panel>
  );
}

function AccountDialog({
  mode,
  clientId,
  email,
  clientActive,
  onClose,
}: {
  mode: "create" | "password" | null;
  clientId: string;
  email: string;
  clientActive: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const [show, setShow] = useState(false);
  const action = mode === "password" ? setClientPasswordAction.bind(null, clientId) : createClientAccountAction.bind(null, clientId);
  const [state, formAction, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const result = await action(prev, fd);
    if (result.ok) {
      onClose();
      toast({ tone: "success", title: result.message ?? "Enregistré." });
    }
    return result;
  }, {});

  return (
    <Dialog
      open={!!mode}
      onClose={() => !pending && onClose()}
      title={mode === "password" ? "Changer le mot de passe" : "Créer le compte du client"}
      description={
        mode === "password"
          ? "Le nouveau mot de passe remplace l’ancien immédiatement. Communiquez le au client."
          : "Le client se connectera avec cette adresse e-mail et ce mot de passe."
      }
    >
      <form action={formAction} noValidate className="space-y-5">
        <Field label="E-mail de connexion" htmlFor="acc-email" hint="L’adresse de la fiche client. Modifiez la fiche pour la changer.">
          <input id="acc-email" value={email} readOnly className={`${inputCls} bg-in-subtle text-in-muted`} />
        </Field>
        <Field label={mode === "password" ? "Nouveau mot de passe" : "Mot de passe"} htmlFor="acc-password" hint="8 caractères minimum.">
          <div className="relative">
            <input
              id="acc-password"
              name="password"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              minLength={8}
              required
              className={`${inputCls} pr-20`}
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              aria-pressed={show}
              className="absolute inset-y-0 right-1.5 my-auto h-7 rounded-md px-2.5 text-xs font-medium text-in-muted transition-colors hover:bg-in-subtle hover:text-in-fg"
            >
              <T>{show ? "Masquer" : "Afficher"}</T>
            </button>
          </div>
        </Field>
        {mode === "create" && (
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              name="activate"
              defaultChecked={clientActive}
              disabled={!clientActive}
              className="mt-0.5 h-4 w-4 accent-in-accent"
            />
            <span>
              <T>Activer l’accès maintenant</T>
              <span className="block text-xs text-in-muted"><T>Sinon, le compte est créé et vous l’activez plus tard.</T></span>
            </span>
          </label>
        )}
        {state.message && !state.ok && (
          <p role="alert" className="text-[0.8rem] text-in-urgent">
            <T>{state.message}</T>
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={pending} className={btn("secondary")}>
            <T>Annuler</T>
          </button>
          <button type="submit" disabled={pending} className={btn("primary")}>
            <T>{pending ? "Enregistrement…" : mode === "password" ? "Enregistrer" : "Créer le compte"}</T>
          </button>
        </div>
      </form>
    </Dialog>
  );
}
