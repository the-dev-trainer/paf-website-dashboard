/**
 * E-books: rules shared by the website, the account space and the dashboard
 * (no server code here). See supabase/migrations/20261216120000_ebooks.sql.
 *
 * An e-book is bought once (EBOOK_PRICE) and downloaded as a PDF. Paying is
 * done by hand on Wave; the transaction reference the buyer sends is NOT
 * proof of payment: only an admin's approval gives access to the PDF.
 */

import { formatBytes } from "@/lib/programmes/model";

/** Price of an e-book, in francs CFA. */
export const EBOOK_PRICE = 50000;

/** E-books are paid by Wave only. */
export const EBOOK_PAYMENT_METHOD = "wave" as const;

export type Ebook = {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  /** "Pour qui ?": one item per line. */
  audience: string;
  /** Objectives: one item per line. */
  objectives: string;
  pages: number | null;
  price: number;
  coverPath: string | null;
  pdfPath: string | null;
  pdfSize: number | null;
  published: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
};

/** What the website shows: no storage paths, the cover as a URL. */
export type PublicEbook = Omit<Ebook, "coverPath" | "pdfPath" | "published" | "position" | "createdAt" | "updatedAt"> & {
  coverUrl: string | null;
};

export type EbookPurchaseStatus = "pending" | "approved" | "rejected";
export type EbookRejectReason = "not_received" | "insufficient" | "invalid";

export type EbookPurchase = {
  id: string;
  ebookId: string;
  memberId: string;
  amount: number;
  method: "wave" | "orange_money";
  reference: string;
  status: EbookPurchaseStatus;
  rejectReason: EbookRejectReason | null;
  amountReceived: number | null;
  submittedAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
};

export const STATUS_LABEL: Record<EbookPurchaseStatus, string> = {
  pending: "En attente de validation",
  approved: "Validé",
  rejected: "Refusé",
};

/** Why a payment was refused, as the admin picks it and as the buyer reads it. */
export const REJECT_REASONS: { id: EbookRejectReason; label: string; buyer: string }[] = [
  { id: "not_received", label: "Paiement non reçu", buyer: "Nous n’avons pas reçu de paiement correspondant à votre référence." },
  { id: "insufficient", label: "Montant insuffisant", buyer: "Le montant reçu est inférieur au prix de l’e-book." },
  { id: "invalid", label: "Transaction invalide", buyer: "La référence envoyée ne correspond pas à une transaction valide." },
];

export const rejectReason = (id: EbookRejectReason | null) => REJECT_REASONS.find((r) => r.id === id) ?? null;

/**
 * Where the buyer stands for one e-book, from their purchases of it:
 * approved (can download), pending (waiting for an admin), or nothing live
 * (can pay; `rejected` is the last refusal, if any).
 */
export function purchaseState(purchases: EbookPurchase[]) {
  const sorted = [...purchases].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const approved = sorted.find((p) => p.status === "approved") ?? null;
  const pending = sorted.find((p) => p.status === "pending") ?? null;
  const rejected = !approved && !pending ? (sorted.find((p) => p.status === "rejected") ?? null) : null;
  return { approved, pending, rejected, canPay: !approved && !pending };
}

export const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);

export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** "Le corps en 30 jours !" → "le-corps-en-30-jours". */
export const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

/** "64 pages · PDF, 3 Mo". */
export const describePdf = (e: { pages: number | null; pdfSize: number | null }) =>
  [e.pages ? `${e.pages} pages` : null, e.pdfSize ? `PDF, ${formatBytes(e.pdfSize)}` : "PDF"].filter(Boolean).join(" · ");
