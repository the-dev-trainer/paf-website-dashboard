/** What the dashboard announces: shared by the server and the sidebar. */

/** Sections of the sidebar with a number, in /insights/<section>. */
export const NEWS_SECTIONS = ["clients", "consultations", "inscriptions", "budget", "parrainage", "programmes", "ebooks", "coachs", "connexions"] as const;
export type NewsSection = (typeof NEWS_SECTIONS)[number];

export type Birthday = {
  id: string;
  clientId: string;
  name: string;
  /** "aujourd’hui" or "le 12 déc. 2026". */
  when: string;
  /** False: no pack in progress, the session goes on the next one. */
  added: boolean;
  createdAt: string;
};

/** `messages`: what the clients wrote and no admin has read yet. `collaborateurs`: the ones to accept or refuse. */
export type News = { counts: Partial<Record<NewsSection | "messages" | "collaborateurs", number>>; birthdays: Birthday[] };

/** The section whose own page this is ("/insights/budget"), not a page below it. */
export const sectionOf = (path: string) => NEWS_SECTIONS.find((s) => path === `/insights/${s}`) ?? null;
