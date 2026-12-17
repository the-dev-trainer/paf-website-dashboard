"use client";

import { T } from "@/components/insights/i18n";
import { useActionState, useState } from "react";
import type { FormState } from "@/app/(insights)/insights/actions";
import { MAX_PACK_SESSIONS, PACK_SIZES, packLabel } from "@/lib/insights/domain/packs";
import { Dialog } from "../Dialog";
import { IconPlus } from "../icons";
import { btn, Field, inputCls } from "../ui";
import { useToast } from "../Toaster";

export function RenewPack({
  action,
  today,
  variant = "primary",
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  today: string;
  variant?: "primary" | "secondary";
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const result = await action(prev, fd);
    if (result.ok) {
      setOpen(false);
      toast({ tone: "success", title: result.message ?? "Nouveau pack activé." });
    }
    return result;
  }, {});
  const e = state.errors ?? {};

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={btn(variant)}>
        <IconPlus className="h-4 w-4" />
        <T>Renouveler le pack</T>
      </button>
      <Dialog
        open={open}
        onClose={() => !pending && setOpen(false)}
        title="Renouveler le pack"
        description="Le pack actuel est archivé avec son historique, puis un nouveau pack démarre."
      >
        <form action={formAction} noValidate className="space-y-5">
          <Field label="Séances achetées" htmlFor="renew-total" error={e.totalSessions}>
            <select id="renew-total" name="totalSessions" defaultValue={MAX_PACK_SESSIONS} className={inputCls}>
              {PACK_SIZES.map((n) => (
                <option key={n} value={n}>
                  <T>{packLabel(n)}</T>
                </option>
              ))}
            </select>
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Date de début" htmlFor="renew-start" error={e.startDate}>
              <input id="renew-start" name="startDate" type="date" defaultValue={today} className={inputCls} />
            </Field>
            <Field label="Date d’expiration" htmlFor="renew-exp" error={e.expiresAt} hint="Facultative.">
              <input id="renew-exp" name="expiresAt" type="date" className={inputCls} />
            </Field>
          </div>
          {state.message && !state.ok && (
            <p role="alert" className="text-[0.8rem] text-in-urgent">
              <T>{state.message}</T>
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setOpen(false)} disabled={pending} className={btn("secondary")}>
              <T>Annuler</T>
            </button>
            <button type="submit" disabled={pending} className={btn("primary")}>
              <T>{pending ? "Activation…" : "Activer le nouveau pack"}</T>
            </button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
