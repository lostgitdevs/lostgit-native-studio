import { isStudioWorker, unavailableOnWorker } from "@/lib/worker-runtime";
import { NextRequest, NextResponse } from "next/server";
import { sharedCommercialEngine } from "@/features/billing/engine/commercialEngine";

export async function POST(req: NextRequest) {
  if (isStudioWorker()) return unavailableOnWorker();
  const rawBody = await req.text();
  const headers: Record<string, string | undefined> = {
    "x-razorpay-signature": req.headers.get("x-razorpay-signature") ?? undefined,
    "x-razorpay-event-id": req.headers.get("x-razorpay-event-id") ?? undefined,
  };

  const result = sharedCommercialEngine.processWebhookEvent({
    provider: "razorpay",
    rawBody,
    headers,
  });

  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }
  return NextResponse.json(result, { status: 200 });
}
