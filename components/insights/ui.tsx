import Image from "next/image";
import Link from "next/link";
import { PresenceDot } from "./Presence";
import type { PackLevel, PackProgress } from "@/lib/insights/domain/packs";

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

type BtnVariant = "primary" | "secondary" | "ghost" | "danger";
const BTN: Record<BtnVariant, string> = {
  primary: "bg-in-accent text-in-accent-fg hover:opacity-90",
  secondary: "border border-in-border bg-in-surface text-in-fg hover:bg-in-subtle",
  ghost: "text-in-muted hover:bg-in-subtle hover:text-in-fg",
  danger: "bg-in-urgent text-white hover:opacity-90",
};
export const btn = (variant: BtnVariant = "primary", size: "sm" | "md" = "md") =>
  `inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-medium transition-[background-color,opacity,color] duration-200 disabled:pointer-events-none disabled:opacity-50 ${
    size === "sm" ? "h-8 px-3 text-[0.8rem]" : "h-10 px-4 text-sm"
  } ${BTN[variant]}`;

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  children,
  className = "",
}: {
  href: string;
  variant?: BtnVariant;
  size?: "sm" | "md";
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link href={href} className={`${btn(variant, size)} ${className}`}>
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Status                                                              */
/* ------------------------------------------------------------------ */

const LEVEL: Record<PackLevel, { label: string; cls: string; bar: string }> = {
  normal: { label: "En cours", cls: "bg-in-ok-soft text-in-ok", bar: "bg-in-accent" },
  warning: { label: "2 séances restantes", cls: "bg-in-warn-soft text-in-warn", bar: "bg-in-warn" },
  urgent: { label: "Dernière séance", cls: "bg-in-urgent-soft text-in-urgent", bar: "bg-in-urgent" },
  completed: { label: "Pack terminé", cls: "bg-in-done-soft text-in-done", bar: "bg-in-done" },
};

export function Pill({ tone, children }: { tone: "ok" | "warn" | "urgent" | "done" | "neutral"; children: React.ReactNode }) {
  const cls = {
    ok: "bg-in-ok-soft text-in-ok",
    warn: "bg-in-warn-soft text-in-warn",
    urgent: "bg-in-urgent-soft text-in-urgent",
    done: "bg-in-done-soft text-in-done",
    neutral: "bg-in-subtle text-in-muted",
  }[tone];
  return (
    <span className={`inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap ${cls}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

export function PackPill({ level }: { level: PackLevel }) {
  const l = LEVEL[level];
  return (
    <span className={`inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap ${l.cls}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {l.label}
    </span>
  );
}

export function ProgressBar({
  progress,
  size = "md",
  label,
}: {
  progress: Pick<PackProgress, "completed" | "total" | "ratio" | "level">;
  size?: "sm" | "md" | "lg";
  label?: string;
}) {
  const h = { sm: "h-1.5", md: "h-2", lg: "h-3" }[size];
  return (
    <div
      role="progressbar"
      aria-label={label ?? "Progression du pack"}
      aria-valuemin={0}
      aria-valuemax={progress.total}
      aria-valuenow={progress.completed}
      aria-valuetext={`${progress.completed} séances effectuées sur ${progress.total}`}
      className={`w-full overflow-hidden rounded-full bg-in-subtle ring-1 ring-in-border ring-inset ${h}`}
    >
      <div
        className={`in-progress-fill h-full rounded-full ${LEVEL[progress.level].bar}`}
        style={{ width: `${Math.round(progress.ratio * 100)}%` }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Identity                                                            */
/* ------------------------------------------------------------------ */

const initials = (name: string) =>
  name
    .replace(/^(Coach|Docteur|Dr\.?)\s+/i, "")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

export function Avatar({
  name,
  src,
  size = 36,
  className = "",
  presenceId,
}: {
  name: string;
  src?: string | null;
  size?: number;
  className?: string;
  /** Coach or client id: adds their connected / idle / disconnected dot (coach dashboard only). */
  presenceId?: string;
}) {
  const picture = (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-in-accent-soft font-semibold text-in-accent-text ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      aria-hidden="true"
    >
      {src ? <Image src={src} alt="" fill sizes={`${size * 2}px`} className="object-cover object-[50%_25%]" /> : initials(name)}
    </span>
  );
  if (!presenceId) return picture;
  return (
    <span className="relative inline-flex shrink-0">
      {picture}
      <PresenceDot id={presenceId} size={size} />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

export function Panel({
  title,
  action,
  children,
  className = "",
  bodyClassName = "",
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={`rounded-xl border border-in-border bg-in-surface ${className}`}>
      {(title || action) && (
        <header className="flex min-h-13 items-center justify-between gap-4 border-b border-in-border px-5">
          {title && <h2 className="text-sm font-semibold">{title}</h2>}
          {action}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && (
          <Link
            href={back.href}
            className="mb-3 inline-flex items-center gap-1.5 text-[0.8rem] font-medium text-in-muted transition-colors hover:text-in-fg"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 10H4M9 5l-5 5 5 5" />
            </svg>
            {back.label}
          </Link>
        )}
        <h1 className="truncate text-[1.45rem] leading-tight font-semibold tracking-[-0.015em]">{title}</h1>
        {description && <p className="mt-1 text-sm text-in-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  text,
  action,
  icon,
}: {
  title: string;
  text?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {icon && (
        <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-in-subtle text-in-muted">{icon}</span>
      )}
      <p className="text-sm font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-in-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`in-skeleton ${className}`} />;
}

export function PageSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Chargement">
      <Skeleton className="mb-2 h-7 w-56" />
      <Skeleton className="mb-7 h-4 w-80" />
      <div className="rounded-xl border border-in-border bg-in-surface p-5">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className="mb-4 h-9 w-full last:mb-0" />
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Forms                                                               */
/* ------------------------------------------------------------------ */

export const inputCls =
  "block h-10 w-full rounded-lg border border-in-border bg-in-surface px-3 text-sm text-in-fg placeholder:text-in-faint transition-colors focus:border-in-accent focus:outline-none aria-[invalid=true]:border-in-urgent";

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className = "",
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[0.8rem] font-medium text-in-fg">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="mt-1.5 text-xs text-in-urgent">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-in-faint">{hint}</p>
      ) : null}
    </div>
  );
}
