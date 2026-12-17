"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { birthdaysSeenAction } from "@/app/(insights)/insights/actions";
import { Dialog } from "./Dialog";
import { T } from "./i18n";
import { IconGift } from "./icons";
import { useNews } from "./Presence";
import { btn } from "./ui";

/** Opens by itself on a client's birthday, once for each coach. */
export function BirthdayPopup() {
  const { birthdays } = useNews();
  const [closed, setClosed] = useState<string[]>([]);
  const [, start] = useTransition();
  const list = birthdays.filter((b) => !closed.includes(b.id));

  const close = () => {
    if (list.length === 0) return;
    setClosed((ids) => [...ids, ...list.map((b) => b.id)]);
    start(() => birthdaysSeenAction(list[list.length - 1].createdAt));
  };

  return (
    <Dialog open={list.length > 0} onClose={close} title={list.length > 1 ? "Anniversaires" : "Anniversaire"}>
      <ul className="space-y-3">
        {list.map((b) => (
          <li key={b.id} className="flex gap-3.5 rounded-xl bg-in-accent-soft p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-in-surface text-in-accent-text">
              <IconGift />
            </span>
            <div className="min-w-0 text-sm">
              <p className="font-semibold">
                <T>{b.when === "aujourd’hui" ? `C’est l’anniversaire de ${b.name} aujourd’hui !` : `C’était l’anniversaire de ${b.name} ${b.when}.`}</T>
              </p>
              <p className="mt-1 text-in-muted">
                <T>{b.added ? "1 séance gratuite a été ajoutée à son pack." : "Pas de pack en cours : 1 séance gratuite sera ajoutée à son prochain pack."}</T>
              </p>
              <Link href={`/insights/clients/${b.clientId}`} onClick={close} className="mt-2 inline-block font-medium text-in-accent-text hover:underline">
                <T>Voir la fiche</T>
              </Link>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex justify-end">
        <button type="button" onClick={close} className={btn("primary")}>
          <T>J’ai compris</T>
        </button>
      </div>
    </Dialog>
  );
}
