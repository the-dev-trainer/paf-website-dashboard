import Link from "next/link";

type Variant = "primary" | "outline-light" | "outline-dark" | "dark";

const styles: Record<Variant, string> = {
  primary: "bg-purple text-ink hover:bg-white",
  "outline-light": "border border-white/30 text-white hover:border-white hover:bg-white hover:text-ink",
  "outline-dark": "border border-ink/25 text-ink hover:border-ink hover:bg-ink hover:text-white",
  dark: "bg-ink text-white hover:bg-violet",
};

type Props = {
  href: string;
  children: React.ReactNode;
  variant?: Variant;
  className?: string;
  ariaLabel?: string;
};

export function Button({ href, children, variant = "primary", className = "", ariaLabel }: Props) {
  return (
    <Link
      href={href}
      aria-label={ariaLabel}
      className={`group inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full px-6 text-[0.95rem] font-semibold transition-colors duration-300 ${styles[variant]} ${className}`}
    >
      {children}
      <Arrow />
    </Link>
  );
}

export function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className={`h-4 w-4 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}
