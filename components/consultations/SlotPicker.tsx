"use client";

import { useState } from "react";
import { BOOKING_WINDOW_DAYS, SLOT_MINUTES, addDaysISO, hhmm, openSlots, type Now } from "@/lib/consultation-slots";

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

const utc = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
export const formatDay = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("fr-FR", { ...opts, timeZone: "UTC" }).format(utc(iso));
export const longDate = (iso: string) => formatDay(iso, { weekday: "long", day: "numeric", month: "long" });
export const endTime = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return hhmm(h * 60 + m + SLOT_MINUTES);
};
const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`;
const addMonths = (iso: string, n: number) => {
  const d = utc(iso);
  d.setUTCMonth(d.getUTCMonth() + n, 1);
  return d.toISOString().slice(0, 10);
};

/** Days to show for a month: Monday-first grid, with blanks before the 1st. */
function monthGrid(first: string): (string | null)[] {
  const start = utc(first);
  const lead = (start.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  return [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => addDaysISO(first, i))];
}


/** First day with a free slot, or null. */
export function firstOpenDay(now: Now, taken: ReadonlySet<string>): string | null {
  for (let i = 0; i < BOOKING_WINDOW_DAYS; i++) {
    const d = addDaysISO(now.date, i);
    if (openSlots(d, now, taken).length) return d;
  }
  return null;
}

/** Calendar and times of the free consultation slots. */
export function SlotPicker({
  now,
  taken,
  date,
  time,
  onDate,
  onTime,
  error,
}: {
  now: Now;
  /** Slots already booked, as "YYYY-MM-DD HH:MM". */
  taken: ReadonlySet<string>;
  date: string | null;
  time: string | null;
  onDate: (date: string) => void;
  onTime: (time: string) => void;
  error?: string;
}) {
  const lastDay = addDaysISO(now.date, BOOKING_WINDOW_DAYS - 1);
  const [month, setMonth] = useState(() => monthStart(date ?? now.date));
  const slotsFor = (iso: string) => openSlots(iso, now, taken);
  const slots = date ? slotsFor(date) : [];
  const anyOpen = firstOpenDay(now, taken) !== null;
  const canPrev = month > monthStart(now.date);
  const canNext = addMonths(month, 1) <= lastDay;

  return (
    <div className="rounded-2xl border border-line bg-white p-5 sm:p-7">
      <Step n={1} title="Choisissez une date" />
      <div className="mt-5 flex items-center justify-between">
        <p className="text-base font-semibold text-ink capitalize" aria-live="polite">
          {formatDay(month, { month: "long", year: "numeric" })}
        </p>
        <div className="flex gap-1.5">
          <NavButton label="Mois précédent" disabled={!canPrev} onClick={() => setMonth(addMonths(month, -1))} dir="prev" />
          <NavButton label="Mois suivant" disabled={!canNext} onClick={() => setMonth(addMonths(month, 1))} dir="next" />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1 text-center" role="group" aria-label="Dates disponibles">
        {WEEKDAYS.map((d) => (
          <span key={d} aria-hidden="true" className="pb-1 text-[0.7rem] font-semibold tracking-wide text-steel uppercase">
            {d}
          </span>
        ))}
        {monthGrid(month).map((iso, i) => {
          if (!iso) return <span key={`blank-${i}`} />;
          const open = slotsFor(iso).length > 0;
          const selected = iso === date;
          return (
            <button
              key={iso}
              type="button"
              disabled={!open}
              aria-pressed={selected}
              aria-label={`${longDate(iso)}${open ? "" : ", indisponible"}`}
              onClick={() => onDate(iso)}
              className={`relative h-11 rounded-lg text-sm font-semibold sm:h-12 transition-colors ${
                selected
                  ? "bg-purple-deep text-white"
                  : open
                    ? "bg-violet-soft/60 text-ink hover:bg-violet-soft"
                    : "cursor-not-allowed text-ink/25"
              } ${iso === now.date && !selected ? "ring-1 ring-purple-deep/40" : ""}`}
            >
              {Number(iso.slice(8))}
            </button>
          );
        })}
      </div>
      <p className="mt-4 flex items-center gap-4 text-xs text-steel">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-violet-soft" aria-hidden="true" /> Disponible
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-line" aria-hidden="true" /> Complet ou fermé
        </span>
      </p>

      <div className="mt-8 border-t border-line pt-6">
        <Step n={2} title={date ? `Horaires du ${longDate(date)}` : "Choisissez un horaire"} />
        {date && slots.length > 0 ? (
          <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-4" role="group" aria-label="Horaires disponibles">
            {slots.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={t === time}
                onClick={() => onTime(t)}
                className={`min-h-11 rounded-full border text-sm font-semibold transition-colors ${
                  t === time
                    ? "border-purple-deep bg-purple-deep text-white"
                    : "border-line text-ink hover:border-purple-deep hover:text-purple-deep"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-steel">
            {anyOpen ? "Sélectionnez une date disponible dans le calendrier." : "Aucun créneau disponible pour le moment."}
          </p>
        )}
        {error && (
          <p className="mt-4 text-sm font-medium text-red-700" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

export function Step({ n, title }: { n: number; title: string }) {
  return (
    <h3 className="flex items-center gap-3 text-lg font-bold tracking-tight text-ink">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-xs text-white">{n}</span>
      <span className="first-letter:uppercase">{title}</span>
    </h3>
  );
}

function NavButton({ label, disabled, onClick, dir }: { label: string; disabled: boolean; onClick: () => void; dir: "prev" | "next" }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-9 w-9 place-items-center rounded-full border border-line text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-30"
    >
      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d={dir === "prev" ? "M10 3 5 8l5 5" : "m6 3 5 5-5 5"} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
