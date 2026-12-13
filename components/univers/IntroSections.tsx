import { about, closing, cover, expertise, offer, whyUs } from "@/lib/univers";
import { routes } from "@/lib/site";
import { Button } from "@/components/ui/Button";
import { Eyebrow, NumberedList, Photo, Title, wrap } from "@/components/univers/ui";

/** Left / right padding that lines edge-to-edge layouts up with the page width. */
export const padL = "pl-5 sm:pl-8 lg:pl-12 min-[90rem]:pl-[calc((100vw_-_90rem)/2_+_3rem)]";
export const padR = "pr-5 sm:pr-8 lg:pr-12 min-[90rem]:pr-[calc((100vw_-_90rem)/2_+_3rem)]";

/* 01 · Cover ---------------------------------------------------------- */
export function Cover() {
  return (
    <section
      aria-labelledby="univers-title"
      className="relative grid min-h-svh overflow-hidden bg-ink text-white lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
    >
      <div className="absolute inset-0 lg:relative lg:col-start-2 lg:row-start-1">
        <div className="settle absolute inset-0 lg:[clip-path:polygon(16%_0,100%_0,100%_100%,0_100%)]">
          <Photo image={cover.image} sizes="(min-width: 1024px) 60vw, 100vw" eager zoom={false} className="h-full" />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0 hidden bg-purple-deep lg:block lg:[clip-path:polygon(15%_0,16.4%_0,0.9%_100%,0_100%)]"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-ink via-ink/75 to-ink/20 lg:hidden" />
      </div>

      <div className={`relative z-10 flex flex-col justify-end pt-40 pb-14 sm:pb-20 lg:col-start-1 lg:row-start-1 lg:pr-6 lg:pb-24 ${padL} pr-5 sm:pr-8`}>
        <div className="rise">
          <Eyebrow tone="dark">{cover.eyebrow}</Eyebrow>
        </div>
        <Title
          as="h1"
          id="univers-title"
          tone="dark"
          lines={cover.title}
          accent={cover.accent}
          className="rise mt-6 text-[3.3rem] sm:text-7xl lg:text-[5.4rem] xl:text-[6.2rem]"
        />
        <p className="rise mt-8 text-sm leading-relaxed text-white/75" style={{ "--rise-delay": "150ms" } as React.CSSProperties}>
          {cover.place[0]}
          <br />
          {cover.place[1]}
        </p>
        <div className="rise mt-10 flex flex-col gap-3 sm:flex-row" style={{ "--rise-delay": "250ms" } as React.CSSProperties}>
          <Button href={closing.whatsapp}>Prendre rendez-vous</Button>
          <Button href="#methode" variant="outline-light">
            Découvrir notre méthode
          </Button>
        </div>
      </div>
    </section>
  );
}

/* 02 · Qui sommes-nous ------------------------------------------------ */
export function About() {
  return (
    <section aria-labelledby="about-title" className="bg-white">
      <div className="grid lg:grid-cols-2">
        <div className={`flex flex-col justify-center py-20 sm:py-24 lg:pr-16 ${padL} pr-5 sm:pr-8`}>
          <div data-reveal>
            <Eyebrow>{about.eyebrow}</Eyebrow>
            <Title
              id="about-title"
              lines={about.title}
              accent={about.accent}
              stacked={false}
              className="mt-5 max-w-xl text-[2.6rem] sm:text-6xl lg:text-[4.2rem]"
            />
          </div>
          <div data-reveal className="mt-8 max-w-lg space-y-4 text-base leading-relaxed text-steel">
            {about.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </div>
        <Photo image={about.image} sizes="(min-width: 1024px) 50vw, 100vw" className="aspect-4/5 lg:aspect-auto lg:min-h-[44rem]" />
      </div>
    </section>
  );
}

/* 03 · Ce que nous proposons ----------------------------------------- */
export function Offer() {
  return (
    <section aria-labelledby="offer-title" className="bg-paper py-20 sm:py-24">
      <div className={wrap}>
        <div data-reveal>
          <Eyebrow>{offer.eyebrow}</Eyebrow>
          <Title
            id="offer-title"
            lines={offer.title}
            accent={offer.accent}
            stacked={false}
            className="mt-5 text-[2.4rem] sm:text-5xl lg:text-[3.6rem]"
          />
        </div>

        <ul className="mt-12 grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 xl:grid-cols-6">
          {offer.items.map((item, i) => (
            <li key={item.title} data-reveal style={{ "--reveal-delay": `${i * 70}ms` } as React.CSSProperties}>
              <Photo
                image={item.image}
                sizes="(min-width: 1280px) 16vw, (min-width: 768px) 33vw, 50vw"
                className="aspect-3/4 xl:aspect-[2/3.3]"
              />
              <h3 className="font-condensed mt-4 text-lg leading-tight text-ink sm:text-xl">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-steel">{item.text}</p>
            </li>
          ))}
        </ul>

        <div
          data-reveal
          className="mt-14 flex flex-col gap-5 border-t border-line pt-8 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-[0.7rem] font-semibold tracking-[0.3em] text-steel uppercase">{offer.note}</p>
          <Button href={routes.consultations} variant="outline-dark">
            Voir nos consultations
          </Button>
        </div>
      </div>
    </section>
  );
}

/* 04 · Pourquoi nous -------------------------------------------------- */
export function WhyUs() {
  return (
    <section aria-labelledby="why-us-title" className="bg-purple-deep text-white">
      <div className="grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className={`py-20 sm:py-24 lg:pr-16 ${padL} pr-5 sm:pr-8`}>
          <div data-reveal>
            <Eyebrow tone="purple">{whyUs.eyebrow}</Eyebrow>
            <Title
              id="why-us-title"
              tone="purple"
              lines={["Pourquoi", "Peak Athletic Force ?"]}
              className="mt-5 text-[2.4rem] sm:text-5xl lg:text-[3.6rem]"
            />
          </div>
          <div className="mt-10 max-w-2xl">
            <NumberedList points={whyUs.points} tone="purple" size="lg" />
          </div>
        </div>
        <Photo image={whyUs.image} sizes="(min-width: 1024px) 45vw, 100vw" className="aspect-4/5 lg:aspect-auto" />
      </div>
    </section>
  );
}

/* 05 · Expertise ------------------------------------------------------ */
export function Expertise() {
  return (
    <section aria-labelledby="expertise-title" className="bg-ink text-white">
      <div className="grid lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] min-[90rem]:grid-cols-[minmax(0,calc((100vw_-_90rem)/2_+_22rem))_minmax(0,1fr)]">
        <div className={`flex flex-col justify-center py-20 lg:pr-10 ${padL} pr-5 sm:pr-8`}>
          <div data-reveal>
            <Eyebrow tone="dark">{expertise.eyebrow}</Eyebrow>
            <Title
              id="expertise-title"
              tone="dark"
              lines={expertise.title}
              accent={expertise.accent}
              className="mt-5 text-[2.6rem] sm:text-6xl lg:text-[3.4rem]"
            />
          </div>
        </div>
        <ul className="grid gap-[3px] bg-ink sm:grid-cols-3">
          {expertise.items.map((item, i) => (
            <li
              key={item.title}
              data-reveal
              style={{ "--reveal-delay": `${i * 100}ms` } as React.CSSProperties}
              className="flex flex-col bg-mist text-ink"
            >
              <Photo image={item.image} sizes="(min-width: 640px) 26vw, 100vw" className="aspect-4/5 sm:aspect-[3/4.2]" />
              <div className="flex-1 p-5 lg:p-6">
                <h3 className="font-condensed text-xl sm:text-2xl">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-steel">{item.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
