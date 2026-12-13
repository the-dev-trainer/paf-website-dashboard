"use client";

import { cartDrawer, useCart } from "@/lib/cart";

/** Navbar cart icon with item count; opens the cart drawer. */
export function CartButton({ className = "", onOpen }: { className?: string; onOpen?: () => void }) {
  const { count } = useCart();
  return (
    <button
      type="button"
      onClick={() => {
        onOpen?.();
        cartDrawer.open();
      }}
      aria-label={count > 0 ? `Panier, ${count} article${count > 1 ? "s" : ""}` : "Panier, vide"}
      className={`relative flex h-10 w-10 items-center justify-center rounded-full text-white/80 transition-colors duration-300 hover:bg-white/8 hover:text-white ${className}`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9L5 8Z" strokeLinejoin="round" />
        <path d="M9 10V7a3 3 0 0 1 6 0v3" strokeLinecap="round" />
      </svg>
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-purple px-1 text-[0.65rem] font-bold text-ink tabular-nums"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </button>
  );
}
