/**
 * Budget: what counts as revenue, expense and profit, and over which period.
 * No server code here: the service reads the rows, the pages show the result.
 *
 * Revenue is verified money only (an admin marked the payment as received).
 * Net profit = verified revenue - recorded expenses.
 */
import type { PackPlan } from "@/lib/packs";

export const METHODS = [
  { id: "wave", label: "Wave" },
  { id: "orange_money", label: "Orange Money" },
  { id: "cash", label: "Espèces" },
  { id: "bank_transfer", label: "Virement bancaire" },
  { id: "card", label: "Carte bancaire" },
  { id: "other", label: "Autre moyen" },
] as const;
export type FinanceMethod = (typeof METHODS)[number]["id"];
export const methodLabel = (m: string | null) => METHODS.find((x) => x.id === m)?.label ?? "–";
export const isMethod = (v: unknown): v is FinanceMethod => METHODS.some((m) => m.id === v);

/** Where revenue comes from. */
export const SOURCES = [
  { id: "new_standard", label: "Nouveaux packs Standard" },
  { id: "new_gold", label: "Nouveaux packs Gold" },
  { id: "new_premium", label: "Nouveaux packs Premium" },
  { id: "new_weekly", label: "Nouveaux packs hebdomadaires" },
  { id: "new_custom", label: "Nouveaux packs à la carte" },
  { id: "renewal", label: "Renouvellements" },
  { id: "online", label: "Programmes en ligne" },
  { id: "ebook", label: "E-books" },
  { id: "consultation", label: "Consultations" },
  { id: "other", label: "Autres services" },
] as const;
export type Source = (typeof SOURCES)[number]["id"];
export const sourceLabel = (s: Source) => SOURCES.find((x) => x.id === s)!.label;

/** paid: received and verified · review: reference to check · due: not paid yet. */
export type TransactionStatus = "paid" | "review" | "due" | "rejected" | "cancelled";
export const TRANSACTION_STATUS: Record<TransactionStatus, { label: string; tone: "ok" | "warn" | "urgent" | "neutral" }> = {
  paid: { label: "Payé", tone: "ok" },
  review: { label: "À vérifier", tone: "warn" },
  due: { label: "À payer", tone: "warn" },
  rejected: { label: "Non reçu", tone: "urgent" },
  cancelled: { label: "Annulé", tone: "neutral" },
};

/** One incoming payment, whichever table it comes from. */
export type Transaction = {
  id: string;
  /** Payments of packs and other services are decided in the budget; the others on their own page. */
  origin: "payments" | "ebook" | "programme" | "consultation";
  /** Day received for a paid one, otherwise the day it was created. */
  date: string;
  client: string;
  clientId: string | null;
  source: Source;
  plan: PackPlan | null;
  label: string;
  listPrice: number;
  discount: number;
  amount: number;
  method: string | null;
  reference: string | null;
  status: TransactionStatus;
  /** Set while the payment belongs to an online registration not finished yet. */
  registrationId: string | null;
};

export type ExpenseCategory = { id: string; name: string; builtIn: boolean; position: number };
export type Expense = {
  id: string;
  label: string;
  categoryId: string;
  category: string;
  amount: number;
  spentOn: string;
  method: FinanceMethod;
  receiptPath: string | null;
  receiptName: string | null;
};

/* ------------------------------------------------------------------ */
/* Periods                                                             */
/* ------------------------------------------------------------------ */

export const PERIODS = [
  { id: "7j", label: "7 derniers jours" },
  { id: "30j", label: "30 derniers jours" },
  { id: "mois", label: "Ce mois-ci" },
  { id: "3mois", label: "3 derniers mois" },
  { id: "6mois", label: "6 derniers mois" },
  { id: "annee", label: "Cette année" },
  { id: "perso", label: "Dates au choix" },
] as const;
export type PeriodId = (typeof PERIODS)[number]["id"];
export type Period = { id: PeriodId; from: string; to: string };

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
export const isDay = (v: unknown): v is string => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = utc(v);
  return !Number.isNaN(d.getTime()) && iso(d) === v;
};
const plusDays = (day: string, n: number) => {
  const d = utc(day);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const monthStart = (day: string, back = 0) => {
  const d = utc(`${day.slice(0, 7)}-01`);
  d.setUTCMonth(d.getUTCMonth() - back);
  return iso(d);
};

/** The chosen period, both days included. "3 derniers mois": this month and the two before. */
export function resolvePeriod(id: unknown, from: unknown, to: unknown, today: string): Period {
  switch (id) {
    case "7j":
      return { id, from: plusDays(today, -6), to: today };
    case "30j":
      return { id, from: plusDays(today, -29), to: today };
    case "3mois":
      return { id, from: monthStart(today, 2), to: today };
    case "annee":
      return { id, from: `${today.slice(0, 4)}-01-01`, to: today };
    case "mois":
      return { id, from: monthStart(today), to: today };
    case "perso":
      if (isDay(from) && isDay(to) && from >= "2000-01-01" && to <= "2100-12-31")
        return from <= to ? { id, from, to } : { id, from: to, to: from };
  }
  return { id: "6mois", from: monthStart(today, 5), to: today };
}

const within = (day: string, p: { from: string; to: string }) => day >= p.from && day <= p.to;

/* ------------------------------------------------------------------ */
/* Figures                                                             */
/* ------------------------------------------------------------------ */

const sum = <T,>(rows: T[], f: (r: T) => number) => rows.reduce((n, r) => n + f(r), 0);

export type Totals = { revenue: number; expenses: number; net: number };

/** Verified revenue, recorded expenses and net profit between two days. */
export function totals(transactions: Transaction[], expenses: Expense[], p: { from: string; to: string }): Totals {
  const revenue = sum(transactions.filter((t) => t.status === "paid" && within(t.date, p)), (t) => t.amount);
  const spent = sum(expenses.filter((e) => within(e.spentOn, p)), (e) => e.amount);
  return { revenue, expenses: spent, net: revenue - spent };
}

export type Point = Totals & {
  /** First day of the bucket. */
  from: string;
  to: string;
  /** "17 déc." for a day, "déc. 2026" for a month. */
  label: string;
};

const DAY_LABEL = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const MONTH_LABEL = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "numeric", timeZone: "UTC" });

/** One point per day up to 31 days, one per month beyond. Empty days and months are kept at zero. */
export function series(transactions: Transaction[], expenses: Expense[], p: Period): Point[] {
  const daily = (utc(p.to).getTime() - utc(p.from).getTime()) / 86_400_000 < 31;
  return daily ? buckets(transactions, expenses, p, "day") : monthly(transactions, expenses, p);
}

/** Month by month; the first and last months only count the days inside the period. */
export const monthly = (transactions: Transaction[], expenses: Expense[], p: { from: string; to: string }) =>
  buckets(transactions, expenses, p, "month");

/** Whole months around a period, at least six, so one month can be compared with the others. */
export function monthsAround(p: { from: string; to: string }) {
  const six = monthStart(p.to, 5);
  const from = monthStart(p.from);
  return { from: from < six ? from : six, to: plusDays(monthStart(p.to, -1), -1) };
}

function buckets(transactions: Transaction[], expenses: Expense[], p: { from: string; to: string }, unit: "day" | "month"): Point[] {
  const key = (day: string) => (unit === "day" ? day : day.slice(0, 7));
  const income = new Map<string, number>();
  const spent = new Map<string, number>();
  for (const t of transactions)
    if (t.status === "paid" && within(t.date, p)) income.set(key(t.date), (income.get(key(t.date)) ?? 0) + t.amount);
  for (const e of expenses) if (within(e.spentOn, p)) spent.set(key(e.spentOn), (spent.get(key(e.spentOn)) ?? 0) + e.amount);

  const points: Point[] = [];
  for (let start = p.from; start <= p.to; ) {
    const next = unit === "day" ? plusDays(start, 1) : monthStart(start, -1);
    const last = plusDays(next, -1);
    const revenue = income.get(key(start)) ?? 0;
    const out = spent.get(key(start)) ?? 0;
    points.push({
      from: start,
      to: last < p.to ? last : p.to,
      label: (unit === "day" ? DAY_LABEL : MONTH_LABEL).format(utc(start)),
      revenue,
      expenses: out,
      net: revenue - out,
    });
    start = next;
  }
  return points;
}

export type Share = { id: string; label: string; amount: number; count: number };

/** Verified revenue by source, largest first. */
export function bySource(transactions: Transaction[], p: Period): Share[] {
  const paid = transactions.filter((t) => t.status === "paid" && within(t.date, p));
  return shares(paid, SOURCES.map((s) => ({ ...s, has: (t) => t.source === s.id })));
}

/** Verified revenue of the packs, new and renewed together. */
export function byPlan(transactions: Transaction[], p: Period): Share[] {
  const paid = transactions.filter((t) => t.status === "paid" && within(t.date, p) && (t.source === "renewal" || t.source.startsWith("new_")));
  return shares(paid, [
    { id: "standard", label: "Pack Standard", has: (t) => t.plan === "standard" },
    { id: "gold", label: "Pack Gold", has: (t) => t.plan === "gold" },
    { id: "premium", label: "Pack Premium", has: (t) => t.plan === "premium" },
    { id: "weekly", label: "Pack hebdomadaire", has: (t) => t.plan === "weekly" },
    { id: "custom", label: "Packs à la carte", has: (t) => t.plan === null },
  ]);
}

function shares(rows: Transaction[], groups: { id: string; label: string; has: (t: Transaction) => boolean }[]): Share[] {
  return groups
    .map(({ id, label, has }) => {
      const mine = rows.filter(has);
      return { id, label, amount: sum(mine, (t) => t.amount), count: mine.length };
    })
    .filter((s) => s.count > 0)
    .sort((a, b) => b.amount - a.amount);
}

export function expensesByCategory(expenses: Expense[], p: Period): Share[] {
  const groups = new Map<string, Share>();
  for (const e of expenses.filter((x) => within(x.spentOn, p))) {
    const g = groups.get(e.categoryId) ?? { id: e.categoryId, label: e.category, amount: 0, count: 0 };
    groups.set(e.categoryId, { ...g, amount: g.amount + e.amount, count: g.count + 1 });
  }
  return [...groups.values()].sort((a, b) => b.amount - a.amount);
}

export const inPeriod = within;
