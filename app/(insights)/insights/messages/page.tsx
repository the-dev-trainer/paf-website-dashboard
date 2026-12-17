import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminMessages } from "@/components/insights/AdminMessages";
import { DatabaseNotice } from "@/components/insights/finance/DatabaseNotice";
import { PageHeader, PageSkeleton } from "@/components/insights/ui";
import { requireAdmin } from "@/lib/insights/auth/access";
import { listConversations, threadForAdmin } from "@/lib/insights/services/messages";
import { isValid, zId } from "@/lib/validation";

export const metadata: Metadata = { title: "Messages" };

export default function MessagesPage({ searchParams }: PageProps<"/insights/messages">) {
  return (
    <>
      <PageHeader title="Messages" description="Conversations avec les clients, partagées entre les administrateurs." />
      <Suspense fallback={<PageSkeleton rows={8} />}>
        <Messages searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Messages({ searchParams }: Pick<PageProps<"/insights/messages">, "searchParams">) {
  const admin = await requireAdmin();
  const { client } = await searchParams;
  const asked = isValid(zId, client) ? (client as string) : null;
  const messages = asked ? await threadForAdmin(admin, asked) : [];
  // After the conversation: what was just read no longer counts as unread.
  const conversations = await listConversations(admin);
  if (!conversations || !messages) return <DatabaseNotice />;
  return <AdminMessages conversations={conversations} open={asked} messages={messages} />;
}
