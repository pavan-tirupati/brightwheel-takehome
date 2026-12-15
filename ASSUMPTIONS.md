# Assumptions log

Confirmed by Pavan (Dec 13 to 14):
1. Parents have no center-specific FAQ or AI in the brightwheel parent app today; questions go through messages, calls or email.
2. Most parent questions are repetitive and answerable from the handbook plus operational data (calendar, menu, tuition).
3. Parents accept AI answers if it is clear they come from the center's own policy (source and date shown).
4. Health questions (fever) escalate to a person; the AI does not give a final answer.

Made while building (flag in the write-up if used):
5. Sunnybrook Early Learning, its staff, family, prices, dates and policies are fictional. Policies follow common patterns in public handbooks (Albuquerque DCFD Family Handbook 2019, Montana sample handbook): 100.4 F fever line, 24 hours fever-free without medicine, late fee after close, signed medication form, authorized pickup list with ID.
6. The demo "today" is the real current date in Central time; the menu and events are for the week of Dec 14, 2026.
7. Classroom notifications appear in the operator's "Sent to classrooms" panel; in a real build they would reach the teacher's app.
8. No usage numbers in the prototype are projections. Activity counts are live counts of questions asked in the demo.
9. The person chatting is a signed-in guardian on the child's account (a brightwheel parent login). The prototype has no login. Risks left: a shared or compromised phone, and a guardian without legal pickup rights; covered by director approval of every list change, a custody-notes check prompt, and photo ID at the door.
10. The child's authorized pickup list (fictional: Rosa Lee, grandmother; Sam Patel, uncle) comes from the family's enrollment record.
11. Scope: US only, English first, one independent center. Multi-site chains, other languages, and state-by-state licensing differences are out of scope for v1 (see Risks in DECISIONS.md).
12. The system can verify how old a source is, not whether it is true. Freshness expectations by source type (menu weekly, calendar and events monthly, handbook yearly) are assumptions for the demo; each center would set its own.
13. "After hours" means outside the center's open hours (weekdays 7:00 AM to 6:00 PM, center time, minus calendar closures). The center phone shown is fictional.
