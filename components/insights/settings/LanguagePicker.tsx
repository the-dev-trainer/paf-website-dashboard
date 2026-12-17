"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LOCALE_COOKIE, savePref } from "@/lib/insights/prefs";
import type { Locale } from "@/lib/insights/i18n/translate";
import { IconCheck } from "../icons";
import { useLocale, useTr } from "../i18n";

/** Each language in its own words, so anyone can find theirs. */
const LANGUAGES: { id: Locale; name: string }[] = [
  { id: "fr", name: "Français" },
  { id: "en", name: "English" },
  { id: "es", name: "Español" },
];

export function LanguagePicker() {
  const router = useRouter();
  const current = useLocale();
  const tr = useTr();
  const [pending, start] = useTransition();

  const apply = (id: Locale) => {
    if (id === current) return;
    savePref(LOCALE_COOKIE, id);
    start(() => router.refresh());
  };

  return (
    <div role="radiogroup" aria-label={tr("Langue du tableau de bord")} aria-busy={pending} className="grid gap-3 sm:grid-cols-3">
      {LANGUAGES.map(({ id, name }) => {
        const active = current === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            lang={id}
            disabled={pending}
            onClick={() => apply(id)}
            className={`flex h-12 items-center justify-between rounded-xl border px-4 text-sm font-medium transition-colors disabled:opacity-60 ${
              active ? "border-in-accent ring-1 ring-in-accent" : "border-in-border hover:border-in-faint"
            }`}
          >
            {name}
            {active && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-in-accent text-in-accent-fg">
                <IconCheck className="h-3 w-3" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
