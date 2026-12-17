"use client";

import { sendMyMessageAction } from "@/app/(insights)/espace-client/actions";
import { Chat, fetchChat } from "@/components/messages/Chat";
import type { ChatMessage } from "@/lib/insights/domain/messages";

const load = () => fetchChat<{ messages: ChatMessage[] }>("/espace-client/flux", {});

export function ClientChat({ initial }: { initial: ChatMessage[] }) {
  return <Chat side="client" initial={initial} load={load} send={sendMyMessageAction} empty="Aucun message pour le moment. Écrivez-nous, nous vous répondrons ici." />;
}
