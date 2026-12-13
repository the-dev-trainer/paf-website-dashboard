import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { formatPrice, routes, type Consultation } from "@/lib/site";
import type { ConsultationPage } from "@/lib/consultation-pages";
import { closing } from "@/lib/univers";
import { dakarNow } from "@/lib/consultation-slots";
import { takenConsultationSlots } from "@/lib/insights/services/public-booking";
import { Button } from "@/components/ui/Button";
import { Eyebrow, Photo, Title, wrap } from "@/components/univers/ui";
import { padL } from "@/components/univers/IntroSections";
import { BookingWidget } from "@/components/consultations/BookingWidget";

/** Columns of the "what happens" grid, by number of items. */
const momentCols: Record<number, string> = {
  3: "md:grid-cols-3",
  4: "md:grid-cols-4",
  5: "md:grid-cols-3 xl:grid-cols-5",
  6: "md:grid-cols-3 xl:grid-cols-6",
};

/** Full page of a consultation, with online booking and payment. */
export function ConsultationDetail({ item, page }: { item: Consultation; page: ConsultationPage }) {
  const price = formatPrice(item.price ?? 0);
  const facts = [
    { label: "Tarif", value: price },
    { label: "Durée", value: page.duration },
    { label: "Avec", value: `${page.professional}, ${page.professionalRole.toLowerCase()}` },
    { label: "Lieu", value: "Fann Hock, Dakar" },
  ];

  return (
    <>
      {/* Hero ------------------------------------------------------------ */}
      <section aria-labelledby="consultation-title" className="bg-ink text-white">
        <div className="grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className={`flex flex-col justify-center pt-32 pb-16 sm:pt-36 lg:pr-16 lg:pb-20 ${padL} pr-5 sm:pr-8`}>
            <Link
              href={routes.consultations}
              className="label inline-flex items-center gap-2 self-start text-purple transition-colors hover:text-white"
            >
              <span aria-hidden="true">←</span> Consultations
            </Link>
            <Title
              as="h1"
              id="consultation-title"
              tone="dark"
              lines="Consultation"
              accent={page.accent}
              className="rise mt-6 text-[3.2rem] sm:text-7xl lg:text-[5.2rem]"
            />
            <p className="rise mt-6 max-w-xl text-[1.05rem] leading-relaxed text-fog">{item.description}</p>

            <dl className="rise mt-10 grid max-w-xl grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/10">
              {facts.map((f) => (
                <div key={f.label} className="bg-night px-5 py-4">
                  <dt className="text-[0.66rem] font-semibold tracking-[0.24em] text-purple uppercase">{f.label}</dt>
                  <dd className={`mt-1.5 ${f.label === "Tarif" ? "text-2xl font-bold" : "text-sm font-medium"} text-white`}>
                    {f.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="rise mt-10 flex flex-col gap-3 sm:flex-row">
              <Button href="#reserver">Réserver un créneau</Button>
              <Button href={closing.whatsapp} variant="outline-light">
                Une question ? WhatsApp
              </Button>
            </div>
          </div>
          <Photo
            image={page.hero}
            eager
            zoom={false}
            sizes="(min-width: 1024px) 45vw, 100vw"
            className="settle aspect-4/5 lg:aspect-auto lg:min-h-[46rem]"
          />
        </div>
      </section>

      {/* Why ------------------------------------------------------------- */}
      <section aria-labelledby="why-title" className="bg-white py-20 sm:py-24">
        <div className={`${wrap} grid items-center gap-12 lg:grid-cols-12`}>
          <div data-reveal className="lg:col-span-6">
            <Eyebrow>{page.why.eyebrow}</Eyebrow>
            <Title id="why-title" lines={page.why.title} stacked={false} className="mt-5 text-[2.4rem] sm:text-5xl lg:text-[3.6rem]" />
            <div className="mt-7 max-w-lg space-y-4 text-base leading-relaxed text-steel">
              {page.why.text.map((t) => (
                <p key={t}>{t}</p>
              ))}
            </div>
          </div>
          <Photo
            image={page.why.image}
            sizes="(min-width: 1024px) 40vw, 100vw"
            className="aspect-4/5 rounded-2xl sm:aspect-16/10 lg:col-span-5 lg:col-start-8 lg:aspect-4/5"
          />
        </div>
      </section>

      {/* What happens ---------------------------------------------------- */}
      <section aria-labelledby="moments-title" className="bg-ink py-20 text-white sm:py-24">
        <div className={wrap}>
          <div data-reveal>
            <Eyebrow tone="dark">Le déroulé</Eyebrow>
            <Title
              id="moments-title"
              tone="dark"
              lines="Ce qui se passe"
              accent={page.moments.title}
              stacked={false}
              className="mt-5 max-w-4xl text-[2.4rem] sm:text-5xl lg:text-[3.6rem]"
            />
          </div>
          <ol className={`mt-12 grid grid-cols-2 gap-x-3 gap-y-8 ${momentCols[page.moments.items.length] ?? "md:grid-cols-3"}`}>
            {page.moments.items.map((m, i) => (
              <li key={m.title} data-reveal style={{ "--reveal-delay": `${i * 70}ms` } as React.CSSProperties}>
                <Photo image={m.image} sizes="(min-width: 1280px) 16vw, (min-width: 768px) 33vw, 50vw" className="aspect-3/4" />
                <p className="mt-4 text-xs font-bold text-purple">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="font-condensed mt-1 text-xl leading-tight">{m.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-fog">{m.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* After ----------------------------------------------------------- */}
      <section aria-labelledby="after-title" className="bg-purple-deep py-20 text-white sm:py-24">
        <div className={`${wrap} grid gap-12 lg:grid-cols-12`}>
          <div data-reveal className="lg:col-span-4">
            <Eyebrow tone="purple">Et ensuite</Eyebrow>
            <Title id="after-title" tone="purple" lines={page.after.title} accent={page.after.accent} className="mt-5 text-[2.4rem] sm:text-5xl" />
          </div>
          <ol className="grid gap-3 sm:grid-cols-3 lg:col-span-8">
            {page.after.steps.map((s, i) => (
              <li
                key={s.title}
                data-reveal
                style={{ "--reveal-delay": `${i * 90}ms` } as React.CSSProperties}
                className="rounded-2xl bg-white/10 p-6"
              >
                <p className="font-condensed text-5xl text-white/40">{i + 1}</p>
                <h3 className="font-condensed mt-4 text-2xl">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/80">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Booking --------------------------------------------------------- */}
      <section id="reserver" aria-labelledby="booking-title" className="scroll-mt-16 bg-paper py-20 sm:py-24">
        <div className={wrap}>
          <div data-reveal className="grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <Eyebrow>Réservation</Eyebrow>
              <Title id="booking-title" lines="Réservez" accent="votre consultation" stacked={false} className="mt-5 text-[2.4rem] sm:text-5xl lg:text-[3.6rem]" />
            </div>
            <p className="max-w-md text-base leading-relaxed text-steel lg:col-span-5">
              Choisissez un créneau d’une heure, du lundi au samedi. Tarif : <strong className="text-ink">{price}</strong>.
            </p>
          </div>
          <div className="mt-10">
            <Suspense fallback={<BookingSkeleton />}>
              <Booking price={price} consultation={{ slug: item.slug, title: item.title }} professional={page.professional} />
            </Suspense>
          </div>
        </div>
      </section>
    </>
  );
}

/** Reads the booked slots on every request, then shows the calendar. */
async function Booking({
  price,
  consultation,
  professional,
}: {
  price: string;
  consultation: { slug: string; title: string };
  professional: string;
}) {
  await connection();
  let taken: string[];
  try {
    taken = await takenConsultationSlots();
  } catch (e) {
    console.error("[booking] availability", e);
    return (
      <div className="rounded-2xl border border-line bg-white p-8">
        <p className="text-lg font-bold text-ink">La réservation en ligne est momentanément indisponible.</p>
        <p className="mt-2 text-steel">Écrivez-nous sur WhatsApp, nous vous proposerons un créneau.</p>
        <div className="mt-6">
          <Button href={closing.whatsapp} variant="dark">
            Réserver sur WhatsApp
          </Button>
        </div>
      </div>
    );
  }
  return (
    <BookingWidget
      now={dakarNow()}
      taken={taken}
      price={price}
      consultation={consultation}
      professional={professional}
    />
  );
}

function BookingSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]" aria-label="Chargement des disponibilités">
      <div className="h-[34rem] animate-pulse rounded-2xl bg-white" />
      <div className="h-[34rem] animate-pulse rounded-2xl bg-white" />
    </div>
  );
}
