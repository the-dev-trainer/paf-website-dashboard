import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { BirthdayCard } from "@/components/client-space/BirthdayCard";
import { ClientShell } from "@/components/client-space/ClientShell";
import { PageSkeleton } from "@/components/insights/ui";
import { requireClient } from "@/lib/insights/auth/dal";
import { readPrefs } from "@/lib/insights/prefs";
import { unreadForClient } from "@/lib/insights/services/messages";
import { grantBirthdayGifts, myBirthday } from "@/lib/insights/services/news";
import { countFeedbackToGive } from "@/lib/insights/services/queries";

export const metadata: Metadata = { title: { default: "Mon espace", template: "%s · Espace client PAF" } };

// Private, per-request area: no static shell to validate.
export const instant = false;

export default function ClientSpaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-svh bg-in-bg px-4 py-10 sm:px-8 lg:pl-72">
          <div aria-hidden="true" className="fixed inset-y-0 left-0 hidden w-64 bg-in-side lg:block" />
          <PageSkeleton rows={6} />
        </div>
      }
    >
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const client = await requireClient();
  await grantBirthdayGifts();
  const [jar, birthday, toGive, unread] = await Promise.all([
    cookies(),
    myBirthday(client.id),
    countFeedbackToGive(client.id),
    unreadForClient(client.id),
  ]);
  return (
    <ClientShell
      client={{ id: client.id, name: `${client.firstName} ${client.lastName}` }}
      theme={readPrefs((name) => jar.get(name)?.value).theme}
      toGive={toGive}
      unread={unread}
      referral={!!client.referralCode}
    >
      {birthday && <BirthdayCard id={birthday.id} firstName={client.firstName} today={birthday.today} added={birthday.added} />}
      {children}
    </ClientShell>
  );
}
