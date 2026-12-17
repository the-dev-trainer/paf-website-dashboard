"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { T, useTr } from "@/components/insights/i18n";
import { PERIODS, type Period, type PeriodId } from "@/lib/finance/model";
import { btn, inputCls } from "../ui";

/** One row above the charts: every figure below follows it. */
export function BudgetFilters({ period }: { period: Period }) {
  const tr = useTr();
  const router = useRouter();
  const path = usePathname();
  const [busy, start] = useTransition();
  const [custom, setCustom] = useState(period.id === "perso");
  const [from, setFrom] = useState(period.from);
  const [to, setTo] = useState(period.to);
  const go = (id: PeriodId, range = "") => start(() => router.replace(`${path}?periode=${id}${range}`, { scroll: false }));

  return (
    <div className={`mb-6 flex flex-wrap items-center gap-3 transition-opacity ${busy ? "opacity-60" : ""}`}>
      <div role="group" aria-label={tr("Période")} className="flex max-w-full gap-1 overflow-x-auto rounded-lg border border-in-border bg-in-surface p-1">
        {PERIODS.map((p) => {
          const on = p.id === "perso" ? custom : !custom && period.id === p.id;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setCustom(p.id === "perso");
                if (p.id !== "perso") go(p.id);
              }}
              className={`h-8 shrink-0 rounded-md px-3 text-[0.8rem] font-medium transition-colors ${
                on ? "bg-in-accent-soft text-in-accent-text" : "text-in-muted hover:bg-in-subtle hover:text-in-fg"
              }`}
            >
              <T>{p.label}</T>
            </button>
          );
        })}
      </div>
      {custom && (
        <form
          className="flex flex-wrap items-center gap-2 text-sm"
          onSubmit={(e) => {
            e.preventDefault();
            go("perso", `&du=${from}&au=${to}`);
          }}
        >
          <label className="flex items-center gap-2">
            <T>Du</T>
            <input type="date" required value={from} onChange={(e) => setFrom(e.target.value)} className={`${inputCls} w-auto`} />
          </label>
          <label className="flex items-center gap-2">
            <T>au</T>
            <input type="date" required value={to} onChange={(e) => setTo(e.target.value)} className={`${inputCls} w-auto`} />
          </label>
          <button type="submit" disabled={busy} className={btn("secondary")}>
            <T>Appliquer</T>
          </button>
        </form>
      )}
    </div>
  );
}
