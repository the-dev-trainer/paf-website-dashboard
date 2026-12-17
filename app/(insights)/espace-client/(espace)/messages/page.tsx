import type { Metadata } from "next";
import { Suspense } from "react";
import { ClientChat } from "@/components/client-space/ClientChat";
import { PageHeader, PageSkeleton } from "@/components/insights/ui";
import { requireClient } from "@/lib/insights/auth/dal";
import { threadForClient } from "@/lib/insights/services/messages";

export const metadata: Metadata = { title: "Messages" };

export default function ClientMessagesPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader title="Messages" description="Écrivez aux administrateurs de PAF. Eux seuls lisent cette conversation." />
      <Suspense fallback={<PageSkeleton rows={6} />}>
        <Messages />
      </Suspense>
    </div>
  );
}

async function Messages() {
  const me = await requireClient();
  const messages = await threadForClient(me);
  if (!messages) return <p className="rounded-xl bg-in-warn-soft p-4 text-sm text-in-warn">La messagerie n’est pas encore disponible.</p>;
  return (
    <section className="flex h-[calc(100svh-14rem)] min-h-[24rem] flex-col overflow-hidden rounded-xl border border-in-border bg-in-surface">
      <ClientChat initial={messages} />
    </section>
  );
}
