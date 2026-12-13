"use client";

import { useEffect, useId, useState } from "react";
import { cart, cartDrawer } from "@/lib/cart";

/** Size picker + "add to cart" button for one product card. */
export function AddToCart({ id, name, sizes }: { id: string; name: string; sizes?: string[] }) {
  const [size, setSize] = useState<string | null>(null);
  const [missingSize, setMissingSize] = useState(false);
  const [added, setAdded] = useState(false);
  const hintId = useId();
  const needsSize = !!sizes?.length;

  useEffect(() => {
    if (!added) return;
    const t = window.setTimeout(() => setAdded(false), 2200);
    return () => window.clearTimeout(t);
  }, [added]);

  const add = () => {
    if (needsSize && !size) {
      setMissingSize(true);
      return;
    }
    cart.add(id, size);
    setAdded(true);
  };

  return (
    <div className="border-t border-line px-5 pt-4 pb-5">
      {needsSize && (
        <fieldset aria-describedby={missingSize ? hintId : undefined}>
          <legend className="text-xs font-semibold tracking-wide text-steel uppercase">Taille</legend>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {sizes!.map((s) => {
              const checked = size === s;
              return (
                <label
                  key={s}
                  className={`relative flex h-9 min-w-11 cursor-pointer items-center justify-center rounded-full border px-3 text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-violet ${
                    checked ? "border-ink bg-ink text-white" : "border-line text-ink hover:border-ink/40"
                  }`}
                >
                  <input
                    type="radio"
                    name={`size-${id}`}
                    value={s}
                    checked={checked}
                    onChange={() => {
                      setSize(s);
                      setMissingSize(false);
                    }}
                    className="sr-only"
                  />
                  {s}
                </label>
              );
            })}
          </div>
          {missingSize && (
            <p id={hintId} role="alert" className="mt-2 text-sm font-medium text-violet">
              Choisissez une taille.
            </p>
          )}
        </fieldset>
      )}

      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={add}
          aria-label={`Ajouter ${name} au panier`}
          className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors duration-300 hover:bg-violet"
        >
          {added ? "Ajouté au panier ✓" : "Ajouter au panier"}
        </button>
        {added && (
          <button
            type="button"
            onClick={cartDrawer.open}
            className="text-sm font-semibold text-violet underline-offset-4 hover:underline"
          >
            Voir le panier
          </button>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {added ? `${name}${size ? `, taille ${size},` : ""} ajouté au panier.` : ""}
      </p>
    </div>
  );
}
