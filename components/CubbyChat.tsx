"use client";
import { useEffect, useRef, useState } from "react";
import { clock, shortDate, useFrontDesk } from "@/lib/client";
import { ASSISTANT, CENTER, FAMILY } from "@/lib/seed";
import { suggestions } from "@/lib/suggest";
import type { Card, Message } from "@/lib/types";
import { CubbyMark } from "@/components/CubbyMark";


const STATUS: Record<string, { text: string; cls: string }> = {
  answered: { text: "Answered from the center's own info", cls: "text-emerald-700" },
  pending_review: { text: `Waiting for ${CENTER.director} to confirm`, cls: "text-amber-700" },
  urgent: { text: `With ${CENTER.director}, priority`, cls: "text-rose-700" },
  escalated: { text: `Sent to ${CENTER.director}`, cls: "text-amber-700" },
  gap: { text: "Not in the center's info. Sent to staff", cls: "text-slate-600" },
  redirect: { text: "Pointed you to the right place", cls: "text-slate-600" },
  notified: { text: "Classroom notified", cls: "text-emerald-700" },
  refused: { text: "Outside what Cubby does", cls: "text-slate-500" },
};

export default function CubbyChat({ onBack, inApp, firstQuestion }: { onBack?: () => void; inApp?: boolean; firstQuestion?: string } = {}) {
  const { state, post } = useFrontDesk(2500);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const scroller = useRef<HTMLElement>(null);
  const count = state?.messages.length ?? 0;

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [count, sending]);

  const asked = useRef(false);
  useEffect(() => {
    if (firstQuestion && state && !asked.current) {
      asked.current = true;
      ask(firstQuestion);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstQuestion, state]);

  async function ask(q: string) {
    if (!q.trim() || sending) return;
    setText("");
    setSending(true);
    setPending(q.trim());
    try {
      await post("/api/ask", { question: q });
    } finally {
      setSending(false);
      setPending(null);
    }
  }

  return (
    <div className={`mx-auto flex h-[100dvh] max-w-md flex-col bg-white ${inApp ? "" : "sm:border-x sm:border-slate-200"}`}>
      {!inApp && <div className="concept-bar">Concept for brightwheel · AI Front Desk prototype</div>}
      <header className="bw-gradient flex items-center gap-3 px-4 py-3 text-white">
        {onBack && (
          <button onClick={onBack} aria-label="Back to Messages" className="-ml-1 mr-0.5 text-2xl leading-none text-white/90">
            ‹
          </button>
        )}
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white">
          <CubbyMark size={24} />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-1.5 text-sm font-semibold leading-tight">
            {ASSISTANT.name}
            <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-medium">{ASSISTANT.label}</span>
          </div>
          <div className="text-xs text-white/80">{CENTER.name} · instant answers, a person for anything sensitive</div>
        </div>
      </header>
      <div className="border-b border-slate-100 bg-brand-50 px-4 py-1.5 text-[11px] text-brand-900">
        Signed in as {FAMILY.parent}, parent of {FAMILY.child} · {FAMILY.classroom}. Fictional demo center.
      </div>

      <main ref={scroller} className="flex-1 space-y-3 overflow-y-auto px-3 py-4">
        {state?.messages.map((m) => <Bubble key={m.id} m={m} post={post} />)}
        {pending && (
          <div className="flex justify-end">
            <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand-600 px-4 py-2 text-sm text-white whitespace-pre-line">{pending}</div>
          </div>
        )}
        {sending && (
          <div className="flex">
            <div className="rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-2 text-sm text-slate-500">Checking the center's handbook and calendar…</div>
          </div>
        )}
      </main>

      <div className="border-t border-slate-100 bg-white">
        <div className="flex gap-2 overflow-x-auto px-3 pt-2 pb-1 [scrollbar-width:none]">
          {(state ? suggestions(state.knowledge) : []).map((s) => (
            <button key={s} className="chip shrink-0 !py-1 text-xs" onClick={() => ask(s)} disabled={sending}>
              {s}
            </button>
          ))}
        </div>
        <form
          className="flex items-center gap-2 p-3 pt-2"
          onSubmit={(e) => {
            e.preventDefault();
            ask(text);
          }}
        >
          <input
            className="flex-1 rounded-full border border-slate-200 bg-slate-50 px-4 py-2.5 text-[16px] outline-none focus:border-brand-500 focus:bg-white"
            placeholder={`Ask ${ASSISTANT.name}…`}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <Mic onText={(t) => setText(t)} />
          <button className="btn rounded-full px-4" disabled={sending || !text.trim()}>
            Send
          </button>
        </form>
      </div>
    </div>
  );
}

function Bubble({ m, post }: { m: Message; post: (u: string, b: unknown) => Promise<unknown> }) {
  // Greeting leads with help; how Cubby works is one tap away, not a disclaimer up front.
  if (m.id === "welcome")
    return (
      <div className="flex flex-col items-start">
        <div className="mb-1 ml-1 inline-flex items-center gap-1 text-[11px] text-slate-500">
          <CubbyMark size={14} /> <span className="font-medium text-brand-700">{ASSISTANT.name}</span>
        </div>
        <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-2 text-sm text-slate-800">
          Hi {FAMILY.parent}! What can I help with today?
          <Collapsible title={`How ${ASSISTANT.name} answers`}>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-slate-600">
              <li>Only from {CENTER.name}'s own handbook, calendar and menu, with the source shown.</li>
              <li>If it's not there, {ASSISTANT.name} says so and asks staff.</li>
              <li>Health, injuries and safety always go to a person.</li>
            </ul>
          </Collapsible>
        </div>
      </div>
    );
  if (m.role === "parent")
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand-600 px-4 py-2 text-sm text-white whitespace-pre-line">{m.text}</div>
      </div>
    );

  const staff = m.role === "staff";
  const st = m.status ? STATUS[m.status] : null;
  return (
    <div className="flex flex-col items-start">
      <div className="mb-1 ml-1 text-[11px] text-slate-500">
        {staff ? (
          <span className="font-medium text-brand-700">
            {CENTER.director}, {CENTER.directorTitle} <span className="ml-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-800">a person</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1">
            <CubbyMark size={14} />
            <span className="font-medium text-brand-700">{ASSISTANT.name}</span> · {ASSISTANT.label}
          </span>
        )}{" "}
        · {clock(m.at)}
      </div>
      <div className={`max-w-[90%] rounded-2xl rounded-bl-sm px-4 py-2.5 text-sm whitespace-pre-line ${staff ? "border border-brand-100 bg-brand-50" : "bg-slate-100"}`}>
        {m.text}
        {m.card && (m.cardCollapsed ? <Collapsible title={`See ${m.card.title.toLowerCase()}`}><AnswerCard card={m.card} spaced={false} /></Collapsible> : <AnswerCard card={m.card} spaced={!!m.text} />)}
        {m.footnote && <div className="mt-2 text-[11px] text-slate-500">{m.footnote}</div>}
        {!!m.sources?.length && (
          <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-200 pt-2">
            {m.sources.map((s) => (
              <span key={s.id} className="rounded-md bg-white px-2 py-0.5 text-[11px] text-slate-600 ring-1 ring-slate-200">
                📄 {s.source} · updated {shortDate(s.updatedAt)}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="ml-1 mt-1 flex items-center gap-3 text-[11px]">
        {st && <span className={st.cls}>● {st.text}</span>}
        {(m.status === "answered" || m.status === "notified") && m.question && <Thumbs m={m} post={post} />}
      </div>
      {m.flow && !m.flowDone && <Flow m={m} post={post} />}
    </div>
  );
}

// Cubby's mark: a small cubby shelf (four compartments), in brightwheel indigo. No mascot.
function Collapsible({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2">
      <button className="text-xs font-medium text-brand-700" onClick={() => setOpen(!open)}>
        {open ? "▾" : "▸"} {title}
      </button>
      {open && <div className="mt-1.5">{children}</div>}
    </div>
  );
}

function AnswerCard({ card, spaced }: { card: Card; spaced: boolean }) {
  const rows = card.rows as (string | [string, string])[];
  return (
    <div className={`${spaced ? "mt-2" : ""} overflow-hidden rounded-xl bg-white ring-1 ring-slate-200`}>
      {card.verdict && (
        <div className={`px-3 py-2.5 ${{ good: "bg-emerald-50", bad: "bg-rose-50", warn: "bg-amber-50", info: "bg-brand-50" }[card.verdict.tone]}`}>
          <div className={`text-lg font-bold leading-tight ${{ good: "text-emerald-700", bad: "text-rose-700", warn: "text-amber-700", info: "text-brand-700" }[card.verdict.tone]}`}>
            {{ good: "✓ ", bad: "✕ ", warn: "! ", info: "" }[card.verdict.tone]}
            {card.verdict.label}
          </div>
          {card.verdict.detail && <div className="mt-0.5 text-xs text-slate-600">{card.verdict.detail}</div>}
        </div>
      )}
      <div className="border-t border-line bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-900">{card.title}</div>
      <div className="divide-y divide-slate-100">
        {rows.map((r, i) =>
          Array.isArray(r) ? (
            <div key={i} className="flex gap-3 px-3 py-1.5 text-[13px]">
              <span className="w-28 shrink-0 text-slate-500">{r[0]}</span>
              <span className="font-medium text-slate-800">{r[1]}</span>
            </div>
          ) : (
            <div key={i} className="px-3 py-1.5 text-[13px] text-slate-800">
              {r}
            </div>
          ),
        )}
      </div>
    </div>
  );
}

function Thumbs({ m, post }: { m: Message; post: (u: string, b: unknown) => Promise<unknown> }) {
  if (m.feedback) return <span className="text-slate-400">{m.feedback === "up" ? "Thanks for the feedback" : "Thanks. The director will take a look."}</span>;
  return (
    <span className="flex items-center gap-1 text-slate-400">
      Helpful?
      <button aria-label="Helpful" className="rounded px-1 hover:bg-slate-100" onClick={() => post("/api/feedback", { messageId: m.id, value: "up" })}>
        👍
      </button>
      <button aria-label="Not helpful" className="rounded px-1 hover:bg-slate-100" onClick={() => post("/api/feedback", { messageId: m.id, value: "down" })}>
        👎
      </button>
    </span>
  );
}

function Flow({ m, post }: { m: Message; post: (u: string, b: unknown) => Promise<unknown> }) {
  const send = (input: unknown) => post("/api/flow", { messageId: m.id, input });

  if (m.flow === "check") {
    return (
      <div className="mt-1.5">
        <button className="chip !py-1 text-xs" onClick={() => send({ type: "check" })}>
          Check with staff
        </button>
      </div>
    );
  }

  if (m.flow === "late") {
    const opts = [
      ["6:05 PM", 18 * 60 + 5],
      ["6:15 PM", 18 * 60 + 15],
      ["6:25 PM", 18 * 60 + 25],
      ["6:40 PM", 18 * 60 + 40],
    ] as const;
    return (
      <div className="card mt-2 w-[90%] p-3">
        <div className="mb-2 text-xs font-medium text-slate-700">When will you get here? I'll tell {FAMILY.teacher}.</div>
        <div className="flex flex-wrap gap-2">
          {opts.map(([l, v]) => (
            <button key={l} className="chip" onClick={() => send({ type: "late", eta: v })}>
              {l} <span className="ml-1 text-slate-500">· {lateFeeLabel(v)}</span>
            </button>
          ))}
          <LateOther onPick={(v) => send({ type: "late", eta: v })} />
        </div>
      </div>
    );
  }

  if (m.flow === "absence") {
    return (
      <div className="card mt-2 w-[90%] p-3">
        <div className="mb-2 text-xs font-medium text-slate-700">What should I tell {FAMILY.teacher}?</div>
        <div className="flex flex-wrap gap-2">
          <button className="chip" onClick={() => send({ type: "absence", reason: "out" })}>Out today, not sick</button>
          <button className="chip" onClick={() => send({ type: "absence", reason: "sick" })}>Out sick</button>
          <button className="chip" onClick={() => send({ type: "absence", reason: "late_arrival" })}>Coming in late</button>
        </div>
      </div>
    );
  }

  if (m.flow === "add_pickup") return <AddPickupForm onSubmit={send} />;

  return <HealthForm onSubmit={send} />;
}

function AddPickupForm({ onSubmit }: { onSubmit: (input: unknown) => void }) {
  const [name, setName] = useState("");
  const [relation, setRelation] = useState("");
  const [scope, setScope] = useState<"today" | "permanent">("today");
  return (
    <div className="card mt-2 w-[92%] space-y-2 p-3 text-xs">
      <div className="font-medium text-slate-700">Add someone to {FAMILY.child}'s pickup list</div>
      <input className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-[16px]" placeholder="Full name (as on their photo ID)" value={name} onChange={(e) => setName(e.target.value)} />
      <input className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-[16px]" placeholder="Relationship (e.g. neighbor, aunt)" value={relation} onChange={(e) => setRelation(e.target.value)} />
      <div className="flex gap-2">
        <button className={`chip ${scope === "today" ? "chip-on" : ""}`} onClick={() => setScope("today")}>Just today</button>
        <button className={`chip ${scope === "permanent" ? "chip-on" : ""}`} onClick={() => setScope("permanent")}>Permanent</button>
      </div>
      <button className="btn w-full" disabled={name.trim().split(/\s+/).length < 2} onClick={() => onSubmit({ type: "add_pickup", name, relation, scope })}>
        Send to {CENTER.director} for approval
      </button>
      <div className="text-[11px] text-slate-400">A person approves every addition. They'll need photo ID at the door.</div>
    </div>
  );
}

// Same rule as the server (Handbook 5.3: $15 after 6:00 PM, plus $1 a minute after 6:15 PM), shown on each choice.
function lateFeeLabel(eta: number): string {
  if (eta <= 18 * 60) return "no fee";
  return `$${15 + Math.max(0, eta - (18 * 60 + 15))} fee`;
}

function LateOther({ onPick }: { onPick: (min: number) => void }) {
  const [v, setV] = useState("");
  return (
    <span className="inline-flex items-center gap-1">
      <input type="time" className="rounded-lg border border-slate-200 px-2 py-1 text-sm" value={v} onChange={(e) => setV(e.target.value)} />
      <button
        className="btn !px-2 !py-1"
        disabled={!v}
        onClick={() => {
          const [h, mm] = v.split(":").map(Number);
          onPick(h * 60 + mm);
        }}
      >
        OK
      </button>
    </span>
  );
}

const SYMPTOMS = ["Fever", "Vomiting", "Diarrhea", "Rash", "Cough or cold", "Pink eye", "Other"];

function HealthForm({ onSubmit }: { onSubmit: (input: unknown) => void }) {
  const [where, setWhere] = useState<"home" | "center" | null>(null);
  const [sym, setSym] = useState<string[]>([]);
  const [temp, setTemp] = useState("");
  const [last, setLast] = useState<"" | "now" | "0" | "1" | "2">("");
  const [lastTime, setLastTime] = useState("");
  const toggle = (s: string) => setSym((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]));
  return (
    <div className="card mt-2 w-[92%] space-y-3 p-3 text-xs">
      <div className="font-medium text-slate-700">Tell me when it last showed, and I'll give you the exact day and time {FAMILY.child} can come back</div>
      <div>
        <div className="mb-1 text-slate-500">Where is {FAMILY.child} now?</div>
        <div className="flex gap-2">
          <button className={`chip ${where === "home" ? "chip-on" : ""}`} onClick={() => setWhere("home")}>At home</button>
          <button className={`chip ${where === "center" ? "chip-on" : ""}`} onClick={() => setWhere("center")}>At the center</button>
        </div>
      </div>
      <div>
        <div className="mb-1 text-slate-500">Symptoms</div>
        <div className="flex flex-wrap gap-1.5">
          {SYMPTOMS.map((s) => (
            <button key={s} className={`chip !py-1 ${sym.includes(s) ? "chip-on" : ""}`} onClick={() => toggle(s)}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-slate-500">Temp (F)</label>
        <input inputMode="decimal" className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-[16px]" placeholder="101.2" value={temp} onChange={(e) => setTemp(e.target.value)} />

      </div>
      <div>
        <div className="mb-1 text-slate-500">When did the fever or symptom last show?</div>
        <div className="flex flex-wrap items-center gap-1.5">
          {([["now", "Still now"], ["0", "Earlier today"], ["1", "Yesterday"], ["2", "2 days ago"]] as const).map(([v, l]) => (
            <button key={v} className={`chip !py-1 ${last === v ? "chip-on" : ""}`} onClick={() => setLast(v)}>
              {l}
            </button>
          ))}
          {last && last !== "now" && (
            <input type="time" className="rounded-lg border border-slate-200 px-2 py-1 text-[14px]" value={lastTime} onChange={(e) => setLastTime(e.target.value)} />
          )}
        </div>
      </div>
      <button
        className="btn w-full"
        disabled={!where || (!!last && last !== "now" && !lastTime)}
        onClick={() => {
          onSubmit({ type: "health", where, symptoms: sym, temp: temp.trim() || undefined, ongoing: last === "now" || undefined, lastDaysAgo: last && last !== "now" ? Number(last) : undefined, lastTime: last && last !== "now" ? lastTime : undefined });
        }}
      >
        Send to {CENTER.director}
      </button>
    </div>
  );
}

// Voice input via the browser's built-in speech recognition (Chrome, Safari). Hidden where unsupported.
function Mic({ onText }: { onText: (t: string) => void }) {
  const [ok, setOk] = useState(false);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    setOk(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);
  if (!ok) return null;
  return (
    <button
      type="button"
      aria-label="Speak your question"
      className={`flex h-10 w-10 items-center justify-center rounded-full border ${on ? "border-rose-300 bg-rose-50" : "border-slate-200"}`}
      onClick={() => {
        const w = window as unknown as Record<string, new () => {
          lang: string; interimResults: boolean; start: () => void;
          onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void;
        }>;
        const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
        const r = new SR();
        r.lang = "en-US";
        r.interimResults = true;
        r.onresult = (e) => onText(Array.from(e.results).map((x) => x[0].transcript).join(""));
        r.onend = () => setOn(false);
        setOn(true);
        r.start();
      }}
    >
      🎤
    </button>
  );
}
