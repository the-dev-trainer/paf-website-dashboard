"use client";

import { T } from "@/components/insights/i18n";
import { useActionState, useState } from "react";
import type { FormState } from "@/app/(insights)/insights/actions";
import { Dialog } from "../Dialog";
import { IconPlus } from "../icons";
import { submitKeeping } from "@/components/submitKeeping";
import { PackSaleFields } from "../finance/PackSaleFields";
import type { PackPlan } from "@/lib/packs";
import { btn } from "../ui";
import { useToast } from "../Toaster";

export function RenewPack({
  action,
  today,
  isAdmin,
  discount = 0,
  plan,
  variant = "primary",
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  today: string;
  isAdmin: boolean;
  /** Referral discount of this client (admins only). */
  discount?: number;
  /** Current pack of the client: proposed again. */
  plan?: PackPlan | null;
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
        wide
        onClose={() => !pending && setOpen(false)}
        title="Renouveler le pack"
        description="Le pack actuel est archivé avec son historique, puis un nouveau pack démarre."
      >
        <form action={formAction} onSubmit={submitKeeping(formAction)} noValidate className="space-y-5">
          <PackSaleFields key={plan} initialPlan={plan ?? undefined} first={false} isAdmin={isAdmin} today={today} errors={e} discount={discount} />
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
