import { cookies } from "next/headers";
import { seedState } from "./seed";
import type { InboxItem, LogEntry, Message, State } from "./types";

// Demo store, modeled on the real product: ONE center (knowledge, trust dial, inbox, activity)
// shared by every tester, and a PRIVATE chat per browser session (cookie set in middleware.ts).
// So the director sees every parent's questions, but parents never see each other's chats.
// Production: Upstash Redis over its REST API with plain fetch. Local dev: in-memory copy.
// Trade-off: the center is one JSON document. On save we re-read it and merge field by field
// (and inbox/activity entries by id), so two testers asking at once don't wipe each other's items.
// A real build would use a database with per-record writes.

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const CENTER_KEY = "frontdesk:center:v3";
const chatKey = (sid: string) => `frontdesk:chat:v3:${sid}`;
const CHAT_TTL = 60 * 60 * 4; // a parent demo chat starts fresh after 4 hours with no new messages

type Center = Omit<State, "messages">;
const g = globalThis as unknown as { __fdMem?: Map<string, string> };
const mem = () => (g.__fdMem ??= new Map());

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

async function kvGet(k: string): Promise<string | null> {
  return storeKind === "redis" ? ((await redis(["GET", k])) as string | null) : (mem().get(k) ?? null);
}
async function kvSet(k: string, v: string, ttl?: number): Promise<void> {
  if (storeKind === "redis") await redis(ttl ? ["SET", k, v, "EX", ttl] : ["SET", k, v]);
  else mem().set(k, v);
}

// Compare-and-set: write only if the stored value is still what we merged against; otherwise retry.
const CAS = "local c = redis.call('GET', KEYS[1]) or '' if c == ARGV[1] then if ARGV[3] == '0' then redis.call('SET', KEYS[1], ARGV[2]) else redis.call('SET', KEYS[1], ARGV[2], 'EX', tonumber(ARGV[3])) end return 1 end return 0";
async function update(k: string, build: (currentRaw: string | null) => string, ttl = 0): Promise<void> {
  for (let i = 0; i < 8; i++) {
    const raw = await kvGet(k);
    const next = build(raw);
    if (storeKind !== "redis") return void mem().set(k, next);
    if ((await redis(["EVAL", CAS, 1, k, raw ?? "", next, String(ttl)])) === 1) return;
  }
  throw new Error("store busy, try again");
}

export async function currentSid(): Promise<string> {
  try {
    const v = (await cookies()).get("fd_sid")?.value;
    if (v && /^[a-z0-9]{8,40}$/i.test(v)) return v;
  } catch {}
  return "shared";
}

function seedCenter(): Center {
  const { messages: _m, ...c } = seedState();
  return c;
}

async function readCenter(): Promise<Center> {
  const raw = await kvGet(CENTER_KEY);
  if (raw) return JSON.parse(raw) as Center;
  const c = seedCenter();
  await kvSet(CENTER_KEY, JSON.stringify(c));
  return c;
}

// What each loaded state looked like when read, so a save only overwrites what this request changed.
type Snap = { sid: string; fields: Record<string, string>; ids: Record<string, Map<string, string>>; chat: Map<string, string> };
const snaps = new WeakMap<State, Snap>();
const SCALAR = ["knowledge", "modes", "pickupList", "urgentTargetMin"] as const;
const LISTS = ["items", "log", "classroom"] as const;

export async function getState(sid?: string): Promise<State> {
  const id = sid ?? (await currentSid());
  const [c, rawChat] = await Promise.all([readCenter(), kvGet(chatKey(id))]);
  const messages: Message[] = rawChat ? JSON.parse(rawChat) : seedState().messages;
  const s: State = { ...c, messages };
  const fields: Record<string, string> = {};
  for (const f of SCALAR) fields[f] = JSON.stringify(c[f] ?? null);
  const ids: Record<string, Map<string, string>> = {};
  for (const f of LISTS) ids[f] = new Map((c[f] as { id: string }[]).map((e) => [e.id, JSON.stringify(e)]));
  snaps.set(s, { sid: id, fields, ids, chat: new Map(messages.map((m) => [m.id, JSON.stringify(m)])) });
  return s;
}

export async function saveState(s: State): Promise<void> {
  const snap = snaps.get(s);
  const sid = snap?.sid ?? (await currentSid());
  for (const it of s.items) if (!it.sid) it.sid = sid;
  for (const l of s.log) if (!l.sid) l.sid = sid;
  const merge = <T extends { id: string }>(cur: T[], mine: T[], before: Map<string, string>): T[] => {
    const changed = new Map(mine.filter((e) => before.get(e.id) !== JSON.stringify(e)).map((e) => [e.id, e]));
    const added = mine.filter((e) => !before.has(e.id));
    const addedIds = new Set(added.map((e) => e.id));
    return [...added, ...cur.map((e) => changed.get(e.id) ?? e).filter((e) => !addedIds.has(e.id))];
  };
  let version = 0;
  await update(CENTER_KEY, (raw) => {
    const cur = raw ? (JSON.parse(raw) as Center) : seedCenter();
    const next = { ...cur } as Center;
    for (const f of SCALAR) if (!snap || JSON.stringify(s[f] ?? null) !== snap.fields[f]) (next as Record<string, unknown>)[f] = s[f];
    for (const f of LISTS) {
      const merged = merge(cur[f] as { id: string }[], s[f] as { id: string }[], snap?.ids[f] ?? new Map());
      (next as Record<string, unknown>)[f] = merged.slice(0, f === "log" ? 300 : 200);
    }
    // Number each tester the first time they ask something, and stamp it on their new rows.
    const fresh = [...(next.items as InboxItem[]), ...(next.log as LogEntry[])].filter((e) => e.sid === sid && e.tester === undefined);
    if (fresh.length) {
      const testers = { ...(cur.testers ?? {}) };
      if (!testers[sid]) testers[sid] = Math.max(0, ...Object.values(testers)) + 1;
      next.testers = testers;
      for (const e of fresh) e.tester = testers[sid];
    }
    next.version = version = Math.max(cur.version, s.version) + 1;
    return JSON.stringify(next);
  });
  s.version = version;
  await update(
    chatKey(sid),
    (raw) => {
      const cur: Message[] = raw ? JSON.parse(raw) : seedState().messages;
      const merged = merge(cur, s.messages, snap?.chat ?? new Map());
      const key = (m: Message) => (m.id === "welcome" ? "" : m.at); // greeting always first
      return JSON.stringify(merged.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0)));
    },
    CHAT_TTL,
  );
}

/** Read, change, write. `sid` picks whose chat to use (the director's reply goes to that parent's chat). */
export async function mutate<T>(fn: (s: State) => T | Promise<T>, sid?: string): Promise<{ state: State; result: T }> {
  const s = await getState(sid);
  const result = await fn(s);
  await saveState(s);
  return { state: s, result };
}

/** Demo reset: the center goes back to its starting data for everyone, and this browser's chat starts over. */
export async function resetState(): Promise<State> {
  const sid = await currentSid();
  const s = seedState();
  const cur = await readCenter();
  s.version = cur.version + 1;
  const { messages, ...c } = s;
  await Promise.all([kvSet(CENTER_KEY, JSON.stringify(c)), kvSet(chatKey(sid), JSON.stringify(messages), CHAT_TTL)]);
  return s;
}

/** Nightly cron: the shared center goes back to its starting data. Parent chats are left alone (they expire on their own). */
export async function resetCenter(): Promise<void> {
  await update(CENTER_KEY, (raw) => {
    const cur = raw ? (JSON.parse(raw) as Center) : seedCenter();
    return JSON.stringify({ ...seedCenter(), version: cur.version + 1 });
  });
}

export function uid(prefix = "id"): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}
