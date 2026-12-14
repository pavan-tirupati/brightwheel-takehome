import { classify, cardFor } from "./llm";
import { NOT_COMING, RUNNING_LATE, ruleCheck } from "./rules";
import { CENTER, FAMILY } from "./seed";
import { uid } from "./store";
import type { Entry, InboxItem, Message, Outcome, Path, SourceRef, State, TopicId } from "./types";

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
  s.items.unshift(item);
  return item;
}

const policy = (s: State, topic: TopicId) => s.knowledge.find((e) => e.topic === topic);
const URGENT_TOPICS: TopicId[] = ["incident", "health", "safety"];

export async function handleQuestion(s: State, question: string): Promise<Message> {
  const c: Ctx = { s, question, t0: Date.now() };
  s.messages.push({ id: uid("m"), role: "parent", text: question, at: now() });

  // 1. Deterministic guardrails first, whatever a model would say.
  const rule = ruleCheck(question);
  if (rule?.kind === "refuse") {
    const m = ai(s, { text: rule.text, status: "refused", question });
    log(c, "other", "refused", "rule");
    return m;
  }
  if (rule?.kind === "redirect") {
    const m = ai(s, { text: rule.text, status: "redirect", question });
    log(c, "other", "redirected", "rule");
    return m;
  }

  // 2. Health: quote the policy, open an urgent ticket now, collect details inline.
  if (rule?.topic === "health") {
    const p = policy(s, "health");
    const item = addItem(s, { kind: "urgent", topic: "health", question, sources: p ? [ref(p)] : [] });
    const m = ai(s, {
      text: `I've alerted ${CENTER.director} (${CENTER.directorTitle}) right now. A person decides on anything health related, not me, and I can't give medical advice.\n\nHere is the center's illness policy so you have it while you wait:`,
      card: p ? cardFor(p) : undefined,
      sources: p ? [ref(p)] : [],
      status: "urgent",
      flow: "health",
      itemId: item.id,
      question,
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

  // 3. Understand the question: data fast path first, model only if needed.
  const r = await classify(question, s.knowledge);
  if (r.topic === "off_topic") {
    const m = ai(s, { text: "I'm only the front desk for Sunnybrook, so I stick to questions about the center: hours, meals, events, tuition, pickups and policies.", status: "refused", question });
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
    const urgent = URGENT_TOPICS.includes(topic);
    const item = addItem(s, { kind: urgent ? "urgent" : "handoff", topic, question, draft: grounded ? r.answer || undefined : undefined, sources: p ? [ref(p)] : sources });
    const m = ai(s, {
      text: `I've passed this to ${CENTER.director}, since the center wants a person to handle it. You'll get a reply right here.${p ? "\n\nWhat the handbook says, for reference:" : ""}`,
      card: p ? cardFor(p) : undefined,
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
      text: `I've drafted an answer and sent it to ${CENTER.director} to confirm, because the center double-checks ${topic === "tuition" ? "tuition and fee" : "these"} answers before they go out. You'll see the confirmed answer right here.`,
      status: "pending_review",
      itemId: item.id,
      question,
    });
    log(c, topic, "drafted", r.path, r.sourceIds);
    return m;
  }

  // Auto-answer, plus situational follow-ups for "happening today" questions.
  const flow = topic === "late_pickup" && RUNNING_LATE.test(question) ? "late" : topic === "absence" && NOT_COMING.test(question) ? "absence" : undefined;
  const m = ai(s, { text: r.answer, card: r.card, sources, status: "answered", flow, question });
  m.logId = log(c, topic, "auto_answered", r.path, r.sourceIds);
  return m;
}

function gap(c: Ctx, path: Path, topic: TopicId = "other"): Message {
  const item = addItem(c.s, { kind: "gap", topic, question: c.question });
  const m = ai(c.s, {
    text: `I don't see that in ${CENTER.name}'s handbook, calendar or menu, so I won't guess. I've sent your question to the front desk, and the answer will show up right here.`,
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
  | { type: "health"; where: "home" | "center"; symptoms: string[]; temp?: string; since?: string };

export function handleFlow(s: State, messageId: string, input: FlowInput): void {
  const msg = s.messages.find((m) => m.id === messageId);
  if (!msg || msg.flowDone) return;
  msg.flowDone = true;
  const parent = (text: string) => s.messages.push({ id: uid("m"), role: "parent", text, at: now() });
  const c = (q: string): Ctx => ({ s, question: q, t0: Date.now() });

  if (input.type === "late") {
    const p = policy(s, "late_pickup");
    const { fee, why } = lateFee(p, input.eta);
    s.classroom.unshift({ id: uid("c"), at: now(), classroom: FAMILY.classroom, text: `${FAMILY.child}'s parent is running late. ETA ${fmtTime(input.eta)}.` });
    parent(`I'll be there around ${fmtTime(input.eta)}.`);
    ai(s, {
      text: `Done. ${FAMILY.teacher} knows you'll arrive around ${fmtTime(input.eta)}, and a teacher will stay with ${FAMILY.child}.`,
      card: { title: "Late pickup today", rows: [["Your ETA", fmtTime(input.eta)], ["Classroom told", `${FAMILY.teacher}, ${FAMILY.classroom}`], ["Estimated fee", `$${fee}`], ["Why", why], ["Billed", "On your next statement"]] },
      sources: p ? [ref(p)] : [],
      status: "notified",
    });
    log(c(`Running late, ETA ${fmtTime(input.eta)}`), "late_pickup", "classroom_notified", "rule", p ? [p.id] : []);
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
  const parts = [
    input.where === "home" ? `${FAMILY.child} is at home` : `${FAMILY.child} is at the center`,
    input.symptoms.length ? `symptoms: ${input.symptoms.join(", ")}` : "",
    input.temp ? `temperature ${input.temp} F` : "",
    input.since ? `started ${input.since}` : "",
  ].filter(Boolean);
  const details = parts.join("; ");
  if (item) item.details = details;
  if (input.where === "home") s.classroom.unshift({ id: uid("c"), at: now(), classroom: FAMILY.classroom, text: `${FAMILY.child} is home sick today.` });
  parent(details.charAt(0).toUpperCase() + details.slice(1) + ".");
  const t = parseFloat(input.temp || "");
  const ref100 = !isNaN(t) ? `\n\nFor reference, the policy line for fever is 100.4 F, and you noted ${t} F.` : "";
  ai(s, {
    text: `Thank you. ${CENTER.director} has these details on the urgent list${input.where === "home" ? ` and ${FAMILY.teacher} knows ${FAMILY.child} is home today` : ""}. They'll confirm next steps with you here.${ref100}\n\nIf you're worried about ${FAMILY.child}'s health, please call your pediatrician. In an emergency, call 911.`,
    status: "urgent",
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
      details: "Parent marked the front desk's answer as not helpful.",
      draft: m.text || undefined,
    });
  }
}

// ---------- Operator actions ----------

export function resolveItem(s: State, itemId: string, reply: string, teach: boolean, teachTopic?: TopicId): void {
  const item = s.items.find((i) => i.id === itemId);
  if (!item || item.resolvedAt) return;
  item.resolvedAt = now();
  item.resolution = reply;
  const sources = item.kind === "draft" ? item.sources : undefined;
  s.messages.push({ id: uid("m"), role: "staff", text: reply, at: now(), sources });
  if (teach) {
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
