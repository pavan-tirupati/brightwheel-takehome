import { NextResponse } from "next/server";
import { mutate } from "@/lib/store";
import { handleFlow } from "@/lib/frontdesk";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { messageId, input } = await req.json();
  const { state } = await mutate((s) => handleFlow(s, messageId, input));
  return NextResponse.json({ state });
}
