"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { cart, cartDrawer, useCart, useCartDrawer, whatsAppOrderLink } from "@/lib/cart";
import { formatPrice, routes } from "@/lib/site";

/** Slide-in cart panel; the order is sent to the shop on WhatsApp. */
export function CartDrawer() {
  const open = useCartDrawer();
  const { lines, count, total } = useCart();
  const ref = useRef<HTMLDialogElement>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const close = () => {
    cartDrawer.close();
    setSent(false);
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const url = whatsAppOrderLink(lines, total, {
      name: String(form.get("name") ?? ""),
      address: String(form.get("address") ?? ""),
      note: String(form.get("note") ?? ""),
    });
    window.open(url, "_blank", "noopener,noreferrer");
    setSent(true);
  };

  return (
    <dialog
      ref={ref}
      onClose={close}
      onClick={(e) => e.target === ref.current && close()}
      aria-labelledby="cart-title"
      className="cart-drawer fixed inset-y-0 right-0 left-auto m-0 h-dvh border-0 max-h-none w-full max-w-md bg-paper p-0 text-ink backdrop:bg-ink/60 backdrop:backdrop-blur-sm"
    >
      {open && (
        <div className="flex h-full flex-col">
          <header className="flex items-center justify-between border-b border-line px-6 py-5">
            <h2 id="cart-title" className="text-xl font-bold tracking-tight">
              Votre panier {count > 0 && <span className="text-steel">({count})</span>}
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label="Fermer le panier"
              className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-mist"
            >
              <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="m3 3 10 10M13 3 3 13" strokeLinecap="round" />
              </svg>
            </button>
          </header>

          {sent ? (
            <div className="flex flex-1 flex-col justify-center px-6 py-10">
              <p className="label text-purple-deep">Presque terminé</p>
              <h3 className="mt-3 text-2xl font-bold tracking-tight">Envoyez le message dans WhatsApp.</h3>
              <p className="mt-3 text-sm leading-relaxed text-steel">
                Votre commande est déjà écrite dans WhatsApp. Appuyez sur « envoyer » pour nous la transmettre ;
                nous vous répondons pour confirmer la livraison et le paiement.
              </p>
              <div className="mt-8 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => {
                    cart.clear();
                    close();
                  }}
                  className="inline-flex h-12 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-violet"
                >
                  C’est envoyé, vider le panier
                </button>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="inline-flex h-12 items-center justify-center rounded-full border border-ink/25 px-6 text-sm font-semibold transition-colors hover:border-ink"
                >
                  Revenir au panier
                </button>
              </div>
            </div>
          ) : lines.length === 0 ? (
            <div className="flex flex-1 flex-col items-start justify-center px-6 py-10">
              <h3 className="text-2xl font-bold tracking-tight">Votre panier est vide.</h3>
              <p className="mt-3 text-sm leading-relaxed text-steel">
                Choisissez un t-shirt et sa taille, puis ajoutez-le au panier.
              </p>
              <Link
                href={routes.shopCategory("t-shirts")}
                onClick={close}
                className="mt-8 inline-flex h-12 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-violet"
              >
                Voir les t-shirts
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6">
                <ul className="divide-y divide-line">
                  {lines.map((l) => (
                    <li key={`${l.id}:${l.size}`} className="flex gap-4 py-5">
                      <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-lg border border-line bg-white">
                        {l.product.image.src && (
                          <Image src={l.product.image.src} alt="" fill sizes="96px" className="object-cover" />
                        )}
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold">{l.product.name}</p>
                            {l.size && <p className="mt-0.5 text-sm text-steel">Taille {l.size}</p>}
                          </div>
                          <p className="text-sm font-bold whitespace-nowrap">{formatPrice(l.total)}</p>
                        </div>
                        <div className="mt-auto flex items-center justify-between pt-3">
                          <QtyStepper
                            label={`${l.product.name}${l.size ? `, taille ${l.size}` : ""}`}
                            qty={l.qty}
                            onChange={(q) => cart.setQty(l.id, l.size, q)}
                          />
                          <button
                            type="button"
                            onClick={() => cart.setQty(l.id, l.size, 0)}
                            className="text-xs font-semibold text-steel underline-offset-4 hover:text-ink hover:underline"
                          >
                            Retirer
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>

                <fieldset className="border-t border-line py-6">
                  <legend className="sr-only">Vos coordonnées</legend>
                  <Field name="name" label="Votre nom" required autoComplete="name" />
                  <Field
                    name="address"
                    label="Adresse ou quartier de livraison"
                    hint="Facultatif"
                    autoComplete="street-address"
                  />
                  <Field name="note" label="Remarque" hint="Facultatif" multiline />
                </fieldset>
              </div>

              <footer className="border-t border-line bg-white px-6 pt-5 pb-6">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-steel">Total</span>
                  <span className="text-xl font-bold">{formatPrice(total)}</span>
                </div>
                <button
                  type="submit"
                  className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-full bg-[#1fa855] px-6 text-[0.95rem] font-semibold text-white transition-colors hover:bg-[#178a45]"
                >
                  <WhatsAppIcon />
                  Commander sur WhatsApp
                </button>
                <p className="mt-3 text-center text-xs leading-relaxed text-steel">
                  Le récapitulatif s’ouvre dans WhatsApp, prêt à nous être envoyé.
                </p>
              </footer>
            </form>
          )}
        </div>
      )}
    </dialog>
  );
}

function QtyStepper({ label, qty, onChange }: { label: string; qty: number; onChange: (q: number) => void }) {
  const btn =
    "flex h-8 w-8 items-center justify-center rounded-full text-base leading-none transition-colors hover:bg-mist disabled:opacity-40";
  return (
    <div className="flex items-center gap-1 rounded-full border border-line bg-white p-0.5">
      <button type="button" className={btn} onClick={() => onChange(qty - 1)} aria-label={`Retirer un ${label}`}>
        −
      </button>
      <span className="w-6 text-center text-sm font-semibold tabular-nums" aria-label={`Quantité : ${qty}`}>
        {qty}
      </span>
      <button
        type="button"
        className={btn}
        onClick={() => onChange(qty + 1)}
        disabled={qty >= 20}
        aria-label={`Ajouter un ${label}`}
      >
        +
      </button>
    </div>
  );
}

function Field({
  name,
  label,
  hint,
  required = false,
  multiline = false,
  autoComplete,
}: {
  name: string;
  label: string;
  hint?: string;
  required?: boolean;
  multiline?: boolean;
  autoComplete?: string;
}) {
  const cls =
    "mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-3 text-[0.95rem] text-ink outline-none transition-colors placeholder:text-steel/60 focus:border-violet";
  return (
    <label className="mt-4 block first-of-type:mt-0">
      <span className="flex items-baseline justify-between text-sm font-semibold">
        {label}
        {hint && <span className="text-xs font-normal text-steel">{hint}</span>}
      </span>
      {multiline ? (
        <textarea name={name} rows={2} maxLength={300} className={`${cls} resize-none`} />
      ) : (
        <input name={name} required={required} maxLength={120} autoComplete={autoComplete} className={cls} />
      )}
    </label>
  );
}

function WhatsAppIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}
