import { NextResponse } from "next/server";
import { mutate } from "@/lib/store";
import { handleQuestion } from "@/lib/frontdesk";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { question } = (await req.json()) as { question?: string };
  const q = (question || "").trim().slice(0, 500);
  if (!q) return NextResponse.json({ error: "empty" }, { status: 400 });
  const { state } = await mutate((s) => handleQuestion(s, q));
  return NextResponse.json({ state });
}
