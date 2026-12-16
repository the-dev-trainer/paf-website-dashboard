"use client";

import { Turnstile } from "@/components/security/Turnstile";
import { useActionState, useMemo, useState } from "react";
import { bookConsultation, type BookingState } from "@/app/(site)/consultations/actions";
import { PAYMENT_METHODS, PAYMENT_NUMBER } from "@/lib/payment";
import {
  BOOKING_WINDOW_DAYS,
  SLOT_MINUTES,
  addDaysISO,
  hhmm,
  openSlots,
  slotKey,
  type Now,
} from "@/lib/consultation-slots";

type Props = {
  now: Now;
  /** Slots already booked, as "YYYY-MM-DD HH:MM". */
  taken: string[];
  price: string;
  /** The consultation being booked. */
  consultation: { slug: string; title: string };
  professional: string;
};

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

const utc = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("fr-FR", { ...opts, timeZone: "UTC" }).format(utc(iso));
const longDate = (iso: string) => fmt(iso, { weekday: "long", day: "numeric", month: "long" });
const endTime = (time: string) => {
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

const initial: BookingState = { status: "idle" };

export function BookingWidget({ now, taken, price, consultation, professional }: Props) {
  const [lost, setLost] = useState<string[]>([]);
  const takenSet = useMemo(() => new Set([...taken, ...lost]), [taken, lost]);
  const lastDay = addDaysISO(now.date, BOOKING_WINDOW_DAYS - 1);

  const slotsFor = (iso: string) => openSlots(iso, now, takenSet);
  const firstOpen = useMemo(() => {
    for (let i = 0; i < BOOKING_WINDOW_DAYS; i++) {
      const d = addDaysISO(now.date, i);
      if (openSlots(d, now, new Set(taken)).length) return d;
    }
    return null;
  }, [now, taken]);

  const [month, setMonth] = useState(monthStart(firstOpen ?? now.date));
  const [date, setDate] = useState<string | null>(firstOpen);
  const [time, setTime] = useState<string | null>(null);
  /** Required fields filled in correctly (names, phone, payment method; e-mail if given). */
  const [complete, setComplete] = useState(false);

  const [state, formAction, pending] = useActionState(async (prev: BookingState, fd: FormData) => {
    const result = await bookConsultation(prev, fd);
    // The slot was taken meanwhile: hide it and ask for another one.
    if (result.status === "error" && result.errors?.slot && date && time) {
      setLost((l) => [...l, slotKey(date, time)]);
      setTime(null);
    }
    return result;
  }, initial);

  const slots = date ? slotsFor(date) : [];
  const canPrev = month > monthStart(now.date);
  const canNext = addMonths(month, 1) <= lastDay;

  const v = state.values ?? {};
  const err = state.errors ?? {};

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      {/* 1 · Date and time */}
      <div className="rounded-2xl border border-line bg-white p-5 sm:p-7">
        <Step n={1} title="Choisissez une date" />
        <div className="mt-5 flex items-center justify-between">
          <p className="text-base font-semibold text-ink capitalize" aria-live="polite">
            {fmt(month, { month: "long", year: "numeric" })}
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
                onClick={() => {
                  setDate(iso);
                  setTime(null);
                }}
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
                  onClick={() => setTime(t)}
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
              {firstOpen ? "Sélectionnez une date disponible dans le calendrier." : "Aucun créneau disponible pour le moment."}
            </p>
          )}
          {err.slot && (
            <p className="mt-4 text-sm font-medium text-red-700" role="alert">
              {err.slot}
            </p>
          )}
        </div>
      </div>

      {/* 3 · Details */}
      <form
        action={formAction}
        onInput={(e) => setComplete(e.currentTarget.checkValidity())}
        className="rounded-2xl border border-line bg-white p-5 sm:p-7"
        noValidate
      >
        <Step n={3} title="Vos coordonnées" />

        <div className="mt-5 rounded-xl bg-paper p-4 text-sm">
          <p className="font-semibold text-ink">
            {consultation.title} · {price}
          </p>
          <p className="mt-1 text-steel">
            {date && time ? (
              <>
                <span className="capitalize">{longDate(date)}</span>, {time} – {endTime(time)}
              </>
            ) : (
              "Choisissez une date et un horaire."
            )}
          </p>
          <p className="mt-1 text-steel">Avec {professional} · Fann Hock, Dakar</p>
        </div>

        <input type="hidden" name="consultation" value={consultation.slug} />
        <input type="hidden" name="date" value={date ?? ""} />
        <input type="hidden" name="time" value={time ?? ""} />
        {/* Honeypot: hidden from people, filled by bots. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label>
            Site web
            <input type="text" name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field name="firstName" label="Prénom" autoComplete="given-name" defaultValue={v.firstName} error={err.firstName} pattern=".*\S.*" required />
          <Field name="lastName" label="Nom" autoComplete="family-name" defaultValue={v.lastName} error={err.lastName} pattern=".*\S.*" required />
          <Field
            name="phone"
            pattern="\s*\+?(?:[\s.\-]*\d){8,15}[\s.\-]*"
            label="Téléphone (WhatsApp)"
            type="tel"
            autoComplete="tel"
            placeholder="+221 7X XXX XX XX"
            defaultValue={v.phone}
            error={err.phone}
            required
          />
          <Field name="email" label="E-mail (facultatif)" type="email" autoComplete="email" defaultValue={v.email} error={err.email} />
        </div>
        <label className="mt-4 block">
          <span className="text-sm font-medium text-ink">Motif de la consultation (facultatif)</span>
          <textarea
            name="reason"
            rows={3}
            maxLength={600}
            defaultValue={v.reason}
            placeholder="Douleur, objectif, pathologie, reprise du sport…"
            className="mt-1.5 w-full resize-y rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink outline-none placeholder:text-steel/60 focus:border-purple-deep"
          />
        </label>

        <fieldset className="mt-6 border-t border-line pt-6">
          <legend className="sr-only">Mode de paiement</legend>
          <Step n={4} title="Mode de paiement" />
          <p className="mt-2 text-sm text-steel">
            Vous paierez {price} au {PAYMENT_NUMBER.label}. Les instructions s’affichent après la réservation.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {PAYMENT_METHODS.map((m) => (
              <label
                key={m.id}
                className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 text-sm font-semibold text-ink transition-colors hover:border-purple-deep has-checked:border-purple-deep has-checked:bg-violet-soft/50"
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value={m.id}
                  required
                  defaultChecked={v.paymentMethod === m.id}
                  className="h-4 w-4 accent-purple-deep"
                />
                {m.label}
              </label>
            ))}
          </div>
          {err.paymentMethod && <p className="mt-2 text-xs font-medium text-red-700">{err.paymentMethod}</p>}
        </fieldset>

        {state.status === "error" && state.message && !err.slot && (
          <p className="mt-4 text-sm font-medium text-red-700" role="alert">
            {state.message}
          </p>
        )}

        <Turnstile resetKey={state} />

        <button
          type="submit"
          disabled={!date || !time || !complete || pending}
          className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-purple px-6 text-[0.95rem] font-semibold text-ink transition-colors hover:bg-ink hover:text-white disabled:cursor-not-allowed disabled:bg-mist disabled:text-steel"
        >
          {pending
            ? "Réservation en cours…"
            : !date || !time
              ? "Choisissez un créneau"
              : !complete
                ? "Complétez vos coordonnées et le paiement"
                : `Réserver le ${fmt(date, { day: "numeric", month: "long" })} à ${time}`}
        </button>
        <p className="mt-3 text-center text-xs text-steel">
          Prénom, nom, téléphone et mode de paiement sont obligatoires. Vos informations servent uniquement à organiser votre
          consultation.
        </p>
      </form>
    </div>
  );
}

function Step({ n, title }: { n: number; title: string }) {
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

function Field({
  name,
  label,
  error,
  ...props
}: { name: string; label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = `booking-${name}`;
  return (
    <label htmlFor={id} className="block">
      <span className="text-sm font-medium text-ink">
        {label}
        {props.required && (
          <span className="text-purple-deep" aria-hidden="true">
            {" "}*
          </span>
        )}
      </span>
      <input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`mt-1.5 h-12 w-full rounded-xl border bg-white px-4 text-sm text-ink outline-none placeholder:text-steel/60 focus:border-purple-deep ${
          error ? "border-red-600" : "border-line"
        }`}
        {...props}
      />
      {error && (
        <span id={`${id}-error`} className="mt-1 block text-xs font-medium text-red-700">
          {error}
        </span>
      )}
    </label>
  );
}
