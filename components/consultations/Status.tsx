import { Button } from "@/components/ui/Button";
import { routes } from "@/lib/site";
import { closing } from "@/lib/univers";

/** Big status of a private page: paid, waiting, to fix, cancelled. */
export function Status({
  tone,
  title,
  text,
  actions = true,
}: {
  tone: "ok" | "wait" | "neutral" | "alert";
  title: string;
  text: string;
  /** WhatsApp and "back to the site" buttons; off when a form follows. */
  actions?: boolean;
}) {
  const badge =
    tone === "ok"
      ? "bg-emerald-500 text-white"
      : tone === "wait"
        ? "bg-violet-soft text-purple-deep"
        : tone === "alert"
          ? "bg-amber-100 text-amber-700"
          : "bg-mist text-steel";
  return (
    <div role="status">
      <span className={`grid h-14 w-14 place-items-center rounded-full ${badge}`} aria-hidden="true">
        {tone === "ok" ? (
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : tone === "alert" ? (
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="M12 7v6M12 17h.01" strokeLinecap="round" />
          </svg>
        ) : tone === "wait" ? (
          <svg viewBox="0 0 24 24" className="h-7 w-7 animate-spin [animation-duration:2.5s]" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M12 3a9 9 0 1 0 9 9" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
          </svg>
        )}
      </span>
      <h2 className="mt-6 text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h2>
      <p className="mt-3 max-w-xl text-base leading-relaxed text-steel">{text}</p>
      {actions && (
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button href={closing.whatsapp} variant="dark">
            Nous écrire sur WhatsApp
          </Button>
          <Button href={routes.home} variant="outline-dark">
            Retour au site
          </Button>
        </div>
      )}
    </div>
  );
}
