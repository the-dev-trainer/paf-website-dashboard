"use client";

import { T } from "@/components/insights/i18n";
import { useRef, useState, useTransition } from "react";
import { signRecapAsClientAction } from "@/app/(insights)/espace-client/actions";
import { signRecapAsCoachAction } from "@/app/(insights)/insights/actions";
import { useToast } from "../Toaster";
import { btn } from "../ui";

/** Certification box and "Signer" button of an end-of-pack recap. */
export function RecapSignButton({ packId, as }: { packId: string; as: "client" | "coach" }) {
  const toast = useToast();
  const [certified, setCertified] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const inFlight = useRef(false);

  const sign = () => {
    if (inFlight.current || !certified) return;
    inFlight.current = true;
    setError(null);
    start(async () => {
      const r = as === "client" ? await signRecapAsClientAction(packId) : await signRecapAsCoachAction(packId);
      inFlight.current = false;
      if (!r.ok) {
        setError(r.message ?? "Le bilan n’a pas pu être signé.");
        return;
      }
      toast({ tone: "success", title: r.message ?? "Bilan signé." });
    });
  };

  return (
    <div>
      <label className="flex items-start gap-2.5 text-[0.8rem] leading-snug">
        <input
          type="checkbox"
          checked={certified}
          onChange={(e) => setCertified(e.target.checked)}
          disabled={pending}
          className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--in-accent)]"
        />
        <span>
          <T>{as === "client"
            ? "Je confirme que ce bilan est exact : j’ai bien effectué ces séances et ces notes sont les miennes."
            : "Je confirme avoir pris connaissance de ce bilan et des notes données par le client."}</T>
        </span>
      </label>
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-in-urgent-soft px-3 py-2.5 text-[0.8rem] text-in-urgent">
          <T>{error}</T>
        </p>
      )}
      <div className="mt-4 flex justify-end">
        <button type="button" onClick={sign} disabled={pending || !certified} className={btn("primary")}>
          <T>{pending ? "Signature…" : "Signer le bilan"}</T>
        </button>
      </div>
    </div>
  );
}
