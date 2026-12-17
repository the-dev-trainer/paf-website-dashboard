"use client";

import { Children, createContext, useContext, useEffect, useMemo } from "react";
import { createTranslator, type Locale, type Messages, type Translate } from "@/lib/insights/i18n/translate";

type I18n = { locale: Locale; tr: Translate };

/** French outside the coach dashboard: the client space shares these components. */
const I18nContext = createContext<I18n>({ locale: "fr", tr: (text) => text });

export function I18nProvider({ locale, messages, children }: { locale: Locale; messages: Messages; children: React.ReactNode }) {
  const value = useMemo(() => ({ locale, tr: createTranslator(locale, messages) }), [locale, messages]);
  useTabTitle(value);
  return <I18nContext value={value}>{children}</I18nContext>;
}

/** Page titles are set in French by the pages: translates the browser tab. */
function useTabTitle({ locale, tr }: I18n) {
  useEffect(() => {
    if (locale === "fr") return;
    let french = document.title;
    let shown = "";
    const apply = () => {
      if (document.title === shown) return;
      french = document.title;
      shown = tr(french);
      if (shown !== french) document.title = shown;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      if (document.title === shown) document.title = french;
    };
  }, [locale, tr]);
}

/** For attributes and messages: `tr("Fermer")`. */
export const useTr = () => useContext(I18nContext).tr;
export const useLocale = () => useContext(I18nContext).locale;

const isText = (n: React.ReactNode) => n === null || n === undefined || typeof n === "string" || typeof n === "number" || typeof n === "boolean";

/**
 * Text in the coach's language: `<T>Séance du {date}</T>`. Works in server and
 * client components. The pieces are joined first, so a sentence is translated
 * as a whole; elements inside are left alone.
 */
export function T({ children }: { children: React.ReactNode }) {
  const tr = useTr();
  const parts = Array.isArray(children) ? (children as React.ReactNode[]).flat() : [children];
  if (parts.every(isText)) return tr(parts.filter((p) => typeof p === "string" || typeof p === "number").join(""));
  return Children.map(children, (c) => (typeof c === "string" ? tr(c) : c));
}

/** An element with a translated label (for screen readers) or tooltip, usable in server components. */
export function Labelled({
  as: Tag,
  label,
  title,
  ...rest
}: { as: "nav" | "section" | "div" | "span"; label?: string; title?: string } & React.HTMLAttributes<HTMLElement>) {
  const tr = useTr();
  return <Tag aria-label={label && tr(label)} title={title && tr(title)} {...rest} />;
}
