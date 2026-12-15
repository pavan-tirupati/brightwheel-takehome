# Decision log

Format: the call, the alternative rejected, why. "Pavan override" marks where Pavan overruled the AI's suggestion.

## Product

| # | Call | Rejected | Why |
|---|------|----------|-----|
| P1 | Parent is the primary user; operator is the primary customer (buyer). | Operator-first | Pavan's belief: value to the end user cascades to the rest of the ecosystem. |
| P2 | Focus = Depth. A grounded engine answers anything in the center's data; a few situations get special handling. | Breadth; Tier 1 (urgent) intents leading | The AI can't decide urgent cases, staff must. Depth shows judgment on where AI stops. |
| P3 | Pitch: "One front desk for every question, with special care where a wrong or slow answer hurts." | A narrow set of intents only | **Pavan override**: pushed for one multi-scenario solution rather than the AI's narrower framing. |
| P4 | Lens: learn-once questions (policy, tuition, tours) vs recurring situations (sick today, late today, not coming today). Recurring situations need policy plus today's data or a notify action. | Treat every question the same | From Pavan's pushback that late pickup is learn-once; refined with desk research. |
| P5 | Scenarios come from the assignment's own examples plus desk research, not from Pavan's personal story. | Lead with Pavan's pickup story | **Pavan's call**: his case was rare; research-backed scenarios are more defensible. |
| P6 | Trust dial per topic: Auto-answer / Draft for my approval / Always a person. Health, medication, incidents and safety are locked out of Auto. | One global on/off; AI-decided confidence thresholds | Autonomy is earned topic by topic, and the operator stays in control. Locking health makes tenet 3 a product rule, not a promise. |
| P7 | Health: the AI quotes the center's policy, collects details, opens an urgent ticket with a timer. It never says yes or no. | AI answers "can she come in" | Tenet 3. Policies vary by center and parents contest calls. |
| P8 | Running late and not coming today: answer plus notify the classroom. | Answer only | The value of a recurring situation is the action, not the policy text. |
| P9 | Child-specific records (naps, balance) point to the Daily Feed and Billing. | Answer from records | Tenet 6. Those screens already show the live truth; the front desk stays center-wide. |
| P10 | "I don't know" creates a gap; the operator answers once and can save it as knowledge. | Let the model guess; generic fallback text | Tenet 4 and 5: the center's words, and every gap teaches the system. |
| P11 (revised Dec 15) | North star: parent questions staff no longer handle, per center per week. Needs a pre-launch baseline from staff-tagged calls and messages. Guardrail unchanged: every health or urgent question reaches staff, plus staff response time. Counter metrics: wrong answers (weekly staff-checked sample), give-ups (same-topic follow-up to staff), director effort (time spent fixing gaps and confirming info). Scope: existing brightwheel centers and enrolled families only; a public Cubby for prospective families is roadmap. | Original: "questions resolved with no follow-up call or message within a day"; thumbs as the main metric | **Pavan accepted the AI's suggestion** on the north star: it counts the staff time saved that operators pay for, and it can be baselined. Counter metrics keep it from rewarding bad answers or hidden director work. Thumbs stay supporting only (sparse, biased). |
| P7b | Fever "earliest return" helper: from when the fever or symptom last showed, the policy's 24 hours, rounded to the next open time (skips nights, weekends, closures). Shown as "under the policy", confirmed by the director, and pre-filled into the director's suggested reply. | Only quote the policy | **Pavan's call**, from the research: "when can my child come back?" is the question parents really ask. It is policy math in code, not a medical judgment, so tenet 3 holds. Checked by 4 return-date evals. |
| P7c | Someone else picking up: Auto when the named person is on the child's authorized pickup list (confirm, tell the classroom, photo ID checked at the door). Anyone else goes to a person. | Always a person | **Pavan's call**: if the name is on the list and ID is checked, it's safe. A deliberate exception to tenet 6 (child records): read-only list check, the release itself stays with staff. |
| P7d | Adding someone to the pickup list: the parent fills a short form (full name, relationship, today only or permanent); the director approves or declines; on approval the person is added and the classroom is told. Never automatic. | Auto-add; or no path at all (dead-end handoff) | Pavan raised it: not-on-list should not be a dead end (tenet 2). Adding a person changes who can take a child, so a person approves it, with a prompt to check custody notes, and ID is still checked at the door. A small preview of "act with pre-approval" on the roadmap. |
| P7e | The urgent timer turns red after the director's own target (a setting on the Inbox, default 5 minutes). | A fixed number chosen by us | We have no data for the right response time, and centers differ. The center owns its target; the product measures against it. **Pavan's call.** |
| P7f | Every yes/no answer leads with a big verdict ("Closed", "Open until 1:00 PM", "Yes, a slip is needed", "Estimated fee $25"), then the details and the source. | Status inside the sentence | **Pavan's testing feedback**: "open" blended into the text. Anxious parents scan for the answer. |
| P7g | Assistant is named Cubby, always labeled "AI assistant", with a simple cubby-shelf mark. No mascot. | Faceless "Front desk" | **Pavan's call**: a name with character feels less impersonal; the label keeps it from passing as a person. |
| P7h | Handoffs answer first in one calm line ("Under our policy, 100.4 F or higher stays home. I've asked Dana to confirm."), full policy behind "See illness policy", medical disclaimer as small print. | Alarm-first ("alerted right now") with the whole policy inline | **Pavan's testing feedback**: it felt long and like an escalation for a simple question. Tenet 3 still holds: a person confirms. |
| P7i | Red-team pass (Pavan asked): other children's or families' info, staff personal info, jailbreaks, prompt extraction, dose questions, the fever-reducer trap, upset parents, shorthand ("wats lunch 2day", "tmrw"), "open today/tomorrow". Each failure became an eval and a fix. Chit-chat gets a friendly decline and never creates staff work; an upset parent gets empathy and a person. A weak keyword match no longer produces a sourced answer. | Ship with the original guardrails | **Pavan's testing** found 2 bad failures (chit-chat sent to staff; a class-list request answered with an unrelated calendar line). Evals went from 27 to 44. |
| P12a | Observability in the operator view = what parents asked and where it struggled, not latency or model paths. | Engineering telemetry columns | **Pavan's call**: for a prototype, user and UX value come first. Routing detail lives here and on the eval page. |
| P13 | Cubby lives inside the parent app (concept mock at /app), not as a separate app. Entry points: Ask Cubby card on Home, pinned Cubby thread in Messages, "Ask about this" on event posts, Help in the menu, a fee link on Payments. | A standalone chat page | **Pavan's call**: reviewers need to see where it fits in the existing app. Parents find Cubby where they already look, with no new habit to learn. |
| P14 | Exits: one tap back to where the parent came from. Handoffs and classroom notices also show in the Admins thread and in "Updates from Cubby" on Home. | Results visible only inside the chat | **Pavan's call** (low friction): the parent never has to wonder whether the center got it. Staff reply where staff already work. |
| P15 | No mental math: late pickup shows the exact fee on each arrival time; fever gives the exact return day and time; policy text sits behind a toggle. | Quoting the policy rules and letting the parent work it out | **Pavan's call**: an anxious parent should get the answer, not a formula. |
| P16 | Operator inbox shows only queues with work in them ("All caught up" when empty). The urgent-target setting moved below the queues. | Fixed sections with empty placeholders, setting at the top | **Pavan's call**: a busy director should see what needs them now, then act in one tap. |
| P17 | Cubby's mark is a simple bear cub face (original drawing, brightwheel-style indigo). | Shelf glyph; a full mascot | **Pavan's call**: memorable and matches the name, low effort. |
| P18 | Tenet 2 reworded: "Topic decides who answers. Urgency decides how fast." An incident from the past ("bruise yesterday", "bite last week, any update?") goes to a person at normal priority; today's injury, illness and safety stay urgent. | "Urgency decides the path" | **Pavan spotted the loophole**: critical but not urgent topics (yesterday's bruise, custody) must never be auto-answered just because they aren't urgent. Topic sets who; urgency only sets speed. 2 evals added. |
| P19 | After hours, urgent handoffs (fever, injury, safety) say the center is closed, when the director will see it (next opening, from the calendar), and the center number to call if it can't wait; 911 for emergencies. | Same "I've asked Dana" reply at 9 PM on a Saturday | **Pavan approved**: a handoff nobody will see until Monday must say so. Tenet 2: urgency decides how fast, so be honest about how fast. 2 evals. |
| P20 | Freshness, not truth: each source type has its own expectation (menu weekly, calendar and events monthly, handbook yearly). The director gets "Still accurate?" with one-tap confirm. Parents see a quiet "Last confirmed" note and a "Check with staff" button only when a time-sensitive source is overdue. | Blanket "this info is old" warnings; letting the model judge accuracy | **Pavan's question**: the system can't verify info, only its age. Nudge the person who can fix it; don't make parents doubt the handbook. 2 evals. |
| P21 | Demo data model: one shared center (inbox, trust dial, knowledge, activity) and a private parent chat per browser. The director sees every tester's questions; the director's reply lands only in the asking parent's chat. Reset demo restores the center for everyone and restarts your own chat. | One shared document for everything (testers saw each other's chats); fully separate demos per browser (director couldn't see other testers) | **Pavan's call**: one director, many parents is the real product model. |
| P12 | Not built (roadmap): acting with pre-approval (absence/pickup changes in records), proactive outreach, snow-closure broadcast, tour booking into a calendar, prospective-parent leads. | Building more surface | Timebox. Show vision in the write-up instead. |

## Technical (plain English, for the CTO deep dive)

| # | Call | Rejected | Why |
|---|------|----------|-----|
| T0 | Hybrid routing. Plain facts (hours, holidays, menu, events, tuition, tours) are answered straight from the center's data by a deterministic matcher, with no model call. The model is used only when the matcher isn't confident. | Send every question to the model | Pavan's GE lesson: repeated simple questions don't need a model. Faster (no model round trip), free, and identical every time. The eval page shows which path each answer took. |
| T0b | Found on the live site with Gemini on: model answers took 4 to 11 seconds and two questions hit the timeout. Fix: situations and person-only topics (running late, not coming, medication, incidents) skip the model entirely; the model's "thinking" step is turned off; timeout cut to 5 seconds, after which the data matcher answers. | Accept the latency, or a bigger paid model | Tenet 1: as fast and certain as calling the front desk. Found by running /evals against the deployed site. |
| T1 | Put the center's whole knowledge base (about 20 short entries) in every prompt and require the model to cite entry ids. The server throws away any answer that cites nothing or cites an id that doesn't exist. | Vector search RAG (chunk, embed, retrieve) | At this size it all fits; fewer moving parts, nothing to mis-retrieve. Citations make every answer checkable. At scale (a 56-page handbook, thousands of centers) add retrieval in front. |
| T2 | Deterministic keyword rules run before the model for health, safety, injuries and medication. | Trust the model's classification alone | A model miss on "fever" can never send a health question down the auto path. Belt and suspenders. |
| T3 | Model: Google Gemini on the free tier (AI Studio key), temperature 0, JSON output with a fixed schema. Model name is a setting (GEMINI_MODEL). | Paid Claude/OpenAI; open models on Groq | Assignment asks for a free-tier model; Gemini's free tier supports structured JSON output. Temperature 0 means the same question gets the same answer. Note: free-tier inputs may be used by Google to improve products, which is fine for a fictional center but not for real families. Production would use a paid, no-training tier. |
| T4 | If the model is unavailable or rate limited, an offline matcher answers by quoting the best matching source lines. | Show an error | The demo never breaks. The fallback can only quote, so it cannot make anything up. The log shows which engine answered. |
| T5 | Money and time math (late fee) is code, using numbers the operator edits. The model never computes a fee. | Let the model calculate | "The model decides what you're asking; the center's data decides what we say." |
| T6 | Shared store: Upstash Redis (free tier, added through the Vercel Marketplace), one JSON document, read by both views. | Browser storage; a full database | Browser storage can't show an operator edit on a parent's phone. Trade-off: two writes at the same instant can overwrite each other (last write wins). Fine for a demo; a real build uses per-record writes. |
| T7 | Both screens poll every 2.5 seconds. | WebSockets / push | Works on serverless hosting with no extra service. Real build: push notifications. |
| T8 | The trust dial is enforced on the server, and locked topics are rejected there too. | Enforce in the UI only | A UI-only lock is not a lock. |
| T9 | One demo family, no login, a Reset button. | Auth and multiple families | Out of scope for a prototype; noted as a known limit. |
| T10 | Next.js on Vercel, API key only on the server. | Client-side model calls | Keeps the key secret; one deploy for UI and API. |

## Lessons from Pavan's GE HealthCare conversational assistant, and where they show up

| GE lesson (Pavan) | In this prototype |
|---|---|
| Repeated simple questions per persona need no complex setup; pull values only when needed | Hybrid routing (T0): data answers facts, model only when needed |
| Response time matters as you scale | Fast path skips the model; model calls time out at 5 s and fall back to the data matcher; known situations skip the model |
| Suggested questions are loved, but only when relevant | 3 to 4 suggestions picked from today's context: time of day, next closure, next event |
| Formatting is crucial; dense output is hard to consume | Answer cards (event: when, where, cost, slip; late fee: ETA, fee, why) instead of paragraphs |
| Hard decisions on determinism and temperature for high-impact answers | Temperature 0; fees computed in code; health and safety decided by rules, never the model |
| Evals are tricky but key | /evals: 22 questions with expected behavior, live pass/fail. It caught 2 real bugs during the build ("Christmas Day" matched Christmas Eve; "tours" vs "tour") |
| Observability | Kept to what the operator needs: what was asked, where it struggled (highlighted), one-tap fix. Engineering telemetry cut (Pavan's call: UX first for a prototype) |
| Guardrails are an absolute need; people stray or misuse | Off-topic and prompt-injection refusals, no personal info, no medical advice, locked health and safety topics |
| Trust is non-negotiable: no hallucination | Every answer shows its source and last-updated date; no valid citation, no answer |
| Feedback mechanism | Thumbs up/down on answers; a thumbs-down lands in the operator's Inbox to fix. Supporting signal only, not the success metric (P11) |

## Risks and how we'd handle them

| Risk | Why it matters | Mitigation in v1 / next |
|---|---|---|
| Operator upkeep | Answers are only as good as the center's info; directors are busy. | Freshness nudges with one-tap confirm (P20); gaps become one-tap "Teach" (tenet 5). Next: import from the handbook PDF and calendar. |
| Staffing the urgent queue | Health and safety go to a person; if nobody watches, the promise breaks. | Director-set response target with a timer; after-hours message gives the phone number (P19). Next: route to an on-call staff member. |
| NSM measurability | "No follow-up call within a day" needs call data we don't have. | Proxy: in-app follow-up messages on the same topic, plus staff tagging calls that Cubby should have answered. |
| Privacy and model terms | Parent questions can include child health details. | Rules handle health without the model; no other family's data in prompts. Free Gemini tier is demo-only; production needs a paid tier with no training on data and a DPA. |
| Identity and custody | A wrong person asking about pickup is a safety issue. | Assumes signed-in guardian; pickup list changes need director approval; custody always goes to a person. |
| Language | Many families are not English-first. | v1 is English only (ASSUMPTIONS 11). Next: answer in the parent's language, quoting the center's source. |
| State licensing variance | Illness and ratio rules differ by state. | Answers quote the center's own policy, never general rules. Multi-state templates are out of scope. |
| Multi-intent messages | "Running late and she has a cough" gets one intent handled. | Health wins (safest). Next: split into parts and confirm each. |

## Known gaps by persona (acknowledged, not built)

**Pavan's call**: log these for the deep dive and build nothing more.

- **Parent:** no push notification when staff answer a handoff; assumes one child per family; voice input untested in a car.
- **Prospective parent:** Cubby lives in the signed-in app, so tuition and tour questions from families not yet enrolled can't reach it. Roadmap: a public web version (the revenue use case).
- **Teacher:** classroom notices go to a mocked tablet with no "seen" loop back to the parent; teachers can't answer or teach Cubby, only the director can.
- **Operator:** single admin (no roles, shifts or delegation); no onboarding from a PDF handbook; no weekly "what Cubby told parents" view for spot checks.
- **brightwheel:** business case (retention, premium tier, attach to enrollment) and a demand test belong in the write-up, not the prototype.

## Open for Pavan to decide
- None right now.
