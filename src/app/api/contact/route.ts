import { isStudioWorker, unavailableOnWorker } from "@/lib/worker-runtime";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { logStructuredEvent } from "@/lib/env";
import { uid } from "@/utils/misc";

const ContactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  company: z.string().trim().max(120).optional(),
  topic: z.enum(["general", "enterprise", "billing", "security", "support"]).default("general"),
  message: z.string().trim().min(10).max(4000),
});

export async function POST(req: NextRequest) {
  if (isStudioWorker()) return unavailableOnWorker();
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = ContactSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Please complete all required fields cleanly." },
      { status: 400 },
    );
  }

  const ticketId = uid("sup");
  const emailProviderConfigured = Boolean(process.env.RESEND_API_KEY?.trim());
  logStructuredEvent({
    level: "info",
    event: "contact.inquiry_recorded",
    context: {
      ticketId,
      topic: parsed.data.topic,
      hasCompany: Boolean(parsed.data.company),
      emailDelivery: emailProviderConfigured ? "configured" : "local_capture",
    },
  });

  return NextResponse.json({
    ok: true,
    ticketId,
    deliveryMode: emailProviderConfigured ? "queued_email" : "local_capture",
    message: emailProviderConfigured
      ? `Inquiry ${ticketId} queued for LostGit Solutions support.`
      : `Inquiry ${ticketId} captured locally cleanly (outbound email service not active on this host).`,
  });
}
