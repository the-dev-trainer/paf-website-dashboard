/**
 * Peak Athletic Force logo: the official "A" peak mark next to the name.
 * The mark is a transparent PNG used as a CSS mask, so it takes the
 * current text colour (white on dark backgrounds, black on light ones).
 */
export function Logo({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <span
        aria-hidden="true"
        className="block h-8 w-[2.45rem] shrink-0 bg-current"
        style={{
          maskImage: "url(/images/logo/paf-mark.png)",
          WebkitMaskImage: "url(/images/logo/paf-mark.png)",
          maskSize: "contain",
          WebkitMaskSize: "contain",
          maskRepeat: "no-repeat",
          WebkitMaskRepeat: "no-repeat",
          maskPosition: "center",
          WebkitMaskPosition: "center",
        }}
      />
      <span className="flex flex-col leading-none">
        <span className="text-[0.82rem] font-bold tracking-[0.34em] uppercase">Peak</span>
        {!compact && (
          <span className="mt-1 text-[0.55rem] font-medium tracking-[0.42em] uppercase opacity-70">
            Athletic Force
          </span>
        )}
      </span>
    </span>
  );
}
