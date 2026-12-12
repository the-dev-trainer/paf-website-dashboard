import { Button } from "@/components/ui/Button";

/** Temporary page body for routes planned in later phases. */
export function ComingSoon({
  eyebrow,
  title,
  backHref,
  backLabel,
}: {
  eyebrow: string;
  title: string;
  backHref: string;
  backLabel: string;
}) {
  return (
    <section className="flex min-h-[80svh] items-center bg-ink pt-32 pb-24 text-white">
      <div className="mx-auto w-full max-w-360 px-5 sm:px-8 lg:px-12">
        <p className="label text-purple">{eyebrow}</p>
        <h1 className="font-wide mt-5 max-w-4xl text-4xl leading-[0.98] uppercase text-balance sm:text-6xl">
          {title}
        </h1>
        <p className="mt-8 max-w-xl text-[1.05rem] leading-relaxed text-fog">
          Cette page arrive bientôt. En attendant, n’hésitez pas à nous écrire si vous avez une question.
        </p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <Button href={backHref}>{backLabel}</Button>
          <Button href="#contact" variant="outline-light">
            Nous contacter
          </Button>
        </div>
      </div>
    </section>
  );
}
