"use client";

import { T, useTr } from "@/components/insights/i18n";
import { createContext, useCallback, useContext, useState } from "react";
import { IconAlert, IconCheck, IconClose } from "./icons";

type Tone = "success" | "warning" | "error";
type Toast = { id: number; title: string; body?: string; tone: Tone };

const ToastContext = createContext<(t: Omit<Toast, "id">) => void>(() => {});

export const useToast = () => useContext(ToastContext);

let seq = 0;

export function Toaster({ children }: { children: React.ReactNode }) {
  const tr = useTr();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((t) => t.id !== id)), []);
  const push = useCallback(
    (t: Omit<Toast, "id">) => {
      const id = ++seq;
      setToasts((all) => [...all.slice(-2), { ...t, id }]);
      window.setTimeout(() => dismiss(id), t.tone === "success" ? 4500 : 8000);
    },
    [dismiss],
  );

  return (
    <ToastContext value={push}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 left-4 z-60 flex flex-col items-end gap-2 sm:left-auto"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="in-toast pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-in-border bg-in-surface p-4 shadow-[0_18px_50px_-20px_rgb(10_10_20/0.4)]"
          >
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                t.tone === "success"
                  ? "bg-in-ok-soft text-in-ok"
                  : t.tone === "warning"
                    ? "bg-in-warn-soft text-in-warn"
                    : "bg-in-urgent-soft text-in-urgent"
              }`}
            >
              {t.tone === "success" ? <IconCheck className="h-3.5 w-3.5" /> : <IconAlert className="h-3.5 w-3.5" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold"><T>{t.title}</T></p>
              {t.body && <p className="mt-0.5 text-[0.8rem] leading-snug text-in-muted"><T>{t.body}</T></p>}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label={tr("Fermer")}
              className="-m-1 rounded-md p-1 text-in-faint transition-colors hover:text-in-fg"
            >
              <IconClose className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext>
  );
}
