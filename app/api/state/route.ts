import { NextResponse } from "next/server";
import { getState, storeKind } from "@/lib/store";
import { llmKind } from "@/lib/llm";

export const dynamic = "force-dynamic";

export async function GET() {
  const state = await getState();
  return NextResponse.json({ state, meta: { store: storeKind, llm: llmKind } });
}
