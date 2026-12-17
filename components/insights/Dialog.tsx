"use client";

import { T, useTr } from "@/components/insights/i18n";
import { useEffect, useRef } from "react";
import { IconClose } from "./icons";

/** Accessible modal built on the native <dialog> element (focus trap and Escape included). */
export function Dialog({
  open,
  onClose,
  title,
  description,
  wide = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const tr = useTr();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="dialog-title"
      className={`in-dialog ${wide ? "in-dialog-wide" : ""}`}
    >
      {open && (
        <div className="p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 id="dialog-title" className="text-base font-semibold">
                <T>{title}</T>
              </h2>
              {description && <div className="mt-1 text-sm text-in-muted"><T>{description}</T></div>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={tr("Fermer")}
              className="-m-1.5 rounded-md p-1.5 text-in-faint transition-colors hover:bg-in-subtle hover:text-in-fg"
            >
              <IconClose className="h-4 w-4" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
