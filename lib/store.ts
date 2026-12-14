import { seedState } from "./seed";
import type { State } from "./types";

// Shared store so the operator's edits show up on the parent's phone.
// Production: Upstash Redis (free tier, added through the Vercel Marketplace),
// reached over its REST API with plain fetch, no SDK.
// Local dev without Redis: an in-memory copy (works for one server process only).
// Trade-off: the whole demo state is one JSON document. Simple and fast to
// build, but two writes at the same instant can overwrite each other. A real
// build would use a database with per-record writes.

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KEY = "frontdesk:state:v1";

const g = globalThis as unknown as { __fdState?: State };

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
  if (storeKind === "redis") {
    const raw = (await redis(["GET", KEY])) as string | null;
    if (raw) return JSON.parse(raw) as State;
    const s = seedState();
    await redis(["SET", KEY, JSON.stringify(s)]);
    return s;
  }
  if (!g.__fdState) g.__fdState = seedState();
  return g.__fdState;
}

export async function saveState(s: State): Promise<void> {
  s.version += 1;
  if (storeKind === "redis") {
    await redis(["SET", KEY, JSON.stringify(s)]);
  } else {
    g.__fdState = s;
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
