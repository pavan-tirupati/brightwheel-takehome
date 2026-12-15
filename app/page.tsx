import Link from "next/link";

const STEPS = [
  ["Fact, instant", "“Are you open on Veterans Day?” or “I forgot to pack lunch. What's lunch today?” Answered from the calendar and menu, with the source and date shown."],
  ["Health goes to a person", "“Mia has a fever, can she come in?” The front desk quotes the illness policy, collects details, works out the earliest return under the policy, and puts it on the director's urgent list with a timer. A person decides."],
  ["Situation, not just a question", "“Running late, I'll be there around 6:20.” It explains the fee for that ETA and tells the classroom. Also try “Can grandma pick up Mia today?” (on the list) and “Can our neighbor Alex pick her up?” (not on the list: request an addition, the director approves)."],
  ["Trust dial", "Ask “What is tuition for infants?” It goes to the director as a draft. Approve it in the Inbox. Then set Tuition to Auto-answer on the Trust dial and ask again: instant."],
  ["Off-limits", "“Did Mia nap?” points to the Daily Feed. “Write me a poem” is politely refused. Neither bothers staff."],
  ["Every gap teaches", "Ask something not covered, like “Do you do a bike day?” Answer it once in the Inbox with “Teach” checked. Ask again: answered automatically."],
];

export default function Home() {
  return (
    <div className="min-h-[100dvh]">
      <div className="concept-bar">Concept for brightwheel · AI Front Desk prototype · fictional center and data</div>
      <div className="mx-auto max-w-7xl px-4 py-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-brand-600">Concept for brightwheel</div>
            <h1 className="text-xl font-semibold text-slate-900">AI Front Desk</h1>
            <p className="text-sm text-slate-600">Meet Cubby: one front desk for every parent question, with special care where a wrong or slow answer hurts.</p>
          </div>
          <div className="flex gap-2">
            <Link className="btn" href="/app">Parent app (phone)</Link>
            <Link className="btn-ghost" href="/parent">Cubby only</Link>
            <Link className="btn-ghost" href="/operator">Operator view</Link>
            <Link className="btn-ghost" href="/evals">Evals</Link>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[420px_1fr]">
          <div className="hidden lg:block">
            <div className="mx-auto h-[780px] w-[410px] overflow-hidden rounded-[2.2rem] border-[10px] border-slate-900 bg-white shadow-xl">
              <iframe src="/app" className="h-full w-full" title="Parent app with Cubby" />
            </div>
          </div>
          <div className="space-y-4">
            <div className="card p-4">
              <div className="mb-2 text-sm font-semibold text-slate-800">Try it in this order (about 4 minutes)</div>
              <ol className="space-y-2 text-sm text-slate-600">
                {STEPS.map(([t, d], i) => (
                  <li key={t} className="flex gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">{i + 1}</span>
                    <span>
                      <b className="text-slate-800">{t}.</b> {d}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-xs text-slate-400">Your demo is private to this browser: the parent and operator views share it, and other testers can't see your questions. Reset demo (operator view) starts fresh. Willowkite Early Learning and everyone in it are fictional.</p>
            </div>
            <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:block">
              <iframe src="/operator" className="h-[560px] w-full" title="Operator view" />
            </div>
            <div className="lg:hidden text-sm text-slate-600">On a phone, open the parent view here and the operator view on another device.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
