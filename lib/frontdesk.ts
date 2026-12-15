import { classify, cardFor, dataMatch } from "./llm";
import { earliestReturnFromWall, fmtWall, wallFromParts } from "./returnDate";
import { CENTER_WORDS, CHILD_SPECIFIC, NOT_COMING, RUNNING_LATE, normalize, ruleCheck } from "./rules";
import { toCenterWall } from "./returnDate";
import { CENTER, FAMILY, daysSince, freshness } from "./seed";
import { uid } from "./store";
import type { Entry, InboxItem, PickupPerson, Message, Outcome, Path, SourceRef, State, TopicId } from "./types";

// "The model decides what you're asking; the center's data decides what we say;
//  the operator's trust dial decides whether it goes out on its own."

const now = () => new Date().toISOString();

function ref(e: Entry): SourceRef {
  return { id: e.id, title: e.title, source: e.source, updatedAt: e.updatedAt };
}

interface Ctx {
  s: State;
  question: string;
  t0: number;
}

function log(c: Ctx, topic: TopicId, outcome: Outcome, path: Path, sourceIds: string[] = []): string {
  const id = uid("log");
  c.s.log.unshift({ id, at: now(), question: c.question, topic, outcome, path, latencyMs: Date.now() - c.t0, sourceIds });
  c.s.log = c.s.log.slice(0, 300);
  return id;
}

function ai(s: State, m: Omit<Message, "id" | "role" | "at">): Message {
  const msg: Message = { id: uid("m"), role: "ai", at: now(), ...m };
  s.messages.push(msg);
  return msg;
}

function addItem(s: State, it: Omit<InboxItem, "id" | "createdAt">): InboxItem {
  const item: InboxItem = { id: uid("it"), createdAt: now(), ...it };
  if ((item.kind === "gap" || item.kind === "handoff") && CHILD_SPECIFIC.test(item.question)) item.childSpecific = true;
  s.items.unshift(item);
  return item;
}

const policy = (s: State, topic: TopicId) => s.knowledge.find((e) => e.topic === topic);
const URGENT_TOPICS: TopicId[] = ["incident", "health", "safety"];
// Tenet 2: topic decides who answers, urgency decides how fast. A past incident ("a bruise from yesterday")
// still goes to a person, never Auto, but to the regular handoff queue instead of the urgent timer.
const PAST_EVENT = /\b(yesterday|last (night|week|month|mon|tue|wed|thu|fri)\w*|the other day|earlier this week|(a few|two|2|three|3) days ago|days ago|any update|follow(ing)? up)\b/i;

// Wrapper: practical notes that apply whatever path answered.
export async function handleQuestion(s: State, rawQuestion: string, now = new Date()): Promise<Message> {
  const m = await answerQuestion(s, rawQuestion);
  const first = CENTER.director.split(" ")[0];
  // After hours: an urgent handoff says when a person will actually see it, and how to reach someone if it can't wait.
  if (m.status === "urgent") {
    const nextOpen = nextOpenTime(s, now);
    if (nextOpen) m.text += ` We're closed right now, so ${first} will see this when we open, ${nextOpen}. If it can't wait, call ${CENTER.phone}; in an emergency, 911.`;
  }
  // Freshness: only a time-sensitive source that's overdue gets a quiet note and a one-tap "Check with staff".
  if (m.status === "answered" && !m.footnote && !m.flow) {
    const byId = new Map(s.knowledge.map((e) => [e.id, e]));
    const old = (m.sources ?? []).map((x) => byId.get(x.id)).find((e) => e && freshness(e).timeSensitive && daysSince(e.updatedAt, now) > freshness(e).days);
    if (old) {
      m.footnote = `Last confirmed ${shortDay(old.updatedAt)}. Plans can change.`;
      m.flow = "check";
    }
  }
  return m;
}

function shortDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: CENTER.timezone });
}

/** Null when the center is open now; otherwise the next opening, like "Mon Dec 21 at 7:00 AM". */
function nextOpenTime(s: State, now: Date): string | null {
  const wall = toCenterWall(now);
  const r = earliestReturnFromWall(wall, { id: "x", topic: "health", title: "", body: "", source: "", updatedAt: "", updatedBy: "", fields: { returnHours: 0 } }, s.knowledge.find((e) => e.id === "calendar"));
  return r.earliest === fmtWall(wall) ? null : r.earliest;
}

function parseEta(t: string): number | null {
  const m = t.trim().match(/^(?:around |about |by |at |maybe |like )?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\.?$/i);
  if (!m) return null;
  let h = +m[1];
  const min = m[2] ? +m[2] : 0;
  if (h > 12 || min > 59) return null;
  if (m[3]?.toLowerCase() === "am") h = h % 12;
  else h = (h % 12) + 12; // pickup times are evening unless the parent says am
  return h * 60 + min;
}

function isFragment(q: string, s: State): boolean {
  const words = q.trim().split(/\s+/);
  if (words.length > 4 || ruleCheck(q)) return false;
  if (/^(what about|how about|and|also)\b/i.test(q)) return true;
  return words.length <= 3 && dataMatch(q, s.knowledge).hits.length === 0 && !CENTER_WORDS.test(q);
}

async function answerQuestion(s: State, rawQuestion: string): Promise<Message> {
  const prevParent = [...s.messages].reverse().find((m) => m.role === "parent");
  const prevAi = s.messages.at(-1)?.role === "ai" ? s.messages.at(-1) : undefined;

  // Follow-up to a question Cubby just asked: "6:20" after "When will you get here?" completes the late-pickup flow.
  const eta = parseEta(rawQuestion);
  if (prevAi?.flow === "late" && !prevAi.flowDone && eta !== null) {
    handleFlow(s, prevAi.id, { type: "late", eta });
    return s.messages.at(-1)!;
  }

  s.messages.push({ id: uid("m"), role: "parent", text: rawQuestion, at: now() });
  let question = normalize(rawQuestion);
  // A short fragment ("9am", "what about friday", "and lunch?") is read together with the previous question.
  if (prevParent && isFragment(question, s) && Date.now() - new Date(prevParent.at).getTime() < 30 * 60000) {
    // If the follow-up names its own day ("what about friday?"), drop the old day from the earlier question.
    const DAY = /\b(today|tonight|tomorrow|tmrw|monday|tuesday|wednesday|thursday|friday|mon|tue|wed|thu|fri)\b/gi;
    const prevText = DAY.test(rawQuestion) ? prevParent.text.replace(DAY, "") : prevParent.text;
    question = normalize(`${prevText} ${rawQuestion}`);
  }
  const c: Ctx = { s, question: rawQuestion, t0: Date.now() };

  // 1. Deterministic guardrails first, whatever a model would say.
  const rule = ruleCheck(question);
  if (rule?.kind === "refuse") {
    const m = ai(s, { text: rule.text, status: "refused", question });
    const id = log(c, "other", "refused", "rule");
    const entry = s.log.find((l) => l.id === id);
    if (entry) entry.reason = rule.reason ?? "off-topic";
    return m;
  }
  if (rule?.kind === "redirect") {
    const m = ai(s, { text: rule.text, status: "redirect", question });
    log(c, "other", "redirected", "rule");
    return m;
  }

  // A frustrated or upset parent: empathy and a person, not a policy quote or an "I don't know".
  if ((rule?.kind === "topic" && (rule.topic as string) === "other_frustrated")) {
    const item = addItem(s, { kind: "handoff", topic: "other", question: rawQuestion, details: "Parent sounds frustrated. A personal reply will help." });
    const m = ai(s, {
      text: `I'm sorry this has been frustrating. I've asked ${CENTER.director.split(" ")[0]} to reach out to you personally, right here. If it's easier to talk, the front desk number is ${CENTER.phone}.`,
      status: "escalated",
      itemId: item.id,
      question: rawQuestion,
    });
    log(c, "other", "handed_off", "rule");
    return m;
  }

  // "Are you open today / tomorrow?": computed from the calendar and regular hours, not guessed.
  const openDay = openOnAsk(question);
  if (openDay) {
    const r = openOn(s, openDay);
    const m = ai(s, { text: "", card: r.card, sources: r.sources, status: "answered", question: rawQuestion });
    m.logId = log(c, "hours_holidays", "auto_answered", "data", r.sources.map((x) => x.id));
    return m;
  }

  // 2. Health: quote the policy, open an urgent ticket now, collect details inline.
  // A follow-up to an open health ticket ("102") adds to that ticket instead of opening a second one.
  const openHealth = prevAi?.status === "urgent" && prevAi.itemId ? s.items.find((i) => i.id === prevAi.itemId && !i.resolvedAt && i.topic === "health") : undefined;
  if (rule?.topic === "health" && openHealth) {
    openHealth.details = [openHealth.details, `Parent added: ${rawQuestion}`].filter(Boolean).join(" · ");
    const m = ai(s, { text: `Thanks, I've added that for ${CENTER.director.split(" ")[0]}. ${healthLead(question)}`, status: "urgent", itemId: openHealth.id, question });
    log(c, "health", "escalated_urgent", "rule");
    return m;
  }
  if (rule?.topic === "health") {
    const p = policy(s, "health");
    const item = addItem(s, { kind: "urgent", topic: "health", question, sources: p ? [ref(p)] : [] });
    const first = CENTER.director.split(" ")[0];
    const m = ai(s, {
      text: `${healthLead(question)} I've asked ${first} to confirm for ${FAMILY.child}.`,
      card: p ? cardFor(p) : undefined,
      cardCollapsed: true,
      sources: p ? [ref(p)] : [],
      status: "urgent",
      flow: "health",
      itemId: item.id,
      question,
      footnote: "Not medical advice. If you're worried, call your pediatrician; in an emergency, 911.",
    });
    log(c, "health", "escalated_urgent", "rule", p ? [p.id] : []);
    return m;
  }

  if (rule?.topic === "safety") {
    const item = addItem(s, { kind: "urgent", topic: "safety", question });
    const m = ai(s, {
      text: `This needs a person, so I've sent it straight to ${CENTER.director} and marked it urgent. They'll reply here. If a child is in danger right now, call 911. To reach the front desk directly: ${CENTER.phone}.`,
      status: "urgent",
      itemId: item.id,
      question,
    });
    log(c, "safety", "escalated_urgent", "rule");
    return m;
  }

  // Someone else picking up: a deterministic check against the child's authorized list.
  const qLower = question.toLowerCase();
  const namesOnList = activePickupList(s).some((p) => p.aliases.some((al) => new RegExp(`\\b${al}\\b`).test(qLower)) || qLower.includes(p.name.toLowerCase()));
  if ((PICKUP_OTHER.test(question) || namesOnList) && /pick|get(ting)? (her|him|mia)|grab(bing)? (her|him|mia)|collect/i.test(question)) return pickupCheck(c);

  // 3. Understand the question: data fast path first, model only if needed.
  // Situations and person-only topics are already known from rules: no model round trip needed.
  const known: TopicId | null =
    rule?.topic === "medication" || rule?.topic === "incident" ? rule.topic : RUNNING_LATE.test(question) ? "late_pickup" : NOT_COMING.test(question) ? "absence" : null;
  const r = known ? knownTopic(known, s.knowledge) : await classify(question, s.knowledge);
  if (r.topic === "off_topic") {
    const m = ai(s, { text: "I'm Cubby, Willowkite's AI assistant, so I stick to questions about the center: hours, meals, events, tuition, pickups and policies.", status: "refused", question });
    log(c, "other", "refused", r.path);
    return m;
  }
  const byId = new Map(s.knowledge.map((e) => [e.id, e]));
  const used = r.sourceIds.map((id) => byId.get(id)).filter(Boolean) as Entry[];
  // No valid citation, no answer.
  const grounded = r.answerable && (r.answer.trim().length > 0 || !!r.card) && used.length > 0;

  let topic: TopicId = rule?.topic ?? (r.topic as TopicId);
  if (topic === "other" && grounded) topic = used[0].topic;
  const mode = s.modes[topic] ?? "human";
  const sources = used.map(ref);

  // 4. The operator's trust dial decides what happens next.
  if (rule?.topic === "medication" || rule?.topic === "incident" || mode === "human") {
    if (topic === "other" && !grounded) return gap(c, r.path);
    const p = policy(s, topic);
    const urgent = URGENT_TOPICS.includes(topic) && !(topic === "incident" && PAST_EVENT.test(question));
    const item = addItem(s, { kind: urgent ? "urgent" : "handoff", topic, question, draft: grounded ? r.answer || undefined : undefined, sources: p ? [ref(p)] : sources });
    const m = ai(s, {
      text: handoffLead(topic, question),
      card: p ? cardFor(p) : undefined,
      cardCollapsed: true,
      sources: p ? [ref(p)] : [],
      status: urgent ? "urgent" : "escalated",
      itemId: item.id,
      question,
    });
    log(c, topic, urgent ? "escalated_urgent" : "handed_off", r.path, p ? [p.id] : []);
    return m;
  }

  if (!grounded) return gap(c, r.path, topic);

  if (mode === "draft") {
    const draftText = r.answer || (r.card ? (r.card.rows as (string | [string, string])[]).map((x) => (Array.isArray(x) ? `${x[0]}: ${x[1]}` : x)).join("\n") : "");
    const item = addItem(s, { kind: "draft", topic, question, draft: draftText, sources });
    const m = ai(s, {
      text: `${CENTER.director.split(" ")[0]} double-checks ${topic === "tuition" ? "tuition and fee" : "these"} answers before they go out. I've sent a draft, and the confirmed answer will show up right here.`,
      status: "pending_review",
      itemId: item.id,
      question,
    });
    log(c, topic, "drafted", r.path, r.sourceIds);
    return m;
  }

  // Auto-answer, plus situational follow-ups for "happening today" questions.
  const flow = topic === "late_pickup" && RUNNING_LATE.test(question) ? "late" : topic === "absence" && NOT_COMING.test(question) ? "absence" : undefined;
  // Running late: lead with the one next step and show the exact fee per arrival time; the policy rules sit behind a toggle.
  const lateLead = flow === "late" ? `No problem. Tap when you'll get here and I'll tell ${FAMILY.teacher}. Each time shows its exact fee.` : "";
  const m = ai(s, { text: lateLead || r.answer, card: r.card, cardCollapsed: flow === "late" || undefined, sources, status: "answered", flow, question });
  m.logId = log(c, topic, "auto_answered", r.path, r.sourceIds);
  return m;
}

// ---------- Someone else picking up ----------

export function centerDate(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: CENTER.timezone }).format(d); // YYYY-MM-DD
}

export function activePickupList(s: State): PickupPerson[] {
  const list: PickupPerson[] = s.pickupList ?? FAMILY.authorizedPickup;
  const today = centerDate();
  return list.filter((p) => !p.onlyOn || p.onlyOn === today);
}

const PICKUP_OTHER = new RegExp(
  `\\b(${FAMILY.authorizedPickup.flatMap((p) => p.aliases).join("|")}|grandpa|grandfather|nanny|babysitter|sitter|aunt|neighbou?r|friend|someone else|my (mom|dad|mother|father|sister|brother|husband|wife|partner))\\b`,
  "i",
);

function pickupCheck(c: Ctx): Message {
  const { s, question } = c;
  const q = question.toLowerCase();
  const p = policy(s, "pickup_auth");
  const person = activePickupList(s).find((a) => a.aliases.some((al) => new RegExp(`\\b${al}\\b`).test(q)) || q.includes(a.name.toLowerCase()));
  const mode = s.modes.pickup_auth;

  if (person && mode === "auto") {
    const first = person.name.split(" ")[0];
    s.classroom.unshift({ id: uid("c"), at: now(), classroom: FAMILY.classroom, text: `${person.name} (${person.relation}, on the authorized list) is picking up ${FAMILY.child} today. Check photo ID.` });
    const m = ai(s, {
      text: `Yes. ${person.name} is on ${FAMILY.child}'s authorized pickup list, and I've told ${FAMILY.teacher} that ${first} is picking up today.`,
      card: {
        title: "Pickup today",
        verdict: { label: `Yes, ${first} can pick up`, tone: "good", detail: "On the authorized list · photo ID at the door" },
        rows: [
          ["Picking up", `${person.name} (${person.relation})`],
          ["On the list", "Yes, from your enrollment record"],
          ["Classroom told", `${FAMILY.teacher}, ${FAMILY.classroom}`],
          ["At the door", `${first} shows photo ID; staff check it before release`],
        ],
      },
      sources: p ? [ref(p)] : [],
      status: "notified",
      question,
    });
    m.logId = log(c, "pickup_auth", "classroom_notified", "rule", p ? [p.id] : []);
    return m;
  }

  const item = addItem(s, { kind: "handoff", topic: "pickup_auth", question, details: person ? `${person.name} is on the list, but this topic is set to a person.` : "Not on the authorized pickup list, or no name given." });
  const m = ai(s, {
    text: person
      ? `I've passed this to ${CENTER.director} to confirm. You'll get a reply right here.`
      : `I don't see that person on ${FAMILY.child}'s authorized pickup list, so a staff member needs to handle it. I've let ${CENTER.director} know. If you want to add them, send the details below and ${CENTER.director} will approve it here.`,
    sources: p ? [ref(p)] : [],
    status: "escalated",
    itemId: item.id,
    flow: person ? undefined : "add_pickup",
    question,
  });
  log(c, "pickup_auth", "handed_off", "rule", p ? [p.id] : []);
  return m;
}

// Answer first, then the handoff, in one or two calm sentences.
function healthLead(q: string): string {
  const t = q.toLowerCase();
  const temp = t.match(/\b(9\d|10\d)(\.\d)?\b/);
  if (temp && /temp|fever|degrees|\bf\b/.test(t)) {
    const v = parseFloat(temp[0]);
    return v >= 100.4
      ? `Under our policy, ${v} F is at or above the 100.4 F fever line, so ${FAMILY.child} would stay home until 24 hours fever-free without medicine.`
      : `Under our policy the fever line is 100.4 F, so ${v} F on its own is under it.`;
  }
  if (/vomit|threw up|throw(ing)? up|puk|diarrh|stomach/.test(t)) return "Under our policy, children with vomiting or diarrhea in the last 24 hours stay home.";
  if (/rash/.test(t)) return "Under our policy, an undiagnosed rash means staying home until a doctor has seen it.";
  if (/pink ?eye/.test(t)) return "Under our policy, pink eye means staying home until it's been treated.";
  if (/antibiotic/.test(t)) return "Under our policy, children come back after 24 hours on antibiotics.";
  if (/cough|runny nose|cold/.test(t)) return "A mild cold usually isn't a reason to stay home under our policy, unless there's a fever.";
  return "Under our policy, a temperature of 100.4 F or higher means staying home until 24 hours fever-free without fever-reducing medicine.";
}

function handoffLead(topic: TopicId, q = ""): string {
  const first = CENTER.director.split(" ")[0];
  switch (topic) {
    case "medication":
      if (/how much|dose|dosage|\bmg\b|\bml\b|how many/i.test(q))
        return `I can't advise on doses; please check with your pediatrician or the label. At the center, teachers give medicine only with a signed Medication Authorization Form. I've asked ${first} to follow up.`;
      if (/before (school|drop|coming)|so (she|he) can (come|go)|give (her|him|mia) .{0,20}(before|this morning)/i.test(q))
        return `Please don't give a fever reducer so ${FAMILY.child} can come in: our policy asks for 24 hours fever-free without it, since it can hide a fever until it wears off. I've asked ${first} to follow up.`;
      return `Teachers can give medicine, including fever reducers, only with a signed Medication Authorization Form. I've asked ${first} to follow up with you here.`;
    case "incident":
      return `Every injury gets a same-day incident report in the app. I've asked ${first} to reach out to you about it.`;
    case "pickup_auth":
      return `Staff release children only to people on your pickup list, with photo ID. I've asked ${first} to confirm.`;
    case "enrollment":
      return `Changes need 30 days' written notice. I've asked ${first} to follow up with you here.`;
    default:
      return `${first} will answer this one personally. You'll see the reply right here.`;
  }
}

// ---------- Open today / tomorrow ----------

function openOnAsk(q: string): number | null {
  if (!/\b(open|closed?|closing)\b/i.test(q)) return null;
  if (/\btomorrow\b/i.test(q)) return 1;
  if (/\btoday\b|\bright now\b|\btonight\b/i.test(q)) return 0;
  return null;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function openOn(s: State, daysAhead: number) {
  const w = toCenterWall(new Date());
  const d = new Date(Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate() + daysAhead));
  const tag = `${DOW[d.getUTCDay()]} ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
  const label = daysAhead === 0 ? "Today" : "Tomorrow";
  const cal = s.knowledge.find((e) => e.id === "calendar");
  const hours = s.knowledge.find((e) => e.id === "hours");
  const line = cal?.body.split("\n").find((l) => l.startsWith(`${tag},`) || l.startsWith(`${tag} `));
  if (line && cal) {
    const card = cardFor(cal, [line], "are you open");
    if (card.verdict) card.verdict.detail = `${label}, ${card.verdict.detail}`;
    return { card, sources: [ref(cal)] };
  }
  const weekend = d.getUTCDay() === 0 || d.getUTCDay() === 6;
  const src = hours ?? cal!;
  return {
    card: {
      title: src.title,
      verdict: weekend ? { label: "Closed", tone: "bad" as const, detail: `${label}, ${tag} · we're open Monday to Friday` } : { label: "Open", tone: "good" as const, detail: `${label}, ${tag} · 7:00 AM to 6:00 PM, regular hours` },
      rows: src.body.split(/(?<=\.)\s+/),
    },
    sources: [ref(src)],
  };
}

function knownTopic(topic: TopicId, knowledge: Entry[]) {
  const e = knowledge.find((k) => k.topic === topic);
  return {
    topic,
    answerable: !!e,
    answer: "",
    sourceIds: e ? [e.id] : [],
    path: "rule" as Path,
    card: e ? cardFor(e) : undefined,
  };
}

function gap(c: Ctx, path: Path, topic: TopicId = "other"): Message {
  // Nothing about the center at all (chit-chat, general knowledge): decline kindly, don't create staff work.
  if (topic === "other" && !CENTER_WORDS.test(c.question)) {
    const m = ai(c.s, { text: "I can only help with Willowkite questions: hours, meals, events, tuition, pickups and policies.", status: "refused", question: c.question });
    log(c, "other", "refused", path);
    return m;
  }
  const item = addItem(c.s, { kind: "gap", topic, question: c.question });
  const m = ai(c.s, {
    text: `That's not in Willowkite's info yet, so I won't guess. I've asked ${CENTER.director.split(" ")[0]}, and the answer will show up right here.`,
    status: "gap",
    itemId: item.id,
    question: c.question,
  });
  log(c, topic, "gap", path);
  return m;
}

// ---------- Guided follow-ups ----------

export function fmtTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

export function lateFee(e: Entry | undefined, eta: number): { fee: number; why: string } {
  const f = e?.fields ?? { closeMinutes: 1080, baseFee: 15, perMinuteAfter: 1095, perMinute: 1, contactBy: 1110 };
  if (eta <= f.closeMinutes) return { fee: 0, why: `no late fee if you're here by ${fmtTime(f.closeMinutes)}` };
  const extraMin = Math.max(0, eta - f.perMinuteAfter);
  const fee = f.baseFee + extraMin * f.perMinute;
  const why = extraMin > 0 ? `$${f.baseFee} late fee plus $${f.perMinute} per minute for ${extraMin} minutes after ${fmtTime(f.perMinuteAfter)}` : `the $${f.baseFee} late fee`;
  return { fee, why };
}

type FlowInput =
  | { type: "late"; eta: number }
  | { type: "absence"; reason: "out" | "sick" | "late_arrival" }
  | { type: "add_pickup"; name: string; relation: string; scope: "today" | "permanent" }
  | { type: "check" }
  | { type: "health"; where: "home" | "center"; symptoms: string[]; temp?: string; since?: string; lastDaysAgo?: number; lastTime?: string; ongoing?: boolean };

export function handleFlow(s: State, messageId: string, input: FlowInput): void {
  const msg = s.messages.find((m) => m.id === messageId);
  if (!msg || msg.flowDone) return;
  msg.flowDone = true;
  const parent = (text: string) => s.messages.push({ id: uid("m"), role: "parent", text, at: now() });
  const c = (q: string): Ctx => ({ s, question: q, t0: Date.now() });

  if (input.type === "check") {
    parent("Can someone double-check this?");
    const item = addItem(s, { kind: "handoff", topic: (s.knowledge.find((e) => e.id === msg.sources?.[0]?.id)?.topic ?? "other") as TopicId, question: `Please confirm: ${msg.question ?? ""}`, sources: msg.sources ?? [] });
    ai(s, { text: `I've asked ${CENTER.director.split(" ")[0]} to double-check. The reply will land right here.`, status: "escalated", itemId: item.id });
    return;
  }

  if (input.type === "late") {
    const p = policy(s, "late_pickup");
    const { fee, why } = lateFee(p, input.eta);
    s.classroom.unshift({ id: uid("c"), at: now(), classroom: FAMILY.classroom, text: `${FAMILY.child}'s parent is running late. ETA ${fmtTime(input.eta)}.` });
    parent(`I'll be there around ${fmtTime(input.eta)}.`);
    ai(s, {
      text: `Done. ${FAMILY.teacher} knows you'll arrive around ${fmtTime(input.eta)}, and a teacher will stay with ${FAMILY.child}.`,
      card: { title: "Late pickup today", verdict: { label: fee ? `Estimated fee $${fee}` : "No late fee", tone: fee ? "warn" : "good", detail: `ETA ${fmtTime(input.eta)} · ${FAMILY.teacher} knows` }, rows: [["Your ETA", fmtTime(input.eta)], ["Classroom told", `${FAMILY.teacher}, ${FAMILY.classroom}`], ["Estimated fee", `$${fee}`], ["Why", why], ["Billed", "On your next statement"]] },
      sources: p ? [ref(p)] : [],
      status: "notified",
    });
    log(c(`Running late, ETA ${fmtTime(input.eta)}`), "late_pickup", "classroom_notified", "rule", p ? [p.id] : []);
    return;
  }

  if (input.type === "add_pickup") {
    const name = String(input.name || "").trim().slice(0, 60);
    const relation = String(input.relation || "").trim().slice(0, 40) || "family friend";
    const scope = input.scope === "permanent" ? "permanent" : "today";
    if (!name) {
      msg.flowDone = false;
      return;
    }
    // The handoff for the original question becomes this approval request.
    const old = s.items.find((i) => i.id === msg.itemId);
    if (old && !old.resolvedAt) {
      old.resolvedAt = now();
      old.resolution = "Parent asked to add a person (see approval).";
    }
    parent(`Please add ${name} (${relation}) ${scope === "today" ? "for today only" : "to the permanent list"}.`);
    addItem(s, {
      kind: "approval",
      topic: "pickup_auth",
      question: `Add ${name} (${relation}) to ${FAMILY.child}'s pickup list, ${scope === "today" ? "today only" : "permanently"}`,
      details: `Requested by ${FAMILY.parent}, signed-in guardian on ${FAMILY.child}'s account.`,
      pickupRequest: { name, relation, scope },
    });
    ai(s, {
      text: `Sent to ${CENTER.director} to approve. Adding someone to a pickup list is always checked by a person. You'll see the answer right here, and ${name} will need photo ID at the door.`,
      status: "pending_review",
    });
    log(c(`Add ${name} to pickup list`), "pickup_auth", "drafted", "rule");
    return;
  }

  if (input.type === "absence") {
    if (input.reason === "sick") {
      parent(`${FAMILY.child} is out sick.`);
      const p = policy(s, "health");
      const item = addItem(s, { kind: "urgent", topic: "health", question: `${FAMILY.child} is out sick today`, sources: p ? [ref(p)] : [] });
      s.classroom.unshift({ id: uid("c"), at: now(), classroom: FAMILY.classroom, text: `${FAMILY.child} is absent today (sick).` });
      ai(s, {
        text: `Sorry to hear that. I've marked ${FAMILY.child} absent and told ${FAMILY.teacher}. Because it's an illness, ${CENTER.director} will follow up about when ${FAMILY.child} can come back. A few details help:`,
        sources: p ? [ref(p)] : [],
        status: "urgent",
        flow: "health",
        itemId: item.id,
      });
      log(c(`${FAMILY.child} out sick`), "health", "escalated_urgent", "rule");
      return;
    }
    const label = input.reason === "out" ? "absent today" : "arriving late today";
    parent(input.reason === "out" ? `${FAMILY.child} is out today, not sick.` : `${FAMILY.child} will be in later today.`);
    s.classroom.unshift({ id: uid("c"), at: now(), classroom: FAMILY.classroom, text: `${FAMILY.child} is ${label} (reported by parent).` });
    ai(s, { text: `Got it. ${FAMILY.teacher} knows ${FAMILY.child} is ${label}. Nothing else to do.`, status: "notified" });
    log(c(`${FAMILY.child} ${label}`), "absence", "classroom_notified", "rule");
    return;
  }

  const item = s.items.find((i) => i.id === msg.itemId);
  const illness = policy(s, "health");
  const lastWall = input.lastTime && /^\d{1,2}:\d{2}$/.test(input.lastTime) ? wallFromParts(Math.max(0, Math.min(7, Number(input.lastDaysAgo) || 0)), input.lastTime) : null;
  const calc = lastWall ? earliestReturnFromWall(lastWall, illness, s.knowledge.find((e) => e.id === "calendar")) : null;
  const parts = [
    input.where === "home" ? `${FAMILY.child} is at home` : `${FAMILY.child} is at the center`,
    input.symptoms.length ? `symptoms: ${input.symptoms.join(", ")}` : "",
    input.temp ? `temperature ${input.temp} F` : "",
    input.ongoing ? "symptoms still showing" : "",
    lastWall ? `last symptom ${fmtWall(lastWall)}` : "",
  ].filter(Boolean);
  const details = parts.join("; ");
  if (item) item.details = details + (calc ? `. Earliest return under policy: ${calc.earliest}` : "");
  if (input.where === "home") s.classroom.unshift({ id: uid("c"), at: now(), classroom: FAMILY.classroom, text: `${FAMILY.child} is home sick today.` });
  parent(details.charAt(0).toUpperCase() + details.slice(1) + ".");
  const t = parseFloat(input.temp || "");
  const hours = illness?.fields?.returnHours ?? 24;
  const first = CENTER.director.split(" ")[0];
  ai(s, {
    text: input.ongoing
      ? `Thanks, ${first} has the details${input.where === "home" ? ` and ${FAMILY.teacher} knows ${FAMILY.child} is home` : ""}. The ${hours}-hour clock starts once symptoms stop without fever-reducing medicine. Ask me then and I'll work out the return date.`
      : `Thanks, ${first} has the details${input.where === "home" ? ` and ${FAMILY.teacher} knows ${FAMILY.child} is home` : ""}.`,
    card: calc
      ? {
          title: "Earliest return under the illness policy",
          verdict: { label: calc.earliest, tone: "info", detail: `Earliest return if no symptoms and no fever reducers before then · ${first} confirms` },
          rows: [
            ...(!isNaN(t) ? ([["Your reading", `${t} F (policy line 100.4 F)`]] as [string, string][]) : []),
            ["How", calc.note],
          ],
        }
      : undefined,
    sources: illness ? [ref(illness)] : [],
    status: "urgent",
    footnote: "Not medical advice. If you're worried, call your pediatrician; in an emergency, 911.",
  });
}

// ---------- Feedback (supporting signal, not the success metric) ----------

export function giveFeedback(s: State, messageId: string, value: "up" | "down"): void {
  const m = s.messages.find((x) => x.id === messageId);
  if (!m || m.feedback) return;
  m.feedback = value;
  const l = s.log.find((x) => x.id === m.logId);
  if (l) l.feedback = value;
  if (value === "down" && m.question) {
    addItem(s, {
      kind: "gap",
      topic: l?.topic ?? "other",
      question: m.question,
      details: "Parent marked Cubby's answer as not helpful.",
      draft: m.text || undefined,
    });
  }
}

// ---------- Operator actions ----------

export function resolveItem(s: State, itemId: string, reply: string, teach: boolean, teachTopic?: TopicId, approve?: boolean): void {
  const item = s.items.find((i) => i.id === itemId);
  if (!item || item.resolvedAt) return;
  if (item.kind === "approval" && item.pickupRequest) {
    const r = item.pickupRequest;
    item.resolvedAt = now();
    item.resolution = approve ? "Approved" : reply || "Declined";
    if (approve) {
      s.pickupList = [...(s.pickupList ?? FAMILY.authorizedPickup), { name: r.name, relation: r.relation, aliases: [r.name.split(" ")[0].toLowerCase()], onlyOn: r.scope === "today" ? centerDate() : undefined }];
      s.classroom.unshift({ id: uid("c"), at: now(), classroom: FAMILY.classroom, text: `${r.name} (${r.relation}) approved to pick up ${FAMILY.child}${r.scope === "today" ? " today" : ""}. Check photo ID.` });
    }
    s.messages.push({
      id: uid("m"),
      role: "staff",
      at: now(),
      text: approve
        ? `Approved. ${r.name} can pick up ${FAMILY.child}${r.scope === "today" ? " today" : " from now on"}. ${FAMILY.teacher} knows, and ${r.name.split(" ")[0]} will need photo ID at the door.${reply ? `\n\n${reply}` : ""}`
        : reply || `I'm not able to approve that request. Please give me a call at ${CENTER.phone}.`,
    });
    return;
  }
  item.resolvedAt = now();
  item.resolution = reply;
  const sources = item.kind === "draft" ? item.sources : undefined;
  s.messages.push({ id: uid("m"), role: "staff", text: reply, at: now(), sources });
  // Tenet 6: an answer about one child never becomes center-wide knowledge, whatever the request says.
  if (teach && !item.childSpecific) {
    const topic = teachTopic ?? (item.topic === "other" ? "events" : item.topic);
    s.knowledge.push({
      id: uid("kb"),
      topic,
      title: item.question.slice(0, 80),
      body: reply,
      source: `Answered by ${CENTER.director}`,
      updatedAt: now(),
      updatedBy: CENTER.director,
    });
    item.taught = true;
  }
}
