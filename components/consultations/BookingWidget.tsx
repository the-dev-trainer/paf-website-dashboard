"use client";

import { Turnstile } from "@/components/security/Turnstile";
import { useActionState, useMemo, useState } from "react";
import { bookConsultation, type BookingState } from "@/app/(site)/consultations/actions";
import { PAYMENT_METHODS, PAYMENT_NUMBER } from "@/lib/payment";
import { slotKey, type Now } from "@/lib/consultation-slots";
import { endTime, firstOpenDay, formatDay as fmt, longDate, SlotPicker, Step } from "./SlotPicker";

type Props = {
  now: Now;
  /** Slots already booked, as "YYYY-MM-DD HH:MM". */
  taken: string[];
  price: string;
  /** The consultation being booked. */
  consultation: { slug: string; title: string };
  professional: string;
};

const initial: BookingState = { status: "idle" };

export function BookingWidget({ now, taken, price, consultation, professional }: Props) {
  const [lost, setLost] = useState<string[]>([]);
  const takenSet = useMemo(() => new Set([...taken, ...lost]), [taken, lost]);

  const [firstOpen] = useState(() => firstOpenDay(now, new Set(taken)));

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

  const v = state.values ?? {};
  const err = state.errors ?? {};

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      {/* 1 and 2 · Date and time */}
      <SlotPicker
        now={now}
        taken={takenSet}
        date={date}
        time={time}
        onDate={(d) => {
          setDate(d);
          setTime(null);
        }}
        onTime={setTime}
        error={err.slot}
      />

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
