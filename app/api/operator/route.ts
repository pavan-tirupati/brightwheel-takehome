import { NextResponse } from "next/server";
import { getState, mutate, resetState, uid } from "@/lib/store";
import { resolveItem } from "@/lib/frontdesk";
import { CENTER, TOPICS } from "@/lib/seed";
import type { Entry, Mode, TopicId } from "@/lib/types";

export const dynamic = "force-dynamic";

type Body =
  | { action: "setMode"; topic: TopicId; mode: Mode }
  | { action: "setTarget"; minutes: number }
  | { action: "saveEntry"; entry: Entry }
  | { action: "deleteEntry"; id: string }
  | { action: "confirmEntry"; id: string }
  | { action: "resolve"; itemId: string; reply: string; teach: boolean; topic?: TopicId; approve?: boolean }
  | { action: "reset" };

export async function POST(req: Request) {
  const body = (await req.json()) as Body;
  if (body.action === "reset") return NextResponse.json({ state: await resetState() });

  // A reply or approval goes into the asking parent's own chat.
  const target = body.action === "resolve" ? (await getState()).items.find((i) => i.id === body.itemId)?.sid : undefined;
  const { state } = await mutate((s) => {
    switch (body.action) {
      case "setTarget": {
        const m = Math.round(Number(body.minutes));
        if (m >= 1 && m <= 240) s.urgentTargetMin = m;
        return;
      }
      case "setMode": {
        const t = TOPICS.find((x) => x.id === body.topic);
        if (!t) return;
        if (t.locked && body.mode === "auto") return; // health and safety never go fully automatic
        s.modes[body.topic] = body.mode;
        return;
      }
      case "saveEntry": {
        const e = { ...body.entry, updatedAt: new Date().toISOString(), updatedBy: CENTER.director };
        const i = s.knowledge.findIndex((k) => k.id === e.id);
        if (i >= 0) s.knowledge[i] = e;
        else s.knowledge.push({ ...e, id: e.id || uid("kb") });
        return;
      }
      case "confirmEntry": {
        // One tap: "still accurate". Resets the date without editing the text.
        const e = s.knowledge.find((k) => k.id === body.id);
        if (e) {
          e.updatedAt = new Date().toISOString();
          e.updatedBy = CENTER.director;
        }
        return;
      }
      case "deleteEntry":
        s.knowledge = s.knowledge.filter((k) => k.id !== body.id);
        return;
      case "resolve":
        resolveItem(s, body.itemId, (body.reply || "").slice(0, 2000), body.teach, body.topic, body.approve);
        return;
    }
  }, target);
  return NextResponse.json({ state });
}
