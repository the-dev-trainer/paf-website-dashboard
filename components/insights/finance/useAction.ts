"use client";

import { useTransition } from "react";
import type { ActionResult } from "@/app/(insights)/insights/budget/actions";
import { useToast } from "../Toaster";

/** Runs a finance action once at a time and says how it went. */
export function useAction() {
  const toast = useToast();
  const [busy, start] = useTransition();
  const run = (action: () => Promise<ActionResult>, done?: () => void) =>
    start(async () => {
      const r = await action();
      if (r.ok) {
        toast({ tone: "success", title: r.message });
        done?.();
      } else toast({ tone: "error", title: "Action impossible", body: r.message });
    });
  return { busy, run };
}
