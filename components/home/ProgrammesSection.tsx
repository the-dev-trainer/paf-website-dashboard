import Link from "next/link";
import { PROGRAMME_PRICE, formatPrice, programmes, routes } from "@/lib/site";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ImageSlot } from "@/components/ui/ImageSlot";
import { Arrow } from "@/components/ui/Button";

export function ProgrammesSection() {
  return (
    <section id="programmes" aria-labelledby="programmes-title" className="bg-ink py-20 text-white sm:py-24">
      <div className="mx-auto max-w-360 px-5 sm:px-8 lg:px-12">
        <SectionHeading
          id="programmes-title"
          label="Cours en ligne"
          tone="dark"
          title="Cinq programmes, à suivre de chez vous."
          intro={
            <p>
              Chaque programme vise un objectif précis, avec des séances planifiées semaine après
              semaine. Choisissez le vôtre et avancez à votre rythme.
            </p>
          }
        />

        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:mt-14 xl:grid-cols-5">
          {programmes.map((p, i) => (
            <li
              key={p.slug}
              data-reveal
              style={{ "--reveal-delay": `${i * 110}ms` } as React.CSSProperties}
            >
              <Link
                href={routes.programme(p.slug)}
                className="lift group flex h-full flex-col overflow-hidden rounded-xl border border-white/10 bg-night transition-colors duration-500 hover:border-purple/50"
              >
                <div className="relative aspect-[4/3.6] overflow-hidden">
                  <div className="absolute inset-0 transition-transform duration-1000 ease-out-soft group-hover:scale-110">
                    <ImageSlot
                      image={p.image}
                      sizes="(min-width: 1280px) 20vw, (min-width: 640px) 50vw, 100vw"
                      focus={p.image.focus}
                      className="grayscale-[35%] transition-[filter] duration-700 group-hover:grayscale-0"
                    />
                  </div>
                  <div className="absolute inset-0 bg-linear-to-t from-night via-night/20 to-transparent" />
                  <h3 className="absolute right-5 bottom-4 left-5 text-[1.35rem] leading-tight font-bold tracking-tight transition-transform duration-500 ease-out-soft group-hover:-translate-y-1">
                    {p.title}
                  </h3>
                </div>
                <div className="flex flex-1 flex-col px-5 pt-2 pb-5">
                  <p className="text-sm font-semibold text-purple">{formatPrice(PROGRAMME_PRICE)} / mois</p>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-fog">{p.description}</p>
                  <span className="mt-5 inline-flex items-center justify-between gap-3 rounded-full border border-white/15 px-4 py-2.5 text-sm font-semibold transition-colors duration-500 group-hover:border-purple group-hover:bg-purple group-hover:text-ink">
                    Découvrir
                    <Arrow />
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
