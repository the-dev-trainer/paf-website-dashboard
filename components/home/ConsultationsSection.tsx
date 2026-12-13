import Link from "next/link";
import { consultations, formatPrice, heroSlides, routes } from "@/lib/site";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ImageSlot } from "@/components/ui/ImageSlot";
import { Arrow } from "@/components/ui/Button";

const steps = [
  { title: "On fait connaissance", text: "Votre histoire, votre quotidien, ce que vous voulez changer." },
  { title: "On fait le point", text: "Condition physique, habitudes, contraintes. Sans jugement." },
  { title: "On trace la suite", text: "Des recommandations claires et un plan qui vous ressemble." },
];

const stagger = (i: number, step = 100) => ({ "--reveal-delay": `${i * step}ms` }) as React.CSSProperties;

export function ConsultationsSection() {
  const session = heroSlides[1];

  return (
    <section id="consultations" aria-labelledby="consultations-title" className="bg-paper py-20 sm:py-24">
      <div className="mx-auto max-w-360 px-5 sm:px-8 lg:px-12">
        <SectionHeading
          id="consultations-title"
          label="Consultations"
          title="Tout commence par une vraie conversation."
          intro={
            <p>
              Avant de parler d’entraînement, on prend le temps de comprendre votre situation : votre
              corps, vos habitudes et vos objectifs. Ensuite seulement, on vous oriente.
            </p>
          }
        />

        <div className="mt-12 grid gap-6 lg:mt-14 lg:grid-cols-12 lg:gap-8">
          {session?.src && (
            <div
              data-reveal
              className="group relative mx-auto aspect-4/5 w-full max-w-sm overflow-hidden rounded-2xl bg-mist lg:col-span-4 lg:aspect-auto lg:min-h-88 lg:max-w-none"
            >
              <div className="absolute inset-0 transition-transform duration-700 ease-out-soft group-hover:scale-105">
                <ImageSlot image={session} sizes="(min-width: 1024px) 30vw, 384px" tone="light" focus={session.focus} />
              </div>
            </div>
          )}

          <div className="flex flex-col gap-5 lg:col-span-8">
            <ol className="grid gap-3 sm:grid-cols-3">
              {steps.map((step, i) => (
                <li
                  key={step.title}
                  data-reveal
                  style={stagger(i)}
                  className="rounded-xl border border-line bg-white p-5 transition-colors duration-300 hover:border-purple-deep/40"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-soft text-xs font-bold text-violet">
                    {i + 1}
                  </span>
                  <h3 className="mt-4 text-base font-semibold leading-snug">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-steel">{step.text}</p>
                </li>
              ))}
            </ol>

            <ul className="grid gap-3 sm:grid-cols-2">
              {consultations.map((c, i) => (
                <li
                  key={c.slug}
                  data-reveal
                  style={stagger(i + 1, 120)}
                  className="sm:last:odd:col-span-2"
                >
                  <Link
                    href={routes.consultation(c.slug)}
                    className="lift group flex h-full flex-col rounded-xl bg-ink p-6 text-white"
                  >
                    <h3 className="text-xl font-bold tracking-tight">{c.title}</h3>
                    {c.price && <p className="mt-1 text-sm font-semibold text-purple">{formatPrice(c.price)}</p>}
                    <p className="mt-2.5 flex-1 text-sm leading-relaxed text-fog">{c.description}</p>
                    <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-purple">
                      {c.price ? "Réserver" : "En savoir plus"}
                      <Arrow />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
