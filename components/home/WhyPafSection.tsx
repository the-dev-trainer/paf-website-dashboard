import { values } from "@/lib/site";

export function WhyPafSection() {
  return (
    <section id="pourquoi-paf" aria-labelledby="why-title" className="bg-mist py-20 sm:py-24">
      <div className="mx-auto grid max-w-360 gap-14 px-5 sm:px-8 lg:grid-cols-12 lg:gap-10 lg:px-12">
        <div data-reveal className="lg:col-span-5">
          <p className="label text-purple-deep">Notre façon de travailler</p>
          <h2 id="why-title" className="mt-3 text-3xl leading-[1.08] font-bold tracking-[-0.02em] text-balance sm:text-4xl lg:text-[2.7rem]">
            Exigeants sur la méthode. Patients avec les gens.
          </h2>
          <p className="mt-5 max-w-md text-base leading-relaxed text-steel">
            On a créé Peak Athletic Force parce qu’on croit qu’on progresse mieux quand l’entraînement,
            la santé et le suivi sont pensés ensemble.
          </p>
        </div>

        <ul className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
          {values.map((v, i) => (
            <li
              key={v.title}
              data-reveal
              style={{ "--reveal-delay": `${i * 100}ms` } as React.CSSProperties}
              className="lift rounded-xl bg-white p-5 sm:p-6"
            >
              <h3 className="text-base leading-snug font-bold tracking-tight sm:text-lg">{v.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-steel">{v.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
