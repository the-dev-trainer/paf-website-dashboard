import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DatabaseNotice } from "@/components/insights/finance/DatabaseNotice";
import { ReferralSettingsForm } from "@/components/insights/finance/ReferralSettingsForm";
import { T } from "@/components/insights/i18n";
import { EmptyState, PageHeader, PageSkeleton, Panel, Pill } from "@/components/insights/ui";
import { getReferrals, ifReady, type ReferralStatus } from "@/lib/finance/service";
import { requireAdmin } from "@/lib/insights/auth/access";
import { formatRelative } from "@/lib/insights/domain/dates";
import { formatPrice } from "@/lib/site";

export const metadata: Metadata = { title: "Parrainage" };

const STATUS: Record<ReferralStatus, { label: string; tone: "ok" | "warn" | "neutral" }> = {
  pending: { label: "Paiement en attente", tone: "warn" },
  successful: { label: "Réussi", tone: "ok" },
  over_limit: { label: "Maximum atteint", tone: "neutral" },
  cancelled: { label: "Annulé", tone: "neutral" },
};

export default function ReferralsPage() {
  return (
    <>
      <PageHeader title="Parrainage" description="Codes des clients, personnes amenées et remises. Un parrainage compte quand le paiement est vérifié." />
      <Suspense fallback={<PageSkeleton rows={6} />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const admin = await requireAdmin();
  const referrals = await ifReady(getReferrals(admin));
  if (!referrals) return <DatabaseNotice />;
  const { settings: s, rows, owners, successful, pending, granted } = referrals;
  const global = s.scope === "global";
  const tiles: [string, string][] = [
    ["Parrainages réussis", String(successful)],
    ["En attente", String(pending)],
    ["Remises accordées", formatPrice(granted)],
    global
      ? ["Budget restant", `${formatPrice(Math.max(0, s.maxDiscount - granted))} · ${Math.max(0, s.maxReferrals - successful)} places`]
      : ["Maximum par client", `${formatPrice(s.maxDiscount)} · ${s.maxReferrals} places`],
  ];

  return (
    <>
      <dl className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-in-border bg-in-surface p-5">
            <dt className="text-xs font-medium text-in-muted">
              <T>{label}</T>
            </dt>
            <dd className="mt-2 text-xl font-semibold tracking-tight">
              <T>{value}</T>
            </dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <div className="min-w-0 space-y-6">
          <Panel title="Personnes amenées">
            {rows.length === 0 ? (
              <EmptyState title="Aucun parrainage pour le moment" text="Chaque client trouve son code dans son espace." />
            ) : (
              <ul className="divide-y divide-in-border">
                {rows.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm">
                    <div>
                      <p className="font-medium">
                        <Person id={r.referredId} name={r.referred} />
                        <span className="font-normal text-in-muted">
                          {" "}
                          <T>amené par</T> <Person id={r.ownerId} name={r.owner} />
                        </span>
                      </p>
                      <p className="text-xs text-in-muted">
                        <span className="font-mono">{r.code}</span> · <T>{formatRelative(r.createdAt)}</T>
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      {r.status === "successful" && <span className="font-semibold tabular-nums">{formatPrice(r.reward)}</span>}
                      <Pill tone={STATUS[r.status].tone}>
                        <T>{STATUS[r.status].label}</T>
                      </Pill>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Codes des clients">
            <div className="max-h-[36rem] overflow-auto">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-in-border text-xs text-in-muted">
                    {["Client", "Code", "Réussis", "Places restantes", "Remise par pack"].map((h) => (
                      <th key={h} scope="col" className="px-3 py-3 font-medium first:pl-5 last:pr-5">
                        <T>{h}</T>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-in-border">
                  {owners.map((o) => (
                    <tr key={o.id}>
                      <td className="px-3 py-3 pl-5 font-medium">
                        <Person id={o.id} name={o.name} />
                      </td>
                      <td className="px-3 py-3 font-mono select-all">{o.code}</td>
                      <td className="px-3 py-3 tabular-nums">{o.successful}</td>
                      <td className="px-3 py-3 tabular-nums">{o.slotsLeft}</td>
                      <td className="px-3 py-3 pr-5 font-semibold tabular-nums">{formatPrice(o.discount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
        <ReferralSettingsForm settings={s} />
      </div>
    </>
  );
}

function Person({ id, name }: { id: string | null; name: string }) {
  return id ? (
    <Link href={`/insights/clients/${id}`} className="hover:underline">
      {name}
    </Link>
  ) : (
    <T>{name}</T>
  );
}
