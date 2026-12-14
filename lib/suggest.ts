import { CENTER, FAMILY } from "./seed";
import type { Entry } from "./types";

// Context-aware suggestions (Pavan's GE lesson: suggested questions are loved only when relevant;
// irrelevant ones add friction). At most 4, picked from the center's own data and the time of day.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function centerNow(now: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: CENTER.timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false, weekday: "short" })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const day = new Date(`${parts.year}-${parts.month}-${parts.day}T00:00:00Z`);
  return { day, hour: Number(parts.hour) % 24, weekday: parts.weekday as string };
}

const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86400000);

export function suggestions(knowledge: Entry[], now = new Date()): string[] {
  const { day, hour, weekday } = centerNow(now);
  const out: string[] = [];
  const weekend = weekday === "Sat" || weekday === "Sun";

  // Time of day: the recurring situations.
  if (!weekend && hour < 10) out.push(`${FAMILY.child}'s not coming in today`);
  if (!weekend && hour >= 14 && hour < 19) out.push("Running late for pickup");
  if (!weekend && hour < 13) out.push("I forgot to pack lunch. What's lunch today?");

  // Next closure or early close within 3 weeks, from the calendar.
  const cal = knowledge.find((e) => e.id === "calendar");
  if (cal) {
    for (const line of cal.body.split("\n")) {
      const m = line.match(/^\w{3} (\w{3}) (\d+), (\d{4}) \(([^)]+)\): (.*)$/);
      if (!m || !/CLOSED|early/i.test(m[5])) continue;
      const d = new Date(Date.UTC(Number(m[3]), MONTHS.indexOf(m[1]), Number(m[2])));
      const n = daysBetween(day, d);
      if (n >= 0 && n <= 21) {
        out.push(`Are you open on ${m[4]}?`);
        break;
      }
    }
  }

  // Next dated event within 2 weeks.
  const ev = knowledge
    .filter((e) => e.date)
    .map((e) => ({ e, n: daysBetween(day, new Date(`${e.date}T00:00:00Z`)) }))
    .filter((x) => x.n >= 0 && x.n <= 14)
    .sort((a, b) => a.n - b.n)[0];
  if (ev) out.push(ev.e.facts?.["Permission slip"]?.startsWith("Required") ? `Do I need a permission slip for the ${ev.e.title.toLowerCase()}?` : `When is the ${ev.e.title.toLowerCase()}?`);

  if (out.length < 3) out.push("How can I schedule a tour?");
  return out.slice(0, 4);
}
