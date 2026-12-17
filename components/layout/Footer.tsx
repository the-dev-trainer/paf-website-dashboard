import Link from "next/link";
import { contact, mainNav, routes, site, socials } from "@/lib/site";
import { Logo } from "@/components/ui/Logo";
import { Arrow, Button } from "@/components/ui/Button";
import { NewsletterForm } from "@/components/forms/NewsletterForm";

async function CopyrightYear() {
  "use cache";
  return <>{new Date().getFullYear()}</>;
}

/** A contact value counts as filled once its placeholder brackets are gone. */
const filled = (label: string) => !label.startsWith("[");

export function Footer() {
  const details = [
    { label: "E-mail", value: contact.email.label, href: contact.email.href },
    { label: "Téléphone", value: contact.phone.label, href: contact.phone.href },
    { label: "Adresse", value: contact.address.label, href: null },
  ].filter((d) => filled(d.value));

  return (
    <footer id="contact" aria-labelledby="contact-title" className="bg-ink text-white">
      <div className="mx-auto max-w-360 px-5 pt-20 pb-10 sm:px-8 lg:px-12 lg:pt-24">
        <div data-reveal className="grid gap-12 border-b border-white/12 pb-16 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <p className="label text-purple">Contact</p>
            <h2
              id="contact-title"
              className="font-wide mt-4 text-[1.9rem] leading-[1] uppercase sm:text-5xl lg:text-[3.2rem]"
            >
              Parlons de vos <span className="text-purple">objectifs</span>.
            </h2>
            <p className="mt-5 max-w-md text-base leading-relaxed text-fog">
              Une question sur une consultation ou un programme ? Écrivez-nous, on vous répond
              personnellement.
            </p>
          </div>

          <div className="self-end lg:col-span-5">
            {details.length > 0 ? (
              <dl className="grid gap-8 sm:grid-cols-2 lg:grid-cols-1">
                {details.map((d) => (
                  <div key={d.label}>
                    <dt className="label text-white/50">{d.label}</dt>
                    <dd className="mt-2 text-lg">
                      {d.href ? (
                        <a href={d.href} className="transition-colors hover:text-purple">
                          {d.value}
                        </a>
                      ) : (
                        d.value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <Button href={routes.consultations}>Découvrir les consultations</Button>
            )}
          </div>
        </div>

        {/* Newsletter + social media */}
        <div className="grid gap-4 py-12 lg:grid-cols-12 lg:gap-5">
          <div data-reveal className="rounded-2xl border border-white/10 bg-night p-6 sm:p-8 lg:col-span-7">
            <p className="label text-purple">Newsletter</p>
            <h3 className="mt-3 text-2xl font-bold tracking-tight sm:text-[1.7rem]">
              Les conseils des coachs, directement par e-mail.
            </h3>
            <div className="mt-6 max-w-lg">
              <NewsletterForm />
            </div>
          </div>

          <div
            data-reveal
            style={{ "--reveal-delay": "120ms" } as React.CSSProperties}
            className="flex flex-col justify-between gap-8 rounded-2xl bg-purple p-6 text-ink sm:p-8 lg:col-span-5"
          >
            <div>
              <p className="label text-ink/60">Réseaux sociaux</p>
              <h3 className="mt-3 text-2xl font-bold tracking-tight sm:text-[1.7rem]">
                Suivez la salle au quotidien.
              </h3>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink/70">
                Séances, coulisses et conseils en vidéo avec Docteur Aroua et Coach Alioune.
              </p>
            </div>
            <ul className="flex flex-wrap gap-2.5">
              {socials.map((s) => (
                <li key={s.label}>
                  <SocialLink label={s.label} href={s.href} />
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Brand + links */}
        <div className="grid gap-10 border-t border-white/12 py-12 sm:grid-cols-2 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6">
            <Link href={routes.hero} aria-label="Peak Athletic Force, retour à l’accueil" className="inline-block">
              <Logo />
            </Link>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-fog">
              Coaching sportif et santé avec Docteur Aroua et Coach Alioune. Calisthenics, renforcement,
              mobilité et nutrition.
            </p>
          </div>

          <nav aria-label="Navigation du pied de page" className="lg:col-span-3">
            <h3 className="label text-white/50">Le site</h3>
            <ul className="mt-5 space-y-3">
              {mainNav.map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className="text-sm text-white/80 transition-colors hover:text-purple">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="lg:col-span-3">
            <h3 className="label text-white/50">Se connecter</h3>
            <ul className="mt-5 space-y-3">
              {[
                { href: routes.clientLogin, label: "Espace client (centre)" },
                { href: routes.memberLogin, label: "Cours en ligne & e-books" },
                { href: routes.collaboratorLogin, label: "Espace collaborateur" },
                { href: routes.login, label: "Espace coach" },
              ].map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-white transition-colors hover:text-purple"
                  >
                    {l.label}
                    <Arrow />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="border-t border-white/12 pt-8 text-xs text-white/45">
          © <CopyrightYear /> {site.name}. Tous droits réservés.
        </p>
      </div>
    </footer>
  );
}

const icons: Record<string, React.ReactNode> = {
  Instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </>
  ),
  TikTok: <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.4 2.6 2.2 4.4 5 4.6" strokeLinecap="round" strokeLinejoin="round" />,
  YouTube: (
    <>
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
      <path d="m10 9.2 5 2.8-5 2.8z" fill="currentColor" stroke="none" />
    </>
  ),
  LinkedIn: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M8 10.5V16M8 7.6v.1M11.5 16v-3.2c0-1.4.9-2.3 2.1-2.3s2 .9 2 2.3V16M11.5 10.5V16" strokeLinecap="round" />
    </>
  ),
};

/** Round icon button; links out once the account URL is set in lib/site.ts. */
function SocialLink({ label, href }: { label: string; href: string | null }) {
  const body = (
    <>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
        {icons[label]}
      </svg>
      <span className="text-sm font-semibold">{label}</span>
    </>
  );
  const cls =
    "flex h-11 items-center gap-2 rounded-full bg-ink px-4 text-white transition-[transform,background-color] duration-300";
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${cls} hover:-translate-y-0.5 hover:bg-plum`}>
      {body}
    </a>
  ) : (
    <span className={cls} title="Lien bientôt disponible">
      {body}
    </span>
  );
}
