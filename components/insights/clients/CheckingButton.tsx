"use client";

import { T } from "@/components/insights/i18n";
import { startTransition, useActionState, useEffect } from "react";
import { startCheckingAction } from "@/app/(insights)/insights/actions";
import { IconActivity } from "../icons";
import { useToast } from "../Toaster";
import { btn } from "../ui";

/** Starts the client's quarterly checking (or continues the one in progress) and opens its form. */
export function CheckingButton({ clientId, inProgress, due }: { clientId: string; inProgress: boolean; due: boolean }) {
  const [state, action, pending] = useActionState(startCheckingAction.bind(null, clientId), {});
  const toast = useToast();
  useEffect(() => {
    if (state.message) toast({ tone: "error", title: "Checking impossible", body: state.message });
  }, [state, toast]);
  return (
    <button type="button" className={btn(due || inProgress ? "primary" : "secondary")} disabled={pending} onClick={() => startTransition(action)}>
      <IconActivity className="h-4 w-4" />
      <T>{pending ? "Ouverture…" : inProgress ? "Continuer le checking" : "Faire le checking"}</T>
    </button>
  );
}
