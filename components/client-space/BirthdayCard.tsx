"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@/components/insights/Dialog";
import { IconGift } from "@/components/insights/icons";
import { btn } from "@/components/insights/ui";

/** Wishes the client a happy birthday, once on this device. */
export function BirthdayCard({ id, firstName, today, added }: { id: string; firstName: string; today: boolean; added: boolean }) {
  const [open, setOpen] = useState(false);
  const key = `paf-birthday-${id}`;

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        if (localStorage.getItem(key)) return;
      } catch {}
      setOpen(true);
    });
    return () => clearTimeout(timer);
  }, [key]);

  const close = () => {
    setOpen(false);
    try {
      localStorage.setItem(key, "1");
    } catch {}
  };

  return (
    <Dialog open={open} onClose={close} title={`Joyeux anniversaire ${firstName} !`}>
      <div className="flex items-center gap-4 rounded-xl bg-in-accent-soft p-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-in-surface text-in-accent-text">
          <IconGift />
        </span>
        <p className="text-sm leading-relaxed">
          {today ? "Toute l’équipe PAF pense à vous aujourd’hui." : "Toute l’équipe PAF vous souhaite une belle année."}{" "}
          <span className="font-semibold">
            {added ? "Votre cadeau : 1 séance gratuite, déjà ajoutée à votre pack." : "Votre cadeau : 1 séance gratuite, ajoutée à votre prochain pack."}
          </span>
        </p>
      </div>
      <div className="mt-6 flex justify-end">
        <button type="button" onClick={close} className={btn("primary")}>
          Merci !
        </button>
      </div>
    </Dialog>
  );
}
