import { NextRequest, NextResponse } from "next/server";
import { sendEmail } from "@/lib/email/resend";
import { BRAND, esc } from "@/lib/email/templates/shared";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// In-memory, per instance: throttles obvious abuse, resets on cold start.
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60_000;
const hits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => t > now - RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) return true;
  if (hits.size > 10_000) hits.clear();
  hits.set(ip, [...recent, now]);
  return false;
}

function field(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const text = value.trim();
  return text.length <= max ? text : "";
}

/** Contact form → email to the helpdesk, with reply-to set to the customer. */
export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (isRateLimited(ip)) {
    return NextResponse.json({ error: "Too many messages" }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    const raw: unknown = await request.json();
    if (!raw || typeof raw !== "object") throw new Error("not an object");
    body = raw as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const name = field(body.name, 100).replace(/[\r\n]+/g, " ");
  const email = field(body.email, 254);
  const subject = field(body.subject, 100).replace(/[\r\n]+/g, " ") || "General Enquiry";
  const message = field(body.message, 5000);
  if (!name || !message || !EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const sent = await sendEmail("contact", {
    to: BRAND.contact,
    replyTo: email,
    subject: `[Website] ${subject} — ${name}`,
    html: `<p><strong>From:</strong> ${esc(name)} (${esc(email)})</p>
<p><strong>Subject:</strong> ${esc(subject)}</p>
<p style="white-space:pre-wrap">${esc(message)}</p>`,
  });
  // Never claim success for a message nobody will receive.
  if (!sent) return NextResponse.json({ error: "Message not sent" }, { status: 502 });
  return NextResponse.json({ success: true });
}
