"use client";

import { useState } from "react";
import { btn } from "@/components/insights/ui";

/** The promo code and its link. Sharing waits until the code works. */
export function ShareCode({ code, link, active }: { code: string; link: string; active: boolean }) {
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const copy = async (what: "code" | "link", value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      /* Clipboard unavailable: the code stays visible. */
    }
  };
  return (
    <>
      <p
        className={`rounded-lg px-4 py-5 text-center font-mono text-3xl font-semibold tracking-wider select-all ${
          active ? "bg-in-accent-soft text-in-accent-text" : "bg-in-subtle text-in-muted"
        }`}
      >
        {code}
      </p>
      {active && (
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <button type="button" onClick={() => copy("code", code)} className={btn("secondary")}>
            {copied === "code" ? "Copié !" : "Copier le code"}
          </button>
          <button type="button" onClick={() => copy("link", link)} className={btn("secondary")}>
            {copied === "link" ? "Copié !" : "Copier le lien"}
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`Inscris-toi à Peak Athletic Force avec mon code promo ${code} et profite d’une remise sur ton premier pack : ${link}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={btn("primary")}
          >
            Partager sur WhatsApp
          </a>
        </div>
      )}
    </>
  );
}
