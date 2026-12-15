import { cookies } from "next/headers";
import { seedState } from "./seed";
import type { State } from "./types";

// Store so the operator's edits show up in the parent view. One document per browser session,
// so reviewers testing at the same time never see each other's questions.
// Production: Upstash Redis (free tier, added through the Vercel Marketplace),
// reached over its REST API with plain fetch, no SDK.
// Local dev without Redis: an in-memory copy (works for one server process only).
// Trade-off: the whole demo state is one JSON document. Simple and fast to
// build, but two writes at the same instant can overwrite each other. A real
// build would use a database with per-record writes.

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KEY = "frontdesk:state:v2";
const TTL = 60 * 60 * 24 * 30; // a demo session lives 30 days

// One state document per browser session (cookie set in middleware.ts).
async function key(): Promise<string> {
  let sid = "shared";
  try {
    const v = (await cookies()).get("fd_sid")?.value;
    if (v && /^[a-z0-9]{8,40}$/i.test(v)) sid = v;
  } catch {}
  return `${KEY}:${sid}`;
}

const g = globalThis as unknown as { __fdStates?: Map<string, State> };
const mem = () => (g.__fdStates ??= new Map());

async function redis(cmd: unknown[]): Promise<unknown> {
  const res = await fetch(URL_!, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Redis ${res.status}`);
  const json = (await res.json()) as { result: unknown };
  return json.result;
}

export const storeKind = URL_ && TOKEN ? "redis" : "memory";

export async function getState(): Promise<State> {
  const k = await key();
  if (storeKind === "redis") {
    const raw = (await redis(["GET", k])) as string | null;
    if (raw) return JSON.parse(raw) as State;
    const s = seedState();
    await redis(["SET", k, JSON.stringify(s), "EX", TTL]);
    return s;
  }
  if (!mem().has(k)) mem().set(k, seedState());
  return mem().get(k)!;
}

export async function saveState(s: State): Promise<void> {
  s.version += 1;
  const k = await key();
  if (storeKind === "redis") {
    await redis(["SET", k, JSON.stringify(s), "EX", TTL]);
  } else {
    mem().set(k, s);
  }
}

/** Read, change, write. */
export async function mutate<T>(fn: (s: State) => T | Promise<T>): Promise<{ state: State; result: T }> {
  const s = await getState();
  const result = await fn(s);
  await saveState(s);
  return { state: s, result };
}

export async function resetState(): Promise<State> {
  const s = seedState();
  await saveState(s);
  return s;
}

export function uid(prefix = "id"): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}
