import { z } from "zod";

/**
 * Zod schemas for what reaches the server from a browser: Server Action
 * arguments and public forms. TypeScript types vanish at runtime, so anything
 * a visitor sends (an id, a status, an object) is checked here before use.
 * Business rules (who may do what, prices, capacities) stay in the services.
 */

export const INVALID = "Données invalides. Rechargez la page et réessayez.";

/** Database ids are UUIDs. */
export const zId = z.uuid();
/** URL slugs of programmes and e-books. */
export const zSlug = z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
/** Online booking link token (24 random bytes, base64url). */
export const zToken = z.string().regex(/^[A-Za-z0-9_-]{20,64}$/);
/** Wave / Orange Money transaction reference. */
export const zReference = z.string().trim().regex(/^[A-Za-z0-9 ._:/-]{4,60}$/);
/** Amount in FCFA. */
export const zAmount = z.number().int().min(0).max(100_000_000);

/** Signal of an open page: see lib/insights/services/presence.ts. */
export const beatSchema = z.object({ active: z.boolean(), path: z.string().max(200) });

/** True if `value` matches: guards the arguments of a Server Action. */
export const isValid = (schema: z.ZodType, value: unknown) => schema.safeParse(value).success;

/** The parsed value (unknown keys stripped), or null. */
export function parsed<T>(schema: z.ZodType<T>, value: unknown): T | null {
  const r = schema.safeParse(value);
  return r.success ? r.data : null;
}

/** First message per field, for forms that show errors next to each field. */
export function fieldErrors<K extends string>(error: z.ZodError): Partial<Record<K, string>> {
  const out: Partial<Record<K, string>> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "") as K;
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

/** FormData to a plain object of strings (files and repeated keys ignored). */
export const formValues = (fd: FormData) =>
  Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;

/* ------------------------------------------------------------------ */
/* Shared fields                                                       */
/* ------------------------------------------------------------------ */

const text = (max: number) => z.string().default("").transform((s) => s.trim().slice(0, max));
const required = (max: number, message: string) => text(max).pipe(z.string().min(1, message));

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const email = (message: string) =>
  text(120)
    .transform((s) => s.toLowerCase())
    .pipe(z.string().regex(EMAIL, message));

const phone = text(30).refine((v) => {
  const digits = v.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15 && /^[+\d\s().-]+$/.test(v);
}, "Indiquez un numéro de téléphone valide.");

const newPassword = z
  .string()
  .default("")
  .pipe(z.string().min(8, "Au moins 8 caractères.").max(72, "72 caractères maximum."));

/* ------------------------------------------------------------------ */
/* Forms                                                               */
/* ------------------------------------------------------------------ */

/** Coach, client and member sign-in forms. */
export const loginSchema = z.object({
  email: email("Saisissez une adresse e-mail valide."),
  password: z.string().default("").pipe(z.string().min(1, "Saisissez votre mot de passe.").max(200)),
});

/** Online account (programmes and e-books). */
export const signUpSchema = z.object({
  firstName: required(60, "Indiquez votre prénom."),
  lastName: required(60, "Indiquez votre nom."),
  phone,
  email: email("Indiquez une adresse e-mail valide."),
  password: newPassword,
});

/** Collaborator account: the commitment is checked here too, not only in the browser. */
export const collaboratorSchema = signUpSchema.extend({
  commitment: z.literal("on", "Cochez la case pour vous engager."),
});

/** Online registration to a pack. The price is never read from the form. */
export const registrationSchema = z.object({
  plan: z.enum(["standard", "gold", "premium"], "Choisissez un pack."),
  firstName: required(60, "Indiquez votre prénom."),
  lastName: required(60, "Indiquez votre nom."),
  phone,
  email: email("Indiquez une adresse e-mail valide."),
  birthDate: z.iso.date("Indiquez votre date de naissance.").refine((v) => {
    const year = new Date().getUTCFullYear() - Number(v.slice(0, 4));
    return year >= 5 && year <= 110;
  }, "Indiquez une date de naissance valide."),
  goals: text(600),
  code: text(20).transform((s) => s.toUpperCase()).refine((v) => !v || /^[A-Z0-9-]{4,20}$/.test(v), "Ce code n’est pas valide."),
});

/** Date and time of a consultation slot. */
export const slotSchema = z.object({
  date: z.iso.date("Choisissez une date et un horaire."),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choisissez une date et un horaire."),
});

/** Online consultation booking. */
export const bookingSchema = z.object({
  firstName: required(60, "Indiquez votre prénom."),
  lastName: required(60, "Indiquez votre nom."),
  phone,
  // Optional: checked only when given.
  email: text(120)
    .transform((s) => s.toLowerCase())
    .refine((v) => !v || EMAIL.test(v), "Cette adresse e-mail n’est pas valide."),
  reason: text(600),
  paymentMethod: z.enum(["wave", "orange_money"], "Choisissez Wave ou Orange Money."),
  date: z.iso.date("Choisissez une date et un horaire."),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choisissez une date et un horaire."),
});

/** Newsletter. */
export const newsletterSchema = z.object({ email: email("Cette adresse e-mail ne semble pas valide.") });
