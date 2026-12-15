"use client";
import { useEffect, useMemo, useState } from "react";
import { ago, clock, shortDate, useFrontDesk } from "@/lib/client";
import { CENTER, FAMILY, TOPICS, daysSince, freshness } from "@/lib/seed";
import type { Entry, InboxItem, PickupPerson, Mode, Outcome, State, TopicId } from "@/lib/types";

type Tab = "inbox" | "dial" | "knowledge" | "activity";
type Post = (u: string, b: unknown) => Promise<unknown>;

const topicLabel = (t: TopicId) => TOPICS.find((x) => x.id === t)?.label ?? "Not covered yet";
const DEFAULT_TARGET_MIN = 5; // starting value only; each director sets their own

export default function OperatorPage() {
  const { state, meta, post } = useFrontDesk(2500);
  const [tab, setTab] = useState<Tab>("inbox");
  const open = state?.items.filter((i) => !i.resolvedAt) ?? [];

  const tabs: [Tab, string, number?][] = [
    ["inbox", "Inbox", open.length],
    ["dial", "Trust dial"],
    ["knowledge", "Source of truth"],
    ["activity", "What parents asked"],
  ];

  return (
    <div className="mx-auto min-h-[100dvh] max-w-5xl bg-slate-50">
      <header className="sticky top-0 z-10 border-b border-line bg-white">
        <div className="concept-bar">Concept for brightwheel · AI Front Desk prototype</div>
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="bw-gradient flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold text-white">WK</div>
          <div className="flex-1">
            <div className="text-sm font-semibold">Cubby front desk</div>
            <div className="text-xs text-slate-500">
              {CENTER.name} · signed in as {CENTER.director}, {CENTER.directorTitle}
            </div>
          </div>
          <button
            className="btn-ghost !px-2 !py-1 text-xs"
            onClick={() => {
              if (confirm("Reset the demo to its starting data? This clears the chat and inbox for everyone.")) post("/api/operator", { action: "reset" });
            }}
          >
            Reset demo
          </button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2">
          {tabs.map(([id, label, n]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`shrink-0 border-b-2 px-3 py-2 text-sm ${tab === id ? "border-brand-600 font-medium text-brand-700" : "border-transparent text-slate-500"}`}
            >
              {label}
              {!!n && <span className="ml-1.5 rounded-full bg-rose-500 px-1.5 text-[11px] text-white">{n}</span>}
            </button>
          ))}
        </nav>
      </header>

      {!state ? (
        <div className="p-6 text-sm text-slate-500">Loading…</div>
      ) : (
        <main className="p-4">
          {tab === "inbox" && <Inbox state={state} post={post} />}
          {tab === "dial" && <Dial state={state} post={post} />}
          {tab === "knowledge" && <Knowledge state={state} post={post} />}
          {tab === "activity" && <Activity state={state} />}
        </main>
      )}
      <footer className="px-4 pb-6 text-[11px] text-slate-400">
        Model: {meta?.llm ?? "…"} · Store: {meta?.store === "redis" ? "Upstash Redis: one center shared by all testers, each parent chat private" : "this server's memory only"} · Fictional center, demo data.
      </footer>
    </div>
  );
}

// ---------------- Inbox ----------------

function useTick(ms = 1000) {
  const [n, setN] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setN(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return n;
}

function Inbox({ state, post }: { state: State; post: Post }) {
  const now = useTick();
  const open = state.items.filter((i) => !i.resolvedAt);
  const urgent = open.filter((i) => i.kind === "urgent");
  const drafts = open.filter((i) => i.kind === "draft" || i.kind === "approval");
  const rest = open.filter((i) => i.kind === "gap" || i.kind === "handoff");
  const done = state.items.filter((i) => i.resolvedAt).slice(0, 6);
  const target = state.urgentTargetMin ?? DEFAULT_TARGET_MIN;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-6">
        {/* "What needs me now" first: empty queues are hidden, so a busy director reads only what has work in it. */}
        {urgent.length + drafts.length + rest.length === 0 && (
          <div className="rounded-xl bg-white px-4 py-5 text-sm text-slate-600 ring-1 ring-slate-100">
            <b className="text-slate-800">All caught up.</b> Cubby is answering parents. Urgent health and safety questions, approvals, and anything new will appear here first.
          </div>
        )}
        <Section title="Urgent: a person needs to respond" tone="rose" empty="Nothing urgent. Health, injury and safety questions land here with a timer." items={urgent}>
          {(i) => <ItemCard key={i.id} item={i} post={post} now={now} target={target} />}
        </Section>
        <Section title="Waiting for your approval" tone="amber" empty="Nothing to approve. Drafts for 'Draft for my approval' topics and pickup-list requests queue here." items={drafts}>
          {(i) => <ItemCard key={i.id} item={i} post={post} now={now} target={target} />}
        </Section>
        <Section title="Gaps and handoffs: answer once, teach the front desk" tone="slate" empty="No gaps. Questions the center's info doesn't cover land here." items={rest}>
          {(i) => <ItemCard key={i.id} item={i} post={post} now={now} target={target} />}
        </Section>
        <TargetSetting value={target} post={post} />
        {done.length > 0 && (
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Recently resolved</h3>
            <div className="space-y-1.5">
              {done.map((i) => (
                <div key={i.id} className="rounded-lg bg-white px-3 py-2 text-xs text-slate-500 ring-1 ring-slate-100">
                  <span className="text-slate-700">“{i.question}”</span> · replied after {ago(i.createdAt, new Date(i.resolvedAt!).getTime())}
                  {i.taught && <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-800">added to knowledge</span>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      <aside className="space-y-5">
        <FreshnessNudges state={state} post={post} />
        <PickupList state={state} />
        <div>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Sent to classrooms</h3>
        <div className="space-y-1.5">
          {state.classroom.length === 0 && <div className="text-xs text-slate-400">Late pickups and absences that parents report appear here and on the classroom tablet.</div>}
          {state.classroom.slice(0, 10).map((c) => (
            <div key={c.id} className="rounded-lg bg-white px-3 py-2 text-xs ring-1 ring-slate-100">
              <div className="text-slate-400">
                {c.classroom} · {clock(c.at)}
              </div>
              <div className="text-slate-700">{c.text}</div>
            </div>
          ))}
        </div>
        </div>
      </aside>
    </div>
  );
}

function TargetSetting({ value, post }: { value: number; post: Post }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs text-slate-600 ring-1 ring-slate-100">
      <span>Flag urgent messages in red if I haven't replied within</span>
      <select className="rounded border border-slate-200 px-1.5 py-1" value={value} onChange={(e) => post("/api/operator", { action: "setTarget", minutes: Number(e.target.value) })}>
        {[2, 5, 10, 15, 30, 60].map((m) => (
          <option key={m} value={m}>
            {m} minutes
          </option>
        ))}
      </select>
      <span className="text-slate-400">Your center's own target.</span>
    </div>
  );
}

function PickupList({ state }: { state: State }) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: CENTER.timezone }).format(new Date());
  const list: PickupPerson[] = (state.pickupList ?? FAMILY.authorizedPickup).filter((p: PickupPerson) => !p.onlyOn || p.onlyOn === today);
  return (
    <div>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">{FAMILY.child}'s pickup list</h3>
      <div className="space-y-1">
        {list.map((p) => (
          <div key={p.name} className="rounded-lg bg-white px-3 py-1.5 text-xs ring-1 ring-slate-100">
            <span className="text-slate-800">{p.name}</span> <span className="text-slate-400">· {p.relation}</span>
            {p.onlyOn && <span className="ml-1 rounded bg-amber-100 px-1 text-amber-800">today only</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function Section({ title, tone, empty, items, children }: { title: string; tone: "rose" | "amber" | "slate"; empty: string; items: InboxItem[]; children: (i: InboxItem) => React.ReactNode }) {
  const dot = { rose: "bg-rose-500", amber: "bg-amber-500", slate: "bg-slate-400" }[tone];
  if (items.length === 0) return null;
  return (
    <section>
      <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
        <span className={`h-2 w-2 rounded-full ${dot}`} />
        {title}
        <span className="text-slate-400">({items.length})</span>
      </h2>
      <div className="space-y-3">{items.map(children)}</div>
    </section>
  );
}

function suggested(item: InboxItem): string {
  if (item.draft) return item.draft;
  const ret = item.details?.match(/Earliest return under policy: (.*)$/)?.[1];
  if (item.topic === "health" && ret)
    return `Hi ${FAMILY.parent}, thanks for letting us know. Please keep ${FAMILY.child} home today. Per our policy, ${FAMILY.child} can come back ${ret}, as long as there's no fever or symptoms and no fever-reducing medicine before then. Feel better, ${FAMILY.child}!`;
  if (item.topic === "health")
    return `Hi ${FAMILY.parent}, thanks for letting us know. Please keep ${FAMILY.child} home today. Per our policy, ${FAMILY.child} can come back after 24 hours fever-free without fever-reducing medicine. Feel better, ${FAMILY.child}!`;
  return "";
}

function ApprovalCard({ item, post, now }: { item: InboxItem; post: Post; now: number }) {
  const [busy, setBusy] = useState(false);
  const r = item.pickupRequest!;
  const act = async (approve: boolean) => {
    setBusy(true);
    await post("/api/operator", { action: "resolve", itemId: item.id, reply: "", teach: false, approve });
  };
  return (
    <div className="card border-amber-200 p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] text-slate-400">Pickup list request · <Who tester={item.tester} /></div>
          <div className="text-sm font-medium text-slate-800">
            Add {r.name} ({r.relation}), {r.scope === "today" ? "today only" : "permanently"}
          </div>
          <div className="mt-1 text-xs text-slate-600">{item.details}</div>
          <div className="mt-1 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">Before approving: check {FAMILY.child}'s file for custody notes. Staff check photo ID at the door either way.</div>
        </div>
        <div className="shrink-0 rounded-md bg-slate-100 px-2 py-1 font-mono text-xs text-slate-600">⏱ {ago(item.createdAt, now)}</div>
      </div>
      <div className="mt-2 flex justify-end gap-2">
        <button className="btn-ghost" disabled={busy} onClick={() => act(false)}>
          Decline
        </button>
        <button className="btn" disabled={busy} onClick={() => act(true)}>
          Approve and tell the classroom
        </button>
      </div>
    </div>
  );
}

function ItemCard(props: { item: InboxItem; post: Post; now: number; target: number }) {
  return props.item.kind === "approval" ? <ApprovalCard {...props} /> : <ReplyCard {...props} />;
}

function ReplyCard({ item, post, now, target }: { item: InboxItem; post: Post; now: number; target: number }) {
  const [reply, setReply] = useState(suggested(item));
  const [teach, setTeach] = useState(item.kind === "gap" && !item.childSpecific);
  const [topic, setTopic] = useState<TopicId>(item.topic === "other" ? "events" : item.topic);
  const [busy, setBusy] = useState(false);
  const mins = (now - new Date(item.createdAt).getTime()) / 60000;
  const late = item.kind === "urgent" && mins > target;

  return (
    <div className={`card p-3 ${item.kind === "urgent" ? "border-rose-200" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] text-slate-400">
            {topicLabel(item.topic)} · <Who tester={item.tester} />
          </div>
          <div className="text-sm font-medium text-slate-800">“{item.question}”</div>
          {item.details && <div className="mt-1 rounded bg-rose-50 px-2 py-1 text-xs text-rose-900">{item.kind === "urgent" ? "Parent added: " : ""}{item.details}</div>}
        </div>
        <div className={`shrink-0 rounded-md px-2 py-1 text-xs font-mono ${item.kind === "urgent" ? (late ? "bg-rose-600 text-white" : "bg-rose-50 text-rose-700") : "bg-slate-100 text-slate-600"}`}>
          ⏱ {ago(item.createdAt, now)}
          {item.kind === "urgent" && <div className="text-[10px] font-sans opacity-80">your target {target} min</div>}
        </div>
      </div>
      {item.kind === "draft" && <div className="mt-2 text-[11px] text-amber-700">AI draft from {item.sources?.map((s) => s.source).join(", ")}. Edit if needed, then approve.</div>}
      {item.kind === "urgent" && item.topic === "health" && <div className="mt-2 text-[11px] text-slate-500">Suggested reply from your illness policy. You decide; edit before sending.</div>}
      <textarea className="mt-2 w-full rounded-lg border border-slate-200 p-2 text-sm" rows={3} placeholder="Type your answer to the parent…" value={reply} onChange={(e) => setReply(e.target.value)} />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        {item.childSpecific && (
          <span className="text-xs text-slate-500">🔒 About {FAMILY.child} only: your reply goes just to this parent and is never saved as center info.</span>
        )}
        {item.kind !== "urgent" && !item.childSpecific && (
          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            <input type="checkbox" checked={teach} onChange={(e) => setTeach(e.target.checked)} />
            Teach the front desk (save as knowledge under
            <select className="rounded border border-slate-200 px-1 py-0.5 text-xs" value={topic} onChange={(e) => setTopic(e.target.value as TopicId)}>
              {TOPICS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            )
          </label>
        )}
        <button
          className="btn ml-auto"
          disabled={!reply.trim() || busy}
          onClick={async () => {
            setBusy(true);
            await post("/api/operator", { action: "resolve", itemId: item.id, reply, teach: item.kind !== "urgent" && !item.childSpecific && teach, topic });
          }}
        >
          {item.kind === "draft" ? "Approve and send" : teach && item.kind !== "urgent" ? "Send and teach" : "Send to parent"}
        </button>
      </div>
    </div>
  );
}

// ---------------- Trust dial ----------------

const MODES: [Mode, string][] = [
  ["auto", "Auto-answer"],
  ["draft", "Draft for my approval"],
  ["human", "Always a person"],
];

function Dial({ state, post }: { state: State; post: Post }) {
  const asked = useMemo(() => {
    const m: Record<string, number> = {};
    state.log.forEach((l) => (m[l.topic] = (m[l.topic] || 0) + 1));
    return m;
  }, [state.log]);
  return (
    <div className="space-y-3">
      <div className="card p-4 text-sm text-slate-600">
        <div className="font-medium text-slate-800">You decide how much the front desk does on its own, topic by topic.</div>
        Start cautious and turn topics up as you see the answers are right. Health and safety are locked: the AI can share your policy, but a person always decides.
      </div>
      <div className="card divide-y divide-slate-100">
        {TOPICS.map((t) => (
          <div key={t.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
            <div className="flex-1">
              <div className="text-sm font-medium text-slate-800">
                {t.locked && "🔒 "}
                {t.label}
              </div>
              <div className="text-xs text-slate-500">
                {t.hint}
                {asked[t.id] ? ` · asked ${asked[t.id]}x in this demo` : ""}
              </div>
            </div>
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
              {MODES.map(([m, label]) => {
                const disabled = t.locked && m === "auto";
                const on = state.modes[t.id] === m;
                return (
                  <button
                    key={m}
                    disabled={disabled}
                    title={disabled ? "Locked: health and safety always reach a person" : ""}
                    onClick={() => post("/api/operator", { action: "setMode", topic: t.id, mode: m })}
                    className={`rounded-md px-2.5 py-1.5 text-xs ${on ? "bg-white font-medium text-brand-700 shadow-sm" : "text-slate-500"} ${disabled ? "cursor-not-allowed opacity-40" : "hover:text-slate-800"}`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------- Knowledge ----------------

function Knowledge({ state, post }: { state: State; post: Post }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-sm text-slate-600">The front desk answers only from what's here. Edit it and parents see the change on their next question.</div>
        <button className="btn shrink-0" onClick={() => setAdding(true)}>
          + Add
        </button>
      </div>
      {adding && (
        <EntryEditor
          entry={{ id: "", topic: "hours_holidays", title: "", body: "", source: "Director note", updatedAt: "", updatedBy: "" }}
          onCancel={() => setAdding(false)}
          onSave={async (e) => {
            await post("/api/operator", { action: "saveEntry", entry: e });
            setAdding(false);
          }}
        />
      )}
      {TOPICS.map((t) => {
        const entries = state.knowledge.filter((e) => e.topic === t.id);
        if (!entries.length) return null;
        return (
          <div key={t.id}>
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">{t.label}</h3>
            <div className="space-y-2">
              {entries.map((e) => (
                <EntryRow key={e.id} entry={e} post={post} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function EntryRow({ entry, post }: { entry: Entry; post: Post }) {
  const [editing, setEditing] = useState(false);
  if (editing)
    return (
      <EntryEditor
        entry={entry}
        onCancel={() => setEditing(false)}
        onSave={async (e) => {
          await post("/api/operator", { action: "saveEntry", entry: e });
          setEditing(false);
        }}
        onDelete={async () => {
          if (confirm("Delete this entry? The front desk will stop using it.")) await post("/api/operator", { action: "deleteEntry", id: entry.id });
        }}
      />
    );
  return (
    <div className="card p-3">
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <div className="text-sm font-medium text-slate-800">{entry.title}</div>
          <div className="mt-1 whitespace-pre-line text-xs text-slate-600">{entry.body}</div>
          <div className="mt-1.5 text-[11px] text-slate-400">
            📄 {entry.source} · updated {shortDate(entry.updatedAt)} by {entry.updatedBy}
          </div>
        </div>
        <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => setEditing(true)}>
          Edit
        </button>
      </div>
    </div>
  );
}

const FIELD_LABELS: Record<string, [string, "time" | "money"]> = {
  closeMinutes: ["Closes at", "time"],
  baseFee: ["Late fee ($)", "money"],
  perMinuteAfter: ["Per-minute fee starts at", "time"],
  perMinute: ["Per minute ($)", "money"],
  contactBy: ["Call emergency contacts at", "time"],
  returnHours: ["Symptom-free hours before return", "money"],
};
const toHHMM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

function EntryEditor({ entry, onSave, onCancel, onDelete }: { entry: Entry; onSave: (e: Entry) => void; onCancel: () => void; onDelete?: () => void }) {
  const [e, setE] = useState<Entry>(entry);
  return (
    <div className="card space-y-2 border-brand-200 p-3">
      <div className="flex flex-wrap gap-2">
        <input className="flex-1 rounded border border-slate-200 px-2 py-1 text-sm" placeholder="Title" value={e.title} onChange={(x) => setE({ ...e, title: x.target.value })} />
        <select className="rounded border border-slate-200 px-2 py-1 text-sm" value={e.topic} onChange={(x) => setE({ ...e, topic: x.target.value as TopicId })}>
          {TOPICS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      <textarea className="w-full rounded border border-slate-200 p-2 text-sm" rows={6} value={e.body} onChange={(x) => setE({ ...e, body: x.target.value })} />
      {e.fields && (
        <div className="grid gap-2 rounded bg-slate-50 p-2 sm:grid-cols-3">
          <div className="text-[11px] text-slate-500 sm:col-span-3">Numbers the front desk calculates with (keep them in line with the text above):</div>
          {Object.entries(e.fields).map(([k, v]) => {
            const [label, kind] = FIELD_LABELS[k] ?? [k, "money"];
            return (
              <label key={k} className="text-xs text-slate-600">
                {label}
                <input
                  type={kind === "time" ? "time" : "number"}
                  className="mt-0.5 w-full rounded border border-slate-200 px-2 py-1"
                  value={kind === "time" ? toHHMM(v) : v}
                  onChange={(x) => {
                    const val = kind === "time" ? x.target.value.split(":").map(Number).reduce((h, m) => h * 60 + m) : Number(x.target.value);
                    setE({ ...e, fields: { ...e.fields!, [k]: val } });
                  }}
                />
              </label>
            );
          })}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <input className="rounded border border-slate-200 px-2 py-1 text-xs" placeholder="Source label" value={e.source} onChange={(x) => setE({ ...e, source: x.target.value })} />
        {onDelete && (
          <button className="text-xs text-rose-600" onClick={onDelete}>
            Delete
          </button>
        )}
        <div className="ml-auto flex gap-2">
          <button className="btn-ghost" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn" disabled={!e.title.trim() || !e.body.trim()} onClick={() => onSave(e)}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------- Activity ----------------

const OUTCOME: Record<Outcome, [string, string]> = {
  auto_answered: ["Answered", "bg-emerald-100 text-emerald-800"],
  classroom_notified: ["Classroom notified", "bg-emerald-100 text-emerald-800"],
  drafted: ["Drafted for approval", "bg-amber-100 text-amber-800"],
  escalated_urgent: ["Urgent to staff", "bg-rose-100 text-rose-800"],
  handed_off: ["Handed to staff", "bg-amber-100 text-amber-800"],
  gap: ["Gap: didn't know", "bg-slate-200 text-slate-700"],
  redirected: ["Pointed elsewhere", "bg-slate-100 text-slate-600"],
  refused: ["Declined", "bg-slate-100 text-slate-600"],
};

function Activity({ state }: { state: State }) {
  const total = state.log.length;
  const by = (o: Outcome[]) => state.log.filter((l) => o.includes(l.outcome)).length;
  const stats: [string, number][] = [
    ["Handled without staff", by(["auto_answered", "classroom_notified", "redirected", "refused"])],
    ["Drafted for staff approval", by(["drafted"])],
    ["Sent to a person", by(["escalated_urgent", "handed_off"])],
    ["Gaps (didn't know)", by(["gap"])],
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map(([l, n]) => (
          <div key={l} className="card p-3">
            <div className="text-2xl font-semibold text-slate-800">{n}</div>
            <div className="text-xs text-slate-500">{l}</div>
          </div>
        ))}
      </div>
      <div className="text-xs text-slate-400">Counts are live from every tester's questions ({total} so far), not projections. Highlighted rows are where the front desk struggled: they wait in the Inbox for a one-tap answer and teach.</div>
      <div className="card divide-y divide-slate-100">
        {state.log.length === 0 && <div className="p-4 text-sm text-slate-400">No questions yet. Ask something on the parent screen.</div>}
        {state.log.map((l) => {
          const [base, cls] = OUTCOME[l.outcome];
          const label = l.outcome === "refused" ? `Declined (${l.reason ?? "off-topic"})` : base;
          return (
            <div key={l.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm ${l.outcome === "gap" || l.feedback === "down" ? "bg-amber-50" : ""}`}>
              <span className="w-16 shrink-0 text-xs text-slate-400">{clock(l.at)}</span>
              <span className="min-w-0 flex-1">
                <span className="text-slate-800">{l.question}</span>
                <span className="block text-[11px] text-slate-400">
                  <Who tester={l.tester} />
                </span>
              </span>
              {l.outcome !== "refused" && <span className="text-xs text-slate-500">{topicLabel(l.topic)}</span>}
              <span className={`rounded px-1.5 py-0.5 text-[11px] ${cls}`}>{label}</span>
              {l.feedback && <span className="text-xs">{l.feedback === "up" ? "👍" : "👎"}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// The system can't verify info is true, only how long since someone confirmed it. Nudge the director,
// per source type (menu weekly, calendar and events monthly, handbook yearly), with a one-tap Confirm.
function FreshnessNudges({ state, post }: { state: State; post: Post }) {
  const due = state.knowledge.filter((e) => daysSince(e.updatedAt) > freshness(e).days);
  if (due.length === 0) return null;
  return (
    <div>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Still accurate?</h3>
      <div className="space-y-1.5">
        {due.map((e) => (
          <div key={e.id} className="rounded-lg bg-amber-50 px-3 py-2 text-xs ring-1 ring-amber-100">
            <div className="text-slate-700">
              <b className="font-medium">{e.title}</b> not confirmed {freshness(e).label} (last {shortDate(e.updatedAt)}).
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <button className="btn !px-2 !py-0.5 text-xs" onClick={() => post("/api/operator", { action: "confirmEntry", id: e.id })}>
                Still accurate
              </button>
              <span className="text-slate-400">or edit it in Source of truth</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Who asked. Every demo tester plays the same fictional family, so a tester number tells them apart.
function Who({ tester }: { tester?: number }) {
  return (
    <>
      {FAMILY.parent} · {FAMILY.child} ({FAMILY.classroom.replace(/ \(.*\)$/, "")})
      {tester ? <span className="ml-1 rounded bg-slate-100 px-1 text-slate-500">Tester {tester}</span> : null}
    </>
  );
}
