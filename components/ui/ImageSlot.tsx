import Image from "next/image";
import type { ImageRef } from "@/lib/site";

type Props = {
  image: ImageRef;
  /** `sizes` attribute for responsive loading. */
  sizes: string;
  tone?: "dark" | "light";
  /** Load immediately and preload (above the fold, first paint). */
  eager?: boolean;
  /** Load immediately without preloading (e.g. hidden carousel slides). */
  noLazy?: boolean;
  className?: string;
  /** Placeholder composition variant, for visual variety between slots. */
  variant?: number;
  /** CSS object-position for real photos. */
  focus?: string;
  /** Hide the placeholder caption (e.g. when a caption is shown elsewhere). */
  hideLabel?: boolean;
  /** Optimizer quality: must be listed in `images.qualities` (next.config.ts). */
  quality?: 75 | 90;
};

const variants = [
  { x: "72%", y: "18%", angle: "155deg" },
  { x: "22%", y: "28%", angle: "200deg" },
  { x: "50%", y: "10%", angle: "180deg" },
  { x: "85%", y: "60%", angle: "125deg" },
  { x: "15%", y: "75%", angle: "230deg" },
  { x: "60%", y: "40%", angle: "165deg" },
];

/**
 * Fills its (relatively positioned) parent with either a real photo
 * (next/image, optimized) or an elegant placeholder.
 */
export function ImageSlot({
  image,
  sizes,
  tone = "dark",
  eager = false,
  noLazy = false,
  className = "",
  variant = 0,
  focus,
  hideLabel = false,
  quality = 90,
}: Props) {
  if (image.src) {
    return (
      <Image
        src={image.src}
        alt={image.alt}
        fill
        sizes={sizes}
        quality={quality}
        placeholder={image.blur ? "blur" : "empty"}
        blurDataURL={image.blur}
        preload={eager}
        loading={eager || noLazy ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        className={`object-cover ${className}`}
        style={focus ? { objectPosition: focus } : undefined}
      />
    );
  }

  const v = variants[variant % variants.length];
  return (
    <div
      role="img"
      aria-label={image.alt}
      data-tone={tone}
      className={`ph ${className}`}
      style={
        {
          "--ph-x": v.x,
          "--ph-y": v.y,
          "--ph-angle": v.angle,
        } as React.CSSProperties
      }
    >
      {!hideLabel && (
        <span
          aria-hidden="true"
          className={`absolute bottom-4 left-4 flex items-center gap-2 text-[0.62rem] font-semibold uppercase tracking-[0.28em] ${
            tone === "light" ? "text-ink/45" : "text-white/40"
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="3" y="5" width="18" height="14" rx="1.5" />
            <circle cx="9" cy="10" r="1.6" />
            <path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5" />
          </svg>
          {image.placeholder}
        </span>
      )}
    </div>
  );
}
