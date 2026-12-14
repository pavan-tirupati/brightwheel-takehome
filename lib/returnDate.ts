import { CENTER } from "./seed";
import type { Entry } from "./types";

// Earliest return under the center's illness policy. This is policy math, not a medical judgment:
// the director still confirms (tenet: AI shares policy, a person decides).
//
// Rule: back after `returnHours` (24) symptom-free WITHOUT fever-reducing medicine, counted from when
// the fever or symptom last showed. Then rounded forward to the next time the center is open:
// weekdays 7:00 AM to 6:00 PM, skipping closures on the center calendar.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Wall-clock time at the center, held in a Date's UTC fields so arithmetic ignores time zones.
export function toCenterWall(d: Date): Date {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: CENTER.timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return new Date(Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute));
}

function closedDays(calendar?: Entry): Set<string> {
  const out = new Set<string>();
  for (const line of calendar?.body.split("\n") ?? []) {
    const m = line.match(/^\w{3} (\w{3}) (\d+), (\d{4}) \([^)]+\): CLOSED/i);
    if (m) out.add(`${m[3]}-${MONTHS.indexOf(m[1])}-${+m[2]}`);
  }
  return out;
}

export function fmtWall(w: Date): string {
  const h = w.getUTCHours();
  const m = w.getUTCMinutes();
  return `${DAYS[w.getUTCDay()]} ${MONTHS[w.getUTCMonth()]} ${w.getUTCDate()} at ${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

export interface ReturnCalc {
  earliest: string; // e.g. "Wed Dec 16 at 7:00 AM"
  clockEnds: string; // when the 24 hours are up, before rounding to open hours
  note: string;
}

/** Center wall-clock time `daysAgo` days back at HH:MM, so a reviewer in another time zone gets center time. */
export function wallFromParts(daysAgo: number, hhmm: string, now = new Date()): Date {
  const t = toCenterWall(now);
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() - daysAgo, h, m));
}

export function earliestReturn(lastSymptom: Date, illness?: Entry, calendar?: Entry): ReturnCalc {
  return earliestReturnFromWall(toCenterWall(lastSymptom), illness, calendar);
}

export function earliestReturnFromWall(lastWall: Date, illness?: Entry, calendar?: Entry): ReturnCalc {
  const hours = illness?.fields?.returnHours ?? 24;
  const open = 7 * 60;
  const close = 18 * 60;
  const closed = closedDays(calendar);
  const end = new Date(lastWall.getTime() + hours * 3600000);
  let w = new Date(end);
  for (let i = 0; i < 14; i++) {
    const mins = w.getUTCHours() * 60 + w.getUTCMinutes();
    const key = `${w.getUTCFullYear()}-${w.getUTCMonth()}-${w.getUTCDate()}`;
    const weekend = w.getUTCDay() === 0 || w.getUTCDay() === 6;
    if (weekend || closed.has(key) || mins >= close) {
      w = new Date(Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate() + 1, 7, 0));
      continue;
    }
    if (mins < open) w = new Date(Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate(), 7, 0));
    break;
  }
  const rounded = w.getTime() !== end.getTime();
  return {
    earliest: fmtWall(w),
    clockEnds: fmtWall(end),
    note: rounded ? `The ${hours} hours end ${fmtWall(end)}, so the next time we're open is ${fmtWall(w)}.` : `That's exactly ${hours} hours after the last symptom.`,
  };
}
