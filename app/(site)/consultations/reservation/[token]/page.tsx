import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { consultations, formatPrice, routes } from "@/lib/site";
import { consultationPages } from "@/lib/consultation-pages";
import { closing } from "@/lib/univers";
import { SLOT_MINUTES, hhmm } from "@/lib/consultation-slots";
import { paymentLabel } from "@/lib/payment";
import { getPublicBooking, type PublicBookingView } from "@/lib/insights/services/public-booking";
import { AutoRefresh, PaymentForm } from "@/components/consultations/PaymentClient";
import { Button } from "@/components/ui/Button";
import { wrap } from "@/components/univers/ui";

export const metadata: Metadata = {
  title: "Ma réservation",
  // Private link: keep it out of search engines.
  robots: { index: false, follow: false },
};

export default function ReservationPage({ params }: PageProps<"/consultations/reservation/[token]">) {
  return (
    <section className="min-h-svh bg-paper pt-28 pb-20 sm:pt-32">
      <div className={wrap}>
        <Suspense fallback={<div className="h-[40rem] animate-pulse rounded-2xl bg-white" />}>
          <Reservation params={params} />
        </Suspense>
      </div>
    </section>
  );
}

/** Price, title accent and professional of the booked consultation. */
function details(type: string) {
  const item = consultations.find((c) => c.title === type);
  const page = item ? consultationPages[item.slug] : undefined;
  return {
    price: formatPrice(item?.price ?? 0),
    accent: page?.accent ?? type.replace(/^Consultation\s*/i, ""),
    professional: page ? `${page.professional}, ${page.professionalRole.toLowerCase()}` : "Peak Athletic Force",
  };
}

const longDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
};
const endTime = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return hhmm(h * 60 + m + SLOT_MINUTES);
};

async function Reservation({ params }: Pick<PageProps<"/consultations/reservation/[token]">, "params">) {
  const { token } = await params;
  const booking = await getPublicBooking(token);
  if (!booking) notFound();

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
      <Summary booking={booking} />
      <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
        <PaymentPanel booking={booking} token={token} price={details(booking.type).price} />
      </div>
    </div>
  );
}

function Summary({ booking }: { booking: PublicBookingView }) {
  const { price, accent, professional } = details(booking.type);
  return (
    <aside className="rounded-2xl bg-ink p-6 text-white sm:p-8">
      <p className="label text-purple">Ma réservation</p>
      <h1 className="font-condensed mt-4 text-[2.4rem] leading-[0.98] sm:text-5xl">
        Consultation <span className="text-purple">{accent}</span>
      </h1>
      <dl className="mt-8 space-y-4 text-sm">
        {[
          ["Date", <span key="d" className="capitalize">{longDate(booking.date)}</span>],
          ["Horaire", `${booking.time} – ${endTime(booking.time)}`],
          ["Avec", professional],
          ["Lieu", "Fann Hock, Rue 53, Résidence Loulou, Dakar"],
          ["Tarif", price],
        ].map(([label, value]) => (
          <div key={label as string} className="flex gap-4 border-b border-white/10 pb-4">
            <dt className="w-20 shrink-0 text-fog">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-8 text-xs leading-relaxed text-white/55">
        Gardez ce lien : il vous permet de revenir sur cette page pour suivre votre réservation.
      </p>
    </aside>
  );
}

function PaymentPanel({ booking, token, price }: { booking: PublicBookingView; token: string; price: string }) {
  if (booking.cancelled)
    return (
      <Status
        tone="neutral"
        title="Réservation annulée"
        text="Cette consultation a été annulée. Contactez-nous sur WhatsApp pour choisir un nouveau créneau."
      />
    );

  if (booking.paymentStatus === "paid")
    return (
      <Status
        tone="ok"
        title="Paiement réussi"
        text={`Merci ${booking.firstName} ! Votre paiement de ${price} a bien été reçu. Votre consultation du ${longDate(booking.date)} à ${booking.time} est confirmée.`}
      />
    );

  if (booking.paymentStatus === "submitted")
    return (
      <>
        <AutoRefresh />
        <Status
          tone="wait"
          title="Paiement en cours de vérification"
          text={`Nous avons bien reçu votre référence ${paymentLabel(booking.paymentMethod)} (${booking.paymentReference}). Dès que le paiement est vérifié, cette page affiche « Paiement réussi ». Elle se met à jour toute seule.`}
        />
        <details className="mt-8 border-t border-line pt-6">
          <summary className="cursor-pointer text-sm font-semibold text-purple-deep">Corriger la référence envoyée</summary>
          <div className="mt-6">
            <PaymentForm
              token={token}
              price={price}
              initialMethod={booking.paymentMethod}
              initialReference={booking.paymentReference}
            />
          </div>
        </details>
      </>
    );

  return (
    <>
      <p className="label text-purple-deep">Étape suivante</p>
      <h2 className="mt-3 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
        Votre créneau est réservé, {booking.firstName}. Il reste à payer.
      </h2>
      <p className="mt-3 text-base leading-relaxed text-steel">
        Envoyez {price} par Wave ou Orange Money, puis saisissez la référence de la transaction ci-dessous.
      </p>
      <div className="mt-8">
        <PaymentForm token={token} price={price} initialMethod={booking.paymentMethod} />
      </div>
    </>
  );
}

function Status({ tone, title, text }: { tone: "ok" | "wait" | "neutral"; title: string; text: string }) {
  const badge =
    tone === "ok" ? "bg-emerald-500 text-white" : tone === "wait" ? "bg-violet-soft text-purple-deep" : "bg-mist text-steel";
  return (
    <div role="status">
      <span className={`grid h-14 w-14 place-items-center rounded-full ${badge}`} aria-hidden="true">
        {tone === "ok" ? (
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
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
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button href={closing.whatsapp} variant="dark">
          Nous écrire sur WhatsApp
        </Button>
        <Button href={routes.home} variant="outline-dark">
          Retour au site
        </Button>
      </div>
    </div>
  );
}
