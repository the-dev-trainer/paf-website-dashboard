/**
 * Dashboard languages. The interface is written in French; English and Spanish
 * come from `messages.ts`, keyed by the French text. A key may hold
 * placeholders ("Séance du {0}"), so whole sentences built on the server
 * (toasts, activity, notifications) are translated too. Text without a
 * translation stays in French.
 */

export const LOCALES = ["fr", "en", "es"] as const;
export type Locale = (typeof LOCALES)[number];
export const isLocale = (v: unknown): v is Locale => LOCALES.includes(v as Locale);

/** French text → translated text. Null for French. */
export type Messages = Record<string, string> | null;
export type Translate = (text: string) => string;

const MONTHS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const MONTHS_FR_SHORT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const DAYS_FR = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const NAMES = {
  en: {
    months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  },
  es: {
    months: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
    days: ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"],
  },
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const DATE = new RegExp(
  `(?:(${DAYS_FR.join("|")}) )?\\b(\\d{1,2})(?:er)? (${[...MONTHS_FR, ...MONTHS_FR_SHORT].map(escape).join("|")})(?![\\p{L}])(?: (\\d{4}))?`,
  "giu",
);

const MONTH_YEAR = new RegExp(`^(${MONTHS_FR_SHORT.map(escape).join("|")}) (\\d{4})$`, "i");

/** "jeudi 17 décembre 2026", "17 déc. 2026", "17 déc." or, alone, "déc. 2026" in the other language. */
function localizeDates(text: string, locale: "en" | "es"): string {
  const alone = MONTH_YEAR.exec(text.trim());
  if (alone) return `${NAMES[locale].months[MONTHS_FR_SHORT.indexOf(alone[1].toLowerCase())].slice(0, 3)} ${alone[2]}`;
  return text.replace(DATE, (_, day: string | undefined, d: string, month: string, year: string | undefined) => {
    const m = month.toLowerCase();
    const long = !!day || (MONTHS_FR.includes(m) && !MONTHS_FR_SHORT.includes(m));
    const i = MONTHS_FR.includes(m) ? MONTHS_FR.indexOf(m) : MONTHS_FR_SHORT.indexOf(m);
    const name = NAMES[locale].months[i];
    const weekday = day ? `${NAMES[locale].days[DAYS_FR.indexOf(day.toLowerCase())]} ` : "";
    const of = locale === "es" && long ? " de " : " ";
    return `${weekday}${d}${of}${long ? name : name.slice(0, 3)}${year ? `${of}${year}` : ""}`;
  });
}

const PLACEHOLDER = /\{\d\}/g;

export function createTranslator(locale: Locale, messages: Messages): Translate {
  if (locale === "fr" || !messages) return (text) => text;

  const patterns = Object.entries(messages)
    .filter(([fr]) => /\{\d\}/.test(fr))
    .map(([fr, out]) => ({
      // The most specific sentence wins.
      weight: fr.replace(PLACEHOLDER, "").length,
      order: [...fr.matchAll(PLACEHOLDER)].map((m) => m[0]),
      re: new RegExp(`^${fr.split(PLACEHOLDER).map(escape).join("([\\s\\S]+?)")}$`),
      joined: fr.includes(" · "),
      out,
    }))
    .sort((a, b) => b.weight - a.weight);

  const translate = (text: string, depth = 0): string => {
    const key = text.replace(/\s+/g, " ").trim();
    if (!/\p{L}/u.test(key)) return text;
    const around = (s: string) => (/^\s/.test(text) ? " " : "") + s + (/\s$/.test(text) ? " " : "");
    if (Object.hasOwn(messages, key)) return around(messages[key]);
    // The end of a line: "· réf. 123".
    if (key.startsWith("· ")) return around(`· ${translate(key.slice(2), depth)}`);
    const joined = key.includes(" · ");
    if (depth < 3)
      for (const p of patterns) {
        // "A · B" is two texts, unless the sentence itself is written that way.
        if (joined && !p.joined) continue;
        const m = p.re.exec(key);
        if (m) return around(p.out.replace(PLACEHOLDER, (slot) => translate(m[p.order.indexOf(slot) + 1], depth + 1)));
      }
    // "A · B": each part on its own.
    if (joined) return around(key.split(" · ").map((part) => translate(part, depth)).join(" · "));
    return localizeDates(text, locale);
  };
  return (text) => translate(text);
}
