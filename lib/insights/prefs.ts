/**
 * Dashboard display preferences (theme, collapsed sidebar, language), kept in cookies
 * so the server renders the right look from the first byte: no flash, and
 * no inline script (which React would not run after a client navigation).
 */

import { isLocale, type Locale } from "./i18n/translate";

export const THEME_COOKIE = "paf-insights-theme";
export const SIDEBAR_COOKIE = "paf-insights-sidebar";
export const LOCALE_COOKIE = "paf-insights-langue";

export const THEME_IDS = ["purple", "charcoal", "midnight", "light"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const isThemeId = (v: unknown): v is ThemeId => THEME_IDS.includes(v as ThemeId);

export type InsightsPrefs = { theme: ThemeId; collapsed: boolean; locale: Locale };

export function readPrefs(get: (name: string) => string | undefined): InsightsPrefs {
  const theme = get(THEME_COOKIE);
  const locale = get(LOCALE_COOKIE);
  return {
    theme: isThemeId(theme) ? theme : "purple",
    collapsed: get(SIDEBAR_COOKIE) === "collapsed",
    locale: isLocale(locale) ? locale : "fr",
  };
}

/** Browser only: remembers a preference for a year. */
export function savePref(name: typeof THEME_COOKIE | typeof SIDEBAR_COOKIE | typeof LOCALE_COOKIE, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
}

/** Browser only: the dashboard element that carries the theme attributes. */
export const insightsRoot = () => document.querySelector<HTMLElement>("[data-insights-root]");
