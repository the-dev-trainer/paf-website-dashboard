import {
  awareness,
  closing,
  joints,
  maternity,
  oneOnOne,
  otherCases,
  realisations,
  studio,
  team,
} from "@/lib/univers";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { Eyebrow, NumberedList, Photo, Title, wrap } from "@/components/univers/ui";
import { padL, padR } from "@/components/univers/IntroSections";

/* 11 · Nos réalisations ----------------------------------------------- */
export function Realisations() {
  return (
    <section aria-labelledby="realisations-title" className="bg-mist">
      <div className="grid lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] min-[90rem]:grid-cols-[minmax(0,calc((100vw_-_90rem)/2_+_24rem))_minmax(0,1fr)]">
        <div className={`bg-purple-deep py-20 text-white lg:pr-10 ${padL} pr-5 sm:pr-8`}>
          <div data-reveal className="lg:sticky lg:top-28">
            <Eyebrow tone="purple">{realisations.eyebrow}</Eyebrow>
            <Title
              id="realisations-title"
              tone="purple"
              lines={realisations.title}
              accent={realisations.accent}
              className="mt-5 text-[2.6rem] sm:text-6xl lg:text-[3.6rem]"
            />
            <p className="mt-7 max-w-sm text-base leading-relaxed text-white/80">{realisations.text}</p>
          </div>
        </div>
        <ul className={`grid gap-3 py-12 sm:grid-cols-2 lg:py-20 lg:pl-10 xl:grid-cols-3 ${padR} pl-5 sm:pl-8`}>
          {realisations.items.map((item, i) => (
            <li
              key={item.title}
              data-reveal
              style={{ "--reveal-delay": `${(i % 3) * 80}ms` } as React.CSSProperties}
              className="lift border-t-4 border-purple-deep bg-white p-6 sm:min-h-48"
            >
              <h3 className="font-condensed text-2xl leading-tight text-ink">{item.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-steel">{item.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* 12 · Femme et maternité --------------------------------------------- */
export function Maternity() {
  const { images } = maternity;
  return (
    <section aria-labelledby="maternity-title" className="bg-white">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className={`flex flex-col justify-center py-20 sm:py-24 lg:pr-16 ${padL} pr-5 sm:pr-8`}>
          <div data-reveal>
            <Eyebrow>{maternity.eyebrow}</Eyebrow>
            <Title
              id="maternity-title"
              lines={maternity.title}
              accent={maternity.accent}
              className="mt-5 text-[2.6rem] sm:text-6xl lg:text-[4rem]"
            />
          </div>
          <div className="mt-10 max-w-xl">
            <NumberedList points={maternity.points} />
          </div>
        </div>
        <div className="grid min-h-[34rem] grid-cols-2 grid-rows-2 gap-[3px] bg-white lg:min-h-[44rem]">
          <Photo image={images.diastasis} caption="Diastasis" sizes="(min-width: 1024px) 25vw, 50vw" />
          <Photo image={images.session} sizes="(min-width: 1024px) 25vw, 50vw" className="row-span-2" />
          <Photo image={images.poster} sizes="(min-width: 1024px) 25vw, 50vw" />
        </div>
      </div>
    </section>
  );
}

/* 13 · Genoux, articulations et post-opératoire ----------------------- */
export function Joints() {
  return (
    <section aria-labelledby="joints-title" className="bg-paper">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Photo image={joints.image} sizes="(min-width: 1024px) 50vw, 100vw" className="aspect-4/5 lg:aspect-auto lg:min-h-[42rem]" />
        <div className={`flex flex-col justify-center py-20 sm:py-24 lg:pl-16 ${padR} pl-5 sm:pl-8`}>
          <div data-reveal>
            <Eyebrow>{joints.eyebrow}</Eyebrow>
            <Title
              id="joints-title"
              lines={joints.title}
              accent={joints.accent}
              className="mt-5 text-[2.4rem] sm:text-5xl lg:text-[3.6rem]"
            />
          </div>
          <div className="mt-10 max-w-xl">
            <NumberedList points={joints.points} />
          </div>
        </div>
      </div>
    </section>
  );
}

/* 14 · Fibromyalgie, métabolique et hormonal -------------------------- */
export function OtherCases() {
  return (
    <section aria-label="Autres cas suivis" className="bg-white py-20 sm:py-24">
      <div className={`${wrap} grid gap-14 md:grid-cols-2 md:gap-10`}>
        {otherCases.map((c, i) => (
          <article key={c.title} data-reveal style={{ "--reveal-delay": `${i * 120}ms` } as React.CSSProperties}>
            <Photo image={c.image} sizes="(min-width: 768px) 45vw, 100vw" className="aspect-16/10" />
            <div className="mt-8">
              <Eyebrow>{c.eyebrow}</Eyebrow>
              <Title as="h2" lines={c.title} accent={c.accent} stacked={false} className="mt-4 text-[2.2rem] sm:text-5xl" />
              <p className="mt-5 max-w-lg text-base leading-relaxed text-steel">{c.text}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

/* 15 · Pourquoi le one-on-one ----------------------------------------- */
export function OneOnOne() {
  const [main, top, bottom] = oneOnOne.images;
  return (
    <section aria-labelledby="one-title" className="bg-ink text-white">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className={`flex flex-col justify-center py-20 sm:py-24 lg:pr-16 ${padL} pr-5 sm:pr-8`}>
          <div data-reveal>
            <Eyebrow tone="dark">{oneOnOne.eyebrow}</Eyebrow>
            <Title
              id="one-title"
              tone="dark"
              lines={oneOnOne.title}
              accent={oneOnOne.accent}
              className="mt-5 text-[2.6rem] sm:text-6xl lg:text-[4rem]"
            />
            <p className="mt-6 max-w-md text-base leading-relaxed text-fog">{oneOnOne.text}</p>
          </div>
          <div className="mt-10 max-w-xl">
            <NumberedList points={oneOnOne.points} tone="dark" />
          </div>
        </div>
        <div className="grid min-h-[34rem] grid-cols-2 grid-rows-2 gap-[3px] lg:min-h-[44rem]">
          <Photo image={main} sizes="(min-width: 1024px) 25vw, 50vw" className="row-span-2" />
          <Photo image={top} sizes="(min-width: 1024px) 25vw, 50vw" />
          <Photo image={bottom} sizes="(min-width: 1024px) 25vw, 50vw" />
        </div>
      </div>
    </section>
  );
}

/* 16–17 · La salle ---------------------------------------------------- */
export function Studio() {
  return (
    <section aria-labelledby="studio-title" className="bg-ink text-white">
      <div className="relative">
        <Photo image={studio.hero} sizes="100vw" zoom={false} className="h-[62svh] min-h-[24rem] lg:h-[88svh]" />
        <div className="relative bg-ink px-5 py-10 sm:px-8 lg:absolute lg:bottom-0 lg:left-0 lg:max-w-2xl lg:py-12 lg:pr-14 min-[90rem]:pl-[calc((100vw_-_90rem)/2_+_3rem)] lg:pl-12">
          <div data-reveal>
            <Eyebrow tone="dark">{studio.eyebrow}</Eyebrow>
            <Title
              id="studio-title"
              tone="dark"
              lines={studio.title}
              accent={studio.accent}
              className="mt-5 text-[2.4rem] sm:text-5xl lg:text-[3.6rem]"
            />
          </div>
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-[3px] pt-[3px] sm:grid-cols-4">
        {studio.gallery.map((img, i) => (
          <li key={img.src} data-reveal style={{ "--reveal-delay": `${(i % 4) * 80}ms` } as React.CSSProperties}>
            <Photo image={img} sizes="(min-width: 640px) 25vw, 50vw" className="aspect-3/4" />
          </li>
        ))}
      </ul>
    </section>
  );
}

/* 18 · Une seule équipe ----------------------------------------------- */
export function Team() {
  const [wide, tall] = team.images;
  return (
    <section aria-labelledby="team-title" className="bg-white">
      <div className="grid gap-[3px] sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Photo image={wide} sizes="(min-width: 640px) 60vw, 100vw" className="aspect-3/2 sm:aspect-auto sm:h-[30rem] lg:h-[38rem]" />
        <Photo image={tall} sizes="(min-width: 640px) 40vw, 100vw" className="hidden sm:block sm:h-[30rem] lg:h-[38rem]" />
      </div>
      <div className={`${wrap} grid gap-8 py-16 sm:py-20 lg:grid-cols-12 lg:items-center`}>
        <div data-reveal className="lg:col-span-7">
          <Eyebrow>{team.eyebrow}</Eyebrow>
          <Title
            id="team-title"
            lines={team.title}
            accent={team.accent}
            className="mt-5 text-[2.4rem] sm:text-5xl lg:text-[3.6rem]"
          />
        </div>
        <div data-reveal className="max-w-md space-y-3 text-base leading-relaxed text-steel lg:col-span-4 lg:col-start-9">
          {team.text.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </div>
      </div>
    </section>
  );
}

/* 19 · Informer, sensibiliser ----------------------------------------- */
export function Awareness() {
  const [main, top, bottom] = awareness.images;
  return (
    <section aria-labelledby="awareness-title" className="bg-mist">
      <div className="grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] min-[90rem]:grid-cols-[minmax(0,calc((100vw_-_90rem)/2_+_26rem))_minmax(0,1fr)]">
        <div className={`py-20 lg:pr-10 ${padL} pr-5 sm:pr-8`}>
          <div data-reveal>
            <Eyebrow>{awareness.eyebrow}</Eyebrow>
            <Title
              id="awareness-title"
              lines={awareness.title}
              accent={awareness.accent}
              className="mt-5 text-[2.6rem] sm:text-6xl lg:text-[3.6rem]"
            />
            <p className="mt-7 max-w-sm text-base leading-relaxed text-steel">{awareness.text}</p>
          </div>
        </div>
        <div className="grid min-h-[34rem] grid-cols-2 grid-rows-2 gap-[3px] lg:min-h-[46rem]">
          <Photo image={main} sizes="(min-width: 1024px) 35vw, 50vw" className="row-span-2" />
          <Photo image={top} sizes="(min-width: 1024px) 35vw, 50vw" />
          <Photo image={bottom} sizes="(min-width: 1024px) 35vw, 50vw" />
        </div>
      </div>
    </section>
  );
}

/* 20 · Vous avez un objectif ------------------------------------------ */
function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[0.66rem] font-semibold tracking-[0.26em] text-purple uppercase">{label}</p>
      <div className="mt-2 space-y-0.5 text-[0.95rem] leading-relaxed text-white">{children}</div>
    </div>
  );
}

const linkClass = "underline-offset-4 transition-colors hover:text-purple hover:underline";

export function Closing() {
  return (
    <section aria-labelledby="closing-title" className="bg-night text-white">
      <div className="grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className={`flex flex-col justify-center py-20 sm:py-24 lg:pr-16 ${padL} pr-5 sm:pr-8`}>
          <div data-reveal>
            <Logo />
            <Title
              id="closing-title"
              tone="dark"
              lines={closing.title}
              accent={closing.accent}
              className="mt-12 text-[2.8rem] sm:text-6xl lg:text-[4.2rem]"
            />
            <p className="mt-6 text-base text-fog">{closing.text}</p>
          </div>

          <div data-reveal className="mt-10 grid max-w-2xl gap-8 sm:grid-cols-2">
            <Detail label="Téléphone · WhatsApp">
              {closing.phones.map((p) => (
                <p key={p.href}>
                  <a href={p.href} className={linkClass}>
                    {p.label}
                  </a>
                </p>
              ))}
            </Detail>
            <Detail label="Adresse">
              {closing.address.map((l) => (
                <p key={l}>{l}</p>
              ))}
            </Detail>
            <Detail label="E-mail · Instagram">
              <p>
                <a href={`mailto:${closing.email}`} className={`${linkClass} break-all`}>
                  {closing.email}
                </a>
              </p>
              <p>
                <a href={closing.instagram.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  {closing.instagram.handle}
                </a>
              </p>
            </Detail>
            <Detail label="Horaires">
              {closing.hours.map((l) => (
                <p key={l}>{l}</p>
              ))}
            </Detail>
          </div>

          <div data-reveal className="mt-12">
            <Button href={closing.whatsapp}>Prendre rendez-vous sur WhatsApp</Button>
          </div>

          <p className="mt-12 max-w-xl text-xs leading-relaxed text-white/45">{closing.disclaimer}</p>
        </div>
        <Photo
          image={closing.image}
          sizes="(min-width: 1024px) 45vw, 100vw"
          className="aspect-4/5 lg:aspect-auto lg:min-h-[52rem]"
        />
      </div>
    </section>
  );
}
