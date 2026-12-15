"use client";
// Placeholder parent-app shell: shows where Cubby would live inside the existing parent app.
// Structure only (home, menu, messages, payments). All names and data are fictional.
import { useState } from "react";
import CubbyChat from "@/components/CubbyChat";
import { CubbyMark } from "@/components/CubbyMark";
import { useFrontDesk } from "@/lib/client";
import { ASSISTANT, CENTER, FAMILY } from "@/lib/seed";

type Screen = "home" | "messages" | "payments" | "cubby" | "thread";

const STARTERS = ["Are you open on Christmas Eve?", "What's lunch today?", "Running late for pickup"];

export default function ParentApp() {
  const [screen, setScreen] = useState<Screen>("home");
  const [menu, setMenu] = useState(false);
  const [first, setFirst] = useState<string | undefined>();
  const [back, setBack] = useState<Screen>("home");
  const { state } = useFrontDesk(5000);
  const last = [...(state?.messages ?? [])].reverse().find((m) => m.role !== "parent");
  // Exits: anything Cubby handed to a person, or did for the parent, also shows up where parents already look.
  const updates = (state?.messages ?? [])
    .filter((m) => m.role === "staff" || (m.role === "ai" && (m.status === "notified" || m.status === "urgent" || m.status === "escalated" || m.status === "pending_review")))
    .slice(-3)
    .reverse()
    .map((m) =>
      m.role === "staff"
        ? { from: CENTER.director, text: m.text, tone: "staff" }
        : m.status === "notified"
          ? { from: ASSISTANT.name, text: m.card?.verdict ? `${m.card.verdict.detail ?? ""}. ${m.card.verdict.label}.` : `Told ${FAMILY.teacher}.`, tone: "done" }
          : { from: ASSISTANT.name, text: `Passed to ${CENTER.director}. You'll get the reply here.`, tone: "wait" },
    );
  const preview = last?.card?.verdict?.label ?? last?.card?.title ?? last?.text ?? `Hi ${FAMILY.parent}, ask me anything about ${CENTER.name}.`;

  function openCubby(from: Screen, q?: string) {
    setFirst(q);
    setBack(from);
    setScreen("cubby");
  }
  function go(s: Screen) {
    setMenu(false);
    setScreen(s);
  }

  if (screen === "cubby") {
    return (
      <Frame>
        <CubbyChat key={first ?? "open"} inApp firstQuestion={first} onBack={() => setScreen(back)} />
      </Frame>
    );
  }

  return (
    <Frame>
      <div className="relative flex h-[100dvh] flex-col bg-slate-50">
        <div className="concept-bar">Concept mock of a parent app · not brightwheel's real app · fictional data</div>
        <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
          <button aria-label="Menu" onClick={() => setMenu(true)} className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-700">
            ☰
          </button>
          <div className="flex-1 text-center text-base font-semibold text-slate-900">
            {screen === "home" ? <span className="text-brand-600">Parent app</span> : screen === "messages" ? "Messages" : screen === "payments" ? "Payments" : "Staff & Admins"}
          </div>
          <div className="w-9" />
        </header>

        <main className="flex-1 space-y-4 overflow-y-auto p-4">
          {screen === "home" && (
            <>
              <section className="overflow-hidden rounded-xl border border-brand-100 bg-white shadow-sm">
                <div className="bw-gradient flex items-center gap-3 px-4 py-3 text-white">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white">
                    <CubbyMark size={30} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5 text-sm font-semibold">
                      Ask {ASSISTANT.name} <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-medium">New</span>
                    </div>
                    <div className="text-xs text-white/85">{CENTER.name}'s front desk, any time. A person for anything sensitive.</div>
                  </div>
                </div>
                <div className="space-y-2 p-3">
                  <button onClick={() => openCubby("home")} className="w-full rounded-full border border-slate-200 bg-slate-50 px-4 py-2.5 text-left text-sm text-slate-400">
                    Ask about hours, lunch, pickup, sick days…
                  </button>
                  <div className="flex flex-wrap gap-1.5">
                    {STARTERS.map((s) => (
                      <button key={s} className="chip !py-1 text-xs" onClick={() => openCubby("home", s)}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {updates.length > 0 && (
                <Card title="Updates from Cubby">
                  {updates.map((u, i) => (
                    <button key={i} onClick={() => go("messages")} className="flex w-full items-start gap-2 border-b border-slate-100 px-4 py-2.5 text-left text-sm last:border-0">
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${u.tone === "done" ? "bg-emerald-500" : u.tone === "wait" ? "bg-amber-500" : "bg-brand-500"}`} />
                      <span className="text-slate-700">
                        <b className="font-medium">{u.from}:</b> {u.text}
                      </span>
                    </button>
                  ))}
                </Card>
              )}

              <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center gap-2 px-4 pt-3 text-xs text-slate-500">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-[10px] font-medium text-slate-600">DR</span>
                  {CENTER.director} posted an event · Dec 8
                </div>
                <div className="px-4 py-2">
                  <div className="text-sm font-semibold text-slate-900">Petting zoo visit, Fri Dec 18</div>
                  <div className="text-sm text-slate-600">10:00 to 11:30 AM on the playground. Permission slip due Wed Dec 16.</div>
                </div>
                <div className="flex gap-1.5 border-t border-slate-100 px-3 py-2">
                  <span className="mr-auto self-center text-xs text-slate-400">Ask about this</span>
                  <button className="chip !py-1 text-xs" onClick={() => openCubby("home", "Do I need a permission slip for the petting zoo?")}>
                    Slip needed?
                  </button>
                  <button className="chip !py-1 text-xs" onClick={() => openCubby("home", "What if Mia has animal allergies at the petting zoo?")}>
                    Allergies?
                  </button>
                </div>
              </section>

              <Card title="My children">
                <Row initials="M" title={`${FAMILY.child} · ${FAMILY.classroom}`} sub={CENTER.name} onClick={() => go("messages")} badge="›" />
              </Card>

              <Card title="School payments">
                <div className="flex items-center justify-between px-4 py-3 text-sm">
                  <span className="text-slate-600">Autopay is on</span>
                  <button className="text-brand-600" onClick={() => go("payments")}>
                    View ›
                  </button>
                </div>
              </Card>
            </>
          )}

          {screen === "messages" && (
            <div className="-mx-4 -mt-4 divide-y divide-slate-200 border-b border-slate-200 bg-white">
              <button onClick={() => openCubby("messages")} className="flex w-full items-center gap-3 bg-brand-50/60 px-4 py-3 text-left">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-brand-100">
                  <CubbyMark size={30} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    {ASSISTANT.name} <span className="rounded-full bg-brand-100 px-1.5 py-0.5 text-[10px] font-medium text-brand-700">{ASSISTANT.label}</span>
                    <span className="ml-auto text-[11px] font-normal text-slate-400">Pinned</span>
                  </div>
                  <div className="truncate text-sm text-slate-600">{preview}</div>
                </div>
              </button>
              <Thread who={`${FAMILY.child} · Staff & Admins`} from={FAMILY.teacher} text="Great day at the sensory table! Photos are in the feed." onClick={() => go("thread")} />
              <Thread
                who={`${FAMILY.child} · Admins only`}
                from={updates[0]?.from ?? CENTER.director}
                admin
                unread={updates.length > 0}
                text={updates[0]?.text ?? "Reminder: holiday schedule is posted for Dec 24 and 25."}
                onClick={() => go("thread")}
              />
            </div>
          )}

          {screen === "thread" && (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">
              Regular staff messaging stays as it is today. When a person is needed, {ASSISTANT.name} hands off into this thread with the details already collected, and the staff reply lands here too. Nothing new to check.
              <button className="mt-3 block text-brand-600" onClick={() => go("messages")}>
                ‹ Back to Messages
              </button>
            </div>
          )}

          {screen === "payments" && (
            <>
              <Card title="My current balance">
                <div className="px-4 py-3 text-sm text-slate-600">Placeholder for the existing payments screen.</div>
              </Card>
              <button onClick={() => openCubby("payments", "How much is the late pickup fee?")} className="flex w-full items-center gap-3 rounded-xl border border-brand-100 bg-white p-3 text-left shadow-sm">
                <CubbyMark size={28} />
                <span className="flex-1 text-sm text-slate-700">
                  Question about a fee or tuition? <span className="text-brand-600">Ask {ASSISTANT.name} ›</span>
                </span>
              </button>
            </>
          )}
        </main>

        {screen === "home" && (
          <div className="border-t border-slate-200 bg-white p-3">
            <button className="btn w-full" disabled>
              Check in/out
            </button>
          </div>
        )}

        {menu && (
          <div className="absolute inset-0 z-10 flex" onClick={() => setMenu(false)}>
            <nav className="w-4/5 bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
              <div className="bw-gradient px-5 pb-5 pt-6 text-white">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-sm font-semibold text-slate-700">J</div>
                <div className="mt-2 text-base font-semibold">{FAMILY.parent}</div>
                <div className="text-xs text-white/80">Fictional demo parent</div>
              </div>
              <ul className="py-2 text-[15px] text-slate-800">
                <MenuItem label="Home" onClick={() => go("home")} />
                <MenuItem label="Messages" onClick={() => go("messages")} />
                <MenuItem
                  label={`Ask ${ASSISTANT.name}`}
                  onClick={() => {
                    setMenu(false);
                    openCubby("home");
                  }}
                  extra={<CubbyMark size={18} />}
                />
                <MenuItem label="Payments" onClick={() => go("payments")} />
                <MenuItem label="Paperwork" muted />
                <MenuItem label="Settings" muted />
                <MenuItem
                  label="Help"
                  onClick={() => {
                    setMenu(false);
                    openCubby("home");
                  }}
                />
              </ul>
            </nav>
            <div className="flex-1 bg-black/30" />
          </div>
        )}
      </div>
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-md bg-white sm:border-x sm:border-slate-200">{children}</div>;
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-900">{title}</div>
      {children}
    </section>
  );
}

function Row({ initials, title, sub, onClick, badge }: { initials: string; title: string; sub: string; onClick: () => void; badge?: string }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3 text-left">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-sm font-medium text-slate-600">{initials}</div>
      <div className="flex-1">
        <div className="text-sm font-medium text-slate-900">{title}</div>
        <div className="text-xs text-slate-500">{sub}</div>
      </div>
      <span className="text-slate-400">{badge}</span>
    </button>
  );
}

function Thread({ who, from, text, admin, unread, onClick }: { who: string; from: string; text: string; admin?: boolean; unread?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className="relative flex w-full items-center gap-3 px-4 py-3 text-left">
      {unread && <span className="absolute left-1.5 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-brand-500" />}
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-medium text-slate-600">M</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
          <span className="truncate">{who}</span>
          {admin && <span className="rounded bg-fuchsia-50 px-1.5 text-[10px] font-medium text-fuchsia-700">Admin</span>}
        </div>
        <div className="truncate text-sm text-slate-500">
          {from}: {text}
        </div>
      </div>
    </button>
  );
}

function MenuItem({ label, onClick, muted, extra }: { label: string; onClick?: () => void; muted?: boolean; extra?: React.ReactNode }) {
  return (
    <li>
      <button disabled={muted} onClick={onClick} className={`flex w-full items-center gap-3 px-5 py-3 text-left ${muted ? "text-slate-400" : ""}`}>
        {label}
        {extra && <span className="ml-auto">{extra}</span>}
      </button>
    </li>
  );
}
