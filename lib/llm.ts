import { CENTER, FAMILY, TOPICS } from "./seed";
import type { Entry, TopicId } from "./types";

export interface Classified {
  topic: TopicId;
  answerable: boolean;
  answer: string;
  sourceIds: string[];
  engine: "gemini" | "offline";
}

const MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";
const KEY = process.env.GEMINI_API_KEY;
export const llmKind = KEY ? `gemini (${MODEL})` : "offline matcher (no GEMINI_API_KEY set)";

export function todayContext(now = new Date()): string {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: CENTER.timezone,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return fmt.format(now);
}

const TOPIC_IDS = [...TOPICS.map((t) => t.id), "other"] as TopicId[];

function buildPrompt(question: string, knowledge: Entry[]): string {
  const sources = knowledge
    .map((e) => `[${e.id}] (${e.topic}) ${e.title}\nSource: ${e.source}\n${e.body}`)
    .join("\n\n");
  return `You are the parent front desk for ${CENTER.name}, a child care center.
Right now it is ${todayContext()} (center time).
The parent asking is ${FAMILY.parent}, parent of ${FAMILY.child} in ${FAMILY.classroom}.

RULES
1. Answer ONLY with facts stated in SOURCES below. Never use outside knowledge, never guess, never make up dates, prices or policies.
2. If SOURCES do not clearly answer the question, set answerable=false and answer="".
3. source_ids must list the ids of every source you used. No source, no answer.
4. Pick the single best topic from: ${TOPIC_IDS.join(", ")}. Use "other" if none fits.
5. Answer like a warm, efficient front desk person: lead with the direct answer (yes/no, the time, the price), then one useful detail. Two to three short sentences. Resolve words like "today" and "tomorrow" using the current date. Do not use em dashes.

SOURCES
${sources}

PARENT QUESTION
${question}`;
}

async function geminiClassify(question: string, knowledge: Entry[]): Promise<Classified> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
  const body = {
    contents: [{ role: "user", parts: [{ text: buildPrompt(question, knowledge) }] }],
    generationConfig: {
      temperature: 0,
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          topic: { type: "STRING", enum: TOPIC_IDS },
          answerable: { type: "BOOLEAN" },
          answer: { type: "STRING" },
          source_ids: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["topic", "answerable", "answer", "source_ids"],
      },
    },
  };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": KEY! },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const json = await res.json();
    const text: string = json?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const parsed = JSON.parse(text);
    return {
      topic: TOPIC_IDS.includes(parsed.topic) ? parsed.topic : "other",
      answerable: !!parsed.answerable,
      answer: String(parsed.answer || "").replace(/\s*—\s*/g, ", "),
      sourceIds: Array.isArray(parsed.source_ids) ? parsed.source_ids.map(String) : [],
      engine: "gemini",
    };
  } finally {
    clearTimeout(timer);
  }
}

// ---------- Offline fallback: keyword routing + retrieval, no model. ----------
// Used when no API key is set or the free-tier model is rate limited.
// It can only quote sources, never write new sentences, so it is less fluent but cannot hallucinate.

const TOPIC_WORDS: Partial<Record<TopicId, string[]>> = {
  hours_holidays: ["open", "close", "closed", "hours", "holiday", "veterans", "thanksgiving", "christmas", "new year", "mlk", "king", "presidents", "memorial", "snow", "weather", "early", "time"],
  meals: ["lunch", "breakfast", "snack", "menu", "food", "eat", "meal", "forgot", "allerg", "nut", "vegetarian"],
  events: ["event", "zoo", "petting", "gym", "bus", "picture", "photo", "sing", "field trip", "permission", "slip", "party"],
  tours: ["tour", "visit", "waitlist", "enroll"],
  pickup_auth: ["grandma", "grandpa", "someone else", "authorized", "nanny", "babysitter", "aunt", "uncle", "friend pick"],
  late_pickup: ["late", "pickup", "pick up", "pick-up", "traffic"],
  absence: ["absent", "absence", "not coming", "home today", "day off", "out today"],
  tuition: ["tuition", "cost", "price", "fee", "infant", "toddler", "discount", "pay", "autopay", "registration"],
  enrollment: ["withdraw", "part time", "part-time", "schedule change", "notice", "leave"],
};

const STOP = new Set(["the", "and", "are", "you", "for", "what", "can", "how", "does", "your", "with", "this", "that", "will", "have", "is", "do", "she", "her", "his", "him", "mia", "there", "when", "about", "any", "from", "today"]);

function words(s: string): string[] {
  return s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2);
}

export function offlineClassify(question: string, knowledge: Entry[]): Classified {
  const q = question.toLowerCase();
  let best: TopicId = "other";
  let bestScore = 0;
  for (const [topic, list] of Object.entries(TOPIC_WORDS)) {
    const score = list!.filter((w) => q.includes(w)).length;
    if (score > bestScore) {
      best = topic as TopicId;
      bestScore = score;
    }
  }
  const qw = new Set(words(question).filter((w) => !STOP.has(w)));
  if (best === "other") {
    // No topic keyword: try plain word overlap across everything (catches entries the operator taught).
    const hit = knowledge
      .map((e) => ({ e, score: new Set(words(e.title + " " + e.body).filter((w) => qw.has(w))).size }))
      .sort((a, b) => b.score - a.score)[0];
    if (hit && hit.score >= 2) return { topic: hit.e.topic, answerable: true, answer: `From the ${hit.e.source}:\n${hit.e.body}`, sourceIds: [hit.e.id], engine: "offline" };
    return { topic: "other", answerable: false, answer: "", sourceIds: [], engine: "offline" };
  }

  const todayTag = (() => {
    const t = new Intl.DateTimeFormat("en-US", { timeZone: CENTER.timezone, weekday: "short", month: "short", day: "numeric" }).format(new Date());
    const [dow, md] = t.split(", "); // "Mon", "Dec 14"
    return `${dow} ${md}`;
  })();
  const wantToday = /\btoday\b|tonight/.test(q);

  // Score each entry in the topic; for list-style entries keep only the best matching lines.
  const scored = knowledge
    .filter((e) => e.topic === best)
    .map((e) => {
      const lines = e.body.split("\n");
      let text = e.body;
      let score = new Set(words(e.title + " " + e.body).filter((w) => qw.has(w))).size;
      if (lines.length > 2) {
        const lineScore = (l: string) => new Set(words(l).filter((w) => qw.has(w))).size + (wantToday && l.startsWith(todayTag) ? 5 : 0);
        const top = Math.max(...lines.map(lineScore));
        if (top > 0) {
          text = lines.filter((l) => lineScore(l) === top).join("\n");
          score = top + 1;
        }
      }
      return { e, text, score };
    })
    .sort((a, b) => b.score - a.score);
  const picked = scored.filter((x, i) => i === 0 || x.score >= 3).slice(0, 2);
  if (!picked.length) return { topic: best, answerable: false, answer: "", sourceIds: [], engine: "offline" };
  return {
    topic: best,
    answerable: true,
    answer: picked.map((x) => `From the ${x.e.source}:\n${x.text}`).join("\n\n"),
    sourceIds: picked.map((x) => x.e.id),
    engine: "offline",
  };
}

export async function classify(question: string, knowledge: Entry[]): Promise<Classified> {
  if (KEY) {
    try {
      return await geminiClassify(question, knowledge);
    } catch (err) {
      console.error("Gemini failed, using offline matcher:", err);
    }
  }
  return offlineClassify(question, knowledge);
}
