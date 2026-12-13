import { alioune, aroua, consultation, exam, inSession } from "@/lib/univers";
import { Eyebrow, Photo, Title, wrap } from "@/components/univers/ui";
import { padL, padR } from "@/components/univers/IntroSections";

function Quote({ children, tone }: { children: React.ReactNode; tone: "light" | "dark" }) {
  return (
    <blockquote
      className={`mt-7 border-l-4 pl-5 text-[1.05rem] leading-relaxed italic ${
        tone === "light" ? "border-purple-deep text-ink" : "border-purple text-white"
      }`}
    >
      « {children} »
    </blockquote>
  );
}

/* 06 · Dr Aroua ------------------------------------------------------- */
export function ArouaProfile() {
  return (
    <section aria-labelledby="aroua-title" className="bg-white">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Photo image={aroua.image} sizes="(min-width: 1024px) 50vw, 100vw" className="aspect-4/5 lg:aspect-auto lg:min-h-[48rem]" />
        <div className={`flex flex-col justify-center py-20 sm:py-24 lg:pl-16 ${padR} pl-5 sm:pl-8`}>
          <div data-reveal>
            <Eyebrow>{aroua.eyebrow}</Eyebrow>
            <Title
              id="aroua-title"
              lines={aroua.firstName}
              accent={aroua.lastName}
              className="mt-5 text-[3rem] sm:text-6xl lg:text-[4.4rem]"
            />
            <p className="mt-5 text-sm font-semibold text-purple-deep">{aroua.titles.join(" · ")}</p>
          </div>
          <div data-reveal className="max-w-xl">
            <p className="mt-5 text-base leading-relaxed text-steel">{aroua.bio}</p>
            <Quote tone="light">{aroua.quote}</Quote>
          </div>
          <dl data-reveal className="mt-10 max-w-xl border-t border-line">
            {aroua.timeline.map((t) => (
              <div key={t.label} className="grid grid-cols-[4.5rem_1fr] gap-3 border-b border-line py-2.5 text-sm">
                <dt className="font-bold text-purple-deep">{t.year}</dt>
                <dd className="text-steel">{t.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

/* 07 · Coach Alioune -------------------------------------------------- */
export function AliouneProfile() {
  return (
    <section aria-labelledby="alioune-title" className="bg-ink text-white">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className={`flex flex-col justify-center py-20 sm:py-24 lg:pr-16 ${padL} pr-5 sm:pr-8`}>
          <div data-reveal>
            <Eyebrow tone="dark">{alioune.eyebrow}</Eyebrow>
            <Title
              id="alioune-title"
              tone="dark"
              lines={alioune.firstName}
              accent={alioune.lastName}
              className="mt-5 text-[3rem] sm:text-6xl lg:text-[4.4rem]"
            />
            <p className="mt-5 text-sm font-semibold text-purple">{alioune.titles.join(" · ")}</p>
          </div>
          <div data-reveal className="max-w-xl">
            <p className="mt-5 text-base leading-relaxed text-fog">{alioune.bio}</p>
            <Quote tone="dark">{alioune.quote}</Quote>
          </div>
          <ul data-reveal className="mt-12 grid max-w-xl grid-cols-3 gap-1.5">
            {alioune.gallery.map((img) => (
              <li key={img.src}>
                <Photo image={img} sizes="(min-width: 1024px) 12vw, 33vw" className="aspect-3/4" />
              </li>
            ))}
          </ul>
        </div>
        <Photo
          image={alioune.image}
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="order-first aspect-4/5 lg:order-none lg:aspect-auto lg:min-h-[48rem]"
        />
      </div>
    </section>
  );
}

/* 08 · La consultation ------------------------------------------------ */
export function Consultation() {
  return (
    <section id="methode" aria-labelledby="consultation-title" className="bg-ink text-white">
      <div className="grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] min-[90rem]:grid-cols-[minmax(0,calc((100vw_-_90rem)/2_+_26rem))_minmax(0,1fr)]">
        <div className={`flex flex-col justify-center py-20 lg:pr-10 ${padL} pr-5 sm:pr-8`}>
          <div data-reveal>
            <Eyebrow tone="dark">{consultation.eyebrow}</Eyebrow>
            <Title
              id="consultation-title"
              tone="dark"
              lines={consultation.title}
              accent={consultation.accent}
              className="mt-5 text-[2.6rem] sm:text-6xl lg:text-[3.6rem]"
            />
            <p className="mt-7 max-w-sm text-base leading-relaxed text-fog">{consultation.text}</p>
          </div>
          <ol data-reveal className="mt-8 space-y-1.5">
            {consultation.steps.map((s, i) => (
              <li key={s} className="font-condensed text-xl text-white">
                <span className="text-purple">{i + 1}</span> · {s}
              </li>
            ))}
          </ol>
        </div>
        <ul className="grid grid-cols-2 gap-[3px] sm:grid-cols-3">
          {consultation.moments.map((m, i) => (
            <li key={m.label} data-reveal style={{ "--reveal-delay": `${i * 70}ms` } as React.CSSProperties}>
              <Photo
                image={m.image}
                caption={m.label}
                sizes="(min-width: 1024px) 22vw, (min-width: 640px) 33vw, 50vw"
                className="aspect-3/4 h-full"
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* 09 · L’examen ------------------------------------------------------- */
export function Exam() {
  return (
    <section aria-labelledby="exam-title" className="bg-white py-20 sm:py-24">
      <div className={wrap}>
        <div data-reveal>
          <Eyebrow>{exam.eyebrow}</Eyebrow>
          <Title
            id="exam-title"
            lines={exam.title}
            accent={exam.accent}
            stacked={false}
            className="mt-5 max-w-5xl text-[2.3rem] sm:text-5xl lg:text-[3.4rem]"
          />
        </div>
        <ul className="mt-12 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {exam.images.map((img, i) => (
            <li key={img.src} data-reveal style={{ "--reveal-delay": `${i * 90}ms` } as React.CSSProperties}>
              <Photo image={img} sizes="(min-width: 1024px) 25vw, 50vw" className="aspect-[9/14]" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* 10 · En séance ------------------------------------------------------ */
export function InSession() {
  return (
    <section aria-labelledby="session-title" className="bg-ink text-white">
      <div className={`${wrap} grid gap-8 py-16 sm:py-20 lg:grid-cols-12 lg:items-end`}>
        <div data-reveal className="lg:col-span-7">
          <Eyebrow tone="dark">{inSession.eyebrow}</Eyebrow>
          <Title
            id="session-title"
            tone="dark"
            lines={inSession.title}
            accent={inSession.accent}
            className="mt-5 text-[2.6rem] sm:text-6xl lg:text-[4rem]"
          />
        </div>
        <p data-reveal className="max-w-sm text-base leading-relaxed text-fog lg:col-span-4 lg:col-start-9 lg:pb-2">
          {inSession.text}
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-[3px] lg:grid-cols-4">
        {inSession.images.map((img, i) => (
          <li key={img.src} data-reveal style={{ "--reveal-delay": `${i * 90}ms` } as React.CSSProperties}>
            <Photo image={img} sizes="(min-width: 1024px) 25vw, 50vw" className="aspect-3/4 lg:aspect-[9/13]" />
          </li>
        ))}
      </ul>
    </section>
  );
}
