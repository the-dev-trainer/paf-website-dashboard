import "server-only";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getAuthUser } from "@/lib/insights/auth/dal";
import { assertReferenceFree } from "@/lib/finance/reference";
import { ServiceError } from "@/lib/insights/services/errors";
import type { Coach, PaymentMethod } from "@/lib/insights/types";
import { pafInbox, sendMailQuietly } from "@/lib/mail";
import { paymentLabel } from "@/lib/payment";
import { PROGRAMME_PRICE, formatPrice, programmes, site } from "@/lib/site";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  PROGRAMME_MONTHS,
  accessState,
  accessWindow,
  formatLongDate,
  renewFrom,
  type AccessState,
  type ProgrammeEnrollment,
  type ProgrammeMember,
  type ProgrammePayment,
  type ProgrammeVideo,
} from "./model";

/**
 * Online programmes, server side. Members are Supabase Auth users with the
 * role "member" and a `programme_members` row. Everything goes through the
 * secret key: every function here is called after the page or action
 * checked who is signed in (requireMember, or an admin coach).
 */

export const BUCKET = "programme-videos";
/** How long a video link handed to a member stays valid. */
const PLAY_LINK_SECONDS = 4 * 60 * 60;

const db = () => supabaseAdmin();

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

type Row = Record<string, unknown>;

const member = (r: Row): ProgrammeMember => ({
  id: r.id as string,
  userId: (r.user_id as string) ?? null,
  firstName: r.first_name as string,
  lastName: r.last_name as string,
  email: r.email as string,
  phone: r.phone as string,
  createdAt: r.created_at as string,
});

const enrollment = (r: Row): ProgrammeEnrollment => ({
  id: r.id as string,
  memberId: r.member_id as string,
  programmeSlug: r.programme_slug as string,
  createdAt: r.created_at as string,
});

const payment = (r: Row): ProgrammePayment => ({
  id: r.id as string,
  enrollmentId: r.enrollment_id as string,
  month: r.month as number,
  amount: r.amount as number,
  method: r.method as PaymentMethod,
  reference: r.reference as string,
  status: r.status as ProgrammePayment["status"],
  submittedAt: r.submitted_at as string,
  decidedAt: (r.decided_at as string) ?? null,
  decidedBy: (r.decided_by as string) ?? null,
  accessFrom: (r.access_from as string) ?? null,
  accessUntil: (r.access_until as string) ?? null,
});

const video = (r: Row): ProgrammeVideo => ({
  id: r.id as string,
  programmeSlug: r.programme_slug as string,
  month: r.month as number,
  title: r.title as string,
  description: r.description as string,
  storagePath: r.storage_path as string,
  sizeBytes: (r.size_bytes as number) ?? null,
  position: r.position as number,
  createdAt: r.created_at as string,
  createdBy: (r.created_by as string) ?? null,
});

/** Throws a readable error, including when the programmes migration was not run. */
function check<T>(res: { data: T; error: { code?: string; message: string } | null }): NonNullable<T> {
  if (res.error) {
    if (res.error.code === "42P01" || res.error.code === "PGRST205" || res.error.code === "42703")
      throw new ServiceError(
        "La base de données n’est pas à jour : exécutez la migration Supabase des programmes en ligne.",
      );
    throw new Error(`Supabase: ${res.error.message}`);
  }
  return res.data as NonNullable<T>;
}

/** Like `check`, for `.maybeSingle()`: null when there is no such row. */
function maybe(res: { data: Row | null; error: { code?: string; message: string } | null }): Row | null {
  return res.data === null && !res.error ? null : check(res);
}

export const programmeTitle = (slug: string) => programmes.find((p) => p.slug === slug)?.title ?? slug;
export const isProgramme = (slug: string) => programmes.some((p) => p.slug === slug);
const fullName = (m: Pick<ProgrammeMember, "firstName" | "lastName">) => `${m.firstName} ${m.lastName}`;
const spaceUrl = (slug: string) => `${site.url}/mon-programme/${slug}`;

// ---------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------

async function memberByUserId(userId: string) {
  const row = maybe(await db().from("programme_members").select("*").eq("user_id", userId).maybeSingle());
  return row ? member(row) : null;
}

/** The signed-in member, or null (visitor, coach, client). */
export const currentMember = cache(async (): Promise<ProgrammeMember | null> => {
  const user = await getAuthUser();
  return user ? memberByUserId(user.id) : null;
});

export const requireMember = cache(async (): Promise<ProgrammeMember> => {
  const user = await getAuthUser();
  if (!user) redirect("/mon-programme/connexion");
  const m = await memberByUserId(user.id);
  if (!m) redirect("/mon-programme/connexion?refus=1");
  return m;
});

export { memberByUserId };

export type SignUpInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  /** The programme to join; none when the account is created to buy an e-book. */
  programmeSlug?: string;
};

/** Creates the member's online account and, if given, their enrollment in the programme. */
export async function signUpMember(input: SignUpInput) {
  if (input.programmeSlug !== undefined && !isProgramme(input.programmeSlug)) throw new ServiceError("Programme introuvable.");
  const taken = maybe(await db().from("programme_members").select("id").eq("email", input.email).maybeSingle());
  if (taken) throw new ServiceError("Un compte existe déjà avec cette adresse e-mail : connectez-vous pour continuer.");

  const { data, error } = await db().auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    app_metadata: { role: "member" },
    user_metadata: { first_name: input.firstName, last_name: input.lastName },
  });
  if (error || !data.user) {
    if (error?.code === "email_exists" || error?.status === 422)
      throw new ServiceError(
        "Cette adresse e-mail est déjà utilisée par un autre compte Peak Athletic Force. Utilisez une autre adresse ou contactez-nous.",
      );
    if (error?.code === "weak_password") throw new ServiceError("Mot de passe trop faible. Choisissez-en un plus long.");
    throw new Error(`Supabase: ${error?.message}`);
  }

  try {
    const row = check(
      await db()
        .from("programme_members")
        .insert({
          user_id: data.user.id,
          first_name: input.firstName,
          last_name: input.lastName,
          email: input.email,
          phone: input.phone,
        })
        .select("*")
        .single(),
    );
    if (input.programmeSlug) await enroll(member(row), input.programmeSlug);
  } catch (e) {
    // No half-created account: the visitor can simply try again.
    await db().auth.admin.deleteUser(data.user.id);
    throw e;
  }
}

/** Adds the programme to the member's programmes (nothing happens if already there). */
export async function enroll(m: ProgrammeMember, slug: string) {
  if (!isProgramme(slug)) throw new ServiceError("Programme introuvable.");
  check(
    await db()
      .from("programme_enrollments")
      .upsert({ member_id: m.id, programme_slug: slug }, { onConflict: "member_id,programme_slug", ignoreDuplicates: true }),
  );
}

// ---------------------------------------------------------------------------
// Member space
// ---------------------------------------------------------------------------

async function enrollmentsOf(memberId: string) {
  return check(await db().from("programme_enrollments").select("*").eq("member_id", memberId).order("created_at")).map(
    enrollment,
  );
}

async function paymentsOf(enrollmentIds: string[]) {
  if (!enrollmentIds.length) return [];
  return check(
    await db().from("programme_payments").select("*").in("enrollment_id", enrollmentIds).order("submitted_at"),
  ).map(payment);
}

export type MemberProgrammeSummary = { enrollment: ProgrammeEnrollment; title: string; access: AccessState };

export async function listMemberProgrammes(m: ProgrammeMember): Promise<MemberProgrammeSummary[]> {
  const enrollments = await enrollmentsOf(m.id);
  const payments = await paymentsOf(enrollments.map((e) => e.id));
  return enrollments.map((e) => ({
    enrollment: e,
    title: programmeTitle(e.programmeSlug),
    access: accessState(payments.filter((p) => p.enrollmentId === e.id)),
  }));
}

export type MemberVideo = Omit<ProgrammeVideo, "storagePath" | "createdBy"> & { url: string | null };

export type MemberProgramme = {
  enrollment: ProgrammeEnrollment;
  title: string;
  access: AccessState;
  payments: ProgrammePayment[];
  /** Videos by month (1..6). `url` only for the months the member may watch now. */
  months: { month: number; unlocked: boolean; videos: MemberVideo[] }[];
};

export async function getMemberProgramme(m: ProgrammeMember, slug: string): Promise<MemberProgramme | null> {
  const e = (await enrollmentsOf(m.id)).find((x) => x.programmeSlug === slug);
  if (!e) return null;
  const payments = await paymentsOf([e.id]);
  const access = accessState(payments);
  const videos = await listVideos(slug);

  const playable = access.active ? videos.filter((v) => v.month <= access.unlockedMonths) : [];
  const urls = new Map<string, string>();
  if (playable.length) {
    const { data, error } = await db()
      .storage.from(BUCKET)
      .createSignedUrls(
        playable.map((v) => v.storagePath),
        PLAY_LINK_SECONDS,
      );
    if (error) console.error("[programmes] signed urls", error);
    for (const s of data ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }

  const months = Array.from({ length: PROGRAMME_MONTHS }, (_, i) => i + 1).map((month) => ({
    month,
    unlocked: access.active && month <= access.unlockedMonths,
    videos: videos
      .filter((v) => v.month === month)
      .map((v) => ({
        id: v.id,
        programmeSlug: v.programmeSlug,
        month: v.month,
        title: v.title,
        description: v.description,
        sizeBytes: v.sizeBytes,
        position: v.position,
        createdAt: v.createdAt,
        url: urls.get(v.storagePath) ?? null,
      })),
  }));
  return { enrollment: e, title: programmeTitle(slug), access, payments, months };
}

/** The member declares the payment of the next month of the programme. */
export async function submitPayment(m: ProgrammeMember, slug: string, method: PaymentMethod, reference: string) {
  const e = (await enrollmentsOf(m.id)).find((x) => x.programmeSlug === slug);
  if (!e) throw new ServiceError("Programme introuvable.");
  const access = accessState(await paymentsOf([e.id]));
  if (access.pending) throw new ServiceError("Votre paiement est déjà en cours de vérification.");
  if (!access.nextMonth) throw new ServiceError("Vous avez déjà payé les 6 mois du programme.");
  if (!access.canPay && access.accessUntil)
    throw new ServiceError(
      `Vous pourrez payer le mois suivant à partir du ${formatLongDate(renewFrom(access.accessUntil))}.`,
    );

  await assertReferenceFree(method, reference, null);
  const res = await db().from("programme_payments").insert({
    enrollment_id: e.id,
    month: access.nextMonth,
    amount: PROGRAMME_PRICE,
    method,
    reference,
  });
  if (res.error?.code === "23505") throw new ServiceError("Votre paiement est déjà en cours de vérification.");
  check(res);

  const title = programmeTitle(slug);
  await sendMailQuietly({
    to: pafInbox(),
    subject: `Paiement à vérifier : ${fullName(m)}, ${title} (mois ${access.nextMonth})`,
    text: [
      `${fullName(m)} déclare avoir payé ${formatPrice(PROGRAMME_PRICE)} par ${paymentLabel(method)} pour le programme en ligne « ${title} », mois ${access.nextMonth} sur ${PROGRAMME_MONTHS}.`,
      `Référence de la transaction : ${reference}\nTéléphone : ${m.phone}\nE-mail : ${m.email}`,
      `Vérifiez le paiement puis confirmez-le dans PAF Insights : ${site.url}/insights/programmes`,
    ].join("\n\n"),
  });
}

// ---------------------------------------------------------------------------
// Dashboard (admins)
// ---------------------------------------------------------------------------

function assertAdmin(actor: Coach) {
  if (!actor.isAdmin) throw new ServiceError("Action réservée aux administrateurs.");
}

export type AdminPaymentRow = ProgrammePayment & { member: ProgrammeMember; programmeSlug: string; title: string };
export type AdminEnrollmentRow = {
  enrollment: ProgrammeEnrollment;
  member: ProgrammeMember;
  title: string;
  access: AccessState;
  paidMonths: number;
};

export async function getProgrammesAdmin(actor: Coach) {
  assertAdmin(actor);
  const [members, enrollments, payments] = await Promise.all([
    db().from("programme_members").select("*").then(check),
    db().from("programme_enrollments").select("*").then(check),
    db().from("programme_payments").select("*").order("submitted_at", { ascending: false }).then(check),
  ]);
  const ms = new Map((members as Row[]).map((r) => [r.id as string, member(r)]));
  const es = new Map((enrollments as Row[]).map((r) => [r.id as string, enrollment(r)]));
  const ps = (payments as Row[]).map(payment);

  const toRow = (p: ProgrammePayment): AdminPaymentRow | null => {
    const e = es.get(p.enrollmentId);
    const mm = e && ms.get(e.memberId);
    return e && mm ? { ...p, member: mm, programmeSlug: e.programmeSlug, title: programmeTitle(e.programmeSlug) } : null;
  };

  const toVerify = ps
    .filter((p) => p.status === "submitted")
    .map(toRow)
    .filter((r): r is AdminPaymentRow => !!r)
    .reverse();
  const history = ps
    .filter((p) => p.status !== "submitted")
    .slice(0, 30)
    .map(toRow)
    .filter((r): r is AdminPaymentRow => !!r);

  const rows: AdminEnrollmentRow[] = [...es.values()]
    .map((e) => {
      const own = ps.filter((p) => p.enrollmentId === e.id);
      const mm = ms.get(e.memberId);
      if (!mm) return null;
      return {
        enrollment: e,
        member: mm,
        title: programmeTitle(e.programmeSlug),
        access: accessState(own),
        paidMonths: own.filter((p) => p.status === "paid").length,
      };
    })
    .filter((r): r is AdminEnrollmentRow => !!r)
    .sort((a, b) => Number(b.access.active) - Number(a.access.active) || b.enrollment.createdAt.localeCompare(a.enrollment.createdAt));

  return { toVerify, history, enrollments: rows };
}

/** Number of payments waiting for an admin (sidebar badge). */
export async function countPaymentsToVerify() {
  const { count, error } = await db()
    .from("programme_payments")
    .select("id", { count: "exact", head: true })
    .eq("status", "submitted");
  return error ? 0 : (count ?? 0);
}

async function paymentWithMember(paymentId: string) {
  const p = maybe(await db().from("programme_payments").select("*").eq("id", paymentId).maybeSingle());
  if (!p) throw new ServiceError("Paiement introuvable.");
  const e = enrollment(check(await db().from("programme_enrollments").select("*").eq("id", p.enrollment_id).single()));
  const mm = member(check(await db().from("programme_members").select("*").eq("id", e.memberId).single()));
  return { p: payment(p), e, m: mm };
}

/** The money arrived: opens 30 days of access and unlocks the month. */
export async function confirmPayment(actor: Coach, paymentId: string) {
  assertAdmin(actor);
  const { p, e, m } = await paymentWithMember(paymentId);
  if (p.status !== "submitted") throw new ServiceError("Ce paiement a déjà été traité.");
  const current = accessState(await paymentsOf([e.id]));
  const win = accessWindow(current.accessUntil);

  // Only one admin can confirm it, even if both click at the same moment.
  const updated = check(
    await db()
      .from("programme_payments")
      .update({
        status: "paid",
        decided_at: new Date().toISOString(),
        decided_by: actor.id,
        access_from: win.from,
        access_until: win.until,
      })
      .eq("id", p.id)
      .eq("status", "submitted")
      .select("id"),
  );
  if (!updated.length) throw new ServiceError("Ce paiement a déjà été traité.");

  const title = programmeTitle(e.programmeSlug);
  await sendMailQuietly({
    to: m.email,
    subject: `Votre accès au programme « ${title} » est activé`,
    text: [
      `Bonjour ${m.firstName},`,
      `Nous avons bien reçu votre paiement de ${formatPrice(p.amount)}. Merci !`,
      `Le mois ${p.month} sur ${PROGRAMME_MONTHS} du programme « ${title} » est débloqué. Vous avez accès aux vidéos jusqu’au ${formatLongDate(win.until)}.`,
      `Retrouvez vos vidéos ici : ${spaceUrl(e.programmeSlug)}`,
      p.month < PROGRAMME_MONTHS
        ? `Quelques jours avant la fin de votre accès, vous pourrez payer le mois suivant depuis la même page.`
        : `C’est le dernier mois du programme : bravo pour votre régularité !`,
      `À très vite,\nL’équipe Peak Athletic Force`,
    ].join("\n\n"),
  });
  return { member: fullName(m), until: win.until };
}

/** The payment could not be found: the member is told and can send a new reference. */
export async function rejectPayment(actor: Coach, paymentId: string) {
  assertAdmin(actor);
  const { p, e, m } = await paymentWithMember(paymentId);
  if (p.status !== "submitted") throw new ServiceError("Ce paiement a déjà été traité.");
  const updated = check(
    await db()
      .from("programme_payments")
      .update({ status: "rejected", decided_at: new Date().toISOString(), decided_by: actor.id })
      .eq("id", p.id)
      .eq("status", "submitted")
      .select("id"),
  );
  if (!updated.length) throw new ServiceError("Ce paiement a déjà été traité.");

  const title = programmeTitle(e.programmeSlug);
  await sendMailQuietly({
    to: m.email,
    subject: `Votre paiement pour « ${title} » n’a pas pu être vérifié`,
    text: [
      `Bonjour ${m.firstName},`,
      `Nous n’avons pas retrouvé votre paiement ${paymentLabel(p.method)} avec la référence « ${p.reference} ».`,
      `Vérifiez la référence dans votre historique ${paymentLabel(p.method)}, puis renvoyez-la depuis votre espace : ${spaceUrl(e.programmeSlug)}`,
      `En cas de doute, répondez simplement à cet e-mail ou écrivez-nous sur WhatsApp.`,
      `L’équipe Peak Athletic Force`,
    ].join("\n\n"),
  });
  return { member: fullName(m) };
}

// ---------------------------------------------------------------------------
// Videos
// ---------------------------------------------------------------------------

export async function listVideos(slug: string) {
  return check(
    await db()
      .from("programme_videos")
      .select("*")
      .eq("programme_slug", slug)
      .order("month")
      .order("position")
      .order("created_at"),
  ).map(video);
}

const VIDEO_TYPES = /^video\/(mp4|quicktime|webm|x-m4v)$/;

/** Step 1 of an upload: a one-time link the admin's browser sends the file to, straight to storage. */
export async function startVideoUpload(actor: Coach, input: { slug: string; month: number; fileName: string; contentType: string }) {
  assertAdmin(actor);
  if (!isProgramme(input.slug)) throw new ServiceError("Programme introuvable.");
  if (!Number.isInteger(input.month) || input.month < 1 || input.month > PROGRAMME_MONTHS)
    throw new ServiceError("Mois invalide.");
  if (!VIDEO_TYPES.test(input.contentType)) throw new ServiceError("Format non pris en charge : choisissez une vidéo MP4, MOV ou WebM.");
  const ext = (input.fileName.match(/\.([a-z0-9]{2,5})$/i)?.[1] ?? "mp4").toLowerCase();
  const path = `${input.slug}/mois-${input.month}/${randomUUID()}.${ext}`;
  const { data, error } = await db().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    if (/bucket/i.test(error?.message ?? ""))
      throw new ServiceError("Le stockage des vidéos n’existe pas encore : exécutez la migration Supabase des programmes en ligne.");
    throw new Error(`Supabase storage: ${error?.message}`);
  }
  return { path, signedUrl: data.signedUrl };
}

/** Step 2: once the file is uploaded, the video is listed in its month. */
export async function saveVideo(
  actor: Coach,
  input: { slug: string; month: number; title: string; description: string; path: string },
) {
  assertAdmin(actor);
  if (!input.path.startsWith(`${input.slug}/mois-${input.month}/`)) throw new ServiceError("Fichier invalide.");
  if (!input.title) throw new ServiceError("Donnez un titre à la vidéo.");

  const folder = input.path.slice(0, input.path.lastIndexOf("/"));
  const name = input.path.slice(input.path.lastIndexOf("/") + 1);
  const { data: files } = await db().storage.from(BUCKET).list(folder, { search: name });
  const file = files?.find((f) => f.name === name);
  if (!file) throw new ServiceError("La vidéo n’a pas été reçue. Relancez l’envoi.");

  const last = check(
    await db()
      .from("programme_videos")
      .select("position")
      .eq("programme_slug", input.slug)
      .eq("month", input.month)
      .order("position", { ascending: false })
      .limit(1),
  );
  check(
    await db()
      .from("programme_videos")
      .insert({
        programme_slug: input.slug,
        month: input.month,
        title: input.title,
        description: input.description,
        storage_path: input.path,
        size_bytes: (file.metadata as { size?: number } | null)?.size ?? null,
        position: ((last[0]?.position as number | undefined) ?? -1) + 1,
        created_by: actor.id,
      }),
  );
}

export async function deleteVideo(actor: Coach, id: string) {
  assertAdmin(actor);
  const row = maybe(await db().from("programme_videos").select("*").eq("id", id).maybeSingle());
  if (!row) return;
  const v = video(row);
  check(await db().from("programme_videos").delete().eq("id", id));
  const { error } = await db().storage.from(BUCKET).remove([v.storagePath]);
  if (error) console.error("[programmes] remove video file", error);
}

export async function updateVideo(actor: Coach, id: string, input: { title: string; description: string }) {
  assertAdmin(actor);
  if (!input.title) throw new ServiceError("Donnez un titre à la vidéo.");
  check(await db().from("programme_videos").update({ title: input.title, description: input.description }).eq("id", id));
}

/** Moves a video one place up or down within its month. */
export async function moveVideo(actor: Coach, id: string, direction: -1 | 1) {
  assertAdmin(actor);
  const row = maybe(await db().from("programme_videos").select("*").eq("id", id).maybeSingle());
  if (!row) return;
  const v = video(row);
  const siblings = (await listVideos(v.programmeSlug)).filter((x) => x.month === v.month);
  const i = siblings.findIndex((x) => x.id === id);
  const j = i + direction;
  if (j < 0 || j >= siblings.length) return;
  [siblings[i], siblings[j]] = [siblings[j], siblings[i]];
  await Promise.all(
    siblings.map((s, position) =>
      s.position === position ? null : db().from("programme_videos").update({ position }).eq("id", s.id).then(check),
    ),
  );
}
