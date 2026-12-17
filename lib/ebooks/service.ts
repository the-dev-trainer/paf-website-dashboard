import "server-only";
import { randomUUID } from "node:crypto";
import { assertReferenceFree } from "@/lib/finance/reference";
import { ServiceError } from "@/lib/insights/services/errors";
import type { Coach } from "@/lib/insights/types";
import { pafInbox, sendMailQuietly } from "@/lib/mail";
import type { ProgrammeMember } from "@/lib/programmes/model";
import { formatPrice, site } from "@/lib/site";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  EBOOK_PAYMENT_METHOD,
  EBOOK_PRICE,
  SLUG,
  purchaseState,
  rejectReason,
  type Ebook,
  type EbookPurchase,
  type EbookRejectReason,
  type PublicEbook,
} from "./model";

/**
 * E-books, server side. Everything goes through the secret key; every
 * function is called after the page, action or route checked who is signed
 * in (requireMember for buyers, an admin coach for the dashboard).
 *
 * Buyers are the online accounts of `programme_members` (same login as the
 * online programmes). The PDFs live in the private "ebooks" bucket: a buyer
 * only ever gets a one-minute link, created after checking that their
 * purchase of that e-book was approved by an admin.
 */

const PDF_BUCKET = "ebooks";
const COVER_BUCKET = "ebook-covers";
/** A download link works this long: enough to start the download, too short to share. */
const DOWNLOAD_LINK_SECONDS = 60;

const db = () => supabaseAdmin();

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

type Row = Record<string, unknown>;

const ebook = (r: Row): Ebook => ({
  id: r.id as string,
  slug: r.slug as string,
  title: r.title as string,
  tagline: r.tagline as string,
  description: r.description as string,
  audience: r.audience as string,
  objectives: r.objectives as string,
  pages: (r.pages as number) ?? null,
  price: r.price as number,
  coverPath: (r.cover_path as string) ?? null,
  pdfPath: (r.pdf_path as string) ?? null,
  pdfSize: (r.pdf_size as number) ?? null,
  published: r.published as boolean,
  position: r.position as number,
  createdAt: r.created_at as string,
  updatedAt: r.updated_at as string,
});

const purchase = (r: Row): EbookPurchase => ({
  id: r.id as string,
  ebookId: r.ebook_id as string,
  memberId: r.member_id as string,
  amount: r.amount as number,
  method: r.method as EbookPurchase["method"],
  reference: r.reference as string,
  status: r.status as EbookPurchase["status"],
  rejectReason: (r.reject_reason as EbookRejectReason) ?? null,
  amountReceived: (r.amount_received as number) ?? null,
  submittedAt: r.submitted_at as string,
  decidedAt: (r.decided_at as string) ?? null,
  decidedBy: (r.decided_by as string) ?? null,
});

const member = (r: Row): ProgrammeMember => ({
  id: r.id as string,
  userId: (r.user_id as string) ?? null,
  firstName: r.first_name as string,
  lastName: r.last_name as string,
  email: r.email as string,
  phone: r.phone as string,
  createdAt: r.created_at as string,
});

const MIGRATION = "La base de données n’est pas à jour : exécutez la migration Supabase des e-books (20261216120000_ebooks.sql).";

function check<T>(res: { data: T; error: { code?: string; message: string } | null }): NonNullable<T> {
  if (res.error) {
    if (["42P01", "PGRST205", "42703", "PGRST204"].includes(res.error.code ?? "")) throw new ServiceError(MIGRATION);
    throw new Error(`Supabase: ${res.error.message}`);
  }
  return res.data as NonNullable<T>;
}

function maybe(res: { data: Row | null; error: { code?: string; message: string } | null }): Row | null {
  return res.data === null && !res.error ? null : check(res);
}

const coverUrl = (path: string | null) =>
  path ? db().storage.from(COVER_BUCKET).getPublicUrl(path).data.publicUrl : null;

const toPublic = (e: Ebook): PublicEbook => ({
  id: e.id,
  slug: e.slug,
  title: e.title,
  tagline: e.tagline,
  description: e.description,
  audience: e.audience,
  objectives: e.objectives,
  pages: e.pages,
  price: e.price,
  pdfSize: e.pdfSize,
  coverUrl: coverUrl(e.coverPath),
});

const fullName = (m: Pick<ProgrammeMember, "firstName" | "lastName">) => `${m.firstName} ${m.lastName}`;
const spaceUrl = (slug: string) => `${site.url}/mon-programme/ebooks/${slug}`;

// ---------------------------------------------------------------------------
// Website
// ---------------------------------------------------------------------------

/** E-books on sale (published, with a PDF), in catalogue order. */
export async function listPublishedEbooks(): Promise<PublicEbook[]> {
  try {
    const rows = check(await db().from("ebooks").select("*").eq("published", true).order("position").order("created_at"));
    return rows.map(ebook).map(toPublic);
  } catch (e) {
    // Before the migration the catalogue is simply empty.
    if (e instanceof ServiceError) {
      console.error("[ebooks]", e.message);
      return [];
    }
    throw e;
  }
}

export async function getPublishedEbook(slug: string): Promise<PublicEbook | null> {
  if (!SLUG.test(slug)) return null;
  const row = maybe(await db().from("ebooks").select("*").eq("slug", slug).eq("published", true).maybeSingle());
  return row ? toPublic(ebook(row)) : null;
}

// ---------------------------------------------------------------------------
// Buyer space
// ---------------------------------------------------------------------------

async function purchasesOf(memberId: string) {
  return check(await db().from("ebook_purchases").select("*").eq("member_id", memberId).order("submitted_at")).map(purchase);
}

export type MemberEbook = {
  ebook: PublicEbook;
  purchases: EbookPurchase[];
  state: ReturnType<typeof purchaseState>;
};

/** The e-books the member has bought or tried to buy, most recent first. */
export async function listMemberEbooks(m: ProgrammeMember): Promise<MemberEbook[]> {
  let purchases: EbookPurchase[];
  try {
    purchases = await purchasesOf(m.id);
  } catch (e) {
    if (e instanceof ServiceError) return [];
    throw e;
  }
  if (!purchases.length) return [];
  const ids = [...new Set(purchases.map((p) => p.ebookId))];
  const books = check(await db().from("ebooks").select("*").in("id", ids)).map(ebook);
  return books
    .map((b) => {
      const own = purchases.filter((p) => p.ebookId === b.id);
      return { ebook: toPublic(b), purchases: own, state: purchaseState(own) };
    })
    .sort((a, b) => (b.purchases.at(-1)?.submittedAt ?? "").localeCompare(a.purchases.at(-1)?.submittedAt ?? ""));
}

/**
 * One e-book seen from the member's space. An e-book they already bought
 * stays visible even if it was taken off sale since.
 */
export async function getMemberEbook(m: ProgrammeMember, slug: string): Promise<MemberEbook | null> {
  if (!SLUG.test(slug)) return null;
  const row = maybe(await db().from("ebooks").select("*").eq("slug", slug).maybeSingle());
  if (!row) return null;
  const b = ebook(row);
  const own = check(await db().from("ebook_purchases").select("*").eq("member_id", m.id).eq("ebook_id", b.id).order("submitted_at")).map(
    purchase,
  );
  if (!b.published && !own.length) return null;
  return { ebook: toPublic(b), purchases: own, state: purchaseState(own) };
}

/**
 * The member sends the reference of their Wave payment. The purchase is
 * recorded as "pending": it gives no access until an admin approves it.
 */
export async function submitEbookPurchase(m: ProgrammeMember, slug: string, reference: string) {
  const row = SLUG.test(slug) ? maybe(await db().from("ebooks").select("*").eq("slug", slug).eq("published", true).maybeSingle()) : null;
  if (!row) throw new ServiceError("Cet e-book n’est plus disponible.");
  const b = ebook(row);
  const own = check(await db().from("ebook_purchases").select("*").eq("member_id", m.id).eq("ebook_id", b.id)).map(purchase);
  const state = purchaseState(own);
  if (state.approved) throw new ServiceError("Vous avez déjà acheté cet e-book : il est disponible au téléchargement.");
  if (state.pending) throw new ServiceError("Votre paiement est déjà en cours de vérification.");

  await assertReferenceFree(EBOOK_PAYMENT_METHOD, reference, null);
  const res = await db().from("ebook_purchases").insert({
    ebook_id: b.id,
    member_id: m.id,
    amount: b.price,
    method: EBOOK_PAYMENT_METHOD,
    reference,
  });
  if (res.error?.code === "23505") throw new ServiceError("Votre paiement est déjà en cours de vérification.");
  check(res);

  await sendMailQuietly({
    to: pafInbox(),
    subject: `E-book à valider : ${fullName(m)}, « ${b.title} »`,
    text: [
      `${fullName(m)} déclare avoir payé ${formatPrice(b.price)} par Wave pour l’e-book « ${b.title} ».`,
      `Référence de la transaction : ${reference}\nTéléphone : ${m.phone}\nE-mail : ${m.email}`,
      `Vérifiez le paiement sur le compte Wave, puis validez ou refusez l’achat dans PAF Insights : ${site.url}/insights/ebooks`,
    ].join("\n\n"),
  });
}

/**
 * A one-minute link to the PDF, only for a member whose purchase of this
 * e-book was approved. Null otherwise: the caller answers "not found".
 */
export async function ebookDownloadUrl(m: ProgrammeMember, slug: string): Promise<string | null> {
  if (!SLUG.test(slug)) return null;
  const row = maybe(await db().from("ebooks").select("*").eq("slug", slug).maybeSingle());
  if (!row) return null;
  const b = ebook(row);
  if (!b.pdfPath) return null;
  const approved = check(
    await db()
      .from("ebook_purchases")
      .select("id")
      .eq("member_id", m.id)
      .eq("ebook_id", b.id)
      .eq("status", "approved")
      .limit(1),
  );
  if (!approved.length) return null;
  const { data, error } = await db()
    .storage.from(PDF_BUCKET)
    .createSignedUrl(b.pdfPath, DOWNLOAD_LINK_SECONDS, { download: `${b.slug}.pdf` });
  if (error || !data) {
    console.error("[ebooks] download link", error);
    return null;
  }
  return data.signedUrl;
}

// ---------------------------------------------------------------------------
// Dashboard: purchases (admins)
// ---------------------------------------------------------------------------

function assertAdmin(actor: Coach) {
  if (!actor.isAdmin) throw new ServiceError("Action réservée aux administrateurs.");
}

export type AdminPurchaseRow = EbookPurchase & { member: ProgrammeMember; ebookTitle: string; ebookSlug: string };

export async function getEbooksAdmin(actor: Coach) {
  assertAdmin(actor);
  const [books, purchases] = await Promise.all([
    db().from("ebooks").select("*").order("position").order("created_at").then(check),
    db().from("ebook_purchases").select("*").order("submitted_at", { ascending: false }).then(check),
  ]);
  const bs = (books as Row[]).map(ebook);
  const ps = (purchases as Row[]).map(purchase);
  const memberIds = [...new Set(ps.map((p) => p.memberId))];
  const members = memberIds.length ? check(await db().from("programme_members").select("*").in("id", memberIds)).map(member) : [];
  const ms = new Map(members.map((m) => [m.id, m]));
  const byId = new Map(bs.map((b) => [b.id, b]));

  const rows: AdminPurchaseRow[] = ps.flatMap((p) => {
    const m = ms.get(p.memberId);
    const b = byId.get(p.ebookId);
    return m && b ? [{ ...p, member: m, ebookTitle: b.title, ebookSlug: b.slug }] : [];
  });

  return {
    pending: rows.filter((r) => r.status === "pending").reverse(),
    decided: rows.filter((r) => r.status !== "pending"),
    ebooks: bs.map((b) => ({
      ...b,
      coverUrl: coverUrl(b.coverPath),
      sold: ps.filter((p) => p.ebookId === b.id && p.status === "approved").length,
      purchases: ps.filter((p) => p.ebookId === b.id).length,
    })),
  };
}

async function purchaseWithDetails(id: string) {
  const p = maybe(await db().from("ebook_purchases").select("*").eq("id", id).maybeSingle());
  if (!p) throw new ServiceError("Achat introuvable.");
  const pp = purchase(p);
  const [b, m] = await Promise.all([
    db().from("ebooks").select("*").eq("id", pp.ebookId).single().then(check),
    db().from("programme_members").select("*").eq("id", pp.memberId).single().then(check),
  ]);
  return { p: pp, b: ebook(b as Row), m: member(m as Row) };
}

/** The admin found the full amount on the Wave account: the buyer can download the PDF. */
export async function approveEbookPurchase(actor: Coach, id: string) {
  assertAdmin(actor);
  const { p, b, m } = await purchaseWithDetails(id);
  if (p.status !== "pending") throw new ServiceError("Cet achat a déjà été traité.");
  // Only one admin can decide, even if both click at the same moment.
  const updated = check(
    await db()
      .from("ebook_purchases")
      .update({ status: "approved", amount_received: p.amount, decided_at: new Date().toISOString(), decided_by: actor.id })
      .eq("id", p.id)
      .eq("status", "pending")
      .select("id"),
  );
  if (!updated.length) throw new ServiceError("Cet achat a déjà été traité.");

  await sendMailQuietly({
    to: m.email,
    subject: `Votre e-book « ${b.title} » est disponible`,
    text: [
      `Bonjour ${m.firstName},`,
      `Nous avons bien reçu votre paiement de ${formatPrice(p.amount)}. Merci pour votre achat !`,
      `Votre e-book « ${b.title} » est prêt. Connectez-vous à votre espace et cliquez sur « Télécharger mon E-book » : ${spaceUrl(b.slug)}`,
      `Bonne lecture,\nL’équipe Peak Athletic Force`,
    ].join("\n\n"),
  });
  return { member: fullName(m), title: b.title };
}

/** Not received, insufficient or invalid: the buyer is told why and can send a new reference. */
export async function rejectEbookPurchase(actor: Coach, id: string, reason: EbookRejectReason, amountReceived?: number) {
  assertAdmin(actor);
  const why = rejectReason(reason);
  if (!why) throw new ServiceError("Choisissez le motif du refus.");
  const { p, b, m } = await purchaseWithDetails(id);
  if (p.status !== "pending") throw new ServiceError("Cet achat a déjà été traité.");
  let received: number | null = null;
  if (reason === "insufficient") {
    if (amountReceived === undefined || !Number.isInteger(amountReceived) || amountReceived < 0 || amountReceived >= p.amount)
      throw new ServiceError(`Indiquez le montant reçu, entre 0 et ${formatPrice(p.amount - 1)}.`);
    received = amountReceived;
  }
  const updated = check(
    await db()
      .from("ebook_purchases")
      .update({
        status: "rejected",
        reject_reason: reason,
        amount_received: received,
        decided_at: new Date().toISOString(),
        decided_by: actor.id,
      })
      .eq("id", p.id)
      .eq("status", "pending")
      .select("id"),
  );
  if (!updated.length) throw new ServiceError("Cet achat a déjà été traité.");

  await sendMailQuietly({
    to: m.email,
    subject: `Votre paiement pour « ${b.title} » n’a pas pu être validé`,
    text: [
      `Bonjour ${m.firstName},`,
      `${why.buyer}${received !== null ? ` Nous avons reçu ${formatPrice(received)} sur ${formatPrice(p.amount)}.` : ""} (référence « ${p.reference} »)`,
      `Vous pouvez envoyer une nouvelle référence depuis votre espace : ${spaceUrl(b.slug)}`,
      `En cas de doute, répondez à cet e-mail ou écrivez-nous sur WhatsApp.`,
      `L’équipe Peak Athletic Force`,
    ].join("\n\n"),
  });
  return { member: fullName(m), title: b.title };
}

// ---------------------------------------------------------------------------
// Dashboard: catalogue (admins)
// ---------------------------------------------------------------------------

export type EbookInput = {
  title: string;
  slug: string;
  tagline: string;
  description: string;
  audience: string;
  objectives: string;
  pages: number | null;
  published: boolean;
  /** Paths returned by startEbookUpload, when a new file was sent. */
  coverPath?: string;
  pdfPath?: string;
};

const FILES = {
  pdf: { bucket: PDF_BUCKET, types: /^application\/pdf$/, ext: ["pdf"], error: "Choisissez un fichier PDF." },
  cover: {
    bucket: COVER_BUCKET,
    types: /^image\/(jpeg|png|webp)$/,
    ext: ["jpg", "jpeg", "png", "webp"],
    error: "Choisissez une image JPG, PNG ou WebP.",
  },
} as const;

/** Step 1 of an upload: a one-time link the admin's browser sends the file to, straight to storage. */
export async function startEbookUpload(actor: Coach, input: { kind: "pdf" | "cover"; fileName: string; contentType: string }) {
  assertAdmin(actor);
  const f = FILES[input.kind];
  if (!f) throw new ServiceError("Type de fichier invalide.");
  const ext = (input.fileName.match(/\.([a-z0-9]{2,5})$/i)?.[1] ?? "").toLowerCase();
  if (!f.types.test(input.contentType) || !(f.ext as readonly string[]).includes(ext)) throw new ServiceError(f.error);
  const path = `${randomUUID()}.${ext}`;
  const { data, error } = await db().storage.from(f.bucket).createSignedUploadUrl(path);
  if (error || !data) {
    if (/bucket/i.test(error?.message ?? "")) throw new ServiceError(MIGRATION);
    throw new Error(`Supabase storage: ${error?.message}`);
  }
  return { path, signedUrl: data.signedUrl };
}

/** Size of an uploaded file, or null when it is not in the bucket (upload failed). */
async function uploadedSize(bucket: string, path: string) {
  if (!/^[0-9a-f-]{36}\.[a-z0-9]{2,5}$/.test(path)) return null;
  const { data } = await db().storage.from(bucket).list("", { search: path });
  const file = data?.find((x) => x.name === path);
  return file ? ((file.metadata as { size?: number } | null)?.size ?? 0) : null;
}

export async function saveEbook(actor: Coach, id: string | null, input: EbookInput) {
  assertAdmin(actor);
  if (input.title.length < 2) throw new ServiceError("Donnez un titre à l’e-book.");
  if (!SLUG.test(input.slug)) throw new ServiceError("Adresse invalide : lettres minuscules, chiffres et tirets.");

  const existing = id ? maybe(await db().from("ebooks").select("*").eq("id", id).maybeSingle()) : null;
  if (id && !existing) throw new ServiceError("E-book introuvable.");
  const before = existing ? ebook(existing) : null;

  const patch: Row = {
    title: input.title,
    slug: input.slug,
    tagline: input.tagline,
    description: input.description,
    audience: input.audience,
    objectives: input.objectives,
    pages: input.pages,
    published: input.published,
    updated_at: new Date().toISOString(),
  };
  if (input.pdfPath) {
    const size = await uploadedSize(PDF_BUCKET, input.pdfPath);
    if (size === null) throw new ServiceError("Le PDF n’a pas été reçu. Relancez l’envoi.");
    patch.pdf_path = input.pdfPath;
    patch.pdf_size = size;
  }
  if (input.coverPath) {
    if ((await uploadedSize(COVER_BUCKET, input.coverPath)) === null)
      throw new ServiceError("La couverture n’a pas été reçue. Relancez l’envoi.");
    patch.cover_path = input.coverPath;
  }
  if (input.published && !(patch.pdf_path ?? before?.pdfPath))
    throw new ServiceError("Ajoutez le PDF avant de mettre l’e-book en vente.");

  let res;
  if (before) res = await db().from("ebooks").update(patch).eq("id", before.id);
  else {
    const last = check(await db().from("ebooks").select("position").order("position", { ascending: false }).limit(1));
    res = await db()
      .from("ebooks")
      .insert({ ...patch, price: EBOOK_PRICE, position: ((last[0]?.position as number | undefined) ?? -1) + 1 });
  }
  if (res.error?.code === "23505") throw new ServiceError("Un autre e-book utilise déjà cette adresse.");
  check(res);

  // Replaced files are no longer needed. Buyers download through the row, so
  // removing the old PDF only affects links already handed out (one minute).
  const old = [
    input.pdfPath && before?.pdfPath ? ([PDF_BUCKET, before.pdfPath] as const) : null,
    input.coverPath && before?.coverPath ? ([COVER_BUCKET, before.coverPath] as const) : null,
  ];
  for (const o of old) if (o) await db().storage.from(o[0]).remove([o[1]]);
}

/** Deletes an e-book nobody has paid for yet; otherwise take it off sale instead. */
export async function deleteEbook(actor: Coach, id: string) {
  assertAdmin(actor);
  const row = maybe(await db().from("ebooks").select("*").eq("id", id).maybeSingle());
  if (!row) return;
  const b = ebook(row);
  const used = check(await db().from("ebook_purchases").select("id").eq("ebook_id", id).limit(1));
  if (used.length)
    throw new ServiceError("Cet e-book a déjà des achats : retirez-le de la vente plutôt que de le supprimer, pour que les acheteurs gardent leur accès.");
  check(await db().from("ebooks").delete().eq("id", id));
  if (b.pdfPath) await db().storage.from(PDF_BUCKET).remove([b.pdfPath]);
  if (b.coverPath) await db().storage.from(COVER_BUCKET).remove([b.coverPath]);
}

