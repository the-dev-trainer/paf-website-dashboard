"use client";

import { useState } from "react";
import { btn, Panel } from "@/components/insights/ui";
import type { MyReferral } from "@/lib/finance/service";
import { PLANS } from "@/lib/packs";
import { formatPrice } from "@/lib/site";

/** The client's own code, what it has earned and how to share it. */
export function ReferralCard({ referral: r, link }: { referral: MyReferral; link: string }) {
  const e = r.earned;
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
    <Panel title="Mon code de parrainage">
      <div className="space-y-4 px-5 py-4">
        <p className="rounded-lg bg-in-accent-soft px-4 py-3 text-center font-mono text-xl font-semibold tracking-wider text-in-accent-text select-all">{r.code}</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => copy("code", r.code)} className={btn("secondary", "sm")}>
            {copied === "code" ? "Copié !" : "Copier le code"}
          </button>
          <button type="button" onClick={() => copy("link", link)} className={btn("secondary", "sm")}>
            {copied === "link" ? "Copié !" : "Copier le lien"}
          </button>
        </div>
        <p className="text-[0.8rem] leading-relaxed text-in-muted">
          {r.newClientDiscount > 0 && `La personne qui s’inscrit avec votre code gagne ${formatPrice(r.newClientDiscount)} sur son premier paiement. `}
          Vous gagnez une remise sur chacun de vos prochains packs, une fois son paiement vérifié.
          {e && " Elle dépend du pack choisi par cette personne :"}
        </p>
        {e && (
        <ul className="grid grid-cols-3 gap-2 text-center text-xs text-in-muted">
          {PLANS.map((p) => (
            <li key={p.id} className="rounded-lg bg-in-subtle px-2 py-2">
              {p.name}
              <span className="block text-sm font-semibold text-in-fg tabular-nums">{formatPrice(e.rewards[p.id])}</span>
            </li>
          ))}
        </ul>
        )}
        {e && e.maxDiscount !== null && <p className="text-xs text-in-muted">Maximum : {formatPrice(e.maxDiscount)} de remise par pack.</p>}
      </div>
      {e && (
      <dl className="divide-y divide-in-border border-t border-in-border text-sm">
        <div className="flex justify-between gap-3 px-5 py-3">
          <dt className="text-in-muted">Personnes amenées</dt>
          <dd className="font-semibold tabular-nums">{e.successful}</dd>
        </div>
        {e.pending > 0 && (
          <div className="flex justify-between gap-3 px-5 py-3">
            <dt className="text-in-muted">Paiement en attente</dt>
            <dd className="tabular-nums">{e.pending}</dd>
          </div>
        )}
        <div className="flex justify-between gap-3 px-5 py-3">
          <dt className="text-in-muted">Parrainages encore possibles</dt>
          <dd className="tabular-nums">{e.slotsLeft}</dd>
        </div>
        <div className="flex justify-between gap-3 px-5 py-3">
          <dt className="text-in-muted">Votre remise par pack</dt>
          <dd className="font-semibold tabular-nums">{formatPrice(e.discount)}</dd>
        </div>
      </dl>
      )}
    </Panel>
  );
}
