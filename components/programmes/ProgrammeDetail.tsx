import Link from "next/link";
import { PROGRAMME_PRICE, formatPrice, programmes, routes, type Programme } from "@/lib/site";
import { programmeSteps, type ProgrammePage } from "@/lib/programme-pages";
import { ACCESS_DAYS, PROGRAMME_MONTHS } from "@/lib/programmes/model";
import { Arrow, Button } from "@/components/ui/Button";
import { ImageSlot } from "@/components/ui/ImageSlot";
import { Eyebrow, Photo, Title, wrap } from "@/components/univers/ui";
import { padL } from "@/components/univers/IntroSections";

/** Full page of an online programme: description, price and sign-up. */
export function ProgrammeDetail({ item, page }: { item: Programme; page: ProgrammePage }) {
  const price = formatPrice(PROGRAMME_PRICE);
  // Account, then payment of the first month (app/(site)/cours-en-ligne/[slug]/inscription).
  const signUp = `${routes.programme(item.slug)}/inscription`;
  const lines = item.title.replace(page.accent, "").trim();
  const others = programmes.filter((p) => p.slug !== item.slug);
  const facts = [
    { label: "Tarif", value: `${price} / mois` },
    { label: "Format", value: "En ligne, à votre rythme" },
    { label: "Durée", value: `${PROGRAMME_MONTHS} mois, un nouveau mois de vidéos à chaque renouvellement` },
    { label: "Par", value: "Les coachs Peak Athletic Force" },
  ];

  return (
    <>
      {/* Hero ------------------------------------------------------------ */}
      <section aria-labelledby="programme-title" className="bg-ink text-white">
        <div className="grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className={`flex flex-col justify-center pt-32 pb-16 sm:pt-36 lg:pr-16 lg:pb-20 ${padL} pr-5 sm:pr-8`}>
            <Link
              href={routes.programmes}
              className="label inline-flex items-center gap-2 self-start text-purple transition-colors hover:text-white"
            >
              <span aria-hidden="true">←</span> Nos cours en ligne
            </Link>
            <Title
              as="h1"
              id="programme-title"
              tone="dark"
              lines={lines}
              accent={page.accent}
              className="rise mt-6 text-[3.2rem] sm:text-7xl lg:text-[5.2rem]"
            />
            <p className="rise mt-6 max-w-xl text-[1.05rem] leading-relaxed text-fog">{item.description}</p>

            <dl className="rise mt-10 grid max-w-xl grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/10">
              {facts.map((f) => (
                <div key={f.label} className="bg-night px-5 py-4">
                  <dt className="text-[0.66rem] font-semibold tracking-[0.24em] text-purple uppercase">{f.label}</dt>
                  <dd className={`mt-1.5 text-white ${f.label === "Tarif" ? "text-2xl font-bold" : "text-sm font-medium"}`}>
                    {f.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="rise mt-10 flex flex-col gap-3 sm:flex-row">
              <Button href={signUp}>S’inscrire au programme</Button>
              <Button href="#programme-details" variant="outline-light">
                En savoir plus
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

      {/* For whom + focus ------------------------------------------------ */}
      <section id="programme-details" aria-labelledby="for-who-title" className="scroll-mt-16 bg-white py-20 sm:py-24">
        <div className={`${wrap} grid gap-14 lg:grid-cols-12 lg:gap-10`}>
          <div data-reveal className="lg:col-span-5">
            <Eyebrow>Pour qui</Eyebrow>
            <Title id="for-who-title" lines="Ce programme" accent="est fait pour vous si…" className="mt-5 text-[2.4rem] sm:text-5xl" />
            <ul className="mt-8 space-y-3">
              {page.forWho.map((line) => (
                <li key={line} className="flex gap-3 text-base leading-relaxed text-steel">
                  <span aria-hidden="true" className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-violet-soft text-purple-deep">
                    <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3">
                      <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  {line}
                </li>
              ))}
            </ul>
            {page.note && (
              <div className="mt-8 rounded-2xl border border-purple-deep/25 bg-violet-soft/40 p-5 text-sm leading-relaxed text-ink">
                <p>{page.note.text}</p>
                <Link href={page.note.link.href} className="mt-3 inline-flex items-center gap-2 font-semibold text-purple-deep hover:underline">
                  {page.note.link.label} <Arrow />
                </Link>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 lg:col-start-7">
            <div data-reveal>
              <Eyebrow>Au programme</Eyebrow>
              <Title lines="Ce que vous" accent="allez travailler" stacked={false} className="mt-5 text-[2.4rem] sm:text-5xl" />
            </div>
            <ol className="mt-8 grid gap-3">
              {page.focus.map((f, i) => (
                <li
                  key={f.title}
                  data-reveal
                  style={{ "--reveal-delay": `${i * 90}ms` } as React.CSSProperties}
                  className="flex gap-5 rounded-2xl border border-line bg-paper p-5 sm:p-6"
                >
                  <span className="font-condensed text-4xl leading-none text-purple-deep/40">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <h3 className="font-condensed text-xl text-ink sm:text-2xl">{f.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-steel">{f.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* How it works ---------------------------------------------------- */}
      <section aria-labelledby="how-title" className="bg-purple-deep py-20 text-white sm:py-24">
        <div className={`${wrap} grid gap-12 lg:grid-cols-12`}>
          <div data-reveal className="lg:col-span-4">
            <Eyebrow tone="purple">Comment ça marche</Eyebrow>
            <Title id="how-title" tone="purple" lines="Trois étapes" accent="pour commencer" className="mt-5 text-[2.4rem] sm:text-5xl" />
          </div>
          <ol className="grid gap-3 sm:grid-cols-3 lg:col-span-8">
            {programmeSteps.map((s, i) => (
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

      {/* Price + sign-up -------------------------------------------------- */}
      <section aria-labelledby="signup-title" className="bg-paper py-20 sm:py-24">
        <div className={wrap}>
          <div
            data-reveal
            className="grid gap-8 rounded-3xl bg-ink p-8 text-white sm:p-12 lg:grid-cols-12 lg:items-center"
          >
            <div className="lg:col-span-7">
              <Eyebrow tone="dark">Inscription</Eyebrow>
              <Title id="signup-title" tone="dark" lines={item.title} stacked={false} className="mt-5 text-[2.4rem] sm:text-5xl" />
              <p className="mt-4 max-w-lg text-base leading-relaxed text-fog">
                Créez votre compte, payez le premier mois par Wave ou Orange Money, et accédez aux vidéos pendant{" "}
                {ACCESS_DAYS} jours. Chaque renouvellement débloque le mois suivant, sur {PROGRAMME_MONTHS} mois.
              </p>
            </div>
            <div className="lg:col-span-5 lg:text-right">
              <p className="text-[0.66rem] font-semibold tracking-[0.24em] text-purple uppercase">Tarif du programme</p>
              <p className="mt-2 text-5xl font-bold tracking-tight">{price}</p>
              <p className="mt-1 text-sm text-fog">par mois, pendant {PROGRAMME_MONTHS} mois</p>
              <div className="mt-6">
                <Button href={signUp}>S’inscrire au programme</Button>
              </div>
            </div>
          </div>

          {/* Other programmes */}
          <div className="mt-20">
            <h2 data-reveal className="text-2xl font-bold tracking-tight text-ink sm:text-[1.7rem]">
              Les autres programmes
            </h2>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {others.map((p, i) => (
                <li key={p.slug} data-reveal style={{ "--reveal-delay": `${i * 80}ms` } as React.CSSProperties}>
                  <Link
                    href={routes.programme(p.slug)}
                    className="lift group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white"
                  >
                    <div className="relative aspect-4/3 overflow-hidden">
                      <div className="absolute inset-0 transition-transform duration-1000 ease-out-soft group-hover:scale-110">
                        <ImageSlot image={p.image} sizes="(min-width: 1024px) 25vw, 50vw" focus={p.image.focus} />
                      </div>
                    </div>
                    <div className="flex flex-1 items-center justify-between gap-3 p-4">
                      <div>
                        <h3 className="font-semibold text-ink">{p.title}</h3>
                        <p className="text-sm text-purple-deep">{price} / mois</p>
                      </div>
                      <Arrow className="text-ink" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
