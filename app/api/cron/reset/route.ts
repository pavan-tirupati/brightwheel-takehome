import { NextResponse } from "next/server";
import { resetCenter } from "@/lib/store";

export const dynamic = "force-dynamic";

// Called by Vercel Cron every night (vercel.json): the demo center starts each day clean.
// Same effect as the public "Reset demo" button, so it needs no secret. ?dry=1 checks it without resetting.
export async function GET(req: Request) {
  if (new URL(req.url).searchParams.get("dry")) return NextResponse.json({ ok: true, dry: true });
  await resetCenter();
  return NextResponse.json({ ok: true, resetAt: new Date().toISOString() });
}
