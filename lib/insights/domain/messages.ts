/** Messages between a client and the admins: shared by the server and the chat. */

export const MESSAGE_MAX = 2000;
/** An open conversation asks for new messages this often. */
export const CHAT_MS = 5000;

export type ChatMessage = {
  id: string;
  fromClient: boolean;
  /** The admin who wrote it; null for the client's messages. */
  author: string | null;
  body: string;
  when: string;
};

export type Conversation = {
  clientId: string;
  name: string;
  /** The client can open their space, so read and answer. */
  reachable: boolean;
  unread: number;
  last: { body: string; fromClient: boolean; when: string } | null;
};
