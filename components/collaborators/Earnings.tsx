import { COMMISSION, MONTHLY_MAX } from "@/lib/collaborators/model";
import { formatPrice } from "@/lib/site";

/** This month's commissions against the monthly maximum. */
export function MonthProgress({ month }: { month: number }) {
  const left = Math.floor((MONTHLY_MAX - month) / COMMISSION);
  return (
    <>
      <p className="text-2xl font-semibold tracking-tight tabular-nums">{formatPrice(month)}</p>
      <p className="mt-0.5 text-sm text-in-muted">sur {formatPrice(MONTHLY_MAX)} maximum</p>
      <div
        role="progressbar"
        aria-label="Commissions du mois"
        aria-valuemin={0}
        aria-valuemax={MONTHLY_MAX}
        aria-valuenow={month}
        className="mt-4 h-2 overflow-hidden rounded-full bg-in-subtle ring-1 ring-in-border ring-inset"
      >
        <div className="h-full rounded-full bg-in-accent" style={{ width: `${Math.min(100, (month / MONTHLY_MAX) * 100)}%` }} />
      </div>
      <p className="mt-3 text-sm text-in-muted">
        {left > 0
          ? `Encore ${left} client${left > 1 ? "s" : ""} avec commission ce mois-ci.`
          : "Maximum atteint : vos prochains clients ne donnent plus de commission ce mois-ci."}
      </p>
    </>
  );
}

export function Tiles({ tiles, className = "" }: { tiles: [label: string, value: string][]; className?: string }) {
  return (
    <dl className={`grid gap-3 sm:grid-cols-3 ${className}`}>
      {tiles.map(([label, value]) => (
        <div key={label} className="rounded-xl border border-in-border bg-in-surface p-5">
          <dt className="text-xs font-medium text-in-muted">{label}</dt>
          <dd className="mt-2 text-xl font-semibold tracking-tight tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
