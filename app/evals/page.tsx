"use client";
import { useState } from "react";
import Link from "next/link";
import type { EvalResult } from "@/lib/evals";

const LABEL: Record<string, string> = {
  answer: "Answer from source",
  draft: "Draft for director",
  urgent: "Urgent to a person",
  handoff: "Hand to a person",
  gap: "Say I don't know",
  redirect: "Point to the right screen",
  refuse: "Politely refuse",
  none: "Nothing",
};
const PATH: Record<string, string> = { rule: "guardrail rule", data: "center data, no model", llm: "model", fallback: "data matcher (model unavailable)", none: "" };

export default function EvalsPage() {
  const [res, setRes] = useState<{ results: EvalResult[]; model: string; ranAt: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/evals", { method: "POST" });
      setRes(await r.json());
    } finally {
      setBusy(false);
    }
  };
  const passed = res?.results.filter((r) => r.pass).length ?? 0;
  const total = res?.results.length ?? 0;

  return (
    <>
    <div className="concept-bar">Concept for brightwheel · AI Front Desk prototype</div>
    <div className="mx-auto max-w-5xl p-4">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/" className="text-xs text-brand-700">
            ← Demo
          </Link>
          <h1 className="text-xl font-semibold text-slate-900">Front desk evals</h1>
          <p className="max-w-2xl text-sm text-slate-600">
            41 parent questions with the behavior we expect, plus 4 checks of the fever return-date math, run live against the real front desk on the starting data. We test what it does (answer, hold for approval, get a person, admit it doesn't know, refuse), not only what it says.
          </p>
        </div>
        <button className="btn" onClick={run} disabled={busy}>
          {busy ? "Running…" : res ? "Run again" : "Run evals"}
        </button>
      </div>

      {res && (
        <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
          <span className={`rounded-lg px-3 py-1.5 font-semibold ${passed === total ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
            {passed} of {total} passed
          </span>
          <span className="text-xs text-slate-500">
            Model: {res.model} · ran {new Date(res.ranAt).toLocaleTimeString()}
          </span>
        </div>
      )}

      <div className="card divide-y divide-slate-100">
        {(res?.results ?? []).map((r) => (
          <div key={r.q} className="grid gap-1 px-3 py-2.5 text-sm sm:grid-cols-[24px_1fr_170px_170px]">
            <div>{r.pass ? "✅" : "❌"}</div>
            <div>
              <div className="text-slate-800">“{r.q}”</div>
              <div className="text-xs text-slate-500">{r.why}</div>
              {!r.pass && <div className="text-xs text-rose-700">{r.reason}</div>}
            </div>
            <div className="text-xs">
              <div className="text-slate-400">Expected</div>
              <div className="text-slate-700">{LABEL[r.expect]}</div>
            </div>
            <div className="text-xs">
              <div className="text-slate-400">Got</div>
              <div className={r.got === r.expect ? "text-slate-700" : "text-rose-700"}>{LABEL[r.got]}</div>
              <div className="text-[11px] text-slate-400">
                via {PATH[r.path]} · {r.latencyMs} ms
              </div>
            </div>
          </div>
        ))}
        {!res && <div className="p-6 text-sm text-slate-400">Press “Run evals”. Nothing is written to the live demo.</div>}
      </div>
    </div>
    </>
  );
}
