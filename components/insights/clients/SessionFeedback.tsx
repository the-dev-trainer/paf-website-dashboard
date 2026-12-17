import { Labelled, T } from "@/components/insights/i18n";
import { RATING_LABEL, ratingLevel, type RatingLevel } from "@/lib/insights/domain/feedback";

const TONE: Record<RatingLevel, { soft: string; solid: string }> = {
  bad: { soft: "bg-in-urgent-soft text-in-urgent", solid: "bg-in-urgent text-in-surface border-in-urgent" },
  normal: { soft: "bg-in-warn-soft text-in-warn", solid: "bg-in-warn text-in-surface border-in-warn" },
  good: { soft: "bg-in-ok-soft text-in-ok", solid: "bg-in-ok text-in-surface border-in-ok" },
};

/** "8/10 · Correct", coloured by level (1–5 not good, 6–8 normal, 9–10 good). Also takes an average. */
export function RatingBadge({ rating, withLabel = true }: { rating: number; withLabel?: boolean }) {
  const level = ratingLevel(rating);
  // Averages keep one decimal, written the French way ("8,5").
  const shown = rating.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  return (
    <Labelled
      as="span"
      className={`inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap tabular-nums ${TONE[level].soft}`}
      title={`Note du coach : ${shown}/10 (${RATING_LABEL[level]})`}
    >
      {shown}/10
      {withLabel && <span className="font-medium"><T>· {RATING_LABEL[level]}</T></span>}
    </Labelled>
  );
}

/** Ten buttons, 1 to 10, acting as a radio group. */
export function RatingPicker({
  value,
  onChange,
  disabled,
}: {
  value: number | null;
  onChange: (n: number) => void;
  disabled?: boolean;
}) {
  return (
    <div>
      <Labelled as="div" role="radiogroup" label="Note du coach sur 10" className="grid grid-cols-10 gap-1">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
          const selected = value === n;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              onClick={() => onChange(n)}
              className={`h-9 rounded-md border text-sm font-semibold tabular-nums transition-colors ${
                selected ? TONE[ratingLevel(n)].solid : "border-in-border hover:bg-in-subtle"
              }`}
            >
              {n}
            </button>
          );
        })}
      </Labelled>
      <div className="mt-1.5 flex justify-between text-[0.7rem] text-in-faint">
        <span><T>1–5 : pas satisfait</T></span>
        <span><T>6–8 : correct</T></span>
        <span><T>9–10 : très satisfait</T></span>
      </div>
      {value !== null && (
        <p className="mt-2">
          <RatingBadge rating={value} />
        </p>
      )}
    </div>
  );
}

/** The client's answers, as shown in the session history. `own`: shown to the client. */
export function FeedbackDetails({ experience, discomfort, own }: { experience: string | null; discomfort: string | null; own?: boolean }) {
  return (
    <dl className="space-y-2 text-[0.8rem] leading-snug">
      <div>
        <dt className="text-in-faint"><T>Comment s’est passée la séance ?</T></dt>
        <dd className="whitespace-pre-line">{experience || <T>Non renseigné</T>}</dd>
      </div>
      <div>
        <dt className="text-in-faint"><T>{own ? "Ce avec quoi vous n’avez pas été à l’aise" : "Ce avec quoi le client n’a pas été à l’aise"}</T></dt>
        <dd className="whitespace-pre-line">{discomfort || <T>Non renseigné</T>}</dd>
      </div>
    </dl>
  );
}
