"use client";

import { T, useTr } from "@/components/insights/i18n";
import { useEffect, useState } from "react";
import { IconCheck } from "../icons";
import { useToast } from "../Toaster";
import { THEME_COOKIE, insightsRoot, savePref } from "@/lib/insights/prefs";

const THEMES = [
  { id: "purple", name: "PAF Purple", hint: "Par défaut", side: "#33236b", bg: "#f3f2f6", surface: "#ffffff", accent: "#4b2fae" },
  { id: "charcoal", name: "Dark Charcoal", hint: "Sombre", side: "#0d0d10", bg: "#131316", surface: "#1b1b1f", accent: "#b39dfa" },
  { id: "midnight", name: "Midnight", hint: "Bleu nuit", side: "#1a1547", bg: "#0c1020", surface: "#131931", accent: "#8f7bf6" },
  { id: "light", name: "Light Professional", hint: "Clair", side: "#ffffff", bg: "#f7f7f8", surface: "#ffffff", accent: "#4b2fae" },
] as const;


export function ThemePicker() {
  const tr = useTr();
  const toast = useToast();
  const [current, setCurrent] = useState<string>("purple");

  useEffect(() => {
    // Read the saved choice after mount (localStorage is not available on the server).
    const root = insightsRoot();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCurrent(root?.getAttribute("data-theme") ?? "purple");
  }, []);

  const apply = (id: string, name: string) => {
    const root = insightsRoot();
    if (!root) return;
    if (id === "purple") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", id);
    try {
      savePref(THEME_COOKIE, id);
    } catch {}
    setCurrent(id);
    toast({ tone: "success", title: `Thème ${name} appliqué` });
  };

  return (
    <div role="radiogroup" aria-label={tr("Thème du tableau de bord")} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {THEMES.map((t) => {
        const active = current === t.id;
        return (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => apply(t.id, t.name)}
            className={`group rounded-xl border p-2 text-left transition-colors ${
              active ? "border-in-accent ring-1 ring-in-accent" : "border-in-border hover:border-in-faint"
            }`}
          >
            {/* Miniature of the dashboard in this theme */}
            <span aria-hidden="true" className="flex h-24 overflow-hidden rounded-lg border border-black/5" style={{ background: t.bg }}>
              <span className="flex w-1/4 flex-col gap-1.5 p-2" style={{ background: t.side, borderRight: t.id === "light" ? "1px solid #e6e6e9" : undefined }}>
                <span className="h-1.5 w-3/4 rounded-full opacity-80" style={{ background: t.id === "light" ? t.accent : "#ffffff" }} />
                <span className="h-1 w-full rounded-full opacity-30" style={{ background: t.id === "light" ? "#17151c" : "#ffffff" }} />
                <span className="h-1 w-full rounded-full opacity-30" style={{ background: t.id === "light" ? "#17151c" : "#ffffff" }} />
                <span className="h-1 w-2/3 rounded-full opacity-30" style={{ background: t.id === "light" ? "#17151c" : "#ffffff" }} />
              </span>
              <span className="flex flex-1 flex-col gap-1.5 p-2">
                <span className="flex gap-1.5">
                  <span className="h-7 flex-1 rounded" style={{ background: t.surface }} />
                  <span className="h-7 flex-1 rounded" style={{ background: t.surface }} />
                </span>
                <span className="flex-1 rounded p-1.5" style={{ background: t.surface }}>
                  <span className="block h-1.5 w-2/3 rounded-full" style={{ background: t.accent }} />
                </span>
              </span>
            </span>
            <span className="mt-2.5 flex items-center justify-between px-1 pb-0.5">
              <span>
                <span className="block text-sm font-medium">{t.name}</span>
                <span className="block text-xs text-in-muted"><T>{t.hint}</T></span>
              </span>
              {active && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-in-accent text-in-accent-fg">
                  <IconCheck className="h-3 w-3" />
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
