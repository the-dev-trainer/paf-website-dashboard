import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

/**
 * E-mails sent from the PAF Gmail account (GMAIL_USER, with a Google "app
 * password" in GMAIL_APP_PASSWORD, see .env.local).
 */

let transport: Transporter | null = null;

function gmail() {
  const user = process.env.GMAIL_USER?.trim();
  // Google shows app passwords in groups of four letters: spaces are not part of it.
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  if (!user || !pass) throw new Error("E-mail non configuré : renseignez GMAIL_USER et GMAIL_APP_PASSWORD dans .env.local.");
  transport ??= nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  return { transport, user };
}

/** The PAF inbox: notifications for the coaches go there. */
export const pafInbox = () => process.env.GMAIL_USER?.trim() ?? "";

export type Mail = {
  to: string;
  /** Sender name shown to the recipient (the address is always the PAF Gmail). */
  fromName?: string;
  subject: string;
  /** Plain text body. Paragraphs separated by blank lines. */
  text: string;
  attachments?: { filename: string; content: Buffer; contentType?: string }[];
};

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Simple HTML version of the text body: one paragraph per block, links kept clickable. */
function toHtml(text: string) {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => escape(p).replace(/\n/g, "<br>").replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>'))
    .map((p) => `<p style="margin:0 0 14px">${p}</p>`)
    .join("");
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1d1a2b;max-width:560px">${paragraphs}</div>`;
}

export async function sendMail(mail: Mail) {
  const { transport, user } = gmail();
  await transport.sendMail({
    from: { name: mail.fromName ?? "Peak Athletic Force", address: user },
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
    html: toHtml(mail.text),
    attachments: mail.attachments,
  });
}

/** Sends without failing the caller: the e-mail is a courtesy, the action already succeeded. */
export async function sendMailQuietly(mail: Mail) {
  try {
    await sendMail(mail);
    return true;
  } catch (e) {
    console.error("[mail]", e);
    return false;
  }
}
