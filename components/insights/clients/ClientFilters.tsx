"use client";

import { T, useTr } from "@/components/insights/i18n";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { IconSearch } from "../icons";

export const STATUS_TABS = [
  { value: "tous", label: "Tous" },
  { value: "actifs", label: "Actifs" },
  { value: "alertes", label: "Fin de pack" },
  { value: "inactifs", label: "Inactifs" },
] as const;

export function ClientFilters({ counts }: { counts: Record<string, number> }) {
  const tr = useTr();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const current = params.get("statut") ?? "tous";
  const [q, setQ] = useState(params.get("q") ?? "");
  const [pending, startTransition] = useTransition();
  const first = useRef(true);

  // Debounced search kept in the URL, so results can be shared and survive a refresh.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = window.setTimeout(() => {
      const next = new URLSearchParams(params.toString());
      if (q.trim()) next.set("q", q.trim());
      else next.delete("q");
      startTransition(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
    }, 250);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const hrefFor = (statut: string) => {
    const next = new URLSearchParams(params.toString());
    if (statut === "tous") next.delete("statut");
    else next.set("statut", statut);
    const s = next.toString();
    return s ? `${pathname}?${s}` : pathname;
  };

  return (
    <div className="flex flex-col gap-3 border-b border-in-border p-3 sm:flex-row sm:items-center sm:justify-between">
      <nav aria-label={tr("Filtrer par statut")} className="-mx-1 flex gap-1 overflow-x-auto px-1">
        {STATUS_TABS.map((t) => {
          const active = current === t.value;
          return (
            <Link
              key={t.value}
              href={hrefFor(t.value)}
              scroll={false}
              aria-current={active ? "page" : undefined}
              className={`flex h-8 shrink-0 items-center gap-2 rounded-lg px-3 text-[0.8rem] font-medium transition-colors ${
                active ? "bg-in-accent-soft text-in-accent-text" : "text-in-muted hover:bg-in-subtle hover:text-in-fg"
              }`}
            >
              <T>{t.label}</T>
              <span className={`text-xs tabular-nums ${active ? "" : "text-in-faint"}`}>{counts[t.value] ?? 0}</span>
            </Link>
          );
        })}
      </nav>
      <label className="relative block sm:w-72">
        <span className="sr-only"><T>Rechercher un client</T></span>
        <IconSearch className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-in-faint" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tr("Rechercher par nom")}
          className="h-9 w-full rounded-lg border border-in-border bg-in-surface pr-8 pl-9 text-sm placeholder:text-in-faint focus:border-in-accent focus:outline-none"
        />
        {pending && (
          <span
            aria-hidden="true"
            className="absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 animate-spin rounded-full border-2 border-in-border border-t-in-accent"
          />
        )}
      </label>
    </div>
  );
}
