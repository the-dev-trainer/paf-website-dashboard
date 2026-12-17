import { heroSlides, routes } from "@/lib/site";
import { Button } from "@/components/ui/Button";
import { ImageSlot } from "@/components/ui/ImageSlot";

const delay = (ms: number) => ({ "--rise-delay": `${ms}ms` }) as React.CSSProperties;

export function Hero() {
  const [main, second] = heroSlides;

  return (
    <section id="accueil" aria-labelledby="hero-title" className="relative overflow-hidden bg-ink text-white">
      <div className="mx-auto grid max-w-360 items-center gap-10 px-5 pt-28 pb-14 sm:px-8 lg:min-h-[92svh] lg:grid-cols-12 lg:gap-8 lg:px-12 lg:pt-28 lg:pb-16">
        {/* Text */}
        <div className="order-2 lg:order-1 lg:col-span-7">
          <p className="rise label text-purple" style={delay(50)}>
            Coaching sportif et santé
          </p>
          <h1
            id="hero-title"
            className="rise font-wide mt-4 text-[1.9rem] leading-[0.98] whitespace-nowrap uppercase sm:text-5xl lg:text-[3.3rem] xl:text-[3.9rem]"
            style={delay(120)}
          >
            Peak Athletic
            <br />
            <span className="text-purple">Force</span>
          </h1>
          <p className="rise mt-6 max-w-md text-base leading-relaxed text-white/75 sm:text-[1.05rem]" style={delay(220)}>
            Consultations santé, coaching et programmes en ligne avec Docteur Aroua et Coach Alioune.
            On part de là où vous en êtes, et on avance ensemble.
          </p>
          <div className="rise mt-8 flex flex-col gap-3 sm:flex-row" style={delay(300)}>
            <Button href={routes.consultations}>Prendre rendez-vous</Button>
            <Button href={routes.programmes} variant="outline-light">
              Voir les programmes
            </Button>
          </div>
        </div>

        {/* Photos */}
        <div className="rise relative order-1 mx-auto w-full max-w-[17rem] sm:max-w-sm lg:order-2 lg:col-span-5 lg:max-w-none" style={delay(0)}>
          <div className="relative ml-auto aspect-4/5 w-full overflow-hidden rounded-2xl bg-night lg:w-[82%]">
            <div className="settle absolute inset-0">
              <ImageSlot image={main} sizes="(min-width: 1024px) 420px, 448px" eager focus={main.focus} hideLabel />
            </div>
            <p className="absolute top-3 right-3 rounded-full bg-ink/70 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
              {main.caption}
            </p>
          </div>

          {second && (
            <div className="float absolute -bottom-6 left-0 hidden aspect-4/5 w-[36%] overflow-hidden rounded-xl border-[5px] border-ink bg-night shadow-2xl sm:block">
              <ImageSlot image={second} sizes="200px" focus={second.focus} hideLabel />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
