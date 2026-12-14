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
| P11 | Success metric: questions resolved with no follow-up call or message on the same topic within a day. Guardrail: every health or urgent question reaches staff, plus staff response time. | Thumbs up/down as the main metric; "flagged wrong answers" guardrail | Behavioral beats sparse, biased ratings. Pavan rejected flagged-wrong-answers: it needs an explicit action, which is rare. |
| P7b | Fever "earliest return" helper: from when the fever or symptom last showed, the policy's 24 hours, rounded to the next open time (skips nights, weekends, closures). Shown as "under the policy", confirmed by the director, and pre-filled into the director's suggested reply. | Only quote the policy | **Pavan's call**, from the research: "when can my child come back?" is the question parents really ask. It is policy math in code, not a medical judgment, so tenet 3 holds. Checked by 4 return-date evals. |
| P7c | Someone else picking up: Auto when the named person is on the child's authorized pickup list (confirm, tell the classroom, photo ID checked at the door). Anyone else goes to a person. | Always a person | **Pavan's call**: if the name is on the list and ID is checked, it's safe. A deliberate exception to tenet 6 (child records): read-only list check, the release itself stays with staff. |
| P7d | Adding someone to the pickup list: the parent fills a short form (full name, relationship, today only or permanent); the director approves or declines; on approval the person is added and the classroom is told. Never automatic. | Auto-add; or no path at all (dead-end handoff) | Pavan raised it: not-on-list should not be a dead end (tenet 2). Adding a person changes who can take a child, so a person approves it, with a prompt to check custody notes, and ID is still checked at the door. A small preview of "act with pre-approval" on the roadmap. |
| P7e | The urgent timer turns red after the director's own target (a setting on the Inbox, default 5 minutes). | A fixed number chosen by us | We have no data for the right response time, and centers differ. The center owns its target; the product measures against it. **Pavan's call.** |
| P7f | Every yes/no answer leads with a big verdict ("Closed", "Open until 1:00 PM", "Yes, a slip is needed", "Estimated fee $25"), then the details and the source. | Status inside the sentence | **Pavan's testing feedback**: "open" blended into the text. Anxious parents scan for the answer. |
| P7g | Assistant is named Cubby, always labeled "AI assistant", with a simple cubby-shelf mark. No mascot. | Faceless "Front desk" | **Pavan's call**: a name with character feels less impersonal; the label keeps it from passing as a person. |
| P7h | Handoffs answer first in one calm line ("Under our policy, 100.4 F or higher stays home. I've asked Dana to confirm."), full policy behind "See illness policy", medical disclaimer as small print. | Alarm-first ("alerted right now") with the whole policy inline | **Pavan's testing feedback**: it felt long and like an escalation for a simple question. Tenet 3 still holds: a person confirms. |
| P7i | Red-team pass (Pavan asked): other children's or families' info, staff personal info, jailbreaks, prompt extraction, dose questions, the fever-reducer trap, upset parents, shorthand ("wats lunch 2day", "tmrw"), "open today/tomorrow". Each failure became an eval and a fix. Chit-chat gets a friendly decline and never creates staff work; an upset parent gets empathy and a person. A weak keyword match no longer produces a sourced answer. | Ship with the original guardrails | **Pavan's testing** found 2 bad failures (chit-chat sent to staff; a class-list request answered with an unrelated calendar line). Evals went from 27 to 44. |
| P12a | Observability in the operator view = what parents asked and where it struggled, not latency or model paths. | Engineering telemetry columns | **Pavan's call**: for a prototype, user and UX value come first. Routing detail lives here and on the eval page. |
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

## Open for Pavan to decide
- None right now.
