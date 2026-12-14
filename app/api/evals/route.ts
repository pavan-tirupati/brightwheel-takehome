import { NextResponse } from "next/server";
import { runEvals } from "@/lib/evals";
import { llmKind } from "@/lib/llm";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST() {
  const results = await runEvals();
  return NextResponse.json({ results, model: llmKind, ranAt: new Date().toISOString() });
}
