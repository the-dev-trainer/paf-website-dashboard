import type { ImageRef } from "@/lib/site";
import type { Point } from "@/lib/univers";
import { ImageSlot } from "@/components/ui/ImageSlot";

type Tone = "light" | "dark" | "purple";

/** Shared page width. */
export const wrap = "mx-auto w-full max-w-360 px-5 sm:px-8 lg:px-12";

/** Small spaced label with the slanted bar used across the portfolio. */
export function Eyebrow({ children, tone = "light" }: { children: React.ReactNode; tone?: Tone }) {
  const bar = tone === "purple" ? "bg-white" : tone === "dark" ? "bg-purple" : "bg-purple-deep";
  const text = tone === "light" ? "text-steel" : "text-white/75";
  return (
    <p className={`flex items-center gap-3 text-[0.68rem] font-semibold tracking-[0.32em] uppercase ${text}`}>
      <span aria-hidden="true" className={`h-[3px] w-10 -skew-x-[30deg] ${bar}`} />
      {children}
    </p>
  );
}

/**
 * Condensed uppercase headline. `lines` are stacked; `accent` lines are
 * coloured. Pass a single string to let the text wrap freely.
 */
export function Title({
  lines,
  accent,
  tone = "light",
  as: Tag = "h2",
  id,
  className = "text-[2.5rem] sm:text-5xl lg:text-[3.6rem]",
  stacked = true,
}: {
  lines: string | string[];
  accent?: string | string[];
  tone?: Tone;
  as?: "h1" | "h2" | "h3";
  id?: string;
  className?: string;
  /** Put each line on its own row (true) or let them flow inline (false). */
  stacked?: boolean;
}) {
  const main = tone === "light" ? "text-ink" : "text-white";
  const accentColour = tone === "light" ? "text-purple-deep" : tone === "purple" ? "text-white/60" : "text-purple";
  const toList = (v?: string | string[]) => (v ? (Array.isArray(v) ? v : [v]) : []).filter(Boolean);
  const line = stacked ? "block" : "";
  return (
    <Tag id={id} className={`font-condensed leading-[0.98] text-balance ${main} ${className}`}>
      {toList(lines).map((l) => (
        <span key={l} className={line}>
          {l}{" "}
        </span>
      ))}
      {toList(accent).map((l) => (
        <span key={l} className={`${line} ${accentColour}`}>
          {l}{" "}
        </span>
      ))}
    </Tag>
  );
}

/** A photo filling a sized frame (set aspect / height through className). */
export function Photo({
  image,
  sizes,
  className = "",
  eager = false,
  caption,
  zoom = true,
}: {
  image: ImageRef;
  sizes: string;
  className?: string;
  eager?: boolean;
  /** Small uppercase label in the bottom-left corner. */
  caption?: string;
  /** Slow zoom on hover. */
  zoom?: boolean;
}) {
  return (
    <figure className={`group/photo relative overflow-hidden bg-night ${className}`}>
      <div
        className={`absolute inset-0 ${
          zoom ? "transition-transform duration-1000 ease-out-soft group-hover/photo:scale-[1.06]" : ""
        }`}
      >
        <ImageSlot image={image} sizes={sizes} eager={eager} focus={image.focus} />
      </div>
      {caption && (
        <figcaption className="absolute bottom-0 left-0 bg-ink/85 px-3 py-1.5 text-[0.62rem] font-semibold tracking-[0.2em] text-white uppercase">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

/** Numbered list with square badges and hairline separators. */
export function NumberedList({
  points,
  tone = "light",
  size = "md",
}: {
  points: Point[];
  tone?: Tone;
  size?: "md" | "lg";
}) {
  const line = tone === "light" ? "border-line" : "border-white/15";
  const badge = tone === "purple" ? "bg-ink text-white" : "bg-purple-deep text-white";
  const title = tone === "light" ? "text-ink" : "text-white";
  const text = tone === "light" ? "text-steel" : "text-white/70";
  const titleSize = size === "lg" ? "text-xl sm:text-2xl" : "text-lg sm:text-xl";
  return (
    <ol className={`border-t ${line}`}>
      {points.map((p, i) => (
        <li
          key={p.title}
          data-reveal
          style={{ "--reveal-delay": `${i * 80}ms` } as React.CSSProperties}
          className={`flex items-start gap-4 border-b py-4 ${line}`}
        >
          <span
            aria-hidden="true"
            className={`mt-0.5 grid h-7 w-8 shrink-0 place-items-center text-[0.65rem] font-bold ${badge}`}
          >
            {String(i + 1).padStart(2, "0")}
          </span>
          <div>
            <p className={`font-condensed leading-tight ${titleSize} ${title}`}>{p.title}</p>
            {p.text && <p className={`mt-1 text-sm leading-relaxed ${text}`}>{p.text}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
