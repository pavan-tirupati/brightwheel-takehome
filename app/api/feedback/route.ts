import { NextResponse } from "next/server";
import { mutate } from "@/lib/store";
import { giveFeedback } from "@/lib/frontdesk";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { messageId, value } = await req.json();
  if (value !== "up" && value !== "down") return NextResponse.json({ error: "bad value" }, { status: 400 });
  const { state } = await mutate((s) => giveFeedback(s, messageId, value));
  return NextResponse.json({ state });
}
