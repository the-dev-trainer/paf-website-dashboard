import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { payRegistrationAction } from "@/app/(site)/inscription/actions";
import { AutoRefresh, PaymentForm } from "@/components/consultations/PaymentClient";
import { Status } from "@/components/consultations/Status";
import { SlotForm } from "@/components/inscription/SlotForm";
import { wrap } from "@/components/univers/ui";
import { dakarNow } from "@/lib/consultation-slots";
import { getRegistration, type RegistrationView } from "@/lib/finance/service";
import { formatDateLong } from "@/lib/insights/domain/dates";
import { takenConsultationSlots } from "@/lib/insights/services/public-booking";
import { planInfo } from "@/lib/packs";
import { paymentLabel } from "@/lib/payment";
import { formatPrice } from "@/lib/site";

export const metadata: Metadata = {
  title: "Mon inscription",
  // Private link: keep it out of search engines.
  robots: { index: false, follow: false },
};

// Private, per-request page.
export const instant = false;

export default function RegistrationStatusPage({ params }: PageProps<"/inscription/[token]">) {
  return (
    <section className="min-h-svh bg-paper pt-28 pb-20 sm:pt-32">
      <div className={wrap}>
        <Suspense fallback={<div className="h-[40rem] animate-pulse rounded-2xl bg-white" />}>
          <Registration params={params} />
        </Suspense>
      </div>
    </section>
  );
}

const STEPS = ["Inscription", "Paiement", "Vérification", "Rendez-vous", "Confirmation"];
const REACHED: Record<RegistrationView["step"], number> = { quote: 1, pay: 1, review: 2, book: 3, approval: 4, confirmed: 5, completed: 5, cancelled: 0 };

const longDate = (iso: string) => formatDateLong(new Date(`${iso}T12:00:00Z`));

async function Registration({ params }: Pick<PageProps<"/inscription/[token]">, "params">) {
  const { token } = await params;
  const r = await getRegistration(token);
  if (!r) notFound();
  const plan = planInfo(r.plan);
  const reached = REACHED[r.step];

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:items-start">
      <aside className="rounded-2xl bg-ink p-6 text-white sm:p-8">
        <p className="label text-purple">Mon inscription</p>
        <h1 className="font-condensed mt-4 text-[2.4rem] leading-[0.98] sm:text-5xl">
          Pack <span className="text-purple">{plan.name}</span>
        </h1>
        <dl className="mt-8 space-y-4 text-sm">
          {r.listPrice !== null && r.discount > 0 && (
            <>
              <Line label="Tarif" value={formatPrice(r.listPrice)} />
              <Line label="Remise" value={`– ${formatPrice(r.discount)} (code de parrainage)`} />
            </>
          )}
          <Line label="À payer" value={r.amount === null ? "Tarif en préparation" : formatPrice(r.amount)} />
          <Line label="Séances" value="12 séances personnelles" />
          {r.appointment && <Line label="Rendez-vous" value={`${longDate(r.appointment.date)} à ${r.appointment.time}`} />}
        </dl>
        {r.step !== "cancelled" && (
          <ol className="mt-8 space-y-3 text-sm">
            {STEPS.map((s, i) => (
              <li key={s} aria-current={i === reached ? "step" : undefined} className={`flex items-center gap-3 ${i <= reached ? "text-white" : "text-white/45"}`}>
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                    i < reached ? "bg-purple text-ink" : i === reached ? "border border-purple text-purple" : "border border-white/25"
                  }`}
                >
                  {i < reached ? "✓" : i + 1}
                </span>
                {s}
              </li>
            ))}
          </ol>
        )}
        <p className="mt-8 text-xs leading-relaxed text-white/55">
          Gardez ce lien : il vous permet de revenir sur cette page pour suivre votre inscription.
        </p>
      </aside>
      <div className={r.step === "book" ? "" : "rounded-2xl border border-line bg-white p-6 sm:p-8"}>
        <Step r={r} token={token} />
      </div>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-4 border-b border-white/10 pb-4">
      <dt className="w-24 shrink-0 text-fog">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

async function Step({ r, token }: { r: RegistrationView; token: string }) {
  const price = formatPrice(r.amount ?? 0);
  const pay = payRegistrationAction;

  switch (r.step) {
    case "cancelled":
      return <Status tone="neutral" title="Inscription annulée" text="Cette inscription a été annulée. Contactez-nous sur WhatsApp si vous souhaitez la reprendre." />;

    case "quote":
      return (
        <>
          <AutoRefresh seconds={60} />
          <Status
            tone="wait"
            title={`Merci ${r.firstName}, votre demande est enregistrée`}
            text="Les cofondateurs évaluent vos besoins (nutrition, repas, livraison) et fixent votre tarif personnalisé, à partir de 300 000 FCFA. Vous recevez un e-mail dès qu’il est prêt, puis vous payez depuis cette page."
          />
        </>
      );

    case "review":
      return (
        <>
          <AutoRefresh />
          <Status
            tone="wait"
            title="Paiement en cours de vérification"
            text={`Nous avons bien reçu votre référence ${paymentLabel(r.method)} (${r.reference}). Dès que le paiement est vérifié, vous choisissez ici la date de votre consultation. Cette page se met à jour toute seule.`}
          />
          <details className="mt-8 border-t border-line pt-6">
            <summary className="cursor-pointer text-sm font-semibold text-purple-deep">Corriger la référence envoyée</summary>
            <div className="mt-6">
              <PaymentForm token={token} price={price} initialMethod={r.method} initialReference={r.reference} action={pay} />
            </div>
          </details>
        </>
      );

    case "pay":
      return r.rejected ? (
        <>
          <Status
            tone="alert"
            title="Paiement non trouvé"
            text={`Nous n’avons pas trouvé de paiement avec la référence ${r.reference}.${r.rejectReason ? ` ${r.rejectReason}` : ""} Vérifiez-la dans votre application, puis renvoyez-la ci-dessous.`}
            actions={false}
          />
          <div className="mt-8 border-t border-line pt-6">
            <PaymentForm token={token} price={price} initialMethod={r.method} action={pay} />
          </div>
        </>
      ) : (
        <>
          <p className="label text-purple-deep">Étape suivante</p>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Il reste à payer, {r.firstName}.</h2>
          <p className="mt-3 text-base leading-relaxed text-steel">
            Envoyez {price} par Wave ou Orange Money, puis saisissez la référence de la transaction ci-dessous. Nous vérifions le paiement avant de
            vous proposer un rendez-vous.
          </p>
          <div className="mt-8">
            <PaymentForm token={token} price={price} initialMethod={r.method} action={pay} />
          </div>
        </>
      );

    case "book":
      return (
        <>
          <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {r.declined ? "Choisissez un autre rendez-vous" : "Paiement reçu, choisissez votre rendez-vous"}
          </h2>
          <p className="mt-3 mb-6 text-base leading-relaxed text-steel">
            {r.declined
              ? "Nous ne pouvons pas vous recevoir au créneau demandé. Proposez-en un autre : nous vous répondons par e-mail."
              : `Merci ${r.firstName}, votre paiement est vérifié. Choisissez la date de votre consultation initiale : nous la confirmons ensuite.`}
          </p>
          <SlotForm token={token} now={dakarNow()} taken={await takenConsultationSlots()} />
        </>
      );

    case "approval":
      return (
        <>
          <AutoRefresh seconds={30} />
          <Status
            tone="wait"
            title="Rendez-vous en attente de confirmation"
            text={`Vous avez demandé le ${longDate(r.appointment!.date)} à ${r.appointment!.time}. Ce rendez-vous n’est pas encore confirmé : vous recevez un e-mail dès que nous l’acceptons.`}
          />
        </>
      );

    case "confirmed":
      return (
        <Status
          tone="ok"
          title="Rendez-vous confirmé"
          text={`À bientôt ${r.firstName} ! Nous vous attendons le ${longDate(r.appointment!.date)} à ${r.appointment!.time}, à Fann Hock, Rue 53, Résidence Loulou, Dakar.`}
        />
      );

    case "completed":
      return <Status tone="ok" title="Bienvenue chez PAF" text="Votre consultation a eu lieu. Votre coach vous accompagne pour la suite." />;
  }
}
