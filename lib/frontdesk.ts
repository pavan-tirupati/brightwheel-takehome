import { classify } from "./llm";
import { NOT_COMING, RUNNING_LATE, ruleCheck } from "./rules";
import { CENTER, FAMILY } from "./seed";
import { uid } from "./store";
import type { Entry, InboxItem, Message, Outcome, SourceRef, State, TopicId } from "./types";

// "The model decides what you're asking; the center's data decides what we say;
//  the operator's trust dial decides whether it goes out on its own."

const now = () => new Date().toISOString();

function ref(e: Entry): SourceRef {
  return { id: e.id, title: e.title, source: e.source, updatedAt: e.updatedAt };
}

function log(s: State, question: string, topic: TopicId, outcome: Outcome, engine: "gemini" | "offline" | "rule", sourceIds: string[] = []) {
  s.log.unshift({ id: uid("log"), at: now(), question, topic, outcome, engine, sourceIds });
  s.log = s.log.slice(0, 200);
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

export async function handleQuestion(s: State, question: string): Promise<void> {
  s.messages.push({ id: uid("m"), role: "parent", text: question, at: now() });

  // 1. Deterministic guardrails first.
  const rule = ruleCheck(question);
  if (rule?.kind === "redirect") {
    ai(s, { text: rule.text, status: "redirect" });
    log(s, question, "other", "redirected", "rule");
    return;
  }

  // 2. Health: quote the policy, open an urgent ticket now, collect details inline.
  if (rule?.topic === "health") {
    const p = policy(s, "health");
    const item = addItem(s, { kind: "urgent", topic: "health", question, sources: p ? [ref(p)] : [] });
    ai(s, {
      text: `I've alerted ${CENTER.director} (${CENTER.directorTitle}) right now. A person decides on anything health related, not me.\n\nHere is the center's illness policy so you have it while you wait:\n${p?.body ?? ""}`,
      sources: p ? [ref(p)] : [],
      status: "urgent",
      flow: "health",
      itemId: item.id,
    });
    log(s, question, "health", "escalated_urgent", "rule", p ? [p.id] : []);
    return;
  }

  // 3. Other always-a-person topics caught by rules.
  if (rule?.topic === "safety") {
    const item = addItem(s, { kind: "urgent", topic: "safety", question });
    ai(s, {
      text: `This needs a person, so I've sent it straight to ${CENTER.director} and marked it urgent. They'll reply here. If a child is in danger right now, call 911. To reach the front desk directly: ${CENTER.phone}.`,
      status: "urgent",
      itemId: item.id,
    });
    log(s, question, "safety", "escalated_urgent", "rule");
    return;
  }

  // 4. Ask the model to classify and draft an answer, grounded only in the center's sources.
  const c = await classify(question, s.knowledge);
  const byId = new Map(s.knowledge.map((e) => [e.id, e]));
  const used = c.sourceIds.map((id) => byId.get(id)).filter(Boolean) as Entry[];
  const grounded = c.answerable && c.answer.trim().length > 0 && used.length > 0;

  let topic: TopicId = rule?.topic ?? c.topic;
  if (topic === "other" && grounded) topic = used[0].topic;
  const mode = s.modes[topic] ?? "human";
  const sources = used.map(ref);

  // Medication, incidents, someone-else pickup (and anything the operator set to "Always a person").
  if (rule?.topic === "medication" || rule?.topic === "incident" || mode === "human") {
    if (topic === "other" && !grounded) return gap(s, question, c.engine);
    const p = policy(s, topic);
    const item = addItem(s, {
      kind: ["incident", "health", "safety"].includes(topic) ? "urgent" : "handoff",
      topic,
      question,
      draft: grounded ? c.answer : undefined,
      sources: p ? [ref(p)] : sources,
    });
    ai(s, {
      text: `I've passed this to ${CENTER.director}, since the center wants a person to handle it. You'll get a reply right here.${p ? `\n\nWhat the handbook says, for reference:\n${p.body}` : ""}`,
      sources: p ? [ref(p)] : [],
      status: item.kind === "urgent" ? "urgent" : "escalated",
      itemId: item.id,
    });
    log(s, question, topic, item.kind === "urgent" ? "escalated_urgent" : "handed_off", c.engine, p ? [p.id] : []);
    return;
  }

  if (!grounded) return gap(s, question, c.engine, topic);

  if (mode === "draft") {
    const item = addItem(s, { kind: "draft", topic, question, draft: c.answer, sources });
    ai(s, {
      text: `I've drafted an answer and sent it to ${CENTER.director} to confirm, because the center double-checks ${topicNoun(topic)} answers before they go out. You'll see the confirmed answer right here.`,
      status: "pending_review",
      itemId: item.id,
    });
    log(s, question, topic, "drafted", c.engine, c.sourceIds);
    return;
  }

  // Auto-answer, plus situational follow-ups for "happening today" questions.
  const flow = topic === "late_pickup" && RUNNING_LATE.test(question) ? "late" : topic === "absence" && NOT_COMING.test(question) ? "absence" : undefined;
  ai(s, { text: c.answer, sources, status: "answered", flow });
  log(s, question, topic, "auto_answered", c.engine, c.sourceIds);
}

function topicNoun(t: TopicId): string {
  return { tuition: "tuition and fee", enrollment: "enrollment" }[t as string] ?? "these";
}

function gap(s: State, question: string, engine: "gemini" | "offline", topic: TopicId = "other") {
  const item = addItem(s, { kind: "gap", topic, question });
  ai(s, {
    text: `I don't see that in ${CENTER.name}'s handbook, calendar or menu, so I won't guess. I've sent your question to the front desk, and the answer will show up right here.`,
    status: "gap",
    itemId: item.id,
  });
  log(s, question, topic, "gap", engine);
}

// ---------- Guided follow-ups ----------

function fmtTime(min: number): string {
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

  if (input.type === "late") {
    const p = policy(s, "late_pickup");
    const { fee, why } = lateFee(p, input.eta);
    s.classroom.unshift({ id: uid("c"), at: now(), classroom: FAMILY.classroom, text: `${FAMILY.child}'s parent is running late. ETA ${fmtTime(input.eta)}.` });
    s.messages.push({ id: uid("m"), role: "parent", text: `I'll be there around ${fmtTime(input.eta)}.`, at: now() });
    ai(s, {
      text: `Done. ${FAMILY.teacher} in ${FAMILY.classroom} knows you'll arrive around ${fmtTime(input.eta)}, and a teacher will stay with ${FAMILY.child}.\n\nEstimated fee: $${fee} (${why}). It shows up on your next statement.`,
      sources: p ? [ref(p)] : [],
      status: "notified",
    });
    log(s, `Running late, ETA ${fmtTime(input.eta)}`, "late_pickup", "classroom_notified", "rule", p ? [p.id] : []);
    return;
  }

  if (input.type === "absence") {
    if (input.reason === "sick") {
      s.messages.push({ id: uid("m"), role: "parent", text: `${FAMILY.child} is out sick.`, at: now() });
      const p = policy(s, "health");
      const item = addItem(s, { kind: "urgent", topic: "health", question: `${FAMILY.child} is out sick today`, sources: p ? [ref(p)] : [] });
      s.classroom.unshift({ id: uid("c"), at: now(), classroom: FAMILY.classroom, text: `${FAMILY.child} is absent today (sick).` });
      ai(s, {
        text: `Sorry to hear that. I've marked ${FAMILY.child} absent and told ${FAMILY.teacher}. Because it's an illness, ${CENTER.director} will follow up with you about when ${FAMILY.child} can come back. A few details help:`,
        sources: p ? [ref(p)] : [],
        status: "urgent",
        flow: "health",
        itemId: item.id,
      });
      log(s, `${FAMILY.child} out sick`, "health", "escalated_urgent", "rule");
      return;
    }
    const label = input.reason === "out" ? "absent today" : "arriving late today";
    s.messages.push({ id: uid("m"), role: "parent", text: input.reason === "out" ? `${FAMILY.child} is out today, not sick.` : `${FAMILY.child} will be in later today.`, at: now() });
    s.classroom.unshift({ id: uid("c"), at: now(), classroom: FAMILY.classroom, text: `${FAMILY.child} is ${label} (reported by parent).` });
    ai(s, { text: `Got it. ${FAMILY.teacher} knows ${FAMILY.child} is ${label}. Nothing else to do.`, status: "notified" });
    log(s, `${FAMILY.child} ${label}`, "absence", "classroom_notified", "rule");
    return;
  }

  // health details
  const item = s.items.find((i) => i.id === msg.itemId);
  const parts = [
    input.where === "home" ? `${FAMILY.child} is at home` : `${FAMILY.child} is at the center`,
    input.symptoms.length ? `symptoms: ${input.symptoms.join(", ")}` : "",
    input.temp ? `temperature ${input.temp} F` : "",
    input.since ? `started ${input.since}` : "",
  ].filter(Boolean);
  const details = parts.join("; ");
  if (item) item.details = details;
  if (input.where === "home") s.classroom.unshift({ id: uid("c"), at: now(), classroom: FAMILY.classroom, text: `${FAMILY.child} is home sick today (${details.replace(/^.*?; /, "")}).` });
  s.messages.push({ id: uid("m"), role: "parent", text: details.charAt(0).toUpperCase() + details.slice(1) + ".", at: now() });
  const t = parseFloat(input.temp || "");
  const ref100 = !isNaN(t) ? `\n\nFor reference, the policy line for fever is 100.4 F, and you noted ${t} F.` : "";
  ai(s, {
    text: `Thank you. ${CENTER.director} has these details on the urgent list${input.where === "home" ? ` and ${FAMILY.teacher} knows ${FAMILY.child} is home today` : ""}. They'll confirm next steps with you here.${ref100}\n\nIf you're worried about ${FAMILY.child}'s health, please call your pediatrician. In an emergency, call 911.`,
    status: "urgent",
  });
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
