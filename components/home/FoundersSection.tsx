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

        <div className="mt-12 grid gap-5 lg:mt-14 lg:grid-cols-2">
          {founders.map((f, i) => (
            <article
              key={f.name}
              data-reveal
              style={{ "--reveal-delay": `${i * 150}ms` } as React.CSSProperties}
              className="lift group grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-5 rounded-2xl border border-line bg-white p-4 sm:grid-cols-[minmax(0,12rem)_1fr] sm:gap-7 sm:p-5"
            >
              <div className="relative aspect-4/5 overflow-hidden rounded-xl bg-mist">
                <div className="absolute inset-0 transition-transform duration-700 ease-out-soft group-hover:scale-110">
                  <ImageSlot image={f.image} sizes="(min-width: 640px) 192px, 144px" tone="light" focus="50% 25%" />
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold text-purple-deep">{f.role}</p>
                <h3 className="font-wide mt-1.5 text-xl uppercase sm:text-2xl">{f.name}</h3>
                <p className="mt-3 text-sm leading-relaxed text-steel">{f.bio}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
