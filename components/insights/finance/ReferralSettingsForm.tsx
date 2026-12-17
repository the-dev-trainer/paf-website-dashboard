"use client";

import { useState } from "react";
import { saveReferralSettingsAction } from "@/app/(insights)/insights/budget/actions";
import { T, useTr } from "@/components/insights/i18n";
import type { ReferralSettings } from "@/lib/finance/service";
import { PLANS } from "@/lib/packs";
import { btn, Field, inputCls, Panel } from "../ui";
import { useAction } from "./useAction";

/** The rules of the referral codes. Discounts already granted keep their amount. */
export function ReferralSettingsForm({ settings }: { settings: ReferralSettings }) {
  const tr = useTr();
  const { busy, run } = useAction();
  const [s, setS] = useState(settings);
  const input = (id: string, value: number, min: number, set: (n: number) => void) => ({
    id: `ref-${id}`,
    type: "number",
    inputMode: "numeric" as const,
    min,
    step: 1,
    required: true,
    value: Number.isNaN(value) ? "" : value,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(e.target.valueAsNumber),
    className: inputCls,
  });
  const number = (key: "maxDiscount" | "newClientDiscount" | "maxReferrals", min: number) => input(key, s[key], min, (n) => setS({ ...s, [key]: n }));

  return (
    <Panel title="Règles" bodyClassName="p-5">
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveReferralSettingsAction(s));
        }}
      >
        <label className="flex items-center gap-2.5 text-sm font-medium">
          <input type="checkbox" checked={s.enabled} onChange={(e) => setS({ ...s, enabled: e.target.checked })} className="h-4 w-4 accent-[var(--in-accent)]" />
          <T>Accepter les codes de parrainage</T>
        </label>
        <fieldset>
          <legend className="text-sm font-medium">
            <T>Remise du parrain, par personne (FCFA)</T>
          </legend>
          <p className="mt-1 mb-3 text-xs text-in-faint">
            <T>Selon le pack choisi par le nouveau client. Déduite de chaque pack que le parrain paie ensuite.</T>
          </p>
          <div className="grid grid-cols-3 gap-3">
            {PLANS.map((p) => (
              <Field key={p.id} label={p.name} htmlFor={`ref-${p.id}`}>
                <input {...input(p.id, s.rewards[p.id], 0, (n) => setS({ ...s, rewards: { ...s.rewards, [p.id]: n } }))} />
              </Field>
            ))}
          </div>
        </fieldset>
        <Field label="Remise maximale du parrain (FCFA)" htmlFor="ref-maxDiscount" hint="Sur un même pack, toutes personnes confondues.">
          <input {...number("maxDiscount", 0)} />
        </Field>
        <Field label="Remise du nouveau client (FCFA)" htmlFor="ref-newClientDiscount" hint="Déduite de son premier paiement.">
          <input {...number("newClientDiscount", 0)} />
        </Field>
        <Field label="Nombre maximum de parrainages" htmlFor="ref-maxReferrals">
          <input {...number("maxReferrals", 1)} />
        </Field>
        <Field label="Ces maximums s’appliquent" htmlFor="ref-scope">
          <select id="ref-scope" value={s.scope} onChange={(e) => setS({ ...s, scope: e.target.value === "global" ? "global" : "client" })} className={inputCls}>
            <option value="client">{tr("À chaque client")}</option>
            <option value="global">{tr("À tous les clients ensemble")}</option>
          </select>
        </Field>
        <button type="submit" disabled={busy} className={btn("primary")}>
          <T>{busy ? "Enregistrement…" : "Enregistrer"}</T>
        </button>
      </form>
    </Panel>
  );
}
