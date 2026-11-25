import "server-only";
import nodemailer from "nodemailer";

const purposes = {
  login: { subject: "is your Harbourside login code", intro: "Use this code to log in to Harbourside Bookings:" },
  join: { subject: "confirms your Harbourside sign-up", intro: "Use this code to confirm your email for Harbourside Bookings:" },
} as const;

export type CodePurpose = keyof typeof purposes;

let transport: nodemailer.Transporter | null = null;

function getTransport() {
  if (transport) return transport;
  const port = Number(process.env.SMTP_PORT) || 587;
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return transport;
}

export async function sendCodeEmail(to: string, code: string, purpose: CodePurpose) {
  const p = purposes[purpose];
  if (!process.env.SMTP_HOST) {
    if (process.env.NODE_ENV === "production") throw new Error("Email is not set up (SMTP_HOST is missing).");
    // Development fallback: no mail server configured, so print the code for testing.
    console.log(`[dev email] ${purpose} code for ${to}: ${code}`);
    return;
  }
  await getTransport().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: `${code} ${p.subject}`,
    text: `${p.intro}\n\n${code}\n\nIt expires in 10 minutes. If you didn't ask for this, you can ignore this email.`,
    html: `<p>${p.intro}</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>It expires in 10 minutes. If you didn't ask for this, you can ignore this email.</p>`,
  });
}
