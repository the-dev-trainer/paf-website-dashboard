import Link from "next/link";
import { formatPrice, routes, shopCategories, startingPrice } from "@/lib/site";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ImageSlot } from "@/components/ui/ImageSlot";
import { Arrow } from "@/components/ui/Button";

export function BoutiqueSection() {
  return (
    <section id="boutique" aria-labelledby="boutique-title" className="bg-paper py-20 sm:py-24">
      <div className="mx-auto max-w-360 px-5 sm:px-8 lg:px-12">
        <SectionHeading
          id="boutique-title"
          label="Notre boutique"
          title="Portez la marque, équipez vos séances."
          intro={
            <p>
              Les t-shirts Peak Athletic Force et le matériel que nous utilisons au quotidien, choisis
              par les coachs pour vous accompagner à la salle comme à la maison.
            </p>
          }
        />

        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:mt-14 lg:gap-6">
          {shopCategories.map((c, i) => {
            const price = startingPrice(c);
            return (
              <li key={c.slug} data-reveal style={{ "--reveal-delay": `${i * 120}ms` } as React.CSSProperties}>
                <Link
                  href={routes.shopCategory(c.slug)}
                  className="lift group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition-colors duration-500 hover:border-purple-deep/40"
                >
                  <div className="relative aspect-[16/11] overflow-hidden bg-mist">
                    <div className="absolute inset-0 transition-transform duration-1000 ease-out-soft group-hover:scale-105">
                      <ImageSlot
                        image={c.image}
                        sizes="(min-width: 640px) 50vw, 100vw"
                        tone="light"
                        focus={c.image.focus}
                      />
                    </div>
                    {price === null && (
                      <span className="absolute top-4 left-4 rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white">
                        Bientôt disponible
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-6 sm:p-7">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <h3 className="text-2xl font-bold tracking-tight text-ink">{c.title}</h3>
                      {price !== null && (
                        <p className="text-sm text-steel">
                          {c.products.some((p) => p.price !== price) && "Dès "}
                          <span className="font-bold text-ink">{formatPrice(price)}</span> l’unité
                        </p>
                      )}
                    </div>
                    <p className="mt-2.5 flex-1 text-sm leading-relaxed text-steel">{c.description}</p>
                    <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-violet">
                      {c.cta}
                      <Arrow />
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
