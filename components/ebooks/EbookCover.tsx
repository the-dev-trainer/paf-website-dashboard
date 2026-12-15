import Image from "next/image";

/**
 * An e-book cover at the 3:4 ratio of a book. Without an uploaded cover, a
 * PAF-styled cover with the title stands in.
 */
export function EbookCover({
  title,
  coverUrl,
  sizes,
  priority = false,
  className = "",
}: {
  title: string;
  coverUrl: string | null;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <div className={`relative aspect-[3/4] overflow-hidden rounded-lg bg-night shadow-[0_24px_50px_-20px_rgba(0,0,0,0.55)] ${className}`}>
      {coverUrl ? (
        <Image src={coverUrl} alt={`Couverture de l’e-book « ${title} »`} fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <div className="@container absolute inset-0 flex flex-col justify-between bg-linear-to-br from-violet via-night to-ink p-[9%] text-white">
          <span aria-hidden="true" className="h-[3px] w-10 -skew-x-[30deg] bg-purple" />
          <p className="font-condensed text-[clamp(1.1rem,12cqw,3rem)] leading-[0.95] text-balance">{title}</p>
          <p className="text-[0.6rem] font-semibold tracking-[0.3em] text-white/60 uppercase">Peak Athletic Force</p>
        </div>
      )}
      {/* Spine shading: reads as a book. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-linear-to-r from-black/35 to-transparent" />
    </div>
  );
}
