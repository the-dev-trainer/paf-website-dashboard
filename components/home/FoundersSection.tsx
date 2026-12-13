import { founders } from "@/lib/site";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ImageSlot } from "@/components/ui/ImageSlot";

export function FoundersSection() {
  return (
    <section id="fondateurs" aria-labelledby="founders-title" className="bg-paper py-20 sm:py-24">
      <div className="mx-auto max-w-360 px-5 sm:px-8 lg:px-12">
        <SectionHeading
          id="founders-title"
          label="Les coachs"
          title="Aroua et Alioune, les fondateurs."
          intro={
            <p>
              Deux coachs, deux spécialités, une même salle. Vous les retrouvez en consultation comme
              dans les programmes en ligne.
            </p>
          }
        />

        <div className="mt-12 grid gap-5 lg:mt-14 lg:grid-cols-2 lg:items-start">
          {founders.map((f, i) => (
            <article
              key={f.name}
              data-reveal
              style={{ "--reveal-delay": `${i * 150}ms` } as React.CSSProperties}
              className="lift group flex flex-col rounded-2xl border border-line bg-white p-4 sm:p-6"
            >
              <header className="grid grid-cols-[minmax(0,7.5rem)_1fr] items-center gap-5 sm:grid-cols-[minmax(0,10rem)_1fr] sm:gap-7">
                <div className="relative aspect-4/5 overflow-hidden rounded-xl bg-mist">
                  <div className="absolute inset-0 transition-transform duration-700 ease-out-soft group-hover:scale-110">
                    <ImageSlot image={f.image} sizes="(min-width: 640px) 160px, 120px" tone="light" focus="50% 25%" />
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold text-purple-deep">{f.role}</p>
                  <h3 className="font-wide mt-1.5 text-xl uppercase sm:text-2xl">{f.name}</h3>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {f.titles.map((t) => (
                      <li
                        key={t}
                        className="rounded-full border border-line bg-paper px-2.5 py-1 text-[0.7rem] leading-snug font-medium text-steel"
                      >
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              </header>

              <div className="mt-6 space-y-3.5 border-t border-line pt-6 text-sm leading-relaxed text-steel">
                {f.bio.map((block, j) =>
                  typeof block === "string" ? (
                    <p key={j}>{block}</p>
                  ) : (
                    <blockquote
                      key={j}
                      className="border-l-2 border-purple pl-4 text-[0.95rem] leading-relaxed font-semibold text-ink"
                    >
                      {block.quote}
                    </blockquote>
                  ),
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
