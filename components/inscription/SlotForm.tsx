"use client";

import { useActionState, useState } from "react";
import { bookSlotAction, type SlotState } from "@/app/(site)/inscription/actions";
import { firstOpenDay, longDate, SlotPicker } from "@/components/consultations/SlotPicker";
import type { Now } from "@/lib/consultation-slots";

/** Choice of the first consultation, once the payment is verified. */
export function SlotForm({ token, now, taken }: { token: string; now: Now; taken: string[] }) {
  const takenSet = new Set(taken);
  const [date, setDate] = useState<string | null>(() => firstOpenDay(now, takenSet));
  const [time, setTime] = useState<string | null>(null);
  const [state, action, pending] = useActionState<SlotState, FormData>(bookSlotAction.bind(null, token), { status: "idle" });

  return (
    <form action={action}>
      <input type="hidden" name="date" value={date ?? ""} />
      <input type="hidden" name="time" value={time ?? ""} />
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
        error={state.message}
      />
      <button
        type="submit"
        disabled={!date || !time || pending}
        className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-purple px-6 text-[0.95rem] font-semibold text-ink transition-colors hover:bg-ink hover:text-white disabled:cursor-not-allowed disabled:bg-mist disabled:text-steel"
      >
        {pending ? "Envoi…" : date && time ? `Demander le ${longDate(date)} à ${time}` : "Choisissez une date et un horaire"}
      </button>
    </form>
  );
}
