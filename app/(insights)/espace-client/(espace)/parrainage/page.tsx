import type { Metadata } from "next";
import { Suspense } from "react";
import { ReferralCard } from "@/components/client-space/ReferralCard";
import { PageHeader, PageSkeleton } from "@/components/insights/ui";
import { clientReferral } from "@/lib/finance/service";
import { requireClient } from "@/lib/insights/auth/dal";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Mon parrainage" };

export default function ReferralPage() {
  return (
    <div className="max-w-xl">
      <PageHeader title="Mon parrainage" description="Partagez votre code : vous y gagnez tous les deux." />
      <Suspense fallback={<PageSkeleton rows={4} />}>
        <Referral />
      </Suspense>
    </div>
  );
}

async function Referral() {
  const referral = await clientReferral(await requireClient());
  if (!referral) return <p className="text-sm text-in-muted">Le parrainage n’est pas ouvert pour le moment.</p>;
  return <ReferralCard referral={referral} link={`${site.url}/inscription?code=${referral.code}`} />;
}
