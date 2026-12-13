"use client";

/**
 * Shop cart, kept in localStorage so it survives navigation and reloads.
 * Only ids, sizes and quantities are stored: names and prices always come
 * from the catalogue in lib/site.ts.
 */

import { useSyncExternalStore } from "react";
import { formatPrice, shopCategories, shopWhatsApp, type ShopProduct } from "@/lib/site";

export type CartEntry = { id: string; size: string | null; qty: number };
export type CartLine = CartEntry & { product: ShopProduct; total: number };

const KEY = "paf-cart";
const MAX_QTY = 20;
const EMPTY: CartEntry[] = [];

const catalogue = new Map(shopCategories.flatMap((c) => c.products).map((p) => [p.id, p]));

/* ---------------- store ---------------- */

let cache: CartEntry[] | null = null;
const listeners = new Set<() => void>();

function parse(raw: string | null): CartEntry[] {
  if (!raw) return EMPTY;
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return EMPTY;
    return data.filter(
      (e): e is CartEntry =>
        typeof e?.id === "string" &&
        catalogue.has(e.id) &&
        (e.size === null || typeof e.size === "string") &&
        Number.isInteger(e.qty) &&
        e.qty > 0 &&
        e.qty <= MAX_QTY,
    );
  } catch {
    return EMPTY;
  }
}

function read(): CartEntry[] {
  if (cache === null) {
    try {
      cache = parse(window.localStorage.getItem(KEY));
    } catch {
      cache = EMPTY;
    }
  }
  return cache;
}

function write(next: CartEntry[]) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode or full storage: the cart still works for this page */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // keep several open tabs in sync
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const sameLine = (a: CartEntry, id: string, size: string | null) => a.id === id && a.size === size;

export const cart = {
  add(id: string, size: string | null) {
    const items = read();
    const found = items.find((e) => sameLine(e, id, size));
    write(
      found
        ? items.map((e) => (e === found ? { ...e, qty: Math.min(e.qty + 1, MAX_QTY) } : e))
        : [...items, { id, size, qty: 1 }],
    );
  },
  setQty(id: string, size: string | null, qty: number) {
    write(
      qty <= 0
        ? read().filter((e) => !sameLine(e, id, size))
        : read().map((e) => (sameLine(e, id, size) ? { ...e, qty: Math.min(qty, MAX_QTY) } : e)),
    );
  },
  clear() {
    write(EMPTY);
  },
};

/** Cart lines with their product and line total, plus count and grand total. */
export function useCart() {
  const entries = useSyncExternalStore(subscribe, read, () => EMPTY);
  const lines: CartLine[] = entries.map((e) => {
    const product = catalogue.get(e.id)!;
    return { ...e, product, total: product.price * e.qty };
  });
  return {
    lines,
    count: lines.reduce((n, l) => n + l.qty, 0),
    total: lines.reduce((n, l) => n + l.total, 0),
  };
}

/* ---------------- drawer open state ---------------- */

let drawerOpen = false;
const drawerListeners = new Set<() => void>();

export const cartDrawer = {
  open() {
    drawerOpen = true;
    drawerListeners.forEach((l) => l());
  },
  close() {
    drawerOpen = false;
    drawerListeners.forEach((l) => l());
  },
};

export function useCartDrawer() {
  return useSyncExternalStore(
    (l) => {
      drawerListeners.add(l);
      return () => drawerListeners.delete(l);
    },
    () => drawerOpen,
    () => false,
  );
}

/* ---------------- WhatsApp order ---------------- */

export type OrderDetails = { name: string; address: string; note: string };

/** Link that opens WhatsApp with the whole order written out. */
export function whatsAppOrderLink(lines: CartLine[], total: number, details: OrderDetails) {
  const items = lines.map(
    (l) =>
      `• ${l.qty} × ${l.product.name}${l.size ? ` (taille ${l.size})` : ""} : ${formatPrice(l.total)}`,
  );
  const contact = [`Nom : ${details.name.trim()}`];
  if (details.address.trim()) contact.push(`Livraison : ${details.address.trim()}`);
  if (details.note.trim()) contact.push(`Remarque : ${details.note.trim()}`);

  const text = [
    "Bonjour Peak Athletic Force, je souhaite passer cette commande :",
    items.join("\n"),
    `Total : ${formatPrice(total)}`,
    contact.join("\n"),
  ].join("\n\n");
  return `https://wa.me/${shopWhatsApp}?text=${encodeURIComponent(text)}`;
}
