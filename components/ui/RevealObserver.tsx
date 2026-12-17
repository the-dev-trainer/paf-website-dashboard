"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const EASE_OUT_SOFT = "cubic-bezier(0.22, 1, 0.36, 1)"; // --ease-out-soft
const revealed = new WeakSet<Element>();

/**
 * Fades the element in. An animation, not a class: React may still have to
 * hydrate this part of the page, and reports any attribute changed before.
 */
function reveal(el: Element) {
  revealed.add(el);
  // The stylesheet already shows everything when motion is reduced.
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const timing = { duration: 800, delay: parseFloat(getComputedStyle(el).getPropertyValue("--reveal-delay")) || 0, easing: EASE_OUT_SOFT };
  el.animate({ opacity: [0, 1] }, { ...timing, fill: "forwards" });
  // Not kept at the end, so the element's own hover movement still works.
  el.animate({ transform: ["translate3d(0, 14px, 0)", "none"] }, { ...timing, fill: "backwards" });
}

/**
 * Reveals every `[data-reveal]` element as it enters the viewport. Mounted
 * once in the site layout; server components only need the `data-reveal`
 * attribute (and optionally `--reveal-delay`).
 */
export function RevealObserver() {
  const pathname = usePathname();

  useEffect(() => {
    const elements = [...document.querySelectorAll("[data-reveal]")].filter((el) => !revealed.has(el));
    if (!("IntersectionObserver" in window)) {
      elements.forEach(reveal);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            io.unobserve(entry.target);
            reveal(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    elements.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);

  return null;
}
